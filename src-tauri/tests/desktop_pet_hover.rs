#![cfg(target_os = "macos")]
use cc_notice::core::desktop_pet_input::{local_hover, DesktopPetInputEvent};
#[test]
fn local_hover_maps_only_inside_unfocused_window_to_normalized_css_coordinates() {
    for scale in [1.0, 2.0] {
        let w = 320. / scale;
        let h = 368. / scale;
        for (y, flipped) in [(h * 0.25, true), (h * 0.75, false)] {
            let e = local_hover((w * 0.75, y), (w, h), flipped, false, 0).unwrap();
            assert_eq!(
                serde_json::to_value(e).unwrap(),
                serde_json::json!({"type":"local-hover","x":0.75,"y":0.25})
            );
        }
        for xy in [(-1., 2.), (w, 1.), (0., h + 1.), (f64::NAN, 5.)] {
            assert!(local_hover(xy, (w, h), true, false, 0).is_none());
        }
        for (key, buttons) in [(true, 0), (false, 1), (false, 2)] {
            assert!(local_hover((10., 10.), (w, h), true, key, buttons).is_none());
        }
        assert!(local_hover((0., 0.), (0., h), true, false, 0).is_none());
    }
    assert_eq!(
        serde_json::to_value(DesktopPetInputEvent::LocalLeave).unwrap(),
        serde_json::json!({"type":"local-leave"})
    );
}
