import { expect, test } from 'vitest';
import { resolveScene, makeSignal, canContinue, type PetSituation } from './petScene';
import { initial, stepNotice } from './petHandoff';
import { perceive, passive } from './petAttention';
import { phaseForEvent } from '@/domain/petReaction';
import type { MascotIntent } from '@/domain/mascotEvent';
function intent(internalEvent: string): MascotIntent {
  return {
    eventId: '1',
    source: 'ai',
    priority: 40,
    phase: phaseForEvent(internalEvent),
    internalEvent,
    createdAt: '',
    durationMs: 3000,
    expiresAt: null,
    interruptPolicy: 'interruptible',
    petReaction: { action: 'auto', expression: 'auto', mode: 'smart' },
  };
}
const state: PetSituation = { cat: 'calico', input: 'none', life: 'sleep', reduced: false };
test.each(['panda', 'calico', 'ginger', 'doudou', 'dengpao'] as const)(
  '%s sees every accepted event, without a second wake on a burst',
  (cat) => {
    for (const key of [
      'agent.started',
      'agent.working',
      'tool.executing',
      'context.compacting',
      'notification',
      'agent.completed',
      'agent.failed',
      'agent.waiting_input',
    ]) {
      const s = { ...state, cat },
        i = intent(key),
        signal = makeSignal(i, 0, 0),
        goal = resolveScene(i, s);
      const frameAt = (t: number) => perceive(passive(), signal, goal, s, t, false, false, 0);
      expect(frameAt(336).opening).toBeCloseTo(0.5, 1);
      expect(frameAt(800).opening).toBe(1);
      expect(frameAt(3001).active).toBe(false);
    }
    const i = intent('agent.working'),
      goal = resolveScene(i, state);
    let current = makeSignal(i, 0, 0);
    let n = perceive(passive(), current, goal, state, 800, false, false, 0);
    for (let j = 1; j <= 10; j++) {
      const next = makeSignal({ ...i, eventId: String(j + 1) }, 800 + j * 200, 0);
      expect(canContinue(current, next)).toBe(true);
      n = perceive(n, next, goal, state, next.at + 16, true, false, 1);
      expect(n.opening).toBe(1);
      current = next;
    }
    expect(canContinue(current, { ...current, source: 'other' })).toBe(false);
  }
);
test('manual, intent and expanded smart responses stay distinct', () => {
  const i = intent('agent.completed');
  i.petReaction = { action: 'cheer', expression: 'smile' };
  expect(resolveScene(i, state)).toMatchObject({ action: 'cheer', play: 'repeat' });
  i.petReaction.mode = 'smart';
  expect(resolveScene(i, state).action).toBe('wave');
  i.petReaction.mode = 'intent';
  i.petReaction.intent = 'concern';
  expect(resolveScene(i, state).expression).toBe('worried');
});
test('contact, active inputs, reduced motion and landing override a request for a paw', () => {
  const i = intent('agent.failed'),
    signal = makeSignal(i, 0, 0),
    goal = resolveScene(i, state);
  const input = {
    signal,
    goal,
    now: 100,
    dt: 16,
    state: { ...state, life: 'sit' as const },
    fold: 0,
    lift: 0,
    lick: 0,
    leftBusy: false,
    rightBusy: false,
    airborne: false,
  };
  for (const lick of [0.26, 0.43, 0.625]) {
    const f = stepNotice(initial(), { ...input, lick, lift: 1 });
    expect(f.stage).toBe('release');
    const after = stepNotice(f, { ...input, now: 220 });
    expect(after.lick).toBe(0);
    expect(after.lift).toBe(1);
  }
  expect(
    stepNotice(
      { ...initial(), id: 'prev', action: 'bounce', start: 0 },
      { ...input, airborne: true }
    ).action
  ).toBe('bounce');
  expect(stepNotice(initial(), { ...input, state: { ...state, reduced: true } }).action).toBe(
    'auto'
  );
  expect(
    stepNotice(initial(), { ...input, goal: { ...goal, action: 'still', explicit: true } }).action
  ).toBe('still');
});

test('explicit still and insufficient time never wake a sleeping pet, even on a failure', () => {
  for (const action of ['still', 'bounce'] as const) {
    const i = intent('agent.failed');
    i.durationMs = 500;
    i.petReaction = { action, mode: 'custom', expression: 'auto' };
    const f = stepNotice(initial(), {
      now: 16,
      dt: 16,
      goal: resolveScene(i, state),
      signal: makeSignal(i, 0, 0),
      state,
      fold: 1,
      lift: 0,
      lick: 0,
      leftBusy: false,
      rightBusy: false,
      airborne: false,
    });
    expect(f.stage).toBe('hold');
    expect(f.fold).toBe(1);
  }
});
test('an unknown saved level cannot generate an invalid strength or limb position', () => {
  const i = intent('agent.completed');
  i.petReaction = {
    action: 'auto',
    expression: 'auto',
    mode: 'intent',
    intent: 'joy',
    level: 'future' as 'warm',
  };
  expect(resolveScene(i, state)).toMatchObject({ action: 'wave', strength: 1 });
});
