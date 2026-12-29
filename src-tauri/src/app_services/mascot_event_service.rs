use std::collections::{HashSet, VecDeque};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use time::{format_description::well_known::Rfc3339, Duration, OffsetDateTime};

use crate::app_services::inbound_event_service::SubmitRelayEventRequest;
use crate::app_services::output_executor::DesktopNoticeOutputRequest;
use crate::core::mascot_event::{
    mascot_phase_from_state, MascotBubble, MascotIntent, MascotInterruptPolicy, MascotPhase,
    PetAction, PetExpression, PetReaction, PET_BUBBLE_LIMIT,
};

const MAX_SEEN_EVENT_IDS: usize = 512;
const MAX_EVENT_AGE_SECONDS: i64 = 5 * 60;
static TEST_EVENT_COUNTER: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotTarget {
    DesktopNotice,
    DesktopPet,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MascotEventPublishOutcome {
    Accepted,
    Duplicate,
    Stale,
    LowerPriorityIgnored,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotTargetSnapshot {
    pub revision: u64,
    pub target: MascotTarget,
    pub connected: bool,
    pub phase: MascotPhase,
    pub intent: Option<MascotIntent>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum DesktopPetTestMode {
    Live,
    Test,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetTestSessionStatus {
    pub mode: DesktopPetTestMode,
    pub phase: MascotPhase,
    pub test_event_id: Option<String>,
    pub expires_at: Option<String>,
    pub latest_live_event_id: Option<String>,
}

#[derive(Debug)]
struct DesktopPetTestSession {
    test_intent: MascotIntent,
    latest_live_intent: Option<MascotIntent>,
    expires_at: String,
}

#[derive(Debug, Default)]
pub struct MascotEventService {
    revision: u64,
    changes: Option<tokio::sync::watch::Sender<u64>>,
    current: Option<MascotIntent>,
    recovery: Option<MascotIntent>,
    seen_ids: HashSet<String>,
    seen_order: VecDeque<String>,
    connected_targets: HashSet<(MascotTarget, String)>,
    test_session: Option<DesktopPetTestSession>,
}

impl MascotEventService {
    // 订阅最新版本而非积压动作。窗口重连时使用同一版本的完整快照。
    pub async fn dispatch_actions(
        service: std::sync::Arc<std::sync::Mutex<Self>>,
        send: impl Fn(MascotTargetSnapshot),
    ) {
        let mut changes = match service.lock() {
            Ok(mut s) => s.subscribe_actions(),
            Err(_) => {
                tracing::error!("pet action subscription failed");
                return;
            }
        };
        let mut last = 0;
        loop {
            // 读版本与取快照在同一个临界区，发送事件和等待均不持锁。
            let (snapshot, timeout) = {
                let Ok(mut s) = service.lock() else {
                    tracing::error!("pet action service lock failed");
                    return;
                };
                let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
                s.advance(&now);
                let revision = *changes.borrow_and_update();
                let snapshot =
                    (last != revision).then(|| s.snapshot_at(MascotTarget::DesktopPet, &now));
                last = revision;
                (snapshot, s.next_timeout(&now))
            };
            if let Some(snapshot) = snapshot.filter(|s| s.connected) {
                send(snapshot);
            }
            // 新动作到来时取消旧的等待，空闲时仅等待版本变化。
            if let Some(delay) = timeout {
                if let Ok(Err(_)) = tokio::time::timeout(delay, changes.changed()).await {
                    return;
                }
            } else if changes.changed().await.is_err() {
                return;
            }
        }
    }
    pub fn subscribe_actions(&mut self) -> tokio::sync::watch::Receiver<u64> {
        self.changes
            .get_or_insert_with(|| tokio::sync::watch::channel(self.revision).0)
            .subscribe()
    }
    fn changed(&mut self) {
        self.revision += 1;
        if let Some(tx) = &self.changes {
            tx.send_replace(self.revision);
        }
    }
    pub fn next_timeout(&self, now: &str) -> Option<std::time::Duration> {
        let now = parse_timestamp(now).ok()?;
        [
            self.current.as_ref().and_then(|a| a.expires_at.as_deref()),
            self.test_session.as_ref().map(|s| s.expires_at.as_str()),
        ]
        .into_iter()
        .flatten()
        .filter_map(|v| parse_timestamp(v).ok())
        .min()
        .map(|t| (t - now).try_into().unwrap_or_default())
    }
    // 通用调用方只需要动作参数，无需构造 AI 事件或依赖窗口。
    pub fn action_request(
        id: &str,
        source: &str,
        reaction: PetReaction,
        duration_ms: u64,
        priority: i32,
        now: &str,
    ) -> MascotIntent {
        MascotIntent {
            internal_event: None,
            event_id: id.into(),
            source: source.into(),
            created_at: now.into(),
            phase: MascotPhase::Idle,
            pet_reaction: Some(reaction),
            priority,
            duration_ms: Some(duration_ms),
            expires_at: None,
            interrupt_policy: MascotInterruptPolicy::ReplaceLowerPriority,
            bubble: None,
        }
    }
    pub fn play_action(
        &mut self,
        mut request: MascotIntent,
        now: &str,
    ) -> MascotEventPublishOutcome {
        let duration = request.duration_ms.unwrap_or(3000).clamp(500, 60000);
        request.duration_ms = Some(duration);
        request.expires_at = add_milliseconds(now, duration).ok();
        if let Some(reaction) = request.pet_reaction.as_mut() {
            if reaction.action == PetAction::Auto {
                // 在兼容旧客户端的预设展开之前，保留用户实际选择。
                reaction.presentation.mode.get_or_insert_with(|| "smart".into());
                (reaction.action, reaction.expression) = preset(request.phase);
            }
            if reaction.presentation.show_text == Some(false)
                || reaction.presentation.message_style.as_deref() == Some("symbol")
            {
                reaction.bubble_text = None;
            }
            reaction.bubble_text = reaction
                .bubble_text
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| s.chars().take(PET_BUBBLE_LIMIT).collect());
            request.bubble = reaction.bubble_text.clone().map(|text| MascotBubble {
                text,
                duration_ms: Some(duration),
            });
        }
        self.publish(request, now)
    }

    pub fn intent_from_relay(
        request: &SubmitRelayEventRequest,
        internal_event: &str,
    ) -> MascotIntent {
        let phase = phase_for_internal_event(internal_event);
        let priority = priority_for_phase(phase);
        let duration_ms = duration_for_phase(phase);
        MascotIntent {
            internal_event: Some(internal_event.to_owned()),
            pet_reaction: None,
            event_id: stable_event_id(request, internal_event),
            phase,
            priority,
            duration_ms,
            interrupt_policy: interrupt_policy_for_phase(phase),
            source: request.source.clone(),
            created_at: request.occurred_at.clone(),
            expires_at: duration_ms
                .and_then(|duration| add_milliseconds(&request.occurred_at, duration).ok()),
            bubble: None,
        }
    }

    pub fn intent_from_desktop_notice(
        request: &DesktopNoticeOutputRequest,
        created_at: &str,
    ) -> MascotIntent {
        let phase = request
            .mascot_state
            .map(mascot_phase_from_state)
            .unwrap_or(MascotPhase::Idle);
        let duration_ms = u64::from(request.duration_ms);
        let mut digest = Sha256::new();
        for value in [
            request.rule_id.as_str(),
            request.target_id.as_str(),
            created_at,
        ] {
            digest.update(value.as_bytes());
            digest.update([0]);
        }
        MascotIntent {
            internal_event: None,
            pet_reaction: None,
            event_id: format!("mascot-notice-{}", hex::encode(digest.finalize())),
            phase,
            priority: priority_for_phase(phase),
            duration_ms: Some(duration_ms),
            interrupt_policy: interrupt_policy_for_phase(phase),
            source: "desktop-notice".to_string(),
            created_at: created_at.to_string(),
            expires_at: add_milliseconds(created_at, duration_ms).ok(),
            bubble: request
                .mascot_bubble_text
                .as_ref()
                .map(|text| MascotBubble {
                    text: text.clone(),
                    duration_ms: Some(duration_ms),
                }),
        }
    }

    pub fn temporary_reaction(
        &self,
        event_id: &str,
        phase: MascotPhase,
        priority: i32,
        duration_ms: u64,
        created_at: &str,
    ) -> MascotIntent {
        MascotIntent {
            internal_event: None,
            pet_reaction: None,
            event_id: event_id.to_string(),
            phase,
            priority,
            duration_ms: Some(duration_ms),
            interrupt_policy: MascotInterruptPolicy::Interruptible,
            source: "interaction".to_string(),
            created_at: created_at.to_string(),
            expires_at: add_milliseconds(created_at, duration_ms).ok(),
            bubble: None,
        }
    }

    pub fn start_test_session(
        &mut self,
        phase: MascotPhase,
        bubble_text: Option<String>,
        duration_ms: u64,
        now: &str,
    ) -> MascotIntent {
        self.advance(now);
        let latest_live_intent = self
            .test_session
            .take()
            .and_then(|session| session.latest_live_intent)
            .or_else(|| self.recovery.take())
            .or_else(|| self.current.take())
            .filter(|intent| !matches!(intent.source.as_str(), "interaction" | "settings-test"))
            .filter(|intent| !intent_expired(intent, now));
        let sequence = TEST_EVENT_COUNTER.fetch_add(1, Ordering::Relaxed);
        let expires_at = add_milliseconds(now, duration_ms).unwrap_or_else(|_| now.to_string());
        let (action, expression) = preset(phase);
        let intent = MascotIntent {
            internal_event: None,
            pet_reaction: Some(PetReaction {
                presentation: Default::default(),
                action,
                expression,
                bubble_text: bubble_text.clone(),
            }),
            event_id: format!("desktop-pet-test-{sequence}"),
            phase,
            priority: 1_000,
            duration_ms: Some(duration_ms),
            interrupt_policy: MascotInterruptPolicy::NonInterruptible,
            source: "settings-test".to_string(),
            created_at: now.to_string(),
            expires_at: Some(expires_at.clone()),
            bubble: bubble_text.map(|text| MascotBubble {
                text,
                duration_ms: Some(duration_ms),
            }),
        };
        self.recovery = None;
        self.current = Some(intent.clone());
        self.test_session = Some(DesktopPetTestSession {
            test_intent: intent.clone(),
            latest_live_intent,
            expires_at,
        });
        self.changed();
        intent
    }

    pub fn trigger_test_reaction(
        &mut self,
        phase: MascotPhase,
        duration_ms: u64,
        now: &str,
    ) -> MascotIntent {
        self.advance(now);
        let sequence = TEST_EVENT_COUNTER.fetch_add(1, Ordering::Relaxed);
        let reaction = self.temporary_reaction(
            &format!("desktop-pet-test-reaction-{sequence}"),
            phase,
            2_000,
            duration_ms,
            now,
        );
        if self.test_session.is_some() {
            let _ = self.publish(reaction.clone(), now);
        }
        reaction
    }

    pub fn stop_test_session(&mut self, now: &str) -> Option<MascotIntent> {
        let Some(session) = self.test_session.take() else {
            return self.current.clone();
        };
        let latest_live = session
            .latest_live_intent
            .filter(|intent| !intent_expired(intent, now));
        self.recovery = None;
        self.current = latest_live;
        self.changed();
        self.current.clone()
    }

    pub fn advance(&mut self, now: &str) {
        if self
            .current
            .as_ref()
            .is_some_and(|intent| intent_expired(intent, now))
        {
            if let Some(event_id) = self.current.as_ref().map(|intent| intent.event_id.clone()) {
                let _ = self.complete(&event_id, now);
            }
        }
        if self
            .test_session
            .as_ref()
            .is_some_and(|session| timestamp_reached(&session.expires_at, now))
        {
            let _ = self.stop_test_session(now);
        }
    }

    pub fn test_session_status(&mut self, now: &str) -> DesktopPetTestSessionStatus {
        self.advance(now);
        if let Some(session) = &self.test_session {
            return DesktopPetTestSessionStatus {
                mode: DesktopPetTestMode::Test,
                phase: self
                    .current
                    .as_ref()
                    .map(|intent| intent.phase)
                    .unwrap_or(MascotPhase::Idle),
                test_event_id: Some(session.test_intent.event_id.clone()),
                expires_at: Some(session.expires_at.clone()),
                latest_live_event_id: session
                    .latest_live_intent
                    .as_ref()
                    .map(|intent| intent.event_id.clone()),
            };
        }
        DesktopPetTestSessionStatus {
            mode: DesktopPetTestMode::Live,
            phase: self
                .current
                .as_ref()
                .filter(|intent| !intent_expired(intent, now))
                .map(|intent| intent.phase)
                .unwrap_or(MascotPhase::Idle),
            test_event_id: None,
            expires_at: None,
            latest_live_event_id: self.current.as_ref().map(|intent| intent.event_id.clone()),
        }
    }

    pub fn publish(&mut self, intent: MascotIntent, now: &str) -> MascotEventPublishOutcome {
        self.advance(now);
        if self.seen_ids.contains(&intent.event_id) {
            return MascotEventPublishOutcome::Duplicate;
        }
        if event_is_stale(&intent.created_at, now) {
            self.remember(intent.event_id);
            return MascotEventPublishOutcome::Stale;
        }
        if self.test_session.is_some()
            && intent.source != "interaction"
            && intent.source != "settings-test"
        {
            let lower_priority = self
                .test_session
                .as_ref()
                .and_then(|session| session.latest_live_intent.as_ref())
                .filter(|live| !intent_expired(live, now))
                .is_some_and(|live| intent.priority < live.priority);
            if lower_priority {
                self.remember(intent.event_id);
                return MascotEventPublishOutcome::LowerPriorityIgnored;
            }
            let event_id = intent.event_id.clone();
            if let Some(session) = self.test_session.as_mut() {
                session.latest_live_intent = Some(intent);
            }
            self.remember(event_id);
            return MascotEventPublishOutcome::Accepted;
        }
        if self
            .current
            .as_ref()
            .is_some_and(|current| intent_expired(current, now))
        {
            self.current = None;
            self.recovery = None;
        }
        if self
            .current
            .as_ref()
            .is_some_and(|current| intent.priority < current.priority)
        {
            self.remember(intent.event_id);
            return MascotEventPublishOutcome::LowerPriorityIgnored;
        }
        if intent.source == "interaction" {
            // 连续交互只替换临时动作，保留最初被打断的有效状态。
            if self
                .current
                .as_ref()
                .is_some_and(|current| current.source != "interaction")
            {
                self.recovery = self.current.take();
            }
        } else {
            self.recovery = None;
        }
        self.remember(intent.event_id.clone());
        self.current = Some(intent);
        self.changed();
        MascotEventPublishOutcome::Accepted
    }

    pub fn complete(&mut self, event_id: &str, now: &str) -> Option<MascotIntent> {
        if self
            .current
            .as_ref()
            .is_none_or(|current| current.event_id != event_id)
        {
            return self.current.clone();
        }
        self.current = self
            .recovery
            .take()
            .filter(|recovery| !intent_expired(recovery, now));
        self.changed();
        self.current.clone()
    }

    pub fn connect(&mut self, target: MascotTarget) {
        self.connect_window(target, "");
    }

    pub fn disconnect(&mut self, target: MascotTarget) {
        self.disconnect_window(target, "");
    }
    pub fn connect_window(&mut self, target: MascotTarget, label: &str) {
        self.connected_targets.insert((target, label.to_owned()));
    }
    pub fn disconnect_window(&mut self, target: MascotTarget, label: &str) {
        self.connected_targets.remove(&(target, label.to_owned()));
    }

    pub fn snapshot(&self, target: MascotTarget) -> MascotTargetSnapshot {
        self.snapshot_at(target, "1970-01-01T00:00:00Z")
    }

    pub fn snapshot_at(&self, target: MascotTarget, now: &str) -> MascotTargetSnapshot {
        let connected = self.connected_targets.iter().any(|(t, _)| *t == target);
        let intent = connected
            .then(|| self.current.clone())
            .flatten()
            .filter(|intent| !intent_expired(intent, now));
        MascotTargetSnapshot {
            revision: self.revision,
            target,
            connected,
            phase: intent
                .as_ref()
                .map(|intent| intent.phase)
                .unwrap_or(MascotPhase::Idle),
            intent,
        }
    }

    pub fn current(&self) -> Option<MascotIntent> {
        self.current.clone()
    }

    fn remember(&mut self, event_id: String) {
        if !self.seen_ids.insert(event_id.clone()) {
            return;
        }
        self.seen_order.push_back(event_id);
        while self.seen_order.len() > MAX_SEEN_EVENT_IDS {
            if let Some(expired) = self.seen_order.pop_front() {
                self.seen_ids.remove(&expired);
            }
        }
    }
}

fn preset(phase: MascotPhase) -> (PetAction, PetExpression) {
    use PetAction as A;
    use PetExpression as E;
    match phase {
        MascotPhase::Idle => (A::Still, E::Auto),
        MascotPhase::Queued => (A::Nod, E::Auto),
        MascotPhase::Thinking => (A::Tilt, E::Curious),
        MascotPhase::Tool => (A::Nod, E::Curious),
        MascotPhase::Waiting => (A::Call, E::Curious),
        MascotPhase::Asking => (A::Call, E::Worried),
        MascotPhase::Helper => (A::Wave, E::Love),
        MascotPhase::Done => (A::Cheer, E::Smile),
        MascotPhase::Failed => (A::Sulk, E::Worried),
    }
}

fn phase_for_internal_event(internal_event: &str) -> MascotPhase {
    match internal_event {
        "agent.started" => MascotPhase::Queued,
        "agent.working" => MascotPhase::Tool,
        "agent.waiting_input" => MascotPhase::Waiting,
        "tool.executing" => MascotPhase::Tool,
        "agent.completed" => MascotPhase::Done,
        "agent.failed" => MascotPhase::Failed,
        "notification" => MascotPhase::Helper,
        "context.compacting" => MascotPhase::Helper,
        _ => MascotPhase::Thinking,
    }
}

fn priority_for_phase(phase: MascotPhase) -> i32 {
    match phase {
        MascotPhase::Failed => 100,
        MascotPhase::Waiting | MascotPhase::Asking => 90,
        MascotPhase::Helper => 80,
        MascotPhase::Done => 70,
        MascotPhase::Tool => 60,
        MascotPhase::Thinking => 40,
        MascotPhase::Queued => 30,
        MascotPhase::Idle => 0,
    }
}

fn duration_for_phase(phase: MascotPhase) -> Option<u64> {
    match phase {
        MascotPhase::Done => Some(10_000),
        MascotPhase::Failed => Some(15_000),
        MascotPhase::Helper => Some(5_000),
        _ => None,
    }
}

fn interrupt_policy_for_phase(phase: MascotPhase) -> MascotInterruptPolicy {
    match phase {
        MascotPhase::Failed | MascotPhase::Waiting | MascotPhase::Asking => {
            MascotInterruptPolicy::NonInterruptible
        }
        MascotPhase::Helper => MascotInterruptPolicy::Interruptible,
        _ => MascotInterruptPolicy::ReplaceLowerPriority,
    }
}

fn stable_event_id(request: &SubmitRelayEventRequest, internal_event: &str) -> String {
    let mut digest = Sha256::new();
    for value in [
        request.source.as_str(),
        request.event.as_str(),
        request.occurred_at.as_str(),
        internal_event,
    ] {
        digest.update(value.as_bytes());
        digest.update([0]);
    }
    format!("mascot-{}", hex::encode(digest.finalize()))
}

fn event_is_stale(occurred_at: &str, now: &str) -> bool {
    let (Ok(occurred_at), Ok(now)) = (parse_timestamp(occurred_at), parse_timestamp(now)) else {
        return false;
    };
    now - occurred_at > Duration::seconds(MAX_EVENT_AGE_SECONDS)
}

fn timestamp_reached(timestamp: &str, now: &str) -> bool {
    let (Ok(timestamp), Ok(now)) = (parse_timestamp(timestamp), parse_timestamp(now)) else {
        return false;
    };
    now >= timestamp
}

fn intent_expired(intent: &MascotIntent, now: &str) -> bool {
    let Some(expires_at) = intent.expires_at.as_deref() else {
        return false;
    };
    let (Ok(expires_at), Ok(now)) = (parse_timestamp(expires_at), parse_timestamp(now)) else {
        return false;
    };
    now >= expires_at
}

pub(crate) fn add_milliseconds(timestamp: &str, milliseconds: u64) -> Result<String, String> {
    let timestamp = parse_timestamp(timestamp)?;
    let milliseconds = i64::try_from(milliseconds).map_err(|error| error.to_string())?;
    (timestamp + Duration::milliseconds(milliseconds))
        .format(&Rfc3339)
        .map_err(|error| error.to_string())
}

fn parse_timestamp(timestamp: &str) -> Result<OffsetDateTime, String> {
    OffsetDateTime::parse(timestamp, &Rfc3339).map_err(|error| error.to_string())
}
