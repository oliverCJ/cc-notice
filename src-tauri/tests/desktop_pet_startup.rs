use cc_notice::app_services::desktop_pet_input::activity::Activity;
use cc_notice::app_services::desktop_pet_startup::{read_preference, write_preference};

#[test]
fn startup_is_off_by_default_and_survives_reopening() {
    let dir = std::env::temp_dir().join(format!("pet-pref-{}", uuid::Uuid::new_v4()));
    assert!(!read_preference(&dir));
    write_preference(&dir, true).unwrap();
    assert!(read_preference(&dir));
    write_preference(&dir, false).unwrap();
    assert!(!read_preference(&dir));
    std::fs::remove_file(dir.join("desktop-pet-startup.json")).unwrap();
    std::fs::remove_dir(dir).unwrap();
}

#[test]
fn stationary_clicks_and_movement_are_not_typing() {
    let mut state = Activity::default();
    let mut sample = |x, buttons, time| state.sample((x, 20), buttons, time);
    assert_eq!(sample(30, 0, 1), (true, 0, false));
    assert_eq!(sample(-600, 0, 2), (true, 0, false));
    assert_eq!(sample(-600, 1, 3), (false, 1, false));
    assert_eq!(sample(-600, 1, 3), (false, 0, false));
    assert_eq!(sample(-600, 0, 4), (false, 0, false));
    assert_eq!(sample(-600, 0, 5), (false, 0, true));
    assert_eq!(sample(-600, 0, 5), (false, 0, false));
}

#[test]
fn scroll_is_bounded_reversible_and_drained_once() {
    use cc_notice::app_services::desktop_pet_input::activity::ScrollFrame;
    let mut s = ScrollFrame::default();
    s.push(0., 0., false);
    assert_eq!(s.take(), None);
    s.push(0., 12., false);
    assert_eq!(s.take(), Some((0., 1., false)));
    s.push(0.25, 0., true);
    s.push(-0.5, 0., true);
    assert_eq!(s.take(), Some((-0.5, 0., true)));
    assert_eq!(s.take(), None);
}

#[test]
fn region_samples_preserve_holds_and_release_only_changed_zones() {
    use cc_notice::app_services::desktop_pet_input::activity::RegionFrame;
    let mut state = RegionFrame::default();
    assert_eq!(state.sample([0; 23]), None);
    let mut zones = [0; 23];
    zones[0] = 1;
    assert_eq!(state.sample(zones), Some((1, 1)));
    assert_eq!(state.sample(zones), None);
    zones[0] = 2;
    assert_eq!(state.sample(zones), Some((1, 1)));
    zones[0] = 1;
    assert_eq!(state.sample(zones), None);
    zones[22] = 1;
    assert_eq!(state.sample(zones), Some((1 | (1 << 22), 1 << 22)));
    zones[0] = 0;
    assert_eq!(state.sample(zones), Some((1 << 22, 0)));
    assert_eq!(state.sample([0; 23]), Some((0, 0)));
}

#[cfg(windows)]
#[test]
fn windows_backend_exposes_regions_and_stays_quiet_after_stop() {
    let mut input = cc_notice::app_services::desktop_pet_input::platform_backend();
    assert!(input.supports_regions());
    input.set_keyboard_regions(true);
    input.start(false, true).unwrap();
    input.stop().unwrap();
    assert!(input.drain_signals().is_empty());
}

#[test]
fn windows_wheel_converts_ticks_and_high_resolution_swipes() {
    let mut frame = cc_notice::app_services::desktop_pet_input::activity::ScrollFrame::default();
    frame.windows_delta(false, 120);
    assert_eq!(frame.take(), Some((0., -1., false)));
    frame.windows_delta(true, -30);
    assert_eq!(frame.take(), Some((-0.25, 0., true)));
}
