pub mod activity;
#[cfg(target_os = "macos")]
pub mod macos;
#[cfg(windows)]
mod wheel;
#[cfg(windows)]
mod windows;

use crate::app_services::desktop_pet_input_service::DesktopPetInputBackend;

pub fn platform_backend() -> Box<dyn DesktopPetInputBackend> {
    #[cfg(target_os = "macos")]
    {
        return Box::new(macos::MacosDesktopPetInputBackend::default());
    }
    #[cfg(windows)]
    {
        return Box::new(windows::WindowsInput::default());
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        Box::new(crate::app_services::desktop_pet_input_service::UnavailableDesktopPetInputBackend)
    }
}
