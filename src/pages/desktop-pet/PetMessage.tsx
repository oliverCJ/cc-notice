import { useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import { limitBubble } from '@/domain/petReaction';
import type { MascotIntent } from '@/domain/mascotEvent';
import { makeSignal, resolveScene, type MessageAnchor } from './petScene';
import { layout } from './petAttention';
import type { Character } from './characters';

// 每条通知仅选一次方向。只在布局变化时测量，不让文本跟随头部晃动。
export function PetMessage({
  intent,
  text,
  anchor,
  character,
  mouse,
}: {
  intent: MascotIntent;
  text: string;
  anchor: MutableRefObject<MessageAnchor | null>;
  character: Character;
  mouse: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [right] = useState(() => mouse || character === 'doudou');
  const [compact, setCompact] = useState(false);
  const [expired, setExpired] = useState(false);
  // 原生结束事件有时晚于绝对期限。只设一个到期回调，无轮询。
  useLayoutEffect(() => {
    const left = intent.expiresAt
      ? Date.parse(intent.expiresAt) - Date.now()
      : (intent.durationMs ?? 3000);
    if (left <= 0) {
      setExpired(true);
      return;
    }
    const timer = window.setTimeout(() => setExpired(true), left);
    return () => window.clearTimeout(timer);
  }, [intent.eventId, intent.expiresAt, intent.durationMs]);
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
  const kind = content ? layout({ ...event, text: content }) : 'symbol';
  const side = kind === 'bubble' && !compact ? (right ? 'right' : 'left') : 'center';
  useLayoutEffect(() => {
    const node = ref.current,
      box = node?.parentElement;
    anchor.current = null;
    if (expired || !node || !box || !content) return;
    const measure = () => {
      const rect = box.getBoundingClientRect(),
        m = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      setCompact(rect.width < 144 || (rect.width < 210 && Array.from(content).length > 8));
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      anchor.current = {
        id: intent.eventId,
        side: side === 'center' ? 0 : right ? 1 : -1,
        x: clamp(((m.left + m.width / 2 - rect.left) / rect.width - 0.5) * 2.8),
        y: clamp(((m.top + m.height / 2 - rect.top) / rect.height) * 2 - 1.12),
      };
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(box);
    observer?.observe(node);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      anchor.current = null;
    };
  }, [intent.eventId, anchor, side, content, right, expired]);
  if (expired || (!content && !mark)) return null;
  const color =
    intent.phase === 'failed'
      ? 'bg-red-50 text-red-950 border-red-200'
      : mark === '?'
        ? 'bg-amber-50 text-amber-950 border-amber-300'
        : 'bg-teal-50 text-teal-950 border-teal-200';
  return (
    <div
      ref={ref}
      data-message={kind}
      data-side={side}
      title={content || undefined}
      className={`pointer-events-none absolute top-[1%] flex w-fit items-center gap-1 border px-1.5 py-0.5 text-center font-medium leading-tight shadow-sm ${color} ${side === 'left' ? 'left-[4%] max-w-[72%] rounded-xl rounded-br-sm' : side === 'right' ? 'right-[4%] max-w-[72%] rounded-xl rounded-bl-sm' : 'inset-x-[3%] mx-auto max-w-[94%] rounded-lg'}`}
      style={{ fontSize: 'clamp(9px, 4.6cqw, 14px)' }}
    >
      {mark && <b>{mark}</b>}
      {content && <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{content}</span>}
    </div>
  );
}
