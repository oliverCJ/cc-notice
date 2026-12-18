use std::sync::{Arc, Mutex};

use cc_notice::app_services::desktop_pet_input_service::{
    DesktopPetInputBackend, DesktopPetInputService,
};
use cc_notice::core::desktop_pet_input::{
    DesktopPetInputPermissionStatus, DesktopPetInputSettings,
    CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION,
};

#[derive(Clone)]
struct FakeBackend {
    status: DesktopPetInputPermissionStatus,
    counts: Arc<Mutex<(u32, u32)>>,
}

impl DesktopPetInputBackend for FakeBackend {
    fn permission_status(&self) -> DesktopPetInputPermissionStatus {
        self.status
    }

    fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        Ok(self.status)
    }

    fn start(&mut self, _mouse_enabled: bool, _keyboard_enabled: bool) -> Result<(), String> {
        self.counts.lock().unwrap().0 += 1;
        Ok(())
    }

    fn stop(&mut self) -> Result<(), String> {
        self.counts.lock().unwrap().1 += 1;
        Ok(())
    }
}

fn consented_settings() -> DesktopPetInputSettings {
    DesktopPetInputSettings {
        enabled: true,
        mouse_gaze_enabled: true,
        keyboard_activity_enabled: true,
        keyboard_regions_enabled: false,
        consent_version: Some(CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION.to_string()),
    }
}

#[test]
fn disabled_or_denied_input_does_not_start_backend() {
    let counts = Arc::new(Mutex::new((0, 0)));
    let mut disabled = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: counts.clone(),
    });
    assert_eq!(
        DesktopPetInputPermissionStatus::Disabled,
        disabled.start().unwrap()
    );

    let mut denied = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Denied,
        counts: counts.clone(),
    });
    denied.set_settings(consented_settings()).unwrap();
    assert_eq!(
        DesktopPetInputPermissionStatus::Denied,
        denied.start().unwrap()
    );
    assert_eq!(0, counts.lock().unwrap().0);
}

#[test]
fn authorized_backend_starts_once_and_stop_clears_transient_state() {
    let counts = Arc::new(Mutex::new((0, 0)));
    let mut service = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: counts.clone(),
    });
    service.set_settings(consented_settings()).unwrap();

    service.start().unwrap();
    service.start().unwrap();
    service.record_pointer(0.5, -0.5, Some("main".to_string()), 1_000);
    service.record_keyboard_activity(3, 1_000);
    assert_eq!(1, counts.lock().unwrap().0);
    assert!(service.snapshot().pointer_target.is_some());
    assert!(service.snapshot().keyboard_intensity > 0.0);

    service.stop().unwrap();
    service.stop().unwrap();
    assert_eq!(1, counts.lock().unwrap().1);
    assert!(service.snapshot().pointer_target.is_none());
    assert_eq!(0.0, service.snapshot().keyboard_intensity);
}

#[test]
fn resume_configured_starts_consented_features_without_requesting_permission() {
    #[derive(Clone)]
    struct ResumeBackend {
        counts: Arc<Mutex<(u32, u32)>>,
    }

    impl DesktopPetInputBackend for ResumeBackend {
        fn permission_status(&self) -> DesktopPetInputPermissionStatus {
            DesktopPetInputPermissionStatus::Authorized
        }

        fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
            self.counts.lock().unwrap().1 += 1;
            Ok(DesktopPetInputPermissionStatus::Authorized)
        }

        fn start(&mut self, _mouse_enabled: bool, _keyboard_enabled: bool) -> Result<(), String> {
            self.counts.lock().unwrap().0 += 1;
            Ok(())
        }

        fn stop(&mut self) -> Result<(), String> {
            Ok(())
        }
    }

    let counts = Arc::new(Mutex::new((0, 0)));
    let mut service = DesktopPetInputService::new(ResumeBackend {
        counts: counts.clone(),
    });
    service.set_settings(consented_settings()).unwrap();

    assert_eq!(
        DesktopPetInputPermissionStatus::Authorized,
        service.resume_configured().unwrap()
    );
    assert_eq!((1, 0), *counts.lock().unwrap());
    assert!(service.snapshot().running);
}

#[test]
fn changing_active_feature_set_restarts_backend_once_and_disabling_last_stops() {
    let counts = Arc::new(Mutex::new((0, 0)));
    let mut service = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: counts.clone(),
    });
    let mut mouse_only = consented_settings();
    mouse_only.keyboard_activity_enabled = false;
    service.set_settings(mouse_only.clone()).unwrap();
    service.start().unwrap();

    let mut both = mouse_only;
    both.keyboard_activity_enabled = true;
    service.set_settings(both).unwrap();
    assert_eq!((2, 1), *counts.lock().unwrap());

    let mut disabled = service.snapshot().settings;
    disabled.set_features(false, false);
    service.set_settings(disabled).unwrap();
    assert_eq!((2, 2), *counts.lock().unwrap());
    assert!(!service.snapshot().running);
}

#[test]
fn persistence_failure_keeps_runtime_settings_consistent_and_reports_diagnostic() {
    let root = std::env::temp_dir().join(format!(
        "cc-notice-desktop-pet-input-unwritable-{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let blocker = root.join("blocker");
    std::fs::write(&blocker, "not a directory").unwrap();
    let mut service = DesktopPetInputService::from_settings_path(
        FakeBackend {
            status: DesktopPetInputPermissionStatus::Authorized,
            counts: Arc::new(Mutex::new((0, 0))),
        },
        blocker.join("desktop-pet-input.json"),
    )
    .unwrap();

    service
        .set_settings(consented_settings())
        .expect("runtime settings should update");

    assert!(service.snapshot().settings.enabled);
    assert_eq!(
        Some("SETTINGS_PERSIST_FAILED"),
        service.snapshot().last_error_code.as_deref()
    );
}

#[test]
fn normalized_events_are_coalesced_to_bounded_rates() {
    let mut service = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: Arc::new(Mutex::new((0, 0))),
    });
    service.set_settings(consented_settings()).unwrap();
    service.start().unwrap();
    service.record_pointer(-0.5, 0.0, Some("main".to_string()), 1);
    service.record_pointer(0.75, 0.25, Some("main".to_string()), 2);
    service.record_keyboard_activity(2, 2);

    assert!(service.drain_normalized_events(20).is_empty());
    let first = service.drain_normalized_events(34);
    assert_eq!(1, first.len());
    assert!(serde_json::to_string(&first[0]).unwrap().contains("0.75"));

    let second = service.drain_normalized_events(100);
    assert_eq!(1, second.len());
    assert!(serde_json::to_string(&second[0])
        .unwrap()
        .contains("keyboard-activity"));
    assert!(service.drain_normalized_events(110).is_empty());
}

#[test]
fn disabling_subfeatures_discards_their_transient_events() {
    let mut service = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: Arc::new(Mutex::new((0, 0))),
    });
    let mut settings = consented_settings();
    settings.mouse_gaze_enabled = false;
    settings.keyboard_activity_enabled = false;
    service.set_settings(settings).unwrap();
    service.start().unwrap();

    service.record_pointer(0.5, 0.5, None, 1_000);
    service.record_keyboard_activity(5, 1_000);

    assert!(service.snapshot().pointer_target.is_none());
    assert_eq!(0.0, service.snapshot().keyboard_intensity);
}

#[test]
fn hidden_pet_retains_preferences_but_never_keeps_activity() {
    let counts = Arc::new(Mutex::new((0, 0)));
    let mut service = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: counts.clone(),
    });
    service.set_settings(consented_settings()).unwrap();
    service.set_pet_visible(false).unwrap();
    service.resume_configured().unwrap();
    assert_eq!((0, 0), *counts.lock().unwrap());
    service.set_pet_visible(true).unwrap();
    service.record_keyboard_activity(2, 3);
    service.set_pet_visible(false).unwrap();
    assert_eq!((1, 1), *counts.lock().unwrap());
    assert!(service.snapshot().settings.enabled);
    assert!(!service.snapshot().running);
    assert!(service.wait_for_input());
    assert!(service.drain_normalized_events(500).is_empty());
}

#[test]
fn disabling_input_releases_a_held_pose_once() {
    let mut service = DesktopPetInputService::new(FakeBackend {
        status: DesktopPetInputPermissionStatus::Authorized,
        counts: Arc::new(Mutex::new((0, 0))),
    });
    service.set_settings(consented_settings()).unwrap();
    service.start().unwrap();
    service.record_keyboard_activity(1, 100);
    service.stop().unwrap();
    assert_eq!(
        serde_json::to_value(service.drain_normalized_events(110)).unwrap(),
        serde_json::json!([{"type":"keyboard-hold","active":false}])
    );
    assert!(service.drain_normalized_events(120).is_empty());
}

#[test]
fn unavailable_backend_reports_capability_even_before_opt_in() {
    use cc_notice::app_services::desktop_pet_input_service::{
        BoxedDesktopPetInputService, UnavailableDesktopPetInputBackend,
    };
    let service = BoxedDesktopPetInputService::new(Box::new(UnavailableDesktopPetInputBackend));
    assert!(!service.snapshot().supported);
    assert!(!service.snapshot().running);
}

#[test]
fn idle_event_backend_waits_but_flushes_throttled_pointer() {
    struct Push;
    impl DesktopPetInputBackend for Push {
        fn attach_wake(&mut self, _: Arc<tokio::sync::Notify>) -> bool {
            true
        }
        fn permission_status(&self) -> DesktopPetInputPermissionStatus {
            DesktopPetInputPermissionStatus::Authorized
        }
        fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
            Ok(self.permission_status())
        }
        fn start(&mut self, _: bool, _: bool) -> Result<(), String> {
            Ok(())
        }
        fn stop(&mut self) -> Result<(), String> {
            Ok(())
        }
    }
    let mut s = DesktopPetInputService::new(Push);
    assert!(s.wait_for_input());
    s.set_settings(consented_settings()).unwrap();
    s.start().unwrap();
    assert!(s.wait_for_input());
    s.record_pointer(0.5, 0., None, 1);
    assert!(s.drain_normalized_events(16).is_empty());
    assert!(!s.wait_for_input());
    assert_eq!(s.drain_normalized_events(40).len(), 1);
    assert!(s.wait_for_input());
}
