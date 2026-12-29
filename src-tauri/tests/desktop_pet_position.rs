use cc_notice::app_services::{
    desktop_pet_position::{load, resolve, save, PetHome},
    desktop_surface_service::{DesktopSurfaceBounds as B, DesktopSurfaceMonitor as M},
};
fn monitors() -> Vec<M> {
    vec![
        M {
            id: "main".into(),
            primary: true,
            work_area: B {
                x: 0,
                y: 30,
                width: 1440,
                height: 810,
            },
            scale_factor_milli: 1000,
        },
        M {
            id: "left".into(),
            primary: false,
            work_area: B {
                x: -1920,
                y: 0,
                width: 1920,
                height: 1080,
            },
            scale_factor_milli: 2000,
        },
    ]
}
fn home() -> PetHome {
    PetHome {
        monitor_id: "left".into(),
        x: 0.5,
        y: 1.,
    }
}
#[test]
fn physical_pixels_and_missing_or_ambiguous_display() {
    let mut m = monitors();
    let h = home();
    let (screen, b) = resolve(&m, Some(&h), 100).unwrap();
    assert_eq!(screen.id, "left");
    assert_eq!((b.x, b.y, b.width, b.height), (-1120, 712, 320, 368));
    let (_, b) = resolve(&m[..1], Some(&h), 100).unwrap();
    assert_eq!((b.x, b.y), (1120, 472));
    m.push(m[1].clone());
    assert_eq!(resolve(&m, Some(&h), 100).unwrap().0.id, "main");
    assert!(resolve(&[], None, 100).is_none());
    m[0].work_area.width = 100;
    let (_, b) = resolve(&m, None, 160).unwrap();
    assert_eq!(b.width, 100);
    assert!(b.y >= 30)
}
#[test]
fn only_an_explicit_save_replaces_home() {
    let dir = std::env::temp_dir().join(format!("pet-home-{}", uuid::Uuid::new_v4()));
    assert!(load(&dir).is_none());
    let mut h = home();
    save(&dir, Some(&h)).unwrap();
    assert_eq!(load(&dir), Some(h.clone()));
    let _ = resolve(&monitors()[..1], Some(&h), 160);
    assert_eq!(load(&dir), Some(h.clone()));
    h.x = 1.2;
    assert!(save(&dir, Some(&h)).is_err());
    h.x = f64::NAN;
    assert!(save(&dir, Some(&h)).is_err());
    assert_eq!(load(&dir), Some(home()));
    let file = dir.join("desktop-pet-position.json");
    assert!(save(&file, Some(&home())).is_err());
    save(&dir, None).unwrap();
    assert!(load(&dir).is_none());
    std::fs::write(&file, "bad").unwrap();
    assert!(load(&dir).is_none());
    assert_eq!(file.parent(), Some(dir.as_path()));
    std::fs::remove_file(file).unwrap();
    std::fs::remove_dir(dir).unwrap();
}

#[test]
fn first_move_uses_target_scale_for_origin_and_size_without_dragging() {
    use cc_notice::app_services::desktop_pet_position::mac_window_frame;
    let mut screens = monitors();
    screens[0].scale_factor_milli = 2000;
    let other = &mut screens[1];
    other.scale_factor_milli = 1000;
    other.work_area = B {
        x: 1440,
        y: 24,
        width: 1920,
        height: 1080,
    };
    let preferred = PetHome {
        x: 1.,
        y: 1.,
        monitor_id: "left".into(),
    };
    let (m, b) = resolve(&screens, Some(&preferred), 100).unwrap();
    assert_eq!(
        mac_window_frame(b, m.scale_factor_milli),
        (3040., 736., 320., 368.)
    );
    let screens = monitors();
    let (m, b) = resolve(&screens, Some(&preferred), 100).unwrap();
    assert_eq!(
        mac_window_frame(b, m.scale_factor_milli),
        (-160., 356., 160., 184.)
    );
    assert_eq!(
        mac_window_frame(
            B {
                x: -300,
                y: 375,
                width: 400,
                height: 460
            },
            1250
        ),
        (-240., 300., 320., 368.)
    );
}
