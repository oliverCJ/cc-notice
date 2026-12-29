import { useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { limitBubble } from '@/domain/petReaction';
import type { MascotIntent } from '@/domain/mascotEvent';
import { makeSignal, resolveScene, type MessageAnchor } from './petScene';
import { layout, messagePlacement } from './petAttention';
import type { Character } from './characters';
import { measure, wrap, oval, font, glyphs, palette } from './petLettering';
import type { StudioSession } from './petPreview';
export type MessageFrame = (now: number) => void;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  const n = clamp(v);
  return n * n * (3 - 2 * n);
};
export function PetMessage({
  intent,
  text,
  anchor,
  character,
  mouse,
  studio,
  folded = false,
  frame,
  still = false,
}: {
  intent: MascotIntent;
  text: string;
  anchor: MutableRefObject<MessageAnchor | null>;
  character: Character;
  mouse: boolean;
  studio?: StudioSession;
  folded?: boolean;
  frame?: MutableRefObject<MessageFrame | null>;
  still?: boolean;
}) {
  const outer = useRef<HTMLDivElement>(null),
    paper = useRef<SVGGElement>(null);
  const [right] = useState(() => mouse || character === 'doudou');
  const [low] = useState(folded);
  const [narrow, resize] = useState(false);
  const [expired, expire] = useState('');
  const event = makeSignal(intent, 0, 0);
  const content =
    event.reaction.showText === false || event.reaction.messageStyle === 'symbol'
      ? ''
      : limitBubble(text.trim());
  const mark = resolveScene(intent, {
    cat: character,
    input: 'none',
    life: 'sit',
    reduced: false,
  }).mark;
  const tool = intent.phase === 'tool';
  const kind = !content
    ? 'symbol'
    : (tool && (!event.reaction.messageStyle || event.reaction.messageStyle === 'auto')) ||
        (narrow && Array.from(content).length > 8)
      ? 'strip'
      : layout({ ...event, text: content });
  const side = kind === 'bubble' ? (right ? 1 : -1) : 0;
  const size = kind === 'strip' ? 14.5 : 16.8;
  const { lines, w, h } = useMemo(() => {
    const cap = side ? 222 : 282,
      gap = side ? 56 : 47;
    const lines = wrap(content, size, cap - gap);
    const width =
      tool && !side
        ? 282
        : Math.max(100, Math.ceil(Math.max(...lines.map((line) => measure(line, size))) + gap));
    return {
      lines,
      w: content ? Math.min(cap, width) : 36,
      h: !content ? 34 : tool && !side ? 46 : lines.length > 1 ? Math.ceil(size * 2.28 + 10) : 39,
    };
  }, [content, size, side, tool]);
  const x = side ? Math.max(w / 2 + 13, Math.min(320 - w / 2 - 13, 160 + side * 73)) : 160,
    y = messagePlacement(character, low, h);
  const symbol = mark || (event.reaction.messageStyle === 'symbol' ? '…' : '');
  const valid = expired !== intent.eventId && !!(content || symbol);
  const start = useRef<number>();
  useLayoutEffect(() => {
    const box = outer.current?.parentElement;
    if (!box || !valid) return;
    const measureBox = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width) resize(rect.width < 210);
    };
    measureBox();
    const ob = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measureBox);
    ob?.observe(box);
    return () => ob?.disconnect();
  }, [valid]);
  useLayoutEffect(() => {
    anchor.current =
      valid && content
        ? { id: intent.eventId, side, x: ((x - 160) * 2.8) / 320, y: (2 * (y + 68)) / 368 - 1.12 }
        : null;
    return () => {
      anchor.current = null;
    };
  }, [anchor, intent.eventId, side, x, y, valid, content]);
  useLayoutEffect(() => {
    const now = studio?.now ?? performance.now(),
      signal = makeSignal(intent, now, Date.now());
    const duration = signal.until - now;
    if (duration <= 0) {
      expire(intent.eventId);
      return;
    }
    const first = start.current ?? now;
    start.current = first;
    const end = () => expire(intent.eventId);
    const timer = studio ? undefined : window.setTimeout(end, duration);
    const tick = (at: number) => {
      const el = paper.current;
      if (!el) return;
      const remaining = signal.until - at;
      if (remaining <= 0) {
        if (studio) end();
        if (frame) frame.current = null;
        return;
      }
      const age = at - first,
        instant = still || duration < 600;
      const appear = instant ? 1 : ease((age - 50) / 126),
        fade = instant ? 1 : ease(remaining / 216);
      const bounce = instant
        ? 0
        : Math.sin(Math.PI * clamp((age - 126) / 201)) * (side ? 0.105 : 0.022);
      const k = (0.65 + 0.35 * appear + bounce) * (0.87 + 0.13 * fade);
      const angle = instant || !side ? 0 : Math.sin(age / 68) * 3.6 * (1 - ease(age / 385));
      const tr = `translate(0 ${(1 - appear) * 9 - (1 - fade) * 6}) rotate(${angle}) scale(${k})`,
        alpha = String(appear * fade);
      if (el.getAttribute('opacity') !== alpha) el.setAttribute('opacity', alpha);
      if (el.getAttribute('transform') !== tr) el.setAttribute('transform', tr);
    };
    if (frame) {
      frame.current = tick;
      tick(now);
    }
    return () => {
      window.clearTimeout(timer);
      if (frame && frame.current === tick) frame.current = null;
    };
  }, [intent.eventId, intent.durationMs, intent.expiresAt, studio, frame, still]);
  if (!valid) return null;
  const type =
    mark === '?'
      ? 'waiting'
      : mark === '!'
        ? 'failed'
        : mark === '✓'
          ? 'done'
          : tool
            ? 'tool'
            : 'thinking';
  const curved = !!side && lines.length === 1,
    d = oval(w, h);
  const black = '#28232b';
  return (
    <div
      ref={outer}
      data-y={y}
      data-message={kind}
      data-side={side < 0 ? 'left' : side > 0 ? 'right' : 'center'}
      title={content || undefined}
      className="pointer-events-none absolute inset-0"
    >
      <span className="block size-full" role="img" aria-label={content || symbol}>
        {!content && <span className="sr-only">{symbol}</span>}
        <svg
          aria-hidden="true"
          viewBox="0 -68 320 368"
          preserveAspectRatio="xMidYMax meet"
          className="size-full"
        >
          <g transform={`translate(${x} ${y})`}>
            <g ref={paper} data-paper="" strokeLinecap="round" strokeLinejoin="round">
              <g stroke={black} strokeWidth="2.9" fill="#fffefb">
                {curved ? (
                  <>
                    <path d={d} />
                    <path
                      transform="translate(1 -.8) rotate(1.2) scale(.99 .965)"
                      fill="none"
                      strokeWidth="1"
                      d={d}
                    />
                  </>
                ) : (
                  <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="14" />
                )}
                {curved && (
                  <g data-trail="" strokeWidth="2">
                    <circle cx={-side * w * 0.21} cy={h / 2 + 5} r="3.8" />
                    <circle
                      cx={-side * (w * 0.21 + 7)}
                      cy={h / 2 + 12.2}
                      r="2.1"
                      strokeWidth="1.5"
                    />
                  </g>
                )}
              </g>
              {curved && mark === '?' && (
                <path
                  d={`M${-w / 2 - 2} -10l-4 -6M${-w / 2 + 3} -15l-2 -6`}
                  stroke="#ffd782"
                  strokeWidth="2.4"
                />
              )}
              <g transform={`translate(${content ? -w / 2 + (curved ? 25 : 19) : 0} 0)`}>
                <circle r="10" fill={palette[type][2]} />
                <path
                  d={glyphs[type]}
                  stroke={black}
                  fill="none"
                  strokeWidth={type === 'thinking' ? 3 : 2.2}
                />
              </g>
              {lines.map((line, i) => (
                <text
                  key={i}
                  textAnchor="middle"
                  x="10"
                  y={(i - (lines.length - 1) / 2) * size * 1.1 + size * 0.34}
                  fill={black}
                  fontFamily={font}
                  fontWeight="800"
                  fontSize={size}
                >
                  {line}
                </text>
              ))}
              {tool && content && (
                <path
                  d={`M${-w / 2 + 16} ${h / 2 - 4}h${w - 32}`}
                  stroke="#9dc7ee"
                  strokeWidth="2"
                />
              )}
            </g>
          </g>
        </svg>
      </span>
    </div>
  );
}
