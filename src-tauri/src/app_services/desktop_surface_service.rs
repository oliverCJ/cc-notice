use std::collections::HashMap;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::infrastructure::file_config;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSurfaceBounds {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSurfaceMonitor {
    pub id: String,
    pub work_area: DesktopSurfaceBounds,
    pub scale_factor_milli: u32,
    pub primary: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSurfaceConfig {
    pub id: String,
    pub transparent: bool,
    pub always_on_top: bool,
    pub skip_taskbar: bool,
    pub selected_monitor_id: Option<String>,
    pub bounds: DesktopSurfaceBounds,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum DesktopSurfaceVisibility {
    Visible,
    HiddenByUser,
    HiddenByRuntime,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum DesktopSurfaceHitRegion {
    ModelBody,
    Head,
    Tail,
    Bubble,
    Panel,
    Transparent,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSurfaceState {
    pub id: String,
    #[serde(default = "default_true")]
    pub transparent: bool,
    #[serde(default = "default_true")]
    pub always_on_top: bool,
    #[serde(default = "default_true")]
    pub skip_taskbar: bool,
    #[serde(default = "default_true")]
    pub ignore_cursor_events: bool,
    pub visibility: DesktopSurfaceVisibility,
    #[serde(default)]
    pub selected_monitor_id: Option<String>,
    pub bounds: DesktopSurfaceBounds,
    #[serde(default = "default_scale_factor_milli")]
    pub scale_factor_milli: u32,
}

#[derive(Debug)]
pub struct DesktopSurfaceService {
    surfaces: HashMap<String, DesktopSurfaceState>,
    monitors: HashMap<String, DesktopSurfaceMonitor>,
    state_path: Option<PathBuf>,
}

impl Default for DesktopSurfaceService {
    fn default() -> Self {
        Self {
            surfaces: HashMap::new(),
            monitors: HashMap::new(),
            state_path: None,
        }
    }
}

impl DesktopSurfaceService {
    pub fn from_state_path(state_path: PathBuf) -> Result<Self, String> {
        let surfaces = if state_path.exists() {
            let content = file_config::read_to_string(&state_path)?;
            serde_json::from_str::<Vec<DesktopSurfaceState>>(&content)
                .map_err(|error| error.to_string())?
                .into_iter()
                .map(|surface| (surface.id.clone(), surface))
                .collect()
        } else {
            HashMap::new()
        };
        Ok(Self {
            surfaces,
            monitors: HashMap::new(),
            state_path: Some(state_path),
        })
    }

    pub fn register(&mut self, config: DesktopSurfaceConfig) -> DesktopSurfaceState {
        let state = DesktopSurfaceState {
            id: config.id.clone(),
            transparent: config.transparent,
            always_on_top: config.always_on_top,
            skip_taskbar: config.skip_taskbar,
            ignore_cursor_events: config.transparent,
            visibility: DesktopSurfaceVisibility::Visible,
            selected_monitor_id: config.selected_monitor_id,
            bounds: config.bounds,
            scale_factor_milli: 1000,
        };
        self.surfaces.insert(config.id, state.clone());
        self.persist_best_effort("register");
        state
    }

    pub fn state(&self, surface_id: &str) -> Option<DesktopSurfaceState> {
        self.surfaces.get(surface_id).cloned()
    }

    pub fn show(&mut self, surface_id: &str) -> Result<DesktopSurfaceState, String> {
        let state = {
            let state = self.surface_mut(surface_id)?;
            state.visibility = DesktopSurfaceVisibility::Visible;
            state.clone()
        };
        self.persist_best_effort("show");
        Ok(state)
    }

    pub fn hide(
        &mut self,
        surface_id: &str,
        user_initiated: bool,
    ) -> Result<DesktopSurfaceState, String> {
        let state = {
            let state = self.surface_mut(surface_id)?;
            state.visibility = if user_initiated {
                DesktopSurfaceVisibility::HiddenByUser
            } else {
                DesktopSurfaceVisibility::HiddenByRuntime
            };
            state.clone()
        };
        self.persist_best_effort("hide");
        Ok(state)
    }

    pub fn apply_runtime_visibility(
        &mut self,
        surface_id: &str,
        visible: bool,
    ) -> Result<DesktopSurfaceState, String> {
        let state = self.surface_mut(surface_id)?;
        if state.visibility == DesktopSurfaceVisibility::HiddenByUser {
            return Ok(state.clone());
        }
        state.visibility = if visible {
            DesktopSurfaceVisibility::Visible
        } else {
            DesktopSurfaceVisibility::HiddenByRuntime
        };
        Ok(state.clone())
    }

    pub fn update_hit_region(
        &mut self,
        surface_id: &str,
        region: DesktopSurfaceHitRegion,
    ) -> Result<DesktopSurfaceState, String> {
        let state = self.surface_mut(surface_id)?;
        state.ignore_cursor_events = region == DesktopSurfaceHitRegion::Transparent;
        Ok(state.clone())
    }

    pub fn select_monitor(
        &mut self,
        surface_id: &str,
        monitor_id: &str,
    ) -> Result<DesktopSurfaceState, String> {
        let state = {
            let state = self.surface_mut(surface_id)?;
            state.selected_monitor_id = Some(monitor_id.to_string());
            state.clone()
        };
        self.persist_best_effort("select monitor");
        Ok(state)
    }

    pub fn update_bounds(
        &mut self,
        surface_id: &str,
        bounds: DesktopSurfaceBounds,
    ) -> Result<DesktopSurfaceState, String> {
        let state = {
            let state = self.surface_mut(surface_id)?;
            state.bounds = bounds;
            state.clone()
        };
        self.persist_best_effort("update bounds");
        Ok(state)
    }

    pub fn update_monitor(
        &mut self,
        surface_id: &str,
        monitor: &DesktopSurfaceMonitor,
    ) -> Result<DesktopSurfaceState, String> {
        let previous_monitor = self.monitors.get(&monitor.id).cloned();
        self.monitors.insert(monitor.id.clone(), monitor.clone());
        let state = self.surface_mut(surface_id)?;
        state.selected_monitor_id = Some(monitor.id.clone());
        if let Some(previous) = previous_monitor {
            state.bounds = adapt_bounds_for_monitor_change(state.bounds, &previous, monitor);
        } else {
            state.bounds = clamp_surface_bounds(state.bounds, monitor.work_area);
        }
        state.scale_factor_milli = monitor.scale_factor_milli;
        Ok(state.clone())
    }

    pub fn reconcile_monitors(
        &mut self,
        surface_id: &str,
        monitors: &[DesktopSurfaceMonitor],
    ) -> Result<DesktopSurfaceState, String> {
        if monitors.is_empty() {
            return Err("desktop surface requires at least one monitor".to_string());
        }
        for monitor in monitors {
            self.monitors.insert(monitor.id.clone(), monitor.clone());
        }
        let selected_id = self
            .surfaces
            .get(surface_id)
            .ok_or_else(|| "desktop surface not found".to_string())?
            .selected_monitor_id
            .clone();
        let selected = selected_id
            .as_ref()
            .and_then(|id| monitors.iter().find(|monitor| &monitor.id == id))
            .or_else(|| monitors.iter().find(|monitor| monitor.primary))
            .unwrap_or(&monitors[0])
            .clone();
        let state = self.surface_mut(surface_id)?;
        state.selected_monitor_id = Some(selected.id.clone());
        state.bounds = clamp_surface_bounds(state.bounds, selected.work_area);
        state.scale_factor_milli = selected.scale_factor_milli;
        Ok(state.clone())
    }

    fn persist_best_effort(&self, operation: &str) {
        if let Err(error) = self.persist() {
            tracing::warn!(
                operation,
                error,
                "desktop surface state persistence unavailable"
            );
        }
    }

    fn persist(&self) -> Result<(), String> {
        let Some(path) = &self.state_path else {
            return Ok(());
        };
        let mut surfaces = self.surfaces.values().cloned().collect::<Vec<_>>();
        surfaces.sort_by(|left, right| left.id.cmp(&right.id));
        let content = serde_json::to_string_pretty(&surfaces).map_err(|error| error.to_string())?;
        file_config::write_string_atomic(path, &content)
    }

    fn surface_mut(&mut self, surface_id: &str) -> Result<&mut DesktopSurfaceState, String> {
        self.surfaces
            .get_mut(surface_id)
            .ok_or_else(|| "desktop surface not found".to_string())
    }
}

fn adapt_bounds_for_monitor_change(
    bounds: DesktopSurfaceBounds,
    previous: &DesktopSurfaceMonitor,
    next: &DesktopSurfaceMonitor,
) -> DesktopSurfaceBounds {
    let previous_scale = previous.scale_factor_milli.max(1) as f64;
    let next_scale = next.scale_factor_milli.max(1) as f64;
    let ratio = next_scale / previous_scale;
    let relative_x = bounds.x - previous.work_area.x;
    let relative_y = bounds.y - previous.work_area.y;
    clamp_surface_bounds(
        DesktopSurfaceBounds {
            x: next.work_area.x + (relative_x as f64 * ratio).round() as i32,
            y: next.work_area.y + (relative_y as f64 * ratio).round() as i32,
            width: (bounds.width as f64 * ratio).round() as u32,
            height: (bounds.height as f64 * ratio).round() as u32,
        },
        next.work_area,
    )
}

fn default_true() -> bool {
    true
}

fn default_scale_factor_milli() -> u32 {
    1000
}

pub fn adapt_surface_bounds(
    bounds: DesktopSurfaceBounds,
    source_work_area: DesktopSurfaceBounds,
    target_work_area: DesktopSurfaceBounds,
) -> DesktopSurfaceBounds {
    if source_work_area.width == 0 || source_work_area.height == 0 {
        return clamp_surface_bounds(bounds, target_work_area);
    }
    let relative_x = (bounds.x - source_work_area.x) as f64 / source_work_area.width as f64;
    let relative_y = (bounds.y - source_work_area.y) as f64 / source_work_area.height as f64;
    clamp_surface_bounds(
        DesktopSurfaceBounds {
            x: target_work_area.x + (relative_x * target_work_area.width as f64).round() as i32,
            y: target_work_area.y + (relative_y * target_work_area.height as f64).round() as i32,
            width: bounds.width,
            height: bounds.height,
        },
        target_work_area,
    )
}

pub fn clamp_surface_bounds(
    bounds: DesktopSurfaceBounds,
    work_area: DesktopSurfaceBounds,
) -> DesktopSurfaceBounds {
    let width = bounds.width.min(work_area.width);
    let height = bounds.height.min(work_area.height);
    let max_x = work_area.x + work_area.width.saturating_sub(width) as i32;
    let max_y = work_area.y + work_area.height.saturating_sub(height) as i32;
    DesktopSurfaceBounds {
        x: bounds.x.clamp(work_area.x, max_x),
        y: bounds.y.clamp(work_area.y, max_y),
        width,
        height,
    }
}

// 角色以底边中心为缩放原点。预留的气泡高度固定，不随消息显隐改变。
pub fn fit_pet(
    old: DesktopSurfaceBounds,
    area: DesktopSurfaceBounds,
    percent: u32,
) -> DesktopSurfaceBounds {
    let width = (320 * percent.clamp(60, 160) / 100)
        .min(area.width)
        .min(area.height.saturating_mul(320) / 368);
    // 高分屏可能将窗口尺寸舍入到相邻物理像素。此时直接保留原窗口，
    // 不把高度误差作为下一次缩放的位移，否则每次事件都会向下累加。
    let height = (width * 368 + 160) / 320;
    if old.width.abs_diff(width) <= 1 && old.height.abs_diff(height) <= 1 {
        return clamp_surface_bounds(old, area);
    }
    clamp_surface_bounds(
        DesktopSurfaceBounds {
            x: old.x + (old.width as i32 - width as i32) / 2,
            y: old.y + old.height as i32 - height as i32,
            width,
            height,
        },
        area,
    )
}
