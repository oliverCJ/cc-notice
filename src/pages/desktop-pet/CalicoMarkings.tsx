import {
  generate,
  patterns,
  parseCode,
  calicoPresets,
  bibIndex,
  bibs,
  type CalicoChoice,
  type CalicoPattern as Cat,
} from '@/domain/calicoPattern';
import { coats } from './catFur';
export function resolveCalico(choice: CalicoChoice) {
  const seed = parseCode(choice);
  const random = seed === null ? null : generate(seed);
  const index = calicoPresets.findIndex((n) => n === choice);
  const natural = index >= 6 ? patterns[index - 6] : null;
  const v = natural || random ? 5 : Math.max(index, 0);
  const base = coats[v],
    ink = !!random ? random.mode === 0 : index === 6;
  const c =
    random || natural
      ? {
          ...base,
          iris: random?.eyes ?? natural!.eyes,
          ears: random?.ears ?? natural!.ears,
          legs: random?.legs ?? ['', ''],
        }
      : base;
  const tone = bibIndex(seed ?? 0);
  return { v, index, c, natural, random, ink, tone, bib: bibs[tone] };
}
export type Appearance = ReturnType<typeof resolveCalico>;
function GeneratedPaint({ id, c }: { id: string; c: Cat }) {
  return (
    <>
      {[
        ['coal', c.dark, c.ink],
        ['honey', c.light, c.warm],
      ].map(([name, a, b]) => (
        <radialGradient key={name} id={id + name} cx=".42" cy=".25" r=".78">
          <stop stopColor={a} />
          <stop offset="1" stopColor={b} />
        </radialGradient>
      ))}
      <linearGradient
        id={id + 'muzzleInk'}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1="83"
        x2="0"
        y2="113"
      >
        <stop stopColor={c.ink} stopOpacity="0" />
        <stop offset=".73" stopColor={c.ink} />
      </linearGradient>
    </>
  );
}
function GeneratedField({
  id,
  c,
  part,
}: {
  id: string;
  c: Cat;
  part: 'face' | 'coat' | 'collar' | 'nose';
}) {
  const dark = `url(#${id}coal)`,
    sun = `url(#${id}honey)`,
    a = c.swap ? sun : dark,
    b = c.swap ? dark : sun;
  const layers =
    part === 'face'
      ? [
          [c.black, a],
          [c.orange, b],
          [c.isles, a],
          [c.gold, b],
        ]
      : part === 'coat'
        ? [
            [c.body, b],
            [c.back, a],
          ]
        : part === 'collar'
          ? [
              [c.collar, a],
              [c.spot, b],
            ]
          : [
              [c.bridge, `url(#${id}muzzleInk)`],
              [c.lip, c.toast],
            ];
  return (
    <g data-zone={part} transform={c.mirror ? 'translate(320 0) scale(-1 1)' : undefined}>
      {layers.map(([d, fill], j) => (d ? <path key={j} d={d} fill={fill} /> : null))}
    </g>
  );
}

function NaturalField({
  id,
  v,
  part,
}: {
  id: string;
  v: number;
  part: 'face' | 'coat' | 'collar' | 'nose';
}) {
  const p = patterns[v],
    ink = `url(#${id}soot)`,
    sun = `url(#${id}copper)`;
  if (part === 'coat')
    return (
      <>
        <path d={p.bib} fill={sun} />
        <path d={p.back} fill={ink} />
      </>
    );
  if (part === 'collar')
    return (
      <>
        <path d={p.collar} fill={ink} />
        <path d={p.spot} fill={sun} />
      </>
    );
  if (part === 'nose')
    return (
      <>
        {p.snip && <path d={p.snip} fill={`url(#${id}noseInk)`} />}
        {p.lip && <path d={p.lip} fill="#ab6038" />}
      </>
    );
  return (
    <g data-pattern={v}>
      <path d={p.cap} fill={ink} />
      <path d={p.apricot} fill={sun} />
      <path d={p.ink} fill={ink} opacity=".89" />
      <path d={p.fleck} fill={sun} opacity=".87" />
    </g>
  );
}
function NaturalPaint({ id }: { id: string }) {
  return (
    <>
      <linearGradient
        id={id + 'noseInk'}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1="84"
        x2="0"
        y2="116"
      >
        <stop stopColor="#2a2226" stopOpacity="0" />
        <stop offset=".63" stopColor="#211d24" />
        <stop offset="1" stopColor="#261e23" />
      </linearGradient>
      {[
        ['soot', '#45363a', '#221f26', '#14141c'],
        ['copper', '#ffc38c', '#d98048', '#ab4e2f'],
      ].map(([name, a, b, c]) => (
        <radialGradient id={id + name} key={name} cx=".44" cy=".34" r=".79">
          <stop stopColor={a} />
          <stop offset=".62" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </radialGradient>
      ))}
    </>
  );
}

export function MarkingDefs({ id, look }: { id: string; look: Appearance }) {
  return look.random ? (
    <GeneratedPaint id={id} c={look.random} />
  ) : look.natural ? (
    <NaturalPaint id={id} />
  ) : null;
}
export function Markings({
  id,
  look,
  part,
}: {
  id: string;
  look: Appearance;
  part: 'face' | 'coat' | 'collar' | 'nose';
}) {
  return look.random ? (
    <GeneratedField id={id} part={part} c={look.random} />
  ) : look.natural ? (
    <NaturalField id={id} part={part} v={look.index - 6} />
  ) : null;
}
