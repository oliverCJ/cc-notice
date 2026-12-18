export type DesktopPetGazeTarget = { x: number; y: number };

export type DesktopPetGazeState = {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
};

const DEAD_ZONE = 0.018;
const VERTICAL_RADIUS = 0.75;
const RESPONSE = 24;

export function createDesktopPetGazeState(): DesktopPetGazeState {
  return { x: 0, y: 0, velocityX: 0, velocityY: 0 };
}

export function stepDesktopPetGaze(
  state: DesktopPetGazeState,
  target: DesktopPetGazeTarget | null,
  dtMs: number
): DesktopPetGazeState {
  const dt = Math.min(Math.max(dtMs, 0), 50) / 1000;
  if (dt === 0) return state;
  const normalized = clampToEllipse(target ?? { x: 0, y: 0 });
  const targetX = Math.abs(normalized.x) < DEAD_ZONE ? 0 : normalized.x;
  const targetY = Math.abs(normalized.y) < DEAD_ZONE ? 0 : normalized.y;
  // 临界阻尼的解析解，固定目标下相同时间的位移不随刷新率改变。
  const decay = Math.exp(-RESPONSE * dt);
  const dx = state.x - targetX,
    dy = state.y - targetY;
  const vx = state.velocityX + RESPONSE * dx,
    vy = state.velocityY + RESPONSE * dy;
  const velocityX = (state.velocityX - RESPONSE * vx * dt) * decay;
  const velocityY = (state.velocityY - RESPONSE * vy * dt) * decay;
  const next = clampToEllipse({
    x: targetX + (dx + vx * dt) * decay,
    y: targetY + (dy + vy * dt) * decay,
  });
  const settledX = Math.abs(next.x - targetX) < 0.0001 && Math.abs(velocityX) < 0.001;
  const settledY = Math.abs(next.y - targetY) < 0.0001 && Math.abs(velocityY) < 0.001;
  return {
    x: settledX ? targetX : next.x,
    y: settledY ? targetY : next.y,
    velocityX: settledX ? 0 : velocityX,
    velocityY: settledY ? 0 : velocityY,
  };
}

function clampToEllipse(value: DesktopPetGazeTarget): DesktopPetGazeTarget {
  const x = Math.max(-1, Math.min(1, value.x));
  const y = Math.max(-VERTICAL_RADIUS, Math.min(VERTICAL_RADIUS, value.y));
  const magnitude = Math.sqrt(x * x + (y / VERTICAL_RADIUS) ** 2);
  if (magnitude <= 1) return { x, y };
  return { x: x / magnitude, y: y / magnitude };
}
