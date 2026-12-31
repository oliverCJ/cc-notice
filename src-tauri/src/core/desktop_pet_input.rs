use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PetMouseButton {
    Left,
    Right,
}

pub const CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION: &str = "desktop-pet-input/v1";
pub const DESKTOP_PET_INPUT_EVENT: &str = "cc-notice://desktop-pet-input";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetInputSettings {
    pub enabled: bool,
    pub mouse_gaze_enabled: bool,
    pub keyboard_activity_enabled: bool,
    #[serde(default, rename = "keyboardGridEnabled")]
    pub keyboard_regions_enabled: bool,
    pub consent_version: Option<String>,
}

impl Default for DesktopPetInputSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            mouse_gaze_enabled: false,
            keyboard_activity_enabled: false,
            keyboard_regions_enabled: false,
            consent_version: None,
        }
    }
}

impl DesktopPetInputSettings {
    pub fn set_features(&mut self, mouse_enabled: bool, keyboard_enabled: bool) {
        self.mouse_gaze_enabled = mouse_enabled;
        self.keyboard_activity_enabled = keyboard_enabled;
        self.keyboard_regions_enabled &= keyboard_enabled;
        self.enabled = mouse_enabled || keyboard_enabled;
    }

    pub fn normalize_legacy(&mut self) {
        if !self.enabled {
            self.mouse_gaze_enabled = false;
            self.keyboard_activity_enabled = false;
            self.keyboard_regions_enabled = false;
            return;
        }
        self.keyboard_regions_enabled &= self.keyboard_activity_enabled;
        self.enabled = self.mouse_gaze_enabled || self.keyboard_activity_enabled;
    }

    pub fn has_current_consent(&self) -> bool {
        self.enabled
            && self.consent_version.as_deref() == Some(CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum DesktopPetInputPermissionStatus {
    Disabled,
    Checking,
    Authorized,
    Denied,
    Unavailable,
    Error,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase"
)]
pub enum DesktopPetInputEvent {
    PointerReset,
    // 仅桌宠窗口的相对位置，不是全局视线坐标。
    LocalHover {
        x: f64,
        y: f64,
    },
    LocalLeave,
    Scroll {
        x: f64,
        y: f64,
        continuous: bool,
    },
    KeyboardRegions {
        held: u32,
        tapped: u32,
    },
    KeyboardHold {
        active: bool,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        regular: Option<u8>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        modifiers: Option<u8>,
    },
    MouseClick {
        button: PetMouseButton,
    },
    PointerTarget {
        normalized_x: f64,
        normalized_y: f64,
        monitor_id: Option<String>,
        occurred_at_ms: u64,
    },
    KeyboardActivity {
        intensity: f64,
        active: bool,
        occurred_at_ms: u64,
    },
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetPointerTarget {
    pub normalized_x: f64,
    pub normalized_y: f64,
    pub monitor_id: Option<String>,
    pub occurred_at_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetInputSnapshot {
    pub supported: bool,
    pub supports_regions: bool,
    pub uses_activity_clock: bool,
    pub settings: DesktopPetInputSettings,
    pub permission_status: DesktopPetInputPermissionStatus,
    pub running: bool,
    pub pointer_target: Option<DesktopPetPointerTarget>,
    pub keyboard_intensity: f64,
    pub keyboard_active: bool,
    pub last_error_code: Option<String>,
}

/// AppKit 以点为单位。转成窗口内比例，避免不同显示器倍率与 WebView 缩放影响命中。
#[cfg(target_os = "macos")]
pub fn local_hover(
    (x, y): (f64, f64),
    (w, h): (f64, f64),
    flipped: bool,
    key: bool,
    buttons: usize,
) -> Option<DesktopPetInputEvent> {
    if key || buttons != 0 || !w.is_finite() || !h.is_finite() || w <= 0. || h <= 0. {
        return None;
    }
    let y = if flipped { y } else { h - y };
    if !(0.0..w).contains(&x) || !(0.0..h).contains(&y) {
        return None;
    }
    Some(DesktopPetInputEvent::LocalHover { x: x / w, y: y / h })
}
