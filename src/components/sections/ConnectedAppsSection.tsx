import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe, ShieldCheck } from 'lucide-react';
import {
  apiRequest,
  translateError,
  type DashboardUser,
  type ServiceUserSnapshot,
} from '../../lib/apiClient';
import { mergeConnectedApps } from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import {
  DangerButton,
  ErrorBanner,
  SectionCard,
  SuccessBanner,
} from '../UiPrimitives';

interface ConnectedAppsSectionProps {
  user: DashboardUser;
  locale: Locale;
  snapshots?: ServiceUserSnapshot[];
  onUserUpdated: (next: DashboardUser) => void;
}

function formatHumanScopes(scopes: string[], locale: Locale): string {
  const mapId: Record<string, string> = {
    openid: 'Identitas dasar',
    profile: 'Profil',
    email: 'Alamat email',
    'vz.mail': 'VZ Mail',
    'vz.security': 'Keamanan akun',
  };
  const mapEn: Record<string, string> = {
    openid: 'Basic identity',
    profile: 'Profile',
    email: 'Email address',
    'vz.mail': 'VZ Mail',
    'vz.security': 'Account security',
  };
  const dict = locale === 'id' ? mapId : mapEn;
  const labels = scopes.map((s) => dict[s] || s);
  return Array.from(new Set(labels)).join(' · ');
}

function formatDate(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function ConnectedAppsSection({
  user,
  locale,
  snapshots = [],
  onUserUpdated,
}: ConnectedAppsSectionProps) {
  const t = DICTIONARY[locale];
  const [busyClientId, setBusyClientId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const mergedApps = useMemo(
    () =>
      mergeConnectedApps({
        localApps: user.connectedApps,
        activeSnapshots: snapshots,
      }),
    [user.connectedApps, snapshots]
  );

  const ecosystemApps = mergedApps.filter((a) => a.appCategory === 'ecosystem');
  const thirdPartyApps = mergedApps.filter((a) => a.appCategory === 'third_party');

  async function handleRevoke(clientId: string, appName: string) {
    setError('');
    setNotice('');
    setBusyClientId(clientId);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>(
        `/api/dashboard/apps/${encodeURIComponent(clientId)}`,
        { method: 'DELETE' }
      );
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? `Akses untuk ${appName} berhasil dicabut.`
          : `Access for ${appName} revoked.`
      );
    } finally {
      setBusyClientId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
          {t.appsTitle}
        </h1>
        <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.appsSubtitle}</p>
      </div>

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice('')} />}
      {error && <ErrorBanner message={error} />}

      {/* 1. VZ Ecosystem Services */}
      <SectionCard
        title={t.ecosystemAppsTitle}
        subtitle={
          locale === 'id'
            ? 'Layanan resmi VZ yang terhubung otomatis dengan identitas Akun VZ Anda.'
            : 'Official VZ services connected automatically with your VZ Account.'
        }
      >
        {ecosystemApps.length === 0 ? (
          <p className="border-t border-[#E8EAED] px-6 py-6 text-sm text-[#5F6368] dark:border-[#2A303B] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? 'Belum ada sesi layanan ekosistem VZ yang tercatat untuk akun ini. Layanan akan muncul otomatis saat Anda masuk menggunakan Akun VZ.'
              : 'No VZ ecosystem service sign-ins recorded for this account yet. Services appear automatically when you sign in with your VZ Account.'}
          </p>
        ) : (
          <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
            {ecosystemApps.map((app) => (
              <div
                key={app.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#0B57D0] dark:bg-[#1E3354] dark:text-[#8AB4F8]">
                    <ShieldCheck className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                      {app.appName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#444746] dark:text-[#9AA0A6]">
                      {app.appDomain} · {formatHumanScopes(app.scopes, locale)}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                      {locale === 'id' ? 'Terakhir digunakan: ' : 'Last used: '}
                      {formatDate(app.lastUsedAt, locale)}
                    </p>
                  </div>
                </div>

                <a
                  href={`https://${encodeURIComponent(app.appDomain).replace(/%2E/gi, '.')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B57D0] whitespace-nowrap shrink-0 hover:underline dark:text-[#8AB4F8]"
                >
                  <span>{locale === 'id' ? 'Buka layanan' : 'Open service'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 2. Third-Party Connected Websites & Apps */}
      <SectionCard
        title={t.thirdPartyAppsTitle}
        subtitle={
          locale === 'id'
            ? 'Situs atau aplikasi luar yang Anda beri izin masuk menggunakan Akun VZ.'
            : 'External websites or apps you granted permission to sign in with your VZ Account.'
        }
      >
        {thirdPartyApps.length === 0 ? (
          <p className="border-t border-[#E8EAED] px-6 py-6 text-sm text-[#5F6368] dark:border-[#2A303B] dark:text-[#9AA0A6]">
            {t.noThirdPartyApps}
          </p>
        ) : (
          <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
            {thirdPartyApps.map((app) => (
              <div
                key={app.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2F7] text-[#444746] dark:bg-[#242A36] dark:text-[#C4C7C5]">
                    <Globe className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                      {app.appName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#444746] dark:text-[#9AA0A6]">
                      {app.appDomain} · {formatHumanScopes(app.scopes, locale)}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                      {locale === 'id' ? 'Diizinkan sejak: ' : 'Granted on: '}
                      {formatDate(app.grantedAt, locale)}
                    </p>
                  </div>
                </div>

                <DangerButton
                  disabled={busyClientId !== null}
                  onClick={() => handleRevoke(app.clientId, app.appName)}
                >
                  {t.revokeAccess}
                </DangerButton>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
