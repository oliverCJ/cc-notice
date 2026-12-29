#![cfg(target_os = "macos")]

use cc_notice::app_services::desktop_pet_input::macos::{
    classify_macos_event_type, permission_status_from_preflight, should_retry_event_tap,
    MacosInputEventKind,
};
use cc_notice::core::desktop_pet_input::DesktopPetInputPermissionStatus;

#[test]
fn classifies_only_pointer_keyboard_and_tap_disabled_events() {
    assert_eq!(
        MacosInputEventKind::ModifierActivity,
        classify_macos_event_type(12)
    );
    assert_eq!(MacosInputEventKind::Pointer, classify_macos_event_type(5));
    assert_eq!(MacosInputEventKind::Pointer, classify_macos_event_type(6));
    assert_eq!(
        MacosInputEventKind::KeyboardActivity,
        classify_macos_event_type(10)
    );
    assert_eq!(
        MacosInputEventKind::KeyboardRelease,
        classify_macos_event_type(11)
    );
    assert_eq!(
        MacosInputEventKind::TapDisabled,
        classify_macos_event_type(0xFFFF_FFFE)
    );
    assert_eq!(MacosInputEventKind::Scroll, classify_macos_event_type(22));
}

#[test]
fn maps_permission_preflight_without_requesting_access() {
    assert_eq!(
        DesktopPetInputPermissionStatus::Authorized,
        permission_status_from_preflight(true)
    );
    assert_eq!(
        DesktopPetInputPermissionStatus::Denied,
        permission_status_from_preflight(false)
    );
}

#[test]
fn event_tap_recovery_is_bounded() {
    assert!(should_retry_event_tap(1));
    assert!(should_retry_event_tap(3));
    assert!(!should_retry_event_tap(4));
}

#[test]
fn clicks_have_distinct_sides_and_ignore_button_release() {
    assert_eq!(classify_macos_event_type(1), MacosInputEventKind::LeftClick);
    assert_eq!(
        classify_macos_event_type(3),
        MacosInputEventKind::RightClick
    );
    for code in [2, 4] {
        assert_eq!(classify_macos_event_type(code), MacosInputEventKind::Ignore);
    }
}

#[test]
fn gaze_uses_eye_origin_across_retina_negative_and_stacked_displays() {
    use cc_notice::app_services::desktop_pet_input::macos::gaze_direction;
    let eyes = (420.0, 380.0);
    assert_eq!(gaze_direction(eyes, eyes), (0., 0.));
    assert!(gaze_direction(eyes, (-820., 380.)).0 < -0.8);
    assert!(gaze_direction(eyes, (2280., 380.)).0 > 0.8);
    assert!(gaze_direction(eyes, (420., -300.)).1 < -0.7);
    assert!(gaze_direction(eyes, (420., 1180.)).1 > 0.7);
    assert!(gaze_direction((-1000., 380.), (-820., 380.)).0 > 0.0);
}

#[test]
fn coarse_regions_keep_same_side_and_opposite_side_independent() {
    use cc_notice::app_services::desktop_pet_input::macos::KeyboardRegions;
    let mut z = KeyboardRegions::default();
    z.change(0, true);
    z.change(12, true); // A、Q 属于同一片
    assert_eq!(z.take_frame(), (1, 1));
    z.change(0, false);
    assert_eq!(z.take_frame(), (1, 0));
    z.change(3, true);
    z.change(37, true);
    assert_eq!(z.take_frame(), (11, 10));
    z.change(37, false);
    assert_eq!(z.take_frame(), (3, 0));
    z.change(3, false);
    assert_eq!(z.take_frame(), (1, 0));
    z.change(12, false);
    z.change(12, false);
    assert_eq!(z.take_frame(), (0, 0));
    z.change(38, true);
    z.change(38, false);
    assert_eq!(z.take_frame(), (0, 4));
    for (position, expected) in [
        (5, 2),
        (4, 4),
        (11, 1 << 9),
        (45, 1 << 10),
        (22, 1 << 5),
        (26, 1 << 6),
    ] {
        z.change(position, true);
        assert_eq!(z.take_frame().0, expected);
        z.change(position, false);
    }
}
#[test]
fn both_sides_of_each_modifier_release_independently() {
    use cc_notice::app_services::desktop_pet_input::macos::KeyboardRegions;
    for (left, right, bit) in [(56, 60, 15), (59, 62, 17), (58, 61, 19), (55, 54, 21)] {
        let mut z = KeyboardRegions::default();
        z.change(left, true);
        z.change(right, true);
        assert_eq!(z.take_frame(), (3 << bit, 3 << bit));
        z.change(left, false);
        assert_eq!(z.take_frame(), (2 << bit, 0));
        z.change(right, false);
        assert_eq!(z.take_frame(), (0, 0));
    }
}

#[test]
fn pairs_function_rows_and_separates_keypad_and_modifiers() {
    use cc_notice::app_services::desktop_pet_input::macos::KeyboardRegions;
    let mut z = KeyboardRegions::default();
    for (position, index) in [
        (122, 4),
        (18, 4),
        (111, 7),
        (83, 12),
        (89, 13),
        (75, 14),
        (56, 15),
        (60, 16),
        (59, 17),
        (62, 18),
        (58, 19),
        (61, 20),
    ] {
        z.change(position, true);
        assert_eq!(z.take_frame().0 as u32, 1u32 << index);
        z.change(position, false);
        assert_eq!(z.take_frame().0, 0);
    }
}

#[test]
fn repeated_fn_flag_does_not_leave_the_outer_paw_held_after_release() {
    use cc_notice::app_services::desktop_pet_input::macos::KeyboardRegions;
    let mut zones = KeyboardRegions::default();
    // Fn 与底排共享区；重复的 flagsChanged 不能算作第二次按下。
    zones.change(63, true);
    zones.change(63, true);
    zones.take_frame();
    zones.change(63, false);
    assert_eq!(zones.take_frame(), (0, 0));
    zones.change(6, true);
    zones.change(63, true);
    zones.change(63, false);
    assert_eq!(zones.take_frame(), (1 << 8, 1 << 8));
    zones.change(6, false);
    assert_eq!(zones.take_frame(), (0, 0));
}
