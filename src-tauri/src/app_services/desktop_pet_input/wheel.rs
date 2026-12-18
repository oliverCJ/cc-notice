use super::activity::ScrollFrame;
use std::{
    cell::RefCell,
    ffi::c_void,
    ptr::null_mut,
    sync::{mpsc, Arc, Mutex},
    thread,
};

// 只订阅鼠标滚动，回调不阻塞、不拦截消息，窗口隐藏时退出消息循环。
const WHEEL: usize = 0x020a;
const HWHEEL: usize = 0x020e;
const QUIT: u32 = 0x0012;
#[repr(C)]
#[derive(Default)]
struct Message {
    window: usize,
    message: u32,
    wparam: usize,
    lparam: isize,
    time: u32,
    x: i32,
    y: i32,
    private: u32,
}
#[repr(C)]
struct MouseData {
    x: i32,
    y: i32,
    data: u32,
    flags: u32,
    time: u32,
    extra: usize,
}
type Handle = *mut c_void;
#[link(name = "user32")]
unsafe extern "system" {
    fn SetWindowsHookExW(
        kind: i32,
        callback: unsafe extern "system" fn(i32, usize, isize) -> isize,
        module: Handle,
        thread: u32,
    ) -> Handle;
    fn UnhookWindowsHookEx(hook: Handle) -> i32;
    fn CallNextHookEx(hook: Handle, code: i32, wp: usize, lp: isize) -> isize;
    fn GetMessageW(msg: *mut Message, window: Handle, min: u32, max: u32) -> i32;
    fn PeekMessageW(msg: *mut Message, window: Handle, min: u32, max: u32, flags: u32) -> i32;
    fn PostThreadMessageW(thread: u32, msg: u32, wp: usize, lp: isize) -> i32;
}
#[link(name = "kernel32")]
unsafe extern "system" {
    fn GetCurrentThreadId() -> u32;
    fn GetModuleHandleW(name: *const u16) -> Handle;
}
type Frame = Arc<Mutex<ScrollFrame>>;
thread_local! {static FRAME:RefCell<Option<Frame>>=const{RefCell::new(None)};}
unsafe extern "system" fn wheel(code: i32, wp: usize, lp: isize) -> isize {
    if code == 0 && matches!(wp, WHEEL | HWHEEL) && lp != 0 {
        // SAFETY: WH_MOUSE_LL 的 HC_ACTION 在回调期间提供有效的 MSLLHOOKSTRUCT。
        let delta = unsafe { (*(lp as *const MouseData)).data >> 16 } as i16;
        FRAME.with(|slot| {
            if let Some(frame) = slot.borrow().as_ref() {
                if let Ok(mut s) = frame.try_lock() {
                    s.windows_delta(wp == HWHEEL, delta);
                }
            }
        });
    }
    unsafe { CallNextHookEx(null_mut(), code, wp, lp) }
}
pub struct WheelListener {
    frame: Frame,
    id: u32,
    worker: Option<thread::JoinHandle<()>>,
}
impl WheelListener {
    pub fn start() -> Result<Self, String> {
        let frame = Frame::default();
        let shared = frame.clone();
        let (tx, rx) = mpsc::sync_channel(1);
        let worker = thread::Builder::new()
            .name("pet-scroll".into())
            .spawn(move || {
                let mut msg = Message::default();
                FRAME.with(|slot| slot.replace(Some(shared)));
                // SAFETY: 消息队列、钩子和回调均在同一线程建立和清理。
                unsafe {
                    PeekMessageW(&mut msg, null_mut(), 0, 0, 0);
                    let hook = SetWindowsHookExW(14, wheel, GetModuleHandleW(std::ptr::null()), 0);
                    if hook.is_null() {
                        let _ = tx.send(Err(std::io::Error::last_os_error().to_string()));
                        return;
                    }
                    if tx.send(Ok(GetCurrentThreadId())).is_ok() {
                        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {}
                    }
                    UnhookWindowsHookEx(hook);
                }
            })
            .map_err(|e| e.to_string())?;
        let id = rx.recv().map_err(|e| e.to_string())??;
        Ok(Self {
            frame,
            id,
            worker: Some(worker),
        })
    }
    pub fn take(&self) -> Option<(f64, f64, bool)> {
        self.frame.lock().ok()?.take()
    }
}
impl Drop for WheelListener {
    fn drop(&mut self) {
        if let Some(worker) = self.worker.take() {
            if worker.is_finished() || unsafe { PostThreadMessageW(self.id, QUIT, 0, 0) } != 0 {
                let _ = worker.join();
            } else {
                tracing::warn!("desktop pet scroll listener stop failed");
            }
        }
    }
}
