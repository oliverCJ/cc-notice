use cc_notice::app_services::inbound_event_service::SubmitRelayEventRequest;
use cc_notice::app_services::mascot_event_service::{
    MascotEventPublishOutcome, MascotEventService, MascotTarget,
};
use cc_notice::app_services::output_executor::DesktopNoticeOutputRequest;
use cc_notice::core::desktop_notice::{
    DesktopMascotState, DesktopNoticeColorMode, DesktopNoticeRestoreBehavior,
    DesktopNoticeRuleEffect,
};
use cc_notice::core::mascot_event::{MascotInterruptPolicy, MascotPhase};

#[test]
fn normalizes_internal_events_with_stable_identity_and_priority() {
    let request = relay_request("2026-11-12T06:00:00Z");

    let first = MascotEventService::intent_from_relay(&request, "tool.executing");
    let second = MascotEventService::intent_from_relay(&request, "tool.executing");

    assert_eq!(first.event_id, second.event_id);
    assert_eq!(MascotPhase::Tool, first.phase);
    assert_eq!(60, first.priority);
    assert_eq!(
        MascotInterruptPolicy::ReplaceLowerPriority,
        first.interrupt_policy
    );
}

#[test]
fn converts_desktop_notice_mascot_request_without_renderer_details() {
    let request = DesktopNoticeOutputRequest {
        rule_id: "rule-1".to_string(),
        target_id: "mascot-1".to_string(),
        effect: DesktopNoticeRuleEffect::Solid,
        color_mode: DesktopNoticeColorMode::Solid,
        colors: Vec::new(),
        duration_ms: 3_000,
        animation_period_ms: None,
        breathing_period_ms: None,
        opacity_percent: None,
        brightness_percent: None,
        restore_behavior: DesktopNoticeRestoreBehavior::Hide,
        edge: None,
        mascot_state: Some(DesktopMascotState::WaitingInput),
        mascot_action_id: Some("waiting.prompt".to_string()),
        mascot_play_mode: None,
        mascot_playback_window_ms: None,
        mascot_bubble_text: Some("需要确认".to_string()),
    };

    let intent = MascotEventService::intent_from_desktop_notice(&request, "2026-11-12T06:00:00Z");

    assert_eq!(MascotPhase::Waiting, intent.phase);
    assert_eq!(90, intent.priority);
    assert_eq!(Some(3_000), intent.duration_ms);
    assert_eq!(
        Some("需要确认"),
        intent.bubble.as_ref().map(|bubble| bubble.text.as_str())
    );
}

#[test]
fn rejects_duplicate_and_stale_events() {
    let mut service = MascotEventService::default();
    let current = MascotEventService::intent_from_relay(
        &relay_request("2026-11-12T06:00:00Z"),
        "agent.working",
    );
    assert_eq!(
        MascotEventPublishOutcome::Accepted,
        service.publish(current.clone(), "2026-11-12T06:00:01Z")
    );
    assert_eq!(
        MascotEventPublishOutcome::Duplicate,
        service.publish(current, "2026-11-12T06:00:02Z")
    );

    let stale = MascotEventService::intent_from_relay(
        &relay_request("2026-11-12T05:00:00Z"),
        "agent.completed",
    );
    assert_eq!(
        MascotEventPublishOutcome::Stale,
        service.publish(stale, "2026-11-12T06:00:00Z")
    );
}

#[test]
fn lower_priority_events_do_not_replace_active_higher_priority_intent() {
    let mut service = MascotEventService::default();
    let failed = MascotEventService::intent_from_relay(
        &relay_request("2026-11-12T06:00:00Z"),
        "agent.failed",
    );
    let working = MascotEventService::intent_from_relay(
        &relay_request("2026-11-12T06:00:01Z"),
        "agent.working",
    );

    assert_eq!(
        MascotEventPublishOutcome::Accepted,
        service.publish(failed.clone(), "2026-11-12T06:00:00Z")
    );
    assert_eq!(
        MascotEventPublishOutcome::LowerPriorityIgnored,
        service.publish(working, "2026-11-12T06:00:01Z")
    );
    assert_eq!(
        Some(failed.event_id),
        service.current().map(|intent| intent.event_id)
    );
}

#[test]
fn temporary_reaction_restores_still_valid_previous_intent() {
    let mut service = MascotEventService::default();
    let working = MascotEventService::intent_from_relay(
        &relay_request("2026-11-12T06:00:00Z"),
        "agent.working",
    );
    service.publish(working.clone(), "2026-11-12T06:00:00Z");
    let reaction = service.temporary_reaction(
        "interaction-1",
        MascotPhase::Helper,
        80,
        1_000,
        "2026-11-12T06:00:01Z",
    );
    service.publish(reaction.clone(), "2026-11-12T06:00:01Z");

    let restored = service.complete(&reaction.event_id, "2026-11-12T06:00:02Z");

    assert_eq!(
        Some(working.event_id),
        restored.map(|intent| intent.event_id)
    );
}

#[test]
fn disconnected_target_observes_idle_without_changing_other_subscribers() {
    let mut service = MascotEventService::default();
    service.connect(MascotTarget::DesktopNotice);
    service.connect(MascotTarget::DesktopPet);
    let intent = MascotEventService::intent_from_relay(
        &relay_request("2026-11-12T06:00:00Z"),
        "agent.working",
    );
    service.publish(intent, "2026-11-12T06:00:00Z");
    service.disconnect(MascotTarget::DesktopPet);

    assert_eq!(
        MascotPhase::Idle,
        service.snapshot(MascotTarget::DesktopPet).phase
    );
    assert_eq!(
        MascotPhase::Tool,
        service.snapshot(MascotTarget::DesktopNotice).phase
    );
}

fn relay_request(occurred_at: &str) -> SubmitRelayEventRequest {
    SubmitRelayEventRequest {
        source: "claude-code".to_string(),
        event: "PreToolUse".to_string(),
        payload: r#"{"session_id":"session-1"}"#.to_string(),
        raw_payload: None,
        occurred_at: occurred_at.to_string(),
    }
}

#[test]
fn normal_action_expires_without_leaving_stale_current() {
    let mut s = MascotEventService::default();
    let now = "2026-12-18T02:00:00Z";
    let action = MascotEventService::intent_from_relay(&relay_request(now), "agent.completed");
    s.publish(action, now);
    s.advance("2026-12-18T02:00:11Z");
    assert!(s.current().is_none());
}

#[test]
fn direct_action_replaces_deadline_and_pushes_only_effective_changes() {
    use cc_notice::core::mascot_event::{PetAction, PetExpression, PetReaction};
    let mut s = MascotEventService::default();
    let now = "2026-12-18T02:00:00Z";
    let mut changes = s.subscribe_actions();
    let reaction = PetReaction {
        presentation: Default::default(),
        bubble_text: Some("🐾".repeat(50)),
        action: PetAction::Wave,
        expression: PetExpression::Love,
    };
    let first = MascotEventService::action_request("a", "reminder", reaction.clone(), 500, 30, now);
    s.play_action(first.clone(), now);
    assert!(changes.has_changed().unwrap());
    changes.borrow_and_update();
    assert_eq!(
        s.play_action(first, now),
        MascotEventPublishOutcome::Duplicate
    );
    assert!(!changes.has_changed().unwrap());
    let second = MascotEventService::action_request("b", "reminder", reaction, 3000, 70, now);
    s.play_action(second, now);
    s.advance("2026-12-18T02:00:01Z");
    assert_eq!(s.current().unwrap().event_id, "b");
    assert_eq!(
        s.current().unwrap().bubble.unwrap().text.chars().count(),
        32
    );
    assert_eq!(
        s.next_timeout("2026-12-18T02:00:01Z").unwrap().as_millis(),
        2000
    );
    changes.borrow_and_update();
    s.advance("2026-12-18T02:00:03Z");
    assert!(changes.has_changed().unwrap());
    assert!(s.next_timeout(now).is_none());
}
#[test]
fn preview_restores_latest_action_and_resolves_auto_before_delivery() {
    use cc_notice::core::mascot_event::{PetAction, PetExpression, PetReaction};
    let mut s = MascotEventService::default();
    let now = "2026-12-18T02:00:00Z";
    let mut changes = s.subscribe_actions();
    s.start_test_session(MascotPhase::Tool, None, 1000, now);
    changes.borrow_and_update();
    let mut a = MascotEventService::intent_from_relay(&relay_request(now), "agent.completed");
    a.pet_reaction = Some(PetReaction {
        presentation: Default::default(),
        action: PetAction::Auto,
        expression: PetExpression::Auto,
        bubble_text: None,
    });
    s.play_action(a, now);
    assert!(!changes.has_changed().unwrap());
    s.advance("2026-12-18T02:00:01Z");
    assert!(changes.has_changed().unwrap());
    assert_eq!(
        s.current().unwrap().pet_reaction.unwrap().action,
        PetAction::Cheer
    );
}

#[test]
fn worker_emits_end_without_a_snapshot_reader() {
    use std::sync::{Arc, Mutex};
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_time()
        .build()
        .unwrap();
    runtime.block_on(async {
        let service = Arc::new(Mutex::new(MascotEventService::default()));
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
        service.lock().unwrap().connect(MascotTarget::DesktopPet);
        let task = tokio::spawn(MascotEventService::dispatch_actions(
            service.clone(),
            move |snap| {
                tx.send(snap).unwrap();
            },
        ));
        let now = cc_notice::infrastructure::time_utils::current_local_rfc3339_timestamp();
        service
            .lock()
            .unwrap()
            .start_test_session(MascotPhase::Helper, None, 100, &now);
        let first = tokio::time::timeout(std::time::Duration::from_secs(2), rx.recv())
            .await
            .unwrap()
            .unwrap();
        assert_eq!(first.phase, MascotPhase::Helper);
        let end = tokio::time::timeout(std::time::Duration::from_secs(2), rx.recv())
            .await
            .unwrap()
            .unwrap();
        assert!(end.intent.is_none());
        assert!(end.revision > first.revision);
        task.abort();
    });
}

#[test]
fn closing_diagnostics_keeps_formal_pet_subscribed() {
    let mut s = MascotEventService::default();
    s.connect_window(MascotTarget::DesktopPet, "desktop-pet");
    s.connect_window(MascotTarget::DesktopPet, "desktop-pet-protocol-test");
    s.disconnect_window(MascotTarget::DesktopPet, "desktop-pet-protocol-test");
    assert!(s.snapshot(MascotTarget::DesktopPet).connected);
    let preview = s.start_test_session(MascotPhase::Done, None, 3000, "2026-12-18T02:00:00Z");
    assert_eq!(
        preview.pet_reaction.unwrap().action,
        cc_notice::core::mascot_event::PetAction::Cheer
    );
}

#[test]
fn repeated_interactions_restore_only_the_live_action() {
    let now = "2026-12-18T02:00:00Z";
    let mut s = MascotEventService::default();
    let live = MascotEventService::intent_from_relay(&relay_request(now), "agent.completed");
    s.publish(live.clone(), now);
    for n in 0..100 {
        let i = s.temporary_reaction(&format!("click-{n}"), MascotPhase::Helper, 80, 60000, now);
        s.publish(i, now);
    }
    assert_eq!(s.complete("click-99", now), Some(live));
    let i = s.temporary_reaction("click-end", MascotPhase::Helper, 80, 60000, now);
    s.publish(i, now);
    assert!(s.complete("click-end", "2026-12-18T02:00:11Z").is_none());
}
#[test]
fn long_actions_never_replay_after_replacement() {
    let now = "2026-12-18T02:00:00Z";
    let mut s = MascotEventService::default();
    for n in 0..100 {
        let mut a = MascotEventService::intent_from_relay(&relay_request(now), "agent.completed");
        a.event_id = format!("a-{n}");
        a.duration_ms = Some(60000);
        assert_eq!(s.play_action(a, now), MascotEventPublishOutcome::Accepted);
    }
    assert_eq!(s.current().unwrap().event_id, "a-99");
    let i = s.temporary_reaction("touch", MascotPhase::Helper, 80, 60000, now);
    s.publish(i, now);
    let high = MascotEventService::intent_from_relay(&relay_request(now), "agent.failed");
    s.publish(high.clone(), now);
    assert!(s.complete(&high.event_id, now).is_none());
}
#[test]
fn replacing_preview_never_restores_old_preview() {
    let now = "2026-12-18T02:00:00Z";
    let mut s = MascotEventService::default();
    s.start_test_session(MascotPhase::Done, None, 30000, now);
    s.start_test_session(MascotPhase::Failed, None, 5000, now);
    assert!(s.stop_test_session(now).is_none());
}

#[test]
fn mascot_event_preserves_choice_and_internal_event_without_leaking_hidden_text() {
    use cc_notice::core::mascot_event::PetReaction;
    use serde_json::{from_value, json, to_value};
    let now = "2026-12-18T02:00:00Z";
    for rule in [
        json!({"action":"auto","expression":"auto"}),
        json!({"action":"auto","expression":"auto","mode":"intent","intent":"help","level":"warm","play":"once","showText":false,"messageStyle":"strip","bubbleText":"保留"}),
        json!({"action":"cheer","expression":"smile","messageStyle":"symbol","bubbleText":"保留"}),
    ] {
        let reaction: PetReaction = from_value(rule.clone()).unwrap();
        assert_eq!(to_value(&reaction).unwrap(), rule);
        let mut intent =
            MascotEventService::intent_from_relay(&relay_request(now), "agent.completed");
        intent.pet_reaction = Some(reaction);
        let mut service = MascotEventService::default();
        service.play_action(intent, now);
        let delivered = to_value(service.current().unwrap()).unwrap();
        assert_eq!(delivered["internalEvent"], "agent.completed");
        assert_eq!(
            delivered["petReaction"]["mode"],
            if rule["mode"] == "intent" {
                json!("intent")
            } else if rule["action"] == "auto" {
                json!("smart")
            } else {
                json!(null)
            }
        );
        assert!(delivered["bubble"].is_null());
        assert!(delivered["petReaction"]["bubbleText"].is_null());
    }
}
