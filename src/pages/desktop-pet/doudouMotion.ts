import { smoothStep } from './calicoMotion';
import { lipScale } from './catMouth';

export const lipY = 118;

// 豆豆只在第一段巡视时仰望。先看、再歪头，放下脑袋时视线多停一会。
export function doudouIdle(quiet: number) {
  const lookUp = smoothStep((quiet - 4040) / 960) * smoothStep((6900 - quiet) / 800);
  const attention = smoothStep((quiet - 3700) / 510) * smoothStep((6900 - quiet) / 530);
  return { lookUp, attention };
}

type SetPart = (name: string, key: string, value: string) => void;
export function paintDoudou(attr: SetPart, lift: number, attention: number, tailAngle: number) {
  const move = (name: string, value: string) => attr(name, 'transform', value);
  move('lookUp', lift ? `translate(0 ${-5 * lift}) rotate(${16 * lift} 160 90)` : '');
  move('silverFace', lift ? `translate(0 ${-1.8 * lift})` : '');
  move('silverEar', lift ? `rotate(${9 * lift} 108 50)` : '');
  move('silverEye', `scale(${0.9 + 0.05 * lift} ${0.96 + 0.16 * lift})`);
  move(
    'silverPupil',
    attention
      ? `translate(${2.5 * attention} ${-1.7 * attention}) scale(${1 + 0.14 * attention} ${1 + 0.11 * attention})`
      : ''
  );
  move('silverSnout', `translate(0 ${3 - 1.5 * lift})`);
  const peek = smoothStep((lift - 0.55) / 0.45);
  attr('peek', 'opacity', String(peek));
  move('peek', lipScale(lipY, peek));
  // 尾根在画面中间，末端朝左。只抬尾尖，不让整根尾巴扫过鼠标或跳出画布。
  const tip = 145 - 5 * lift + tailAngle * 1.25;
  attr('silverTail', 'd', `M155 201C105 219 26 213 26 174Q21 ${153 + tailAngle * 0.6} 30 ${tip}`);
}
