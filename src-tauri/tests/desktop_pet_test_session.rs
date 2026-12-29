use cc_notice::app_services::mascot_event_service::{
    DesktopPetTestMode, MascotEventPublishOutcome, MascotEventService,
};
use cc_notice::core::mascot_event::{MascotIntent, MascotInterruptPolicy, MascotPhase};

#[test]
fn starts_test_phase_with_bubble_without_entering_relay_outputs() {
    let mut service = MascotEventService::default();

    let intent = service.start_test_session(
        MascotPhase::Thinking,
        Some("测试气泡".to_string()),
        10_000,
        "2026-11-16T04:00:00Z",
    );

    assert_eq!("settings-test", intent.source);
    assert_eq!(MascotPhase::Thinking, service.current().unwrap().phase);
    assert_eq!(
        Some("测试气泡"),
        intent.bubble.as_ref().map(|bubble| bubble.text.as_str())
    );
    assert_eq!(
        DesktopPetTestMode::Test,
        service.test_session_status("2026-11-16T04:00:01Z").mode
    );
}

#[test]
fn formal_intent_during_test_updates_live_recovery_without_replacing_test_display() {
    let mut service = MascotEventService::default();
    service.publish(
        live_intent("live-1", MascotPhase::Tool, 60, None),
        "2026-11-16T04:00:00Z",
    );
    service.start_test_session(MascotPhase::Thinking, None, 10_000, "2026-11-16T04:00:01Z");

    let outcome = service.publish(
        live_intent("live-2", MascotPhase::Waiting, 90, None),
        "2026-11-16T04:00:02Z",
    );

    assert_eq!(MascotEventPublishOutcome::Accepted, outcome);
    assert_eq!(MascotPhase::Thinking, service.current().unwrap().phase);
    assert_eq!(
        Some("live-2"),
        service
            .test_session_status("2026-11-16T04:00:02Z")
            .latest_live_event_id
            .as_deref()
    );
}

#[test]
fn temporary_test_reaction_returns_to_test_phase_before_session_ends() {
    let mut service = MascotEventService::default();
    let test =
        service.start_test_session(MascotPhase::Thinking, None, 10_000, "2026-11-16T04:00:00Z");

    service.trigger_test_reaction(MascotPhase::Helper, 1_000, "2026-11-16T04:00:01Z");
    assert_eq!(MascotPhase::Helper, service.current().unwrap().phase);

    service.advance("2026-11-16T04:00:02Z");
    assert_eq!(MascotPhase::Thinking, service.current().unwrap().phase);
    assert_eq!(test.event_id, service.current().unwrap().event_id);
}

#[test]
fn explicit_stop_restores_latest_valid_live_intent() {
    let mut service = MascotEventService::default();
    service.publish(
        live_intent("live-1", MascotPhase::Tool, 60, None),
        "2026-11-16T04:00:00Z",
    );
    service.start_test_session(MascotPhase::Failed, None, 10_000, "2026-11-16T04:00:01Z");
    service.publish(
        live_intent("live-2", MascotPhase::Waiting, 90, None),
        "2026-11-16T04:00:02Z",
    );

    let restored = service.stop_test_session("2026-11-16T04:00:03Z").unwrap();

    assert_eq!("live-2", restored.event_id);
    assert_eq!(
        DesktopPetTestMode::Live,
        service.test_session_status("2026-11-16T04:00:03Z").mode
    );
}

#[test]
fn stopping_without_a_test_session_keeps_the_live_intent() {
    let mut service = MascotEventService::default();
    service.publish(
        live_intent("live-1", MascotPhase::Tool, 60, None),
        "2026-11-16T04:00:00Z",
    );

    let current = service.stop_test_session("2026-11-16T04:00:01Z").unwrap();

    assert_eq!("live-1", current.event_id);
    assert_eq!("live-1", service.current().unwrap().event_id);
}

#[test]
fn timeout_restores_valid_live_intent_or_idle_when_it_expired() {
    let mut service = MascotEventService::default();
    service.publish(
        live_intent(
            "short-live",
            MascotPhase::Done,
            70,
            Some("2026-11-16T04:00:04Z"),
        ),
        "2026-11-16T04:00:00Z",
    );
    service.start_test_session(MascotPhase::Thinking, None, 3_000, "2026-11-16T04:00:01Z");

    service.advance("2026-11-16T04:00:04Z");

    assert!(service.current().is_none());
    let status = service.test_session_status("2026-11-16T04:00:04Z");
    assert_eq!(DesktopPetTestMode::Live, status.mode);
    assert_eq!(MascotPhase::Idle, status.phase);
}

fn live_intent(
    event_id: &str,
    phase: MascotPhase,
    priority: i32,
    expires_at: Option<&str>,
) -> MascotIntent {
    MascotIntent {
        internal_event: None,
        pet_reaction: None,
        event_id: event_id.to_string(),
        phase,
        priority,
        duration_ms: None,
        interrupt_policy: MascotInterruptPolicy::ReplaceLowerPriority,
        source: "relay".to_string(),
        created_at: "2026-11-16T04:00:00Z".to_string(),
        expires_at: expires_at.map(str::to_string),
        bubble: None,
    }
}
