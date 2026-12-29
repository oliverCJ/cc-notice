import { useI18n } from '@/i18n';
import { DesktopPetRuntimePanel } from './DesktopPetRuntimePanel';
export function DesktopPetSettingsPage() {
  const t = useI18n();
  return (
    <div className="mx-auto max-w-[1500px] min-w-0 space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">{t('nav.petCenter')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('pet.studio.subtitle')}</p>
      </header>
      <DesktopPetRuntimePanel />
    </div>
  );
}
