import { caps } from './desktopPetCaps';

// 只根据活动状态选择演示落点，位置与用户的实际字符无关。
const lanes = [
  ['O', 'J', 'P', 'L', '8', 'K'],
  ['E', 'F', 'A', 'R', '3', 'D'],
].map((names) => names.map((name) => caps.find((c) => c.name === name)!));
type Kind = 'regular' | 'modifier';
type Contact = { kind: Kind; cap: (typeof caps)[number]; started: number };
// 与原生分区顺序对应；每区选取一个示意落点，屏幕方向与实体键盘相反。
const regions = [
  'A',
  'F',
  'J',
  'L',
  'F2',
  'F5',
  'F8',
  'F11',
  'X',
  'V',
  'M',
  'Period',
  'Numpad2',
  'Numpad8',
  'NumpadMinus',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
].map((name) => caps.find((cap) => cap.name === name)!);
const physicalLeft = new Set([0, 1, 4, 5, 8, 9, 15, 17, 19, 21]);
export class PetPawContacts {
  private strikeAt = [-Infinity, -Infinity];
  pressure(index: number, now: number) {
    const elapsed = now - this.strikeAt[index];
    return elapsed >= 0 && elapsed < 100 ? 4 * Math.sin((Math.PI * elapsed) / 100) : 0;
  }
  private order: number[][] = [[], []];
  zones(held: number, tapped: number, now: number) {
    for (const i of [0, 1]) {
      const stack = this.order[i].filter((zone) => held & (1 << zone));
      let tap: number | undefined;
      for (let zone = 0; zone < regions.length; zone++) {
        if (Number(physicalLeft.has(zone)) !== i) continue;
        const bit = 1 << zone;
        if (tapped & bit) {
          tap = zone;
          this.strikeAt[i] = now;
        }
        if (!(held & bit)) continue;
        const index = stack.indexOf(zone);
        if (index !== -1) {
          if (!(tapped & bit)) continue;
          stack.splice(index, 1);
        }
        stack.push(zone);
      }
      this.order[i] = stack;
      const zone = stack[stack.length - 1];
      const current = this.slots[i];
      if (zone !== undefined) {
        if (current?.cap !== regions[zone] || tap === zone)
          this.slots[i] = { kind: 'regular', cap: regions[zone], started: now };
      } else {
        if (current && now - current.started < 75) this.pulse[i] = current;
        this.slots[i] = null;
      }
      if (tap !== undefined && !(held & (1 << tap)))
        this.pulse[i] = { kind: 'regular', cap: regions[tap], started: now };
      else if (tap !== undefined) this.pulse[i] = null;
    }
  }
  private slots: (Contact | null)[] = [null, null];
  private cursor = [0, 0];
  private next = 0;
  private pulse: (Contact | null)[] = [null, null];
  tap(now: number) {
    const i = this.slots[this.next] ? 1 - this.next : this.next;
    if (this.slots[i]) return;
    const lane = lanes[i];
    this.pulse[i] = { kind: 'regular', cap: lane[this.cursor[i]++ % lane.length], started: now };
    this.next = 1 - i;
  }
  update(regular: number, modifiers: number, now: number, pressed = false) {
    // 两只爪子分别保留原位，同类数量减少时优先保留先落下的爪子。
    const wanted = {
      modifier: Math.min(modifiers, regular ? 1 : 2),
      regular: Math.min(regular, modifiers ? 1 : 2),
    };
    for (const index of [0, 1].sort(
      (a, b) => (this.slots[a]?.started ?? 0) - (this.slots[b]?.started ?? 0)
    )) {
      const slot = this.slots[index];
      if (!slot) continue;
      if (wanted[slot.kind] > 0) wanted[slot.kind]--;
      else {
        if (now - slot.started < 75) this.pulse[index] = slot;
        this.slots[index] = null;
      }
    }
    // 同帧按下并释放时，数量没有增长，仍由空闲爪完成一次敲击。
    if (pressed && !wanted.modifier && !wanted.regular) this.tap(now);
    for (const kind of ['modifier', 'regular'] as const) {
      for (let n = 0; n < wanted[kind]; n++) {
        const preferred = kind === 'modifier' ? 1 : this.next;
        const i = this.slots[preferred] ? 1 - preferred : preferred;
        const lane = lanes[i];
        const cap = kind === 'modifier' ? caps[i ? 6 : 0] : lane[this.cursor[i]++ % lane.length];
        this.slots[i] = { kind, cap, started: now };
        if (kind === 'regular') this.next = 1 - i;
      }
    }
  }
  get(index: number, now: number) {
    const pulse = this.pulse[index];
    return pulse && now - pulse.started < 90 ? pulse.cap : this.slots[index]?.cap;
  }
}
