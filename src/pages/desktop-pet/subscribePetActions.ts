import { listen } from '@tauri-apps/api/event';
import {
  connectMascotTarget,
  disconnectMascotTarget,
  getMascotTargetSnapshot,
  type MascotTargetSnapshot,
} from '@/api/mascotEventApi';
import { reduceDesktopPetRuntime, type DesktopPetRuntimeState } from '@/domain/desktopPet';

type Update = (current: DesktopPetRuntimeState) => DesktopPetRuntimeState;

// 窗口只应用调度器选中的动作。旧快照不得覆盖订阅期间收到的新动作。
export function subscribePetActions(update: (fn: Update) => void) {
  let disposed = false,
    shown = true,
    ready = false,
    connected = false,
    revision = -1;
  const stops: Array<() => void> = [];
  const visible = () => shown && !document.hidden;
  function apply(snapshot: MascotTargetSnapshot) {
    if (
      disposed ||
      !visible() ||
      !snapshot.connected ||
      snapshot.target !== 'desktop-pet' ||
      snapshot.revision <= revision
    )
      return;
    revision = snapshot.revision;
    const now = new Date().toISOString();
    const intent = snapshot.intent;
    update((current) => {
      const base: DesktopPetRuntimeState = {
        ...current,
        activeIntent: null,
        phase: 'idle',
        bubble: null,
        reaction: null,
        commands: [],
      };
      if (!intent || (intent.expiresAt && Date.parse(intent.expiresAt) <= Date.parse(now)))
        return {
          ...base,
          commands: [
            { type: 'set-phase', phase: 'idle', eventId: null },
            { type: 'set-bubble', text: null },
          ],
        };
      return reduceDesktopPetRuntime(base, { type: 'intent', intent }, now);
    });
  }
  let wasVisible = visible();
  function visibility() {
    if (disposed) return;
    const active = visible();
    if (active === wasVisible) return;
    wasVisible = active;
    if (active && ready)
      void getMascotTargetSnapshot('desktop-pet')
        .then(apply)
        .catch((error) => console.warn('pet action restore failed', error));
  }
  function retain(stop: () => void) {
    if (disposed) stop();
    else stops.push(stop);
  }
  document.addEventListener('visibilitychange', visibility);
  void Promise.all([
    listen<MascotTargetSnapshot>('cc-notice://pet-action', ({ payload }) => apply(payload)).then(
      retain
    ),
    listen<boolean>('cc-notice://pet-visible', ({ payload }) => {
      if (disposed) return;
      shown = payload;
      update((current) =>
        reduceDesktopPetRuntime(
          current,
          payload ? { type: 'show' } : { type: 'hide', userInitiated: true },
          new Date().toISOString()
        )
      );
      visibility();
    }).then(retain),
  ])
    .then(async () => {
      if (disposed) return;
      connected = true;
      const snapshot = await connectMascotTarget('desktop-pet');
      ready = true;
      apply(snapshot);
    })
    .catch((error) => console.warn('pet action subscription failed', error));
  return () => {
    if (disposed) return;
    disposed = true;
    document.removeEventListener('visibilitychange', visibility);
    stops.forEach((stop) => stop());
    if (connected) void disconnectMascotTarget('desktop-pet').catch(() => undefined);
  };
}
