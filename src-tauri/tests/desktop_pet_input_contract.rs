use cc_notice::core::desktop_pet_input::{
    DesktopPetInputEvent, DesktopPetInputPermissionStatus, DesktopPetInputSettings,
    CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION,
};

#[test]
fn old_four_zone_preference_does_not_enable_detailed_feedback() {
    let settings:DesktopPetInputSettings=serde_json::from_value(serde_json::json!({"enabled":true,"mouseGazeEnabled":true,"keyboardActivityEnabled":true,"keyboardRegionsEnabled":true})).unwrap();
    assert!(!settings.keyboard_regions_enabled);
    assert!(settings.keyboard_activity_enabled);
}

#[test]
fn input_settings_default_off_and_match_frontend_shape() {
    let settings = DesktopPetInputSettings::default();
    assert!(!settings.enabled);
    assert!(!settings.mouse_gaze_enabled);
    assert!(!settings.keyboard_activity_enabled);
    assert_eq!(None, settings.consent_version);

    let value = serde_json::to_value(settings).unwrap();
    assert_eq!(false, value["enabled"]);
    assert_eq!(false, value["mouseGazeEnabled"]);
    assert_eq!(false, value["keyboardActivityEnabled"]);
}

#[test]
fn derives_enabled_and_normalizes_legacy_disabled_settings() {
    let mut settings = DesktopPetInputSettings::default();
    settings.set_features(true, false);
    assert!(settings.enabled);
    assert!(settings.mouse_gaze_enabled);
    assert!(!settings.keyboard_activity_enabled);

    let mut legacy = DesktopPetInputSettings {
        enabled: false,
        mouse_gaze_enabled: true,
        keyboard_activity_enabled: true,
        keyboard_regions_enabled: false,
        consent_version: None,
    };
    legacy.normalize_legacy();
    assert_eq!(DesktopPetInputSettings::default(), legacy);
}

#[test]
fn normalized_keyboard_event_contains_no_key_identity() {
    let event = DesktopPetInputEvent::KeyboardActivity {
        intensity: 0.8,
        active: true,
        occurred_at_ms: 1_000,
    };
    let text = serde_json::to_string(&event).unwrap();

    for forbidden in ["keyCode", "keyName", "character", "text"] {
        assert!(
            !text.contains(forbidden),
            "forbidden field leaked: {forbidden}"
        );
    }
    assert!(text.contains("keyboard-activity"));
}

#[test]
fn permission_status_and_consent_version_have_stable_values() {
    assert_eq!(
        "authorized",
        serde_json::to_value(DesktopPetInputPermissionStatus::Authorized)
            .unwrap()
            .as_str()
            .unwrap()
    );
    assert_eq!(
        "desktop-pet-input/v1",
        CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION
    );
}
