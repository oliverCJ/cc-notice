// 面向角色排列，越靠近观众的行越宽。
const rows = [
  ['ControlRight', 'AltRight', 'MetaRight', 'Space', 'MetaLeft', 'AltLeft', 'ControlLeft'],
  ['ShiftRight', 'Slash', 'Period', 'Comma', 'M', 'N', 'B', 'V', 'C', 'X', 'Z', 'ShiftLeft'],
  ['Enter', 'Semicolon', 'L', 'K', 'J', 'H', 'G', 'F', 'D', 'S', 'A', 'CapsLock'],
  ['BracketRight', 'BracketLeft', 'P', 'O', 'I', 'U', 'Y', 'T', 'R', 'E', 'W', 'Q', 'Tab'],
  ['Backspace', '0', '9', '8', '7', '6', '5', '4', '3', '2', '1', 'Escape'],
  Array.from({ length: 12 }, (_, i) => `F${12 - i}`),
];
// 数字小键盘在角色右手，即画面左侧。保留原外框与鼠标间距。
const pad = [
  ['NumpadEnter', 'NumpadDecimal', 'Numpad0'],
  ['Numpad3', 'Numpad2', 'Numpad1'],
  ['Numpad6', 'Numpad5', 'Numpad4'],
  ['Numpad9', 'Numpad8', 'Numpad7'],
  ['NumpadPlus', 'NumpadMinus', 'NumpadMultiply'],
  ['NumpadEqual', 'NumpadDivide', 'NumpadClear'],
];
export const capRows = rows.map((row, r) => {
  const y = 228 + 7.5 * r;
  const start = 73 - r * 2,
    end = 224 + r * 2;
  const pitch = (end - start) / row.length;
  const main = row.map((name, i) => ({
    name,
    y,
    x: r === 0 ? [73, 86, 99, 112, 185, 198, 211][i] : start + i * pitch,
    width: r === 0 ? [11, 11, 11, 71, 11, 11, 11][i] : pitch - 1.5,
  }));
  return main.concat(pad[r].map((name, i) => ({ name, x: 37 - r * 2 + i * 10.5, y, width: 9 })));
});
export const caps = capRows.flat();
