/// 每帧只比较区域总数，未变化的长按不重复发送，释放只更新保持状态。
#[derive(Default)]
pub struct RegionFrame {
    previous: [u8; 23],
}

impl RegionFrame {
    pub fn sample(&mut self, counts: [u8; 23]) -> Option<(u32, u32)> {
        let mut held = 0;
        let mut tapped = 0;
        let mut released = false;
        for (zone, (&count, previous)) in counts.iter().zip(&mut self.previous).enumerate() {
            if count > 0 {
                held |= 1 << zone;
            }
            if count > *previous {
                tapped |= 1 << zone;
            }
            released |= count == 0 && *previous > 0;
            *previous = count;
        }
        (tapped != 0 || released).then_some((held, tapped))
    }
}

// Windows 会话活动只保留最近一帧，用来排除指针移动和按键边沿。
#[derive(Default)]
pub struct Activity {
    previous: Option<((i32, i32), u8, u32)>,
}
impl Activity {
    pub fn sample(&mut self, point: (i32, i32), buttons: u8, tick: u32) -> (bool, u8, bool) {
        let Some((last, prior, time)) = self.previous.replace((point, buttons, tick)) else {
            return (true, 0, false);
        };
        (
            point != last,
            buttons & !prior,
            point == last && buttons == prior && tick != time,
        )
    }
}

pub fn direction(eyes: (f64, f64), cursor: (f64, f64)) -> (f64, f64) {
    let dx = cursor.0 - eyes.0;
    let dy = cursor.1 - eyes.1;
    let radius = dx.hypot(dy).hypot(350.0);
    (dx / radius, dy / radius)
}

// 每一帧只传递滚动方向和有界强度，反向时立即丢弃上一方向的余量。
#[derive(Default)]
pub struct ScrollFrame {
    x: f64,
    y: f64,
    continuous: bool,
}
impl ScrollFrame {
    pub fn windows_delta(&mut self, horizontal: bool, delta: i16) {
        let step = f64::from(delta) / 120.;
        let fine = delta % 120 != 0;
        if horizontal {
            self.push(step, 0., fine)
        } else {
            self.push(0., -step, fine)
        }
    }
    pub fn push(&mut self, x: f64, y: f64, continuous: bool) {
        if (x == 0. && y == 0.) || !x.is_finite() || !y.is_finite() {
            return;
        }
        if self.continuous != continuous || self.x * x + self.y * y < 0. {
            *self = Self::default();
        }
        self.x = (self.x + x).clamp(-1., 1.);
        self.y = (self.y + y).clamp(-1., 1.);
        self.continuous = continuous;
    }
    pub fn take(&mut self) -> Option<(f64, f64, bool)> {
        let s = std::mem::take(self);
        (s.x != 0. || s.y != 0.).then_some((s.x, s.y, s.continuous))
    }
}
