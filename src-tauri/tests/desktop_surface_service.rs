use cc_notice::app_services::desktop_surface_service::{
    DesktopSurfaceBounds, DesktopSurfaceConfig, DesktopSurfaceHitRegion, DesktopSurfaceMonitor,
    DesktopSurfaceService, DesktopSurfaceVisibility,
};

#[test]
fn registers_transparent_always_on_top_surface_with_stable_flags() {
    let mut service = DesktopSurfaceService::default();
    let state = service.register(DesktopSurfaceConfig {
        id: "desktop-pet".to_string(),
        transparent: true,
        always_on_top: true,
        skip_taskbar: true,
        selected_monitor_id: Some("primary".to_string()),
        bounds: bounds(1700, 700, 260, 260),
    });

    assert!(state.transparent);
    assert!(state.always_on_top);
    assert!(state.skip_taskbar);
    assert!(state.ignore_cursor_events);
    assert_eq!(DesktopSurfaceVisibility::Visible, state.visibility);
}

#[test]
fn persists_user_hidden_intent_until_explicit_show() {
    let mut service = service_with_surface();

    service
        .hide("desktop-pet", true)
        .expect("surface should hide");
    service
        .apply_runtime_visibility("desktop-pet", true)
        .expect("runtime show should be ignored");
    assert_eq!(
        DesktopSurfaceVisibility::HiddenByUser,
        service.state("desktop-pet").unwrap().visibility
    );

    service
        .show("desktop-pet")
        .expect("explicit show should work");
    assert_eq!(
        DesktopSurfaceVisibility::Visible,
        service.state("desktop-pet").unwrap().visibility
    );
}

#[test]
fn restores_user_hidden_monitor_and_bounds_from_persisted_state() {
    let root = std::env::temp_dir().join(format!(
        "cc-notice-desktop-surface-state-{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let state_path = root.join("desktop-pet-state.json");
    let mut service = DesktopSurfaceService::from_state_path(state_path.clone()).unwrap();
    service.register(DesktopSurfaceConfig {
        id: "desktop-pet".to_string(),
        transparent: true,
        always_on_top: true,
        skip_taskbar: true,
        selected_monitor_id: Some("monitor-2".to_string()),
        bounds: bounds(100, 120, 320, 320),
    });
    service.hide("desktop-pet", true).unwrap();
    service.select_monitor("desktop-pet", "monitor-2").unwrap();
    service
        .update_bounds("desktop-pet", bounds(200, 220, 360, 360))
        .unwrap();

    let restored = DesktopSurfaceService::from_state_path(state_path).unwrap();
    let state = restored.state("desktop-pet").unwrap();

    assert_eq!(DesktopSurfaceVisibility::HiddenByUser, state.visibility);
    assert_eq!(Some("monitor-2"), state.selected_monitor_id.as_deref());
    assert_eq!(bounds(200, 220, 360, 360), state.bounds);
}

#[test]
fn keeps_surface_operable_when_persistence_is_unavailable() {
    let root = std::env::temp_dir().join(format!(
        "cc-notice-desktop-surface-unwritable-{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let blocker = root.join("blocker");
    std::fs::write(&blocker, "not a directory").unwrap();
    let mut service = DesktopSurfaceService::from_state_path(blocker.join("state.json")).unwrap();
    service.register(DesktopSurfaceConfig {
        id: "desktop-pet".to_string(),
        transparent: true,
        always_on_top: true,
        skip_taskbar: true,
        selected_monitor_id: Some("primary".to_string()),
        bounds: bounds(100, 120, 320, 320),
    });

    let hidden = service
        .hide("desktop-pet", true)
        .expect("hide should remain operable");
    let shown = service
        .show("desktop-pet")
        .expect("show should remain operable");

    assert_eq!(DesktopSurfaceVisibility::HiddenByUser, hidden.visibility);
    assert_eq!(DesktopSurfaceVisibility::Visible, shown.visibility);
}

#[test]
fn migrates_legacy_surface_state_with_safe_defaults() {
    let root = std::env::temp_dir().join(format!(
        "cc-notice-desktop-surface-legacy-{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let state_path = root.join("desktop-pet-state.json");
    std::fs::write(
        &state_path,
        r#"[{"id":"desktop-pet","visibility":"hidden-by-user","selectedMonitorId":"monitor-2","bounds":{"x":200,"y":220,"width":360,"height":360}}]"#,
    )
    .unwrap();

    let service = DesktopSurfaceService::from_state_path(state_path).unwrap();
    let state = service.state("desktop-pet").unwrap();

    assert!(state.transparent);
    assert!(state.always_on_top);
    assert!(state.skip_taskbar);
    assert!(state.ignore_cursor_events);
    assert_eq!(1000, state.scale_factor_milli);
    assert_eq!(DesktopSurfaceVisibility::HiddenByUser, state.visibility);
    assert_eq!(Some("monitor-2"), state.selected_monitor_id.as_deref());
    assert_eq!(bounds(200, 220, 360, 360), state.bounds);
}

#[test]
fn switches_cursor_passthrough_from_hit_test_region() {
    let mut service = service_with_surface();

    service
        .update_hit_region("desktop-pet", DesktopSurfaceHitRegion::ModelBody)
        .expect("model hit should apply");
    assert!(!service.state("desktop-pet").unwrap().ignore_cursor_events);

    service
        .update_hit_region("desktop-pet", DesktopSurfaceHitRegion::Transparent)
        .expect("transparent hit should apply");
    assert!(service.state("desktop-pet").unwrap().ignore_cursor_events);
}

#[test]
fn adapts_bounds_when_selected_monitor_is_removed() {
    let mut service = service_with_surface();
    let monitors = vec![DesktopSurfaceMonitor {
        id: "primary".to_string(),
        work_area: bounds(0, 0, 1920, 1080),
        scale_factor_milli: 1000,
        primary: true,
    }];

    let state = service
        .reconcile_monitors("desktop-pet", &monitors)
        .expect("monitor fallback should apply");

    assert_eq!(Some("primary"), state.selected_monitor_id.as_deref());
    assert!(state.bounds.x >= 0);
    assert!(state.bounds.y >= 0);
    assert!(state.bounds.x + state.bounds.width as i32 <= 1920);
    assert!(state.bounds.y + state.bounds.height as i32 <= 1080);
}

#[test]
fn preserves_logical_position_across_dpi_change() {
    let mut service = service_with_surface();
    let before = DesktopSurfaceMonitor {
        id: "secondary".to_string(),
        work_area: bounds(1920, 0, 1920, 1080),
        scale_factor_milli: 1000,
        primary: false,
    };
    let after = DesktopSurfaceMonitor {
        id: "secondary".to_string(),
        work_area: bounds(1920, 0, 2880, 1620),
        scale_factor_milli: 1500,
        primary: false,
    };

    service
        .update_monitor("desktop-pet", &before)
        .expect("initial monitor should apply");
    let state = service
        .update_monitor("desktop-pet", &after)
        .expect("dpi update should apply");

    assert_eq!(2625, state.bounds.x);
    assert_eq!(1050, state.bounds.y);
    assert_eq!(390, state.bounds.width);
    assert_eq!(390, state.bounds.height);
}

fn service_with_surface() -> DesktopSurfaceService {
    let mut service = DesktopSurfaceService::default();
    service.register(DesktopSurfaceConfig {
        id: "desktop-pet".to_string(),
        transparent: true,
        always_on_top: true,
        skip_taskbar: true,
        selected_monitor_id: Some("secondary".to_string()),
        bounds: bounds(2390, 700, 260, 260),
    });
    service
}

fn bounds(x: i32, y: i32, width: u32, height: u32) -> DesktopSurfaceBounds {
    DesktopSurfaceBounds {
        x,
        y,
        width,
        height,
    }
}

#[test]
fn pet_size_is_clamped_on_small_negative_monitor() {
    use cc_notice::app_services::desktop_surface_service::fit_pet;
    let b = fit_pet(
        bounds(1700, 800, 320, 320),
        bounds(-420, -200, 420, 300),
        160,
    );
    assert!(
        b.x >= -420 && b.y >= -200 && b.x + b.width as i32 <= 0 && b.y + b.height as i32 <= 100
    );
    assert!(b.height > b.width);
}

#[test]
fn rounded_pet_height_does_not_accumulate_vertical_drift() {
    use cc_notice::app_services::desktop_surface_service::fit_pet;
    let area = bounds(-1920, 0, 1920, 1080);
    // 模拟 110% 在高分屏上回读相邻的物理像素。
    for height in [404, 405, 406] {
        let mut observed = bounds(-800, 180, 352, height);
        for _ in 0..100 {
            let next = fit_pet(observed, area, 110);
            observed = bounds(next.x, next.y, 352, height);
        }
        assert_eq!(observed.y, 180);
        let edge = fit_pet(bounds(-800, 850, 352, height), area, 110);
        assert_eq!(edge.y + height as i32, 1080);
        assert_eq!(fit_pet(edge, area, 110), edge);
    }
}

#[test]
fn resize_round_trip_preserves_bottom_and_center() {
    use cc_notice::app_services::desktop_surface_service::fit_pet;
    let area = bounds(0, 0, 1920, 1080);
    let initial = bounds(720, 430, 320, 368);
    let mut current = initial;
    for size in (60..=160).step_by(5).chain([100]) {
        current = fit_pet(current, area, size);
        assert_eq!(current.y + current.height as i32, 798);
        assert_eq!(current.x + current.width as i32 / 2, 880);
    }
    assert_eq!(current, initial);
}
