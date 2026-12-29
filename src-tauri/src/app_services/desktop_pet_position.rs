use super::desktop_surface_service::{fit_pet, DesktopSurfaceBounds, DesktopSurfaceMonitor};
use crate::infrastructure::file_config::write_string_atomic;
use serde::{Deserialize, Serialize};
use std::path::Path;

const FILE: &str = "desktop-pet-position.json";

// 与当前窗口边界分开。窗口移动、临时主屏回退和缩放都不能写入此偏好。
#[derive(Debug, Clone, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PetHome {
    pub monitor_id: String,
    pub x: f64,
    pub y: f64,
}
impl PetHome {
    fn valid(&self) -> bool {
        !self.monitor_id.trim().is_empty()
            && (0.0..=1.0).contains(&self.x)
            && (0.0..=1.0).contains(&self.y)
    }
}

pub fn load(home: &Path) -> Option<PetHome> {
    let bytes = std::fs::read(home.join(FILE)).ok()?;
    serde_json::from_slice::<Option<PetHome>>(&bytes)
        .ok()
        .flatten()
        .filter(PetHome::valid)
}
pub fn save(home: &Path, value: Option<&PetHome>) -> Result<(), String> {
    if value.is_some_and(|v| !v.valid()) {
        return Err("invalid pet position".into());
    }
    write_string_atomic(
        &home.join(FILE),
        &serde_json::to_string(&value).map_err(|e| e.to_string())?,
    )
}
pub fn resolve<'a>(
    screens: &'a [DesktopSurfaceMonitor],
    home: Option<&PetHome>,
    percent: u32,
) -> Option<(&'a DesktopSurfaceMonitor, DesktopSurfaceBounds)> {
    let preferred = home.filter(|v| v.valid()).and_then(|v| {
        let mut found = screens.iter().filter(|m| m.id == v.monitor_id);
        let screen = found.next()?;
        found.next().is_none().then_some((screen, v.x, v.y))
    });
    let (screen, x, y) = match preferred {
        Some(v) => v,
        None => (
            screens
                .iter()
                .find(|m| m.primary)
                .or_else(|| screens.first())?,
            1.,
            1.,
        ),
    };
    let a = screen.work_area;
    // 与 fit_pet 使用同一物理像素口径；屏幕可有负原点，不再乘缩放系数。
    let mut b = fit_pet(a, a, percent);
    b.x = a.x + ((a.width - b.width) as f64 * x).round() as i32;
    b.y = a.y + ((a.height - b.height) as f64 * y).round() as i32;
    Some((screen, b))
}

/// macOS 的跨屏窗口指令接受全局逻辑点。工作区原点和尺寸已经乘过目标屏倍率，
/// 此处必须一起还原，不能让窗口库在移动前按来源屏的倍率反算。
pub fn mac_window_frame(
    bounds: DesktopSurfaceBounds,
    scale_factor_milli: u32,
) -> (f64, f64, f64, f64) {
    let scale = if scale_factor_milli == 0 {
        1.0
    } else {
        scale_factor_milli as f64 / 1000.0
    };
    (
        bounds.x as f64 / scale,
        bounds.y as f64 / scale,
        bounds.width as f64 / scale,
        bounds.height as f64 / scale,
    )
}
