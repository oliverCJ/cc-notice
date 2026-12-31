//! 只在内置桌宠的可见区域接收 AppKit 事件，不读取窗口外指针，也不激活应用。
use crate::core::desktop_pet_input::{local_hover, DesktopPetInputEvent, DESKTOP_PET_INPUT_EVENT};
use objc2::{
    define_class, msg_send,
    rc::Retained,
    runtime::{AnyObject, NSObject},
    AnyThread, DefinedClass, MainThreadMarker, MainThreadOnly,
};
use objc2_app_kit::{NSEvent, NSTrackingArea, NSTrackingAreaOptions as Options};
use objc2_foundation::{ns_string, NSDictionary};
use std::cell::Cell;
use tauri::{Emitter, Manager, WebviewWindow};

struct HoverState {
    app: tauri::AppHandle,
    label: String,
    last: Cell<f64>,
}
define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "CCNoticePetHover"]
    #[ivars = HoverState]
    struct PetHover;
    impl PetHover {
        #[unsafe(method(mouseEntered:))]
        fn entered(&self,event:&NSEvent){self.track(event)}
        #[unsafe(method(mouseExited:))]
        fn exited(&self,_event:&NSEvent){self.leave()}
        #[unsafe(method(mouseMoved:))]
        fn moved(&self,event:&NSEvent){
            self.track(event)
        }
    }
);
impl PetHover {
    fn track(&self, event: &NSEvent) {
        let Some(window) = event.window(self.mtm()) else {
            return;
        };
        if !window.isVisible() {
            return;
        }
        let Some(view) = window.contentView() else {
            return;
        };
        let point = view.convertPoint_fromView(event.locationInWindow(), None);
        let b = view.bounds();
        let Some(payload) = local_hover(
            (point.x - b.origin.x, point.y - b.origin.y),
            (b.size.width, b.size.height),
            view.isFlipped(),
            window.isKeyWindow(),
            NSEvent::pressedMouseButtons(),
        ) else {
            self.leave();
            return;
        };
        // 限制 IPC 频率；一帧内的重复输入由前端合并。
        let state = self.ivars();
        let time = event.timestamp();
        if time - state.last.get() < 1.0 / 90.0 {
            return;
        }
        state.last.set(time);
        self.send(payload);
    }
    fn send(&self, event: DesktopPetInputEvent) {
        let s = self.ivars();
        let _ = s
            .app
            .emit_to(s.label.as_str(), DESKTOP_PET_INPUT_EVENT, event);
    }
    fn leave(&self) {
        if self.ivars().last.replace(f64::NEG_INFINITY).is_finite() {
            self.send(DesktopPetInputEvent::LocalLeave)
        }
    }
}

pub(super) fn configure(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    let handle = window.clone();
    window
        .run_on_main_thread(move || {
            let Some(mtm) = MainThreadMarker::new() else {
                return;
            };
            let Ok(raw) = handle.ns_window() else { return };
            // SAFETY: Tauri 的 macOS ns_window 返回当前主线程有效的 NSWindow；不保存裸指针。
            let Some(native) = (unsafe { raw.cast::<objc2_app_kit::NSWindow>().as_ref() }) else {
                return;
            };
            let Some(view) = native.contentView() else {
                return;
            };
            for area in view.trackingAreas().iter() {
                if area
                    .owner()
                    .is_some_and(|owner| owner.downcast_ref::<PetHover>().is_some())
                {
                    if enabled {
                        return;
                    }
                    view.removeTrackingArea(&area);
                    return;
                }
            }
            if !enabled {
                return;
            }
            let obj = PetHover::alloc(mtm).set_ivars(HoverState {
                app: handle.app_handle().clone(),
                label: handle.label().to_owned(),
                last: Cell::new(f64::NEG_INFINITY),
            });
            // SAFETY: 子类只增加 Rust 状态，使用 NSObject 的默认初始化器。
            let owner: Retained<PetHover> = unsafe { msg_send![super(obj), init] };
            // NSTrackingArea.owner 是弱引用。只由区域的 userInfo 保活，移除区域即可释放。
            let info = NSDictionary::from_slices(&[ns_string!("CCNoticePetHover")], &[&*owner]);
            let options = Options::MouseMoved
                | Options::MouseEnteredAndExited
                | Options::ActiveAlways
                | Options::InVisibleRect;
            // SAFETY: owner 实现上述三个选择器，字典中的键和对象均为 Objective-C 对象。
            let area = unsafe {
                let info = Retained::cast_unchecked::<NSDictionary<AnyObject, AnyObject>>(info);
                NSTrackingArea::initWithRect_options_owner_userInfo(
                    NSTrackingArea::alloc(),
                    view.bounds(),
                    options,
                    Some(&owner),
                    Some(&info),
                )
            };
            view.addTrackingArea(&area);
        })
        .map_err(|e| e.to_string())
}
