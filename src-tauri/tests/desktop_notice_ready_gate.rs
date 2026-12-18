use cc_notice::app_services::desktop_notice_service::DesktopNoticeReadyGate;

#[test]
fn cold_effect_does_not_arm_end_behavior_before_renderer_ready() {
    let gate = DesktopNoticeReadyGate::default();

    assert_eq!(None, gate.arm("edge-1", 3_000_u32));
    assert!(!gate.is_ready("edge-1"));
}

#[test]
fn renderer_ready_arms_pending_effect_with_full_duration() {
    let gate = DesktopNoticeReadyGate::default();
    gate.arm("edge-1", 3_000_u32);

    assert_eq!(Some(3_000), gate.mark_ready("edge-1"));
    assert!(gate.is_ready("edge-1"));
}

#[test]
fn ready_before_pending_insertion_does_not_lose_effect() {
    let gate = DesktopNoticeReadyGate::default();
    assert_eq!(None, gate.mark_ready("edge-1"));

    assert_eq!(Some(4_000), gate.arm("edge-1", 4_000_u32));
}

#[test]
fn latest_cold_effect_replaces_older_pending_behavior() {
    let gate = DesktopNoticeReadyGate::default();
    gate.arm("edge-1", 1_000_u32);
    gate.arm("edge-1", 5_000_u32);

    assert_eq!(Some(5_000), gate.mark_ready("edge-1"));
}

#[test]
fn destroy_clears_ready_and_pending_while_hide_preserves_ready() {
    let gate = DesktopNoticeReadyGate::default();
    gate.mark_ready("edge-1");
    gate.mark_hidden("edge-1");
    assert!(gate.is_ready("edge-1"));

    gate.arm("edge-2", 2_000_u32);
    gate.mark_destroyed("edge-1");
    gate.mark_destroyed("edge-2");

    assert!(!gate.is_ready("edge-1"));
    assert_eq!(None, gate.mark_ready("edge-2"));
}
