import React, { useState } from 'react';
import { Laptop, Smartphone, Tablet } from 'lucide-react';
import { apiRequest, translateError, type DashboardUser } from '../../lib/apiClient';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import {
  DangerButton,
  ErrorBanner,
  SectionCard,
  SuccessBanner,
} from '../UiPrimitives';

interface DevicesSectionProps {
  user: DashboardUser;
  locale: Locale;
  onUserUpdated: (next: DashboardUser) => void;
}

function formatLastActive(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function DevicesSection({ user, locale, onUserUpdated }: DevicesSectionProps) {
  const t = DICTIONARY[locale];
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const otherDevices = user.devices.filter((d) => !d.isCurrent);

  async function handleRevokeDevice(id: string) {
    setError('');
    setNotice('');
    setBusyId(id);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>(
        `/api/dashboard/devices/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(locale === 'id' ? 'Perangkat berhasil dikeluarkan.' : 'Device signed out.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeAllOthers() {
    setError('');
    setNotice('');
    setBusyId('all');
    try {
      const resp = await apiRequest<{ user: DashboardUser }>(
        '/api/dashboard/devices/revoke-others',
        { method: 'POST' }
      );
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? 'Semua perangkat lain berhasil dikeluarkan.'
          : 'Signed out of all other devices.'
      );
    } finally {
      setBusyId(null);
    }
  }

  function renderDeviceIcon(type: 'desktop' | 'mobile' | 'tablet') {
    if (type === 'mobile') return <Smartphone className="h-5 w-5" />;
    if (type === 'tablet') return <Tablet className="h-5 w-5" />;
    return <Laptop className="h-5 w-5" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
          {t.devicesTitle}
        </h1>
        <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.devicesSubtitle}</p>
      </div>

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice('')} />}
      {error && <ErrorBanner message={error} />}

      <SectionCard
        title={
          locale === 'id'
            ? `Sesi aktif (${user.devices.length})`
            : `Active sessions (${user.devices.length})`
        }
        action={
          otherDevices.length > 0 ? (
            <DangerButton disabled={busyId !== null} onClick={handleRevokeAllOthers}>
              {t.signOutAllOther}
            </DangerButton>
          ) : undefined
        }
      >
        <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
          {user.devices.map((dev) => (
            <div
              key={dev.id}
              className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF2F7] text-[#1F1F1F] dark:bg-[#242A36] dark:text-[#E8EAED]">
                  {renderDeviceIcon(dev.deviceType)}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                    {dev.deviceName}
                    {dev.isCurrent && (
                      <span className="ml-2 text-xs font-medium text-[#137333] dark:text-[#81C995]">
                        · {t.currentDeviceLabel}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-[#444746] dark:text-[#9AA0A6]">
                    {dev.browserOs} · {dev.locationLabel} · {dev.ipMasked}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                    {locale === 'id' ? 'Terakhir aktif: ' : 'Last active: '}
                    {formatLastActive(dev.lastActiveAt, locale)}
                  </p>
                </div>
              </div>

              {!dev.isCurrent && (
                <DangerButton
                  disabled={busyId !== null}
                  onClick={() => handleRevokeDevice(dev.id)}
                >
                  {t.signOutDevice}
                </DangerButton>
              )}
            </div>
          ))}
        </div>

        {otherDevices.length === 0 && (
          <p className="border-t border-[#E8EAED] px-6 py-4 text-xs text-[#5F6368] dark:border-[#2A303B] dark:text-[#9AA0A6]">
            {t.devicesEmpty}
          </p>
        )}
      </SectionCard>
    </div>
  );
}
