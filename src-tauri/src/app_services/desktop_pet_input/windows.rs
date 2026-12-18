use super::activity::Activity;
use crate::app_services::desktop_pet_input_service::{
    DesktopPetInputBackend, DesktopPetInputBackendSignal as Signal,
};
use crate::core::desktop_pet_input::{
    DesktopPetInputPermissionStatus as Permission, PetMouseButton,
};
use std::time::{SystemTime, UNIX_EPOCH};

#[repr(C)]
#[derive(Default)]
struct Point {
    x: i32,
    y: i32,
}
#[repr(C)]
struct LastInput {
    size: u32,
    tick: u32,
}

// 基础模式使用会话时间，分区模式单独启用。
#[link(name = "user32")]
unsafe extern "system" {
    fn GetCursorPos(point: *mut Point) -> i32;
    fn GetAsyncKeyState(button: i32) -> i16;
    fn GetLastInputInfo(info: *mut LastInput) -> i32;
}

// 与桌宠的 23 个落点对应。仅在用户单独启用分区时取当前按住数量，
// 不读取字符、按键历史或活动窗口，也不缓存各键的状态。
fn region_counts() -> [u8; 23] {
    const GROUPS: [&[u8]; 23] = [
        b"QWEASD\t",
        b"RTFG",
        b"YUIHJK",
        &[b'O', b'P', b'L', 0xba, 0xdb, 0xdd, 0xdc, 0xde, 0x0d],
        &[0x70, 0x71, 0x72, b'1', b'2', b'3', 0xc0, 0x1b],
        &[0x73, 0x74, 0x75, b'4', b'5', b'6'],
        &[0x76, 0x77, 0x78, b'7', b'8', b'9'],
        &[0x79, 0x7a, 0x7b, b'0', 0xbd, 0xbb, 0x08],
        b"ZXC",
        b"VB ",
        &[b'N', b'M', 0xbc],
        &[
            0xbe, 0xbf, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2d, 0x2e,
        ],
        &[0x60, 0x61, 0x62, 0x63, 0x6e],
        &[0x64, 0x65, 0x66, 0x67, 0x68, 0x69],
        &[0x6a, 0x6b, 0x6d, 0x6f, 0x90],
        &[0xa0],
        &[0xa1],
        &[0xa2],
        &[0xa3],
        &[0xa4],
        &[0xa5],
        &[0x5b],
        &[0x5c],
    ];
    GROUPS.map(|group| {
        group.iter().fold(0, |count, &key| {
            // 仅使用当前状态高位，忽略自上次查询以来的历史标记。
            count + u8::from(unsafe { GetAsyncKeyState(i32::from(key)) } < 0)
        })
    })
}

#[derive(Default)]
pub struct WindowsInput {
    regions: bool,
    contacts: super::activity::RegionFrame,
    mouse: bool,
    activity: bool,
    origin: (f64, f64),
    moved: bool,
    samples: Activity,
    listener: Option<super::wheel::WheelListener>,
    last_scroll: Option<std::time::Instant>,
}
impl DesktopPetInputBackend for WindowsInput {
    fn set_keyboard_regions(&mut self, enabled: bool) {
        self.regions = enabled;
        self.contacts = Default::default();
    }
    fn uses_activity_clock(&self) -> bool {
        true
    }
    fn permission_status(&self) -> Permission {
        Permission::Authorized
    }
    fn request_permission(&mut self) -> Result<Permission, String> {
        Ok(self.permission_status())
    }
    fn set_eye_origin(&mut self, origin: (f64, f64)) {
        self.moved |= self.origin != origin;
        self.origin = origin;
    }
    fn start(&mut self, mouse: bool, activity: bool) -> Result<(), String> {
        self.listener = if mouse {
            Some(super::wheel::WheelListener::start()?)
        } else {
            None
        };
        self.last_scroll = None;
        self.mouse = mouse;
        self.regions &= activity;
        self.activity = activity && !self.regions;
        self.contacts = Default::default();
        self.samples = Activity::default();
        Ok(())
    }
    fn stop(&mut self) -> Result<(), String> {
        self.listener = None;
        self.last_scroll = None;
        self.mouse = false;
        self.activity = false;
        self.regions = false;
        self.contacts = Default::default();
        self.moved = false;
        self.samples = Activity::default();
        Ok(())
    }
    fn drain_signals(&mut self) -> Vec<Signal> {
        let mut out = Vec::new();
        if self.regions {
            if let Some((held, tapped)) = self.contacts.sample(region_counts()) {
                out.push(Signal::KeyboardRegions(held, tapped));
            }
        }
        if !self.mouse && !self.activity {
            return out;
        }
        if let Some((x, y, continuous)) = self.listener.as_ref().and_then(|s| s.take()) {
            self.last_scroll = Some(std::time::Instant::now());
            out.push(Signal::Scroll(x, y, continuous));
        }
        let mut point = Point::default();
        let mut buttons = 0;
        if self.mouse {
            // SAFETY: point 指向有效的 POINT 缓冲区。只查询两个鼠标按钮的当前状态。
            unsafe {
                if GetCursorPos(&mut point) == 0 {
                    self.samples = Activity::default();
                    return out;
                }
                buttons =
                    u8::from(GetAsyncKeyState(1) < 0) | (u8::from(GetAsyncKeyState(2) < 0) << 1);
            }
        }
        let mut last = LastInput {
            size: std::mem::size_of::<LastInput>() as u32,
            tick: 0,
        };
        // SAFETY: 结构与 LASTINPUTINFO 布局一致，调用期间缓冲区有效。
        if self.activity && unsafe { GetLastInputInfo(&mut last) } == 0 {
            last.tick = 0;
        }
        let (moved, press, activity) = self.samples.sample((point.x, point.y), buttons, last.tick);
        let origin_changed = std::mem::take(&mut self.moved);
        if !moved && !origin_changed && press == 0 && !activity {
            return out;
        }
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64;
        if self.mouse && (moved || origin_changed) {
            let (normalized_x, normalized_y) =
                super::activity::direction(self.origin, (point.x as f64, point.y as f64));
            out.push(Signal::Pointer {
                normalized_x,
                normalized_y,
                monitor_id: None,
                occurred_at_ms: now,
            });
        }
        for (bit, side) in [(1, PetMouseButton::Left), (2, PetMouseButton::Right)] {
            if press & bit != 0 {
                out.push(Signal::MouseClick(side));
            }
        }
        // 滚动消息与活动时钟可能落在相邻帧，给滚动留出短暂的去重窗口。
        let scrolling = self
            .last_scroll
            .is_some_and(|t| t.elapsed().as_millis() < 100);
        if self.activity && activity && last.tick != 0 && !origin_changed && !scrolling {
            out.push(Signal::KeyboardPulses {
                count: 1,
                occurred_at_ms: now,
            });
        }
        out
    }
}
