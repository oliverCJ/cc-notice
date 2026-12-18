import {
  isMascotIntentExpired,
  mascotPhaseFromLegacyState,
  type MascotIntent,
  type MascotEvent
} from './mascotEvent';

describe('mascotEvent domain', () => {
  test('maps legacy desktop mascot states to shared phases', () => {
    expect(mascotPhaseFromLegacyState('task-received')).toBe('queued');
    expect(mascotPhaseFromLegacyState('working')).toBe('tool');
    expect(mascotPhaseFromLegacyState('waiting-input')).toBe('waiting');
    expect(mascotPhaseFromLegacyState('success')).toBe('done');
    expect(mascotPhaseFromLegacyState('error')).toBe('failed');
    expect(mascotPhaseFromLegacyState('idle')).toBe('idle');
  });

  test('keeps event identity, priority and source in a normalized intent', () => {
    const event: MascotEvent = {
      eventId: 'event-123',
      source: 'relay',
      occurredAt: '2026-11-10T09:00:00.000Z',
      sessionId: 'session-1',
      phase: 'thinking',
      detail: '分析任务',
      textContext: { title: '任务 A' }
    };
    const intent: MascotIntent = {
      eventId: event.eventId,
      phase: event.phase,
      priority: 40,
      durationMs: 2_000,
      interruptPolicy: 'interruptible',
      source: event.source,
      createdAt: event.occurredAt,
      expiresAt: '2026-11-10T09:00:02.000Z'
    };

    expect(intent).toMatchObject({
      eventId: 'event-123',
      phase: 'thinking',
      priority: 40,
      source: 'relay'
    });
    expect(isMascotIntentExpired(intent, new Date('2026-11-10T09:00:01.999Z'))).toBe(false);
    expect(isMascotIntentExpired(intent, new Date('2026-11-10T09:00:02.000Z'))).toBe(true);
  });

  test('treats an intent without expiry as active', () => {
    const intent: MascotIntent = {
      eventId: 'event-456',
      phase: 'idle',
      priority: 0,
      durationMs: null,
      interruptPolicy: 'replace-lower-priority',
      source: 'system',
      createdAt: '2026-11-10T09:00:00.000Z',
      expiresAt: null
    };

    expect(isMascotIntentExpired(intent, new Date('2099-01-01T00:00:00.000Z'))).toBe(false);
  });
});
