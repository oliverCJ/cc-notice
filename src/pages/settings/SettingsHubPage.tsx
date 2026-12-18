import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { DesktopNoticeInstance } from '@/domain/desktopNotice';
import { DesktopNoticeInstanceLibrary } from '@/pages/desktop-notice/DesktopNoticeInstanceLibrary';
import { DesktopPetSettingsPage } from '@/pages/desktop-pet/DesktopPetSettingsPage';
import { SettingsPage, type SettingsPageProps } from './SettingsPage';

export type SettingsPrimaryTab = 'general' | 'desktop-notice' | 'desktop-pet';

export type SettingsHubPageProps = SettingsPageProps & {
  onSaveDesktopNoticeInstance?: (instance: DesktopNoticeInstance) => Promise<void>;
  onDeleteDesktopNoticeInstance?: (instanceId: string) => Promise<void>;
  onPreviewDesktopNoticeInstance?: (instanceId: string) => Promise<void>;
  onHideDesktopNoticeInstance?: (instanceId: string) => Promise<void>;
  onSaveDesktopNoticeWindowBounds?: (instanceId: string) => Promise<void>;
  initialTab?: SettingsPrimaryTab;
};

export function SettingsHubPage({ initialTab = 'general', ...props }: SettingsHubPageProps) {
  const t = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsPrimaryTab>(initialTab);

  useEffect(() => setActiveTab(initialTab), [initialTab]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('settings.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('settings.description')}</p>
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as SettingsPrimaryTab)}>
        <TabsList className="flex w-full justify-start overflow-x-auto">
          <TabsTrigger className="shrink-0" value="general">
            {t('pet.general')}
          </TabsTrigger>
          <TabsTrigger className="shrink-0" value="desktop-notice">
            {t('pet.notices')}
          </TabsTrigger>
          <TabsTrigger className="shrink-0" value="desktop-pet">
            {t('pet.title')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-6">
          <SettingsPage {...props} embedded />
        </TabsContent>
        <TabsContent value="desktop-notice" className="mt-6">
          <DesktopNoticeInstanceLibrary
            instances={props.config.desktopNoticeInstances ?? []}
            onSaveInstance={props.onSaveDesktopNoticeInstance ?? (async () => undefined)}
            onDeleteInstance={props.onDeleteDesktopNoticeInstance ?? (async () => undefined)}
            onPreviewInstance={props.onPreviewDesktopNoticeInstance ?? (async () => undefined)}
            onHidePreview={props.onHideDesktopNoticeInstance ?? (async () => undefined)}
            onSaveWindowBounds={props.onSaveDesktopNoticeWindowBounds ?? (async () => undefined)}
          />
        </TabsContent>
        <TabsContent value="desktop-pet" className="mt-6">
          <DesktopPetSettingsPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
