use super::mascot_event::{
    is_mascot_intent_expired, mascot_phase_from_legacy_state, MascotIntent, MascotInterruptPolicy,
    MascotPhase,
};

#[test]
fn maps_legacy_desktop_mascot_states_to_shared_phases() {
    assert_eq!(
        mascot_phase_from_legacy_state("task-received"),
        MascotPhase::Queued
    );
    assert_eq!(mascot_phase_from_legacy_state("working"), MascotPhase::Tool);
    assert_eq!(
        mascot_phase_from_legacy_state("waiting-input"),
        MascotPhase::Waiting
    );
    assert_eq!(mascot_phase_from_legacy_state("success"), MascotPhase::Done);
    assert_eq!(mascot_phase_from_legacy_state("error"), MascotPhase::Failed);
    assert_eq!(mascot_phase_from_legacy_state("idle"), MascotPhase::Idle);
}

#[test]
fn expires_intent_at_its_expiration_timestamp() {
    let intent = MascotIntent {
        internal_event: None,
        pet_reaction: None,
        event_id: "event-123".to_string(),
        phase: MascotPhase::Thinking,
        priority: 40,
        duration_ms: Some(2_000),
        interrupt_policy: MascotInterruptPolicy::Interruptible,
        source: "relay".to_string(),
        created_at: "2026-11-10T09:00:00.000Z".to_string(),
        expires_at: Some("2026-11-10T09:00:02.000Z".to_string()),
        bubble: None,
    };

    assert!(!is_mascot_intent_expired(
        &intent,
        "2026-11-10T09:00:01.999Z"
    ));
    assert!(is_mascot_intent_expired(
        &intent,
        "2026-11-10T09:00:02.000Z"
    ));
}

#[test]
fn intent_without_expiry_remains_active() {
    let intent = MascotIntent {
        internal_event: None,
        pet_reaction: None,
        event_id: "event-456".to_string(),
        phase: MascotPhase::Idle,
        priority: 0,
        duration_ms: None,
        interrupt_policy: MascotInterruptPolicy::ReplaceLowerPriority,
        source: "system".to_string(),
        created_at: "2026-11-10T09:00:00.000Z".to_string(),
        expires_at: None,
        bubble: None,
    };

    assert!(!is_mascot_intent_expired(
        &intent,
        "2099-01-01T00:00:00.000Z"
    ));
}
