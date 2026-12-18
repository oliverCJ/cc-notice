use std::path::PathBuf;

use crate::core::desktop_pet_input::{
    DesktopPetInputEvent, DesktopPetInputPermissionStatus, DesktopPetInputSettings,
    DesktopPetInputSnapshot, DesktopPetPointerTarget,
};

#[derive(Debug, Clone, PartialEq)]
pub enum DesktopPetInputBackendSignal {
    Scroll(f64, f64, bool),
    KeyboardHold(u8, u8),
    KeyboardRegions(u32, u32),
    MouseClick(crate::core::desktop_pet_input::PetMouseButton),
    Pointer {
        normalized_x: f64,
        normalized_y: f64,
        monitor_id: Option<String>,
        occurred_at_ms: u64,
    },
    KeyboardPulses {
        count: u32,
        occurred_at_ms: u64,
    },
}

pub trait DesktopPetInputBackend: Send + 'static {
    fn supported(&self) -> bool {
        true
    }
    fn supports_regions(&self) -> bool {
        self.supported()
    }
    fn uses_activity_clock(&self) -> bool {
        false
    }
    fn attach_wake(&mut self, _wake: std::sync::Arc<tokio::sync::Notify>) -> bool {
        false
    }
    fn set_keyboard_regions(&mut self, _enabled: bool) {}
    fn set_eye_origin(&mut self, _origin: (f64, f64)) {}
    fn permission_status(&self) -> DesktopPetInputPermissionStatus;
    fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String>;
    fn start(&mut self, mouse_enabled: bool, keyboard_enabled: bool) -> Result<(), String>;
    fn stop(&mut self) -> Result<(), String>;
    fn drain_signals(&mut self) -> Vec<DesktopPetInputBackendSignal> {
        Vec::new()
    }
}

impl<T: DesktopPetInputBackend + ?Sized> DesktopPetInputBackend for Box<T> {
    fn supported(&self) -> bool {
        (**self).supported()
    }
    fn supports_regions(&self) -> bool {
        (**self).supports_regions()
    }
    fn uses_activity_clock(&self) -> bool {
        (**self).uses_activity_clock()
    }
    fn attach_wake(&mut self, wake: std::sync::Arc<tokio::sync::Notify>) -> bool {
        (**self).attach_wake(wake)
    }
    fn set_keyboard_regions(&mut self, enabled: bool) {
        (**self).set_keyboard_regions(enabled);
    }
    fn set_eye_origin(&mut self, origin: (f64, f64)) {
        (**self).set_eye_origin(origin);
    }
    fn permission_status(&self) -> DesktopPetInputPermissionStatus {
        (**self).permission_status()
    }

    fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        (**self).request_permission()
    }

    fn start(&mut self, mouse_enabled: bool, keyboard_enabled: bool) -> Result<(), String> {
        (**self).start(mouse_enabled, keyboard_enabled)
    }

    fn stop(&mut self) -> Result<(), String> {
        (**self).stop()
    }

    fn drain_signals(&mut self) -> Vec<DesktopPetInputBackendSignal> {
        (**self).drain_signals()
    }
}

pub struct UnavailableDesktopPetInputBackend;

impl DesktopPetInputBackend for UnavailableDesktopPetInputBackend {
    fn supported(&self) -> bool {
        false
    }
    fn permission_status(&self) -> DesktopPetInputPermissionStatus {
        DesktopPetInputPermissionStatus::Unavailable
    }

    fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        Ok(DesktopPetInputPermissionStatus::Unavailable)
    }

    fn start(&mut self, _mouse_enabled: bool, _keyboard_enabled: bool) -> Result<(), String> {
        Err("DESKTOP_PET_INPUT_BACKEND_UNAVAILABLE".to_string())
    }

    fn stop(&mut self) -> Result<(), String> {
        Ok(())
    }
}

pub type BoxedDesktopPetInputService = DesktopPetInputService<Box<dyn DesktopPetInputBackend>>;

pub struct DesktopPetInputService<B: DesktopPetInputBackend> {
    backend: B,
    event_driven: bool,
    wake: std::sync::Arc<tokio::sync::Notify>,
    settings: DesktopPetInputSettings,
    permission_status: DesktopPetInputPermissionStatus,
    running: bool,
    pet_visible: bool,
    pointer_target: Option<DesktopPetPointerTarget>,
    keyboard_intensity: f64,
    keyboard_active: bool,
    last_error_code: Option<String>,
    settings_path: Option<PathBuf>,
    click: Option<crate::core::desktop_pet_input::PetMouseButton>,
    scroll_seen: bool,
    scroll: Option<(f64, f64, bool)>,
    pointer_reset: bool,
    pointer_dirty: bool,
    keyboard_dirty: bool,
    hold_change: Option<(u8, u8)>,
    region_change: Option<(u32, u32)>,
    last_pointer_emit_at_ms: u64,
    last_keyboard_emit_at_ms: u64,
    last_keyboard_activity_at_ms: u64,
}

impl<B: DesktopPetInputBackend> DesktopPetInputService<B> {
    pub fn new(mut backend: B) -> Self {
        let wake = std::sync::Arc::new(tokio::sync::Notify::new());
        let event_driven = backend.attach_wake(wake.clone());
        Self {
            backend,
            event_driven,
            wake,
            settings: DesktopPetInputSettings::default(),
            permission_status: DesktopPetInputPermissionStatus::Disabled,
            running: false,
            pet_visible: true,
            pointer_target: None,
            keyboard_intensity: 0.0,
            keyboard_active: false,
            last_error_code: None,
            settings_path: None,
            click: None,
            scroll_seen: false,
            scroll: None,
            pointer_reset: false,
            pointer_dirty: false,
            keyboard_dirty: false,
            hold_change: None,
            region_change: None,
            last_pointer_emit_at_ms: 0,
            last_keyboard_emit_at_ms: 0,
            last_keyboard_activity_at_ms: 0,
        }
    }

    pub fn from_settings_path(backend: B, settings_path: PathBuf) -> Result<Self, String> {
        let mut settings = if settings_path.exists() {
            let content = crate::infrastructure::file_config::read_to_string(&settings_path)?;
            serde_json::from_str(&content).map_err(|error| error.to_string())?
        } else {
            DesktopPetInputSettings::default()
        };
        settings.normalize_legacy();
        let mut service = Self::new(backend);
        service.settings = settings;
        service.settings_path = Some(settings_path);
        Ok(service)
    }

    pub fn set_settings(&mut self, mut settings: DesktopPetInputSettings) -> Result<(), String> {
        settings.normalize_legacy();
        let was_running = self.running;
        let feature_set_changed = self.settings.mouse_gaze_enabled != settings.mouse_gaze_enabled
            || self.settings.keyboard_activity_enabled != settings.keyboard_activity_enabled
            || self.settings.keyboard_regions_enabled != settings.keyboard_regions_enabled;
        if self.running && (feature_set_changed || !settings.has_current_consent()) {
            self.stop()?;
        }
        self.settings = settings;
        match self.persist_settings() {
            Ok(()) => {
                if self.last_error_code.as_deref() == Some("SETTINGS_PERSIST_FAILED") {
                    self.last_error_code = None;
                }
            }
            Err(error) => {
                self.last_error_code = Some("SETTINGS_PERSIST_FAILED".to_string());
                tracing::warn!(error, "desktop pet input settings persistence unavailable");
            }
        }
        if !self.settings.enabled {
            self.permission_status = DesktopPetInputPermissionStatus::Disabled;
            self.clear_transient();
        } else if was_running && (feature_set_changed || !self.settings.has_current_consent()) {
            self.start()?;
        }
        Ok(())
    }

    /// 隐藏窗口只暂停感知，不删除用户的功能选择。
    pub fn set_pet_visible(&mut self, visible: bool) -> Result<(), String> {
        self.pet_visible = visible;
        self.wake.notify_one();
        if visible {
            self.resume_configured()?;
        } else {
            self.stop()?;
        }
        Ok(())
    }

    pub fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        self.permission_status = DesktopPetInputPermissionStatus::Checking;
        let status = self.backend.request_permission()?;
        self.permission_status = status;
        Ok(status)
    }

    /// 恢复用户已同意并持久化的功能，只做权限预检，不主动请求系统授权。
    pub fn resume_configured(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        self.start()
    }

    pub fn start(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        if !self.settings.enabled {
            self.permission_status = DesktopPetInputPermissionStatus::Disabled;
            return Ok(self.permission_status);
        }
        if !self.settings.has_current_consent() {
            self.permission_status = DesktopPetInputPermissionStatus::Denied;
            return Ok(self.permission_status);
        }
        let status = self.backend.permission_status();
        self.permission_status = status;
        if status != DesktopPetInputPermissionStatus::Authorized {
            return Ok(status);
        }
        if self.pet_visible && !self.running {
            self.backend.set_keyboard_regions(
                self.settings.keyboard_activity_enabled && self.settings.keyboard_regions_enabled,
            );
            self.backend.start(
                self.settings.mouse_gaze_enabled,
                self.settings.keyboard_activity_enabled,
            )?;
            self.running = true;
            self.wake.notify_one();
        }
        Ok(status)
    }

    // 停用或隐藏后不轮询；重新启用时通知正在等待的输入任务。
    pub fn wake_signal(&self) -> std::sync::Arc<tokio::sync::Notify> {
        self.wake.clone()
    }
    pub fn wait_for_input(&self) -> bool {
        !self.running || (self.event_driven && !self.pointer_dirty && !self.keyboard_dirty)
    }

    pub fn stop(&mut self) -> Result<(), String> {
        self.wake.notify_one();
        if self.running {
            let result = self.backend.stop();
            self.running = false;
            self.clear_transient();
            // 防止下一次显示重放关闭前已经排队的事件。
            drop(self.backend.drain_signals());
            return result;
        }
        self.clear_transient();
        Ok(())
    }

    pub fn record_pointer(
        &mut self,
        normalized_x: f64,
        normalized_y: f64,
        monitor_id: Option<String>,
        occurred_at_ms: u64,
    ) {
        if !self.running || !self.settings.mouse_gaze_enabled {
            return;
        }
        self.pointer_target = Some(DesktopPetPointerTarget {
            normalized_x: normalized_x.clamp(-1.0, 1.0),
            normalized_y: normalized_y.clamp(-1.0, 1.0),
            monitor_id,
            occurred_at_ms,
        });
        self.pointer_dirty = true;
    }

    pub fn record_keyboard_activity(&mut self, pulse_count: u32, occurred_at_ms: u64) {
        if !self.running || !self.settings.keyboard_activity_enabled {
            return;
        }
        self.keyboard_intensity =
            (self.keyboard_intensity + f64::from(pulse_count) * 0.28).clamp(0.0, 1.0);
        self.keyboard_active = self.keyboard_intensity > 0.0;
        self.keyboard_dirty = true;
        self.last_keyboard_activity_at_ms = occurred_at_ms;
    }

    pub fn set_eye_origin(&mut self, origin: (f64, f64)) {
        self.backend.set_eye_origin(origin);
    }

    pub fn poll_backend(&mut self) {
        if !self.running {
            return;
        }
        for signal in self.backend.drain_signals() {
            match signal {
                DesktopPetInputBackendSignal::Scroll(x, y, continuous) => {
                    if self.settings.mouse_gaze_enabled
                        && x.is_finite()
                        && y.is_finite()
                        && (x != 0.0 || y != 0.0)
                    {
                        self.scroll_seen = true;
                        self.scroll = Some((x.clamp(-1., 1.), y.clamp(-1., 1.), continuous));
                    }
                }
                DesktopPetInputBackendSignal::KeyboardRegions(held, tapped) => {
                    if self.settings.keyboard_activity_enabled
                        && self.settings.keyboard_regions_enabled
                    {
                        self.region_change = Some((
                            held & 0x7f_ffff,
                            (tapped & 0x7f_ffff) | self.region_change.map_or(0, |v| v.1),
                        ));
                        self.hold_change = None;
                    }
                }
                DesktopPetInputBackendSignal::KeyboardHold(regular, modifiers) => {
                    if self.settings.keyboard_activity_enabled {
                        self.hold_change = Some((regular, modifiers));
                    }
                }
                DesktopPetInputBackendSignal::MouseClick(side) => {
                    if self.settings.mouse_gaze_enabled {
                        self.click = Some(side);
                    }
                }
                DesktopPetInputBackendSignal::Pointer {
                    normalized_x,
                    normalized_y,
                    monitor_id,
                    occurred_at_ms,
                } => self.record_pointer(normalized_x, normalized_y, monitor_id, occurred_at_ms),
                DesktopPetInputBackendSignal::KeyboardPulses {
                    count,
                    occurred_at_ms,
                } => self.record_keyboard_activity(count, occurred_at_ms),
            }
        }
    }

    pub fn drain_normalized_events(&mut self, now_ms: u64) -> Vec<DesktopPetInputEvent> {
        let mut events = Vec::new();
        if self.pet_visible && std::mem::take(&mut self.pointer_reset) {
            events.push(DesktopPetInputEvent::PointerReset);
        }
        if !self.running {
            if self.pet_visible && self.hold_change.take() == Some((0, 0)) {
                events.push(DesktopPetInputEvent::KeyboardHold {
                    active: false,
                    regular: None,
                    modifiers: None,
                });
            }
            return events;
        }
        if let Some((x, y, continuous)) = self.scroll.take() {
            events.push(DesktopPetInputEvent::Scroll { x, y, continuous });
        }
        if let Some((held, tapped)) = self.region_change.take() {
            self.keyboard_active = held != 0;
            self.keyboard_intensity = if held == 0 { 0.0 } else { 0.5 };
            events.push(DesktopPetInputEvent::KeyboardRegions { held, tapped });
        }
        if !self.keyboard_dirty
            && !self.pointer_dirty
            && self.click.is_none()
            && self.hold_change.is_none()
        {
            return events;
        }
        if let Some(button) = self.click.take() {
            events.push(DesktopPetInputEvent::MouseClick { button });
        }
        if self.pointer_dirty && now_ms.saturating_sub(self.last_pointer_emit_at_ms) >= 34 {
            if let Some(pointer) = self.pointer_target.as_ref() {
                events.push(DesktopPetInputEvent::PointerTarget {
                    normalized_x: pointer.normalized_x,
                    normalized_y: pointer.normalized_y,
                    monitor_id: pointer.monitor_id.clone(),
                    occurred_at_ms: pointer.occurred_at_ms,
                });
            }
            self.pointer_dirty = false;
            self.last_pointer_emit_at_ms = now_ms;
        }
        if self.keyboard_dirty
            && (self.hold_change.is_some()
                || now_ms.saturating_sub(self.last_keyboard_emit_at_ms) >= 100)
        {
            events.push(DesktopPetInputEvent::KeyboardActivity {
                intensity: self.keyboard_intensity,
                active: self.keyboard_active,
                occurred_at_ms: self.last_keyboard_activity_at_ms,
            });
            self.keyboard_dirty = false;
            self.last_keyboard_emit_at_ms = now_ms;
        }
        if let Some((regular, modifiers)) = self.hold_change.take() {
            let active = regular > 0 || modifiers > 0;
            events.push(DesktopPetInputEvent::KeyboardHold {
                active,
                regular: Some(regular),
                modifiers: Some(modifiers),
            });
            if !active {
                self.keyboard_active = false;
                self.keyboard_intensity = 0.0;
            }
        }
        events
    }

    pub fn snapshot(&self) -> DesktopPetInputSnapshot {
        DesktopPetInputSnapshot {
            supported: self.backend.supported(),
            supports_regions: self.backend.supports_regions(),
            uses_activity_clock: self.backend.uses_activity_clock(),
            settings: self.settings.clone(),
            permission_status: self.permission_status,
            running: self.running,
            pointer_target: self.pointer_target.clone(),
            keyboard_intensity: self.keyboard_intensity,
            keyboard_active: self.keyboard_active,
            last_error_code: self.last_error_code.clone(),
        }
    }

    fn persist_settings(&self) -> Result<(), String> {
        let Some(path) = &self.settings_path else {
            return Ok(());
        };
        let content =
            serde_json::to_string_pretty(&self.settings).map_err(|error| error.to_string())?;
        crate::infrastructure::file_config::write_string_atomic(path, &content)
    }

    fn clear_transient(&mut self) {
        self.region_change = None;
        self.hold_change = Some((0, 0));
        self.click = None;
        self.pointer_reset |=
            self.pointer_target.take().is_some() | std::mem::take(&mut self.scroll_seen);
        self.scroll = None;
        self.keyboard_intensity = 0.0;
        self.keyboard_active = false;
        self.pointer_dirty = false;
        self.keyboard_dirty = false;
    }
}
