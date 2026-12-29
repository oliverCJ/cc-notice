use serde::{Deserialize, Serialize};
use time::{format_description::well_known::Rfc3339, OffsetDateTime};

use crate::core::desktop_notice::DesktopMascotState;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPhase {
    Idle,
    Queued,
    Thinking,
    Tool,
    Waiting,
    Asking,
    Helper,
    Done,
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotInterruptPolicy {
    Interruptible,
    ReplaceLowerPriority,
    NonInterruptible,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotEvent {
    pub event_id: String,
    pub source: String,
    pub occurred_at: String,
    pub session_id: Option<String>,
    pub phase: MascotPhase,
    pub detail: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotBubble {
    pub text: String,
    pub duration_ms: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetReaction {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub bubble_text: Option<String>,
    pub action: PetAction,
    pub expression: PetExpression,
    #[serde(flatten)]
    pub presentation: PetPresentation,
}

// 扩展字段可选，旧配置反序列化后不产生额外默认字段。
#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetPresentation {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mode: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub intent: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub play: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub message_style: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub show_text: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum PetAction {
    Wag,
    Pat,
    Cheer,
    Call,
    Sulk,
    Auto,
    Wave,
    Nod,
    Tilt,
    Bounce,
    Rest,
    Still,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum PetExpression {
    Auto,
    Smile,
    Worried,
    Curious,
    Sleepy,
    Love,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotIntent {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub internal_event: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pet_reaction: Option<crate::core::mascot_event::PetReaction>,
    pub event_id: String,
    pub phase: MascotPhase,
    pub priority: i32,
    pub duration_ms: Option<u64>,
    pub interrupt_policy: MascotInterruptPolicy,
    pub source: String,
    pub created_at: String,
    pub expires_at: Option<String>,
    pub bubble: Option<MascotBubble>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPlaybackContext {
    pub phase: MascotPhase,
    pub active_event_id: Option<String>,
    pub recovery_event_id: Option<String>,
    pub user_appearance_id: Option<String>,
}

pub fn mascot_phase_from_legacy_state(state: &str) -> MascotPhase {
    match state {
        "task-received" => MascotPhase::Queued,
        "working" => MascotPhase::Tool,
        "waiting-input" => MascotPhase::Waiting,
        "thinking" => MascotPhase::Thinking,
        "success" => MascotPhase::Done,
        "warning" => MascotPhase::Waiting,
        "error" => MascotPhase::Failed,
        _ => MascotPhase::Idle,
    }
}

pub fn mascot_phase_from_state(state: DesktopMascotState) -> MascotPhase {
    match state {
        DesktopMascotState::TaskReceived => MascotPhase::Queued,
        DesktopMascotState::Working => MascotPhase::Tool,
        DesktopMascotState::WaitingInput => MascotPhase::Waiting,
        DesktopMascotState::Thinking => MascotPhase::Thinking,
        DesktopMascotState::Success => MascotPhase::Done,
        DesktopMascotState::Warning => MascotPhase::Waiting,
        DesktopMascotState::Error => MascotPhase::Failed,
        DesktopMascotState::Idle => MascotPhase::Idle,
    }
}

pub fn is_mascot_intent_expired(intent: &MascotIntent, now: &str) -> bool {
    let Some(expires_at) = intent.expires_at.as_deref() else {
        return false;
    };

    let Ok(expires_at) = OffsetDateTime::parse(expires_at, &Rfc3339) else {
        return false;
    };
    let Ok(now) = OffsetDateTime::parse(now, &Rfc3339) else {
        return false;
    };

    now >= expires_at
}

pub const PET_BUBBLE_LIMIT: usize = 32;
