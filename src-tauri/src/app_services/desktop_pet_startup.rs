use crate::infrastructure::{app_paths::app_home_dir, file_config::write_string_atomic};
use std::path::Path;

const FILE: &str = "desktop-pet-startup.json";

// 启动显示独立于系统登录启动和输入授权。缺失或损坏时保持关闭。
pub fn read_preference(home: &Path) -> bool {
    std::fs::read_to_string(home.join(FILE))
        .ok()
        .and_then(|s| serde_json::from_str::<bool>(&s).ok())
        .unwrap_or(false)
}
pub fn enabled() -> bool {
    app_home_dir().is_ok_and(|home| read_preference(&home))
}
pub fn write_preference(home: &Path, enabled: bool) -> Result<(), String> {
    write_string_atomic(&home.join(FILE), if enabled { "true" } else { "false" })
}
pub fn save(enabled: bool) -> Result<(), String> {
    write_preference(&app_home_dir()?, enabled)
}
