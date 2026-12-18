import { useI18n } from '@/i18n';
import type { DesktopPetRuntimeState } from '@/domain/desktopPet';

export function DesktopPetProtocolTestRenderer({ runtime }: { runtime: DesktopPetRuntimeState }) {
  const t = useI18n();
  const gazeLeft = `${((runtime.gaze.x + 1) / 2) * 100}%`;
  const gazeTop = `${((runtime.gaze.y + 1) / 2) * 100}%`;

  return (
    <div className="relative h-full w-full overflow-hidden border border-dashed border-amber-500/80 bg-neutral-950/80 text-neutral-100">
      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-neutral-600" />
      <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-neutral-600" />
      <div className="absolute left-[15%] top-[18%] h-[64%] w-[70%] rounded-full border border-cyan-400/70" />
      <div className="absolute left-[28%] top-[25%] h-[24%] w-[44%] rounded-full border border-emerald-400/70" />

      <div className="absolute left-2 top-2 border border-amber-500 bg-neutral-950 px-2 py-1 text-[11px] font-semibold text-amber-300">
        {t('pet.protocol')}
      </div>
      <div className="absolute right-2 top-2 text-right text-[11px] text-neutral-300">
        <p>phase</p>
        <p data-testid="protocol-test-phase" className="font-mono text-cyan-300">
          {runtime.phase}
        </p>
      </div>

      <div
        data-testid="protocol-test-gaze"
        className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-fuchsia-500"
        style={{ left: gazeLeft, top: gazeTop }}
      />

      {runtime.bubble ? (
        <div className="absolute bottom-4 left-1/2 max-w-[85%] -translate-x-1/2 border border-neutral-500 bg-neutral-950 px-3 py-2 text-center text-xs">
          {runtime.bubble.text}
        </div>
      ) : null}

      <div className="absolute bottom-1 left-2 font-mono text-[9px] text-neutral-500">
        hit={runtime.hitRegion} gaze={runtime.gaze.x.toFixed(2)},{runtime.gaze.y.toFixed(2)}
      </div>
    </div>
  );
}
