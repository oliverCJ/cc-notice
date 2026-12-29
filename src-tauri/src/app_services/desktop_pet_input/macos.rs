use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use core_foundation::runloop::{kCFRunLoopDefaultMode, CFRunLoop};

use core_graphics::event::{
    CGEventTap, CGEventTapLocation, CGEventTapOptions, CGEventTapPlacement, CGEventType,
    CallbackResult,
};

use crate::app_services::desktop_pet_input_service::{
    DesktopPetInputBackend, DesktopPetInputBackendSignal,
};
use crate::core::desktop_pet_input::DesktopPetInputPermissionStatus;

const MAX_EVENT_TAP_RECOVERY_ATTEMPTS: u32 = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MacosInputEventKind {
    Pointer,
    Scroll,
    LeftClick,
    RightClick,
    KeyboardActivity,
    KeyboardRelease,
    ModifierActivity,
    TapDisabled,
    Ignore,
}

pub fn classify_macos_event_type(event_type: u32) -> MacosInputEventKind {
    match event_type {
        1 => MacosInputEventKind::LeftClick,
        3 => MacosInputEventKind::RightClick,
        5 | 6 | 7 | 27 => MacosInputEventKind::Pointer,
        22 => MacosInputEventKind::Scroll,
        10 => MacosInputEventKind::KeyboardActivity,
        11 => MacosInputEventKind::KeyboardRelease,
        12 => MacosInputEventKind::ModifierActivity,
        0xFFFF_FFFE | 0xFFFF_FFFF => MacosInputEventKind::TapDisabled,
        _ => MacosInputEventKind::Ignore,
    }
}

pub fn permission_status_from_preflight(authorized: bool) -> DesktopPetInputPermissionStatus {
    if authorized {
        DesktopPetInputPermissionStatus::Authorized
    } else {
        DesktopPetInputPermissionStatus::Denied
    }
}

pub fn should_retry_event_tap(disable_count: u32) -> bool {
    disable_count <= MAX_EVENT_TAP_RECOVERY_ATTEMPTS
}

pub use super::activity::direction as gaze_direction;

// 键区顺序与前端区域表一致。只累计分区，不保留物理键序列。
#[derive(Default)]
pub struct KeyboardRegions {
    counts: [u8; 23],
    fn_held: bool,
    tapped: u32,
}
impl KeyboardRegions {
    fn zone(position: i64) -> Option<usize> {
        Some(match position {
            // QWE/ASD、RT/FG、YUI/HJK、OP 与标点
            0..=2 | 12..=14 | 48 => 0,
            3 | 5 | 15 | 17 => 1,
            4 | 16 | 32 | 34 | 38 | 40 => 2,
            30 | 31 | 33 | 35..=37 | 39 | 41 | 42 => 3,
            // 数字行与 F1–F12，每组三列
            18..=20 | 50 | 53 | 122 | 120 | 99 => 4,
            21..=23 | 118 | 96 | 97 => 5,
            25 | 26 | 28 | 98 | 100 | 101 => 6,
            24 | 27 | 29 | 51 | 109 | 103 | 111 => 7,
            // 底部字母、空格和方向导航区
            6..=8 | 10 | 63 => 8,
            9 | 11 | 49 => 9,
            43 | 45 | 46 => 10,
            44 | 47 | 114..=117 | 119 | 121 | 123..=126 => 11,
            // 小键盘下方、中上部、运算区
            65 | 82..=85 | 76 => 12,
            86..=89 | 91 | 92 => 13,
            67 | 69 | 71 | 75 | 78 | 81 => 14,
            56 => 15,
            60 => 16,
            59 => 17,
            62 => 18,
            58 => 19,
            61 => 20,
            55 => 21,
            54 => 22,
            _ => return None,
        })
    }

    pub fn change(&mut self, position: i64, down: bool) {
        let Some(zone) = Self::zone(position) else {
            return;
        };
        // Fn 是状态通知，不是可累加的普通键；底排还有其他键共享此区。
        if position == 63 {
            if down && !self.fn_held {
                self.tapped |= 1 << zone;
            }
            self.fn_held = down;
            return;
        }
        let count = &mut self.counts[zone];
        if zone >= 15 && (*count != 0) == down {
            return;
        }
        if down {
            *count = count.saturating_add(1);
            self.tapped |= 1 << zone;
        } else {
            *count = count.saturating_sub(1);
        }
    }
    // 仅复核已报告按住的区域，绝不根据快照制造新按下或敲击。
    fn reconcile(&mut self, down: impl Fn(u16) -> bool) -> bool {
        let old = self.counts;
        let old_fn = self.fn_held;
        if old_fn {
            self.fn_held = down(63);
        }
        if old.iter().any(|&n| n != 0) {
            let mut actual = [0u8; 23];
            for pos in 0..=126u16 {
                if pos == 63 {
                    continue;
                }
                if let Some(zone) = Self::zone(i64::from(pos)) {
                    if actual[zone] < old[zone] && down(pos) {
                        actual[zone] += 1;
                    }
                }
            }
            self.counts = actual;
        }
        old != self.counts || old_fn != self.fn_held
    }

    pub fn take_frame(&mut self) -> (u32, u32) {
        let mut held = if self.fn_held { 1 << 8 } else { 0 };
        for (i, n) in self.counts.iter().enumerate() {
            if *n > 0 {
                held |= 1 << i;
            }
        }
        (held, std::mem::take(&mut self.tapped))
    }
}

#[derive(Default)]
struct InputBuffer {
    regions: KeyboardRegions,
    scroll: super::activity::ScrollFrame,
    last_point: Option<(f64, f64)>,
    click: Option<crate::core::desktop_pet_input::PetMouseButton>,
    pointer_dirty: bool,
    regular: u8,
    modifiers: u8,
    hold_changed: bool,
    keyboard_pulses: u32,
    keyboard_at_ms: u64,
}

impl InputBuffer {
    fn reconcile_holds(
        &mut self,
        regions: bool,
        down: impl Fn(u16) -> bool,
        modifiers: impl FnOnce() -> u8,
    ) -> bool {
        let changed = if regions {
            self.regions.reconcile(down)
        } else if self.modifiers != 0 {
            // 普通模式只查询修饰键总数，不读取普通键的键位。
            let previous = self.modifiers;
            self.modifiers = previous.min(modifiers());
            previous != self.modifiers
        } else {
            false
        };
        self.hold_changed |= changed;
        changed
    }

    fn press(&mut self) {
        self.keyboard_pulses = self.keyboard_pulses.saturating_add(1);
        self.keyboard_at_ms = epoch_ms();
        self.hold_changed = true;
    }
}

pub struct MacosDesktopPetInputBackend {
    wake: Arc<tokio::sync::Notify>,
    regions_enabled: bool,
    origin: (f64, f64),
    buffer: Arc<Mutex<InputBuffer>>,
    stop_requested: Arc<AtomicBool>,
    health_error: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl Default for MacosDesktopPetInputBackend {
    fn default() -> Self {
        Self {
            wake: Default::default(),
            regions_enabled: false,
            origin: (0., 0.),
            buffer: Arc::new(Mutex::new(InputBuffer::default())),
            stop_requested: Arc::new(AtomicBool::new(false)),
            health_error: Arc::new(AtomicBool::new(false)),
            thread: None,
        }
    }
}

impl DesktopPetInputBackend for MacosDesktopPetInputBackend {
    fn attach_wake(&mut self, wake: Arc<tokio::sync::Notify>) -> bool {
        self.wake = wake;
        true
    }
    fn set_keyboard_regions(&mut self, enabled: bool) {
        self.regions_enabled = enabled;
    }
    fn set_eye_origin(&mut self, origin: (f64, f64)) {
        if self.origin != origin {
            self.origin = origin;
            if let Ok(mut buffer) = self.buffer.lock() {
                buffer.pointer_dirty = buffer.last_point.is_some();
                if buffer.pointer_dirty {
                    self.wake.notify_one();
                }
            }
        }
    }
    fn permission_status(&self) -> DesktopPetInputPermissionStatus {
        if self.health_error.load(Ordering::Relaxed) {
            return DesktopPetInputPermissionStatus::Error;
        }
        permission_status_from_preflight(unsafe { CGPreflightListenEventAccess() })
    }

    fn request_permission(&mut self) -> Result<DesktopPetInputPermissionStatus, String> {
        Ok(permission_status_from_preflight(unsafe {
            CGRequestListenEventAccess()
        }))
    }

    fn start(&mut self, mouse_enabled: bool, keyboard_enabled: bool) -> Result<(), String> {
        if self.thread.is_some() {
            return Ok(());
        }
        if self.permission_status() != DesktopPetInputPermissionStatus::Authorized {
            return Err("DESKTOP_PET_INPUT_PERMISSION_DENIED".to_string());
        }
        self.stop_requested.store(false, Ordering::Relaxed);
        self.health_error.store(false, Ordering::Relaxed);
        let regions_enabled = self.regions_enabled && keyboard_enabled;
        let wake = self.wake.clone();
        let buffer = Arc::clone(&self.buffer);
        let stop_requested = Arc::clone(&self.stop_requested);
        let health_error = Arc::clone(&self.health_error);
        self.thread = Some(std::thread::spawn(move || {
            let disabled_count = Arc::new(AtomicU32::new(0));
            let callback_disabled_count = Arc::clone(&disabled_count);
            let events = selected_event_types(mouse_enabled, keyboard_enabled);
            let recovery_buffer = Arc::clone(&buffer);
            let recovery_wake = Arc::clone(&wake);
            let tap = CGEventTap::new(
                CGEventTapLocation::HID,
                CGEventTapPlacement::HeadInsertEventTap,
                CGEventTapOptions::ListenOnly,
                events,
                move |_proxy, event_type, event| {
                    match classify_macos_event_type(event_type as u32) {
                        side @ (MacosInputEventKind::LeftClick
                        | MacosInputEventKind::RightClick)
                            if mouse_enabled =>
                        {
                            use crate::core::desktop_pet_input::PetMouseButton;
                            // 只传按钮方向，不取点击位置和目标应用信息。
                            if let Ok(mut state) = buffer.try_lock() {
                                state.click = Some(if side == MacosInputEventKind::LeftClick {
                                    PetMouseButton::Left
                                } else {
                                    PetMouseButton::Right
                                });
                            }
                        }
                        MacosInputEventKind::Scroll if mouse_enabled => {
                            use core_graphics::event::EventField as Field;
                            let read = |field| event.get_integer_value_field(field) as f64;
                            let continuous = read(Field::SCROLL_WHEEL_EVENT_IS_CONTINUOUS) != 0.;
                            let axis = |points, lines| {
                                let value = read(points);
                                if continuous && value != 0. {
                                    value / 32.
                                } else {
                                    read(lines)
                                }
                            };
                            let x = axis(
                                Field::SCROLL_WHEEL_EVENT_POINT_DELTA_AXIS_2,
                                Field::SCROLL_WHEEL_EVENT_DELTA_AXIS_2,
                            );
                            let y = axis(
                                Field::SCROLL_WHEEL_EVENT_POINT_DELTA_AXIS_1,
                                Field::SCROLL_WHEEL_EVENT_DELTA_AXIS_1,
                            );
                            if let Ok(mut state) = buffer.lock() {
                                state.scroll.push(-x, -y, continuous);
                            }
                        }
                        MacosInputEventKind::Pointer if mouse_enabled => {
                            let location = event.location();
                            if let Ok(mut state) = buffer.lock() {
                                state.last_point = Some((location.x, location.y));
                                state.pointer_dirty = true;
                            }
                        }
                        kind @ (MacosInputEventKind::KeyboardActivity
                        | MacosInputEventKind::KeyboardRelease
                        | MacosInputEventKind::ModifierActivity)
                            if regions_enabled =>
                        {
                            use core_graphics::event::{CGEventFlags as Flags, EventField};
                            if kind == MacosInputEventKind::KeyboardActivity
                                && event
                                    .get_integer_value_field(EventField::KEYBOARD_EVENT_AUTOREPEAT)
                                    != 0
                            {
                                return CallbackResult::Keep;
                            }
                            // 只在用户选择分区后即时归类，原始位置不进入缓冲区。
                            let position =
                                event.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE);
                            let down = match kind {
                                MacosInputEventKind::ModifierActivity => {
                                    let flags = event.get_flags();
                                    // 同类修饰键同时按住时，通用标志不能判断哪一侧已松开。
                                    let (flag, left, right, is_left) = match position {
                                        54 | 55 => {
                                            (Flags::CGEventFlagCommand, 0x08, 0x10, position == 55)
                                        }
                                        56 | 60 => {
                                            (Flags::CGEventFlagShift, 0x02, 0x04, position == 56)
                                        }
                                        58 | 61 => (
                                            Flags::CGEventFlagAlternate,
                                            0x20,
                                            0x40,
                                            position == 58,
                                        ),
                                        59 | 62 => (
                                            Flags::CGEventFlagControl,
                                            0x01,
                                            0x2000,
                                            position == 59,
                                        ),
                                        63 => (Flags::CGEventFlagSecondaryFn, 0, 0, true),
                                        _ => return CallbackResult::Keep,
                                    };
                                    let sides = flags.bits() & (left | right);
                                    if sides == 0 {
                                        flags.contains(flag)
                                    } else {
                                        sides & (if is_left { left } else { right }) != 0
                                    }
                                }
                                _ => kind == MacosInputEventKind::KeyboardActivity,
                            };
                            if let Ok(mut state) = buffer.lock() {
                                state.regions.change(position, down);
                                state.hold_changed = true;
                            }
                        }
                        MacosInputEventKind::ModifierActivity if keyboard_enabled => {
                            // 只保留是否有修饰键按住，不传递组合或键码。
                            let count = modifier_count(event.get_flags().bits());
                            if let Ok(mut state) = buffer.lock() {
                                if count != state.modifiers {
                                    if count > state.modifiers {
                                        state.press();
                                    }
                                    state.modifiers = count;
                                    state.hold_changed = true;
                                }
                            }
                        }
                        MacosInputEventKind::KeyboardActivity if keyboard_enabled => {
                            use core_graphics::event::EventField;
                            if event.get_integer_value_field(EventField::KEYBOARD_EVENT_AUTOREPEAT)
                                == 0
                            {
                                if let Ok(mut state) = buffer.lock() {
                                    state.regular = state.regular.saturating_add(1);
                                    state.press();
                                }
                            }
                        }
                        MacosInputEventKind::KeyboardRelease if keyboard_enabled => {
                            if let Ok(mut state) = buffer.lock() {
                                state.regular = state.regular.saturating_sub(1);
                                state.hold_changed = true;
                            }
                        }
                        MacosInputEventKind::TapDisabled => {
                            if keyboard_enabled {
                                if let Ok(mut state) = buffer.lock() {
                                    state.regions = KeyboardRegions::default();
                                    state.regular = 0;
                                    state.modifiers = 0;
                                    state.keyboard_pulses = 0;
                                    state.hold_changed = true;
                                }
                            }
                            callback_disabled_count.fetch_add(1, Ordering::Relaxed);
                        }
                        _ => {}
                    }
                    wake.notify_one();
                    CallbackResult::Keep
                },
            );
            let Ok(tap) = tap else {
                health_error.store(true, Ordering::Relaxed);
                return;
            };
            let Ok(source) = tap.mach_port().create_runloop_source(0) else {
                health_error.store(true, Ordering::Relaxed);
                return;
            };
            CFRunLoop::get_current().add_source(&source, unsafe { kCFRunLoopDefaultMode });
            tap.enable();
            let mut recovery_attempts = 0;
            let mut checked = Instant::now();
            while !stop_requested.load(Ordering::Relaxed) {
                CFRunLoop::run_in_mode(
                    unsafe { kCFRunLoopDefaultMode },
                    Duration::from_millis(100),
                    true,
                );
                // 与事件回调在同一线程执行。漏掉松键时即使没有下一个事件，也能唤醒发送端。
                if keyboard_enabled && checked.elapsed() >= Duration::from_millis(250) {
                    checked = Instant::now();
                    if let Ok(mut state) = recovery_buffer.lock() {
                        // HIDSystemState = 1，与上方 HID 监听位置一致。只在本机即时合并。
                        if state.reconcile_holds(
                            regions_enabled,
                            |pos| unsafe { CGEventSourceKeyState(1, pos) },
                            || modifier_count(unsafe { CGEventSourceFlagsState(1) }),
                        ) {
                            recovery_wake.notify_one();
                        }
                    }
                }
                if disabled_count.swap(0, Ordering::Relaxed) > 0 {
                    recovery_attempts += 1;
                    if should_retry_event_tap(recovery_attempts) {
                        tap.enable();
                    } else {
                        health_error.store(true, Ordering::Relaxed);
                        break;
                    }
                }
            }
        }));
        Ok(())
    }

    fn stop(&mut self) -> Result<(), String> {
        self.stop_requested.store(true, Ordering::Relaxed);
        if let Some(thread) = self.thread.take() {
            thread
                .join()
                .map_err(|_| "DESKTOP_PET_INPUT_THREAD_PANICKED".to_string())?;
        }
        if let Ok(mut buffer) = self.buffer.lock() {
            *buffer = InputBuffer::default();
        }
        Ok(())
    }

    fn drain_signals(&mut self) -> Vec<DesktopPetInputBackendSignal> {
        let Ok(mut buffer) = self.buffer.lock() else {
            return Vec::new();
        };
        let mut signals = Vec::new();
        if std::mem::take(&mut buffer.pointer_dirty) {
            if let Some(point) = buffer.last_point {
                let (normalized_x, normalized_y) = gaze_direction(self.origin, point);
                signals.push(DesktopPetInputBackendSignal::Pointer {
                    normalized_x,
                    normalized_y,
                    monitor_id: None,
                    occurred_at_ms: epoch_ms(),
                });
            }
        }
        if let Some((x, y, continuous)) = buffer.scroll.take() {
            signals.push(DesktopPetInputBackendSignal::Scroll(x, y, continuous));
        }
        if let Some(button) = buffer.click.take() {
            signals.push(DesktopPetInputBackendSignal::MouseClick(button));
        }
        if buffer.keyboard_pulses > 0 {
            signals.push(DesktopPetInputBackendSignal::KeyboardPulses {
                count: std::mem::take(&mut buffer.keyboard_pulses),
                occurred_at_ms: buffer.keyboard_at_ms,
            });
        }
        if self.regions_enabled && buffer.hold_changed {
            let (held, tapped) = buffer.regions.take_frame();
            signals.push(DesktopPetInputBackendSignal::KeyboardRegions(held, tapped));
            buffer.hold_changed = false;
        }
        if buffer.hold_changed {
            signals.push(DesktopPetInputBackendSignal::KeyboardHold(
                buffer.regular.min(2),
                buffer.modifiers.min(2),
            ));
            buffer.hold_changed = false;
        }
        signals
    }
}

impl Drop for MacosDesktopPetInputBackend {
    fn drop(&mut self) {
        let _ = self.stop();
    }
}

fn selected_event_types(mouse_enabled: bool, keyboard_enabled: bool) -> Vec<CGEventType> {
    let mut events = Vec::new();
    if mouse_enabled {
        events.extend([
            CGEventType::ScrollWheel,
            CGEventType::LeftMouseDown,
            CGEventType::RightMouseDown,
            CGEventType::MouseMoved,
            CGEventType::LeftMouseDragged,
            CGEventType::RightMouseDragged,
            CGEventType::OtherMouseDragged,
        ]);
    }
    if keyboard_enabled {
        events.extend([
            CGEventType::KeyDown,
            CGEventType::KeyUp,
            CGEventType::FlagsChanged,
        ]);
    }
    events
}

fn modifier_count(bits: u64) -> u8 {
    use core_graphics::event::CGEventFlags as Flags;
    let mask = Flags::CGEventFlagShift
        | Flags::CGEventFlagControl
        | Flags::CGEventFlagAlternate
        | Flags::CGEventFlagCommand
        | Flags::CGEventFlagSecondaryFn;
    (bits & mask.bits()).count_ones() as u8
}

fn epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

#[link(name = "ApplicationServices", kind = "framework")]
unsafe extern "C" {
    fn CGEventSourceKeyState(source: i32, key: u16) -> bool;
    fn CGEventSourceFlagsState(source: i32) -> u64;
    fn CGPreflightListenEventAccess() -> bool;
    fn CGRequestListenEventAccess() -> bool;
}

#[cfg(test)]
mod hold_tests {
    use super::*;

    #[test]
    fn missing_release_recovers_without_cutting_a_real_hold_or_replaying_taps() {
        let mut state = InputBuffer::default();
        state.regions.change(56, true);
        state.regions.change(0, true);
        state.regions.change(12, true);
        state.regions.take_frame();
        assert!(state.reconcile_holds(true, |p| p == 12, || panic!()));
        assert!(state.hold_changed);
        assert_eq!(state.regions.take_frame(), (1, 0));
        state.hold_changed = false;
        for _ in 0..100 {
            assert!(!state.reconcile_holds(true, |p| p == 12, || panic!()));
        }
        assert!(!state.hold_changed);
        state.regions.change(12, false);
        assert_eq!(state.regions.take_frame(), (0, 0));
        state.regions.change(63, true);
        state.regions.take_frame();
        assert!(state.reconcile_holds(true, |_| false, || panic!()));
        assert_eq!(state.regions.take_frame(), (0, 0));
        assert!(!state.reconcile_holds(true, |_| panic!(), || panic!()));
        state.regions.change(37, true);
        assert_eq!(state.regions.take_frame(), (8, 8));
    }

    #[test]
    fn anonymous_modifiers_recover_without_inspecting_key_positions() {
        let mut state = InputBuffer {
            modifiers: 1,
            regular: 1,
            ..Default::default()
        };
        assert!(!state.reconcile_holds(false, |_| panic!(), || 1));
        assert!(state.reconcile_holds(false, |_| panic!(), || 0));
        assert_eq!((state.regular, state.modifiers), (1, 0));
        assert!(!state.reconcile_holds(false, |_| panic!(), || panic!()));
    }
}
