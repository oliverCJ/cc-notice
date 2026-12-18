import { useI18n } from '@/i18n';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DesktopPetInputPrivacyPanel } from './DesktopPetInputPrivacyPanel';
import { DesktopPetRuntimePanel } from './DesktopPetRuntimePanel';

export function DesktopPetSettingsPage() {
  const t = useI18n();
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">{t('pet.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('pet.intro')}</p>
      </div>
      <Tabs defaultValue="runtime">
        <TabsList className="flex w-full justify-start overflow-x-auto">
          <TabsTrigger className="shrink-0" value="runtime">
            {t('pet.appearance')}
          </TabsTrigger>
          <TabsTrigger className="shrink-0" value="input">
            {t('pet.privacy')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="runtime" className="mt-5">
          <DesktopPetRuntimePanel />
        </TabsContent>
        <TabsContent value="input" className="mt-5">
          <DesktopPetInputPrivacyPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
