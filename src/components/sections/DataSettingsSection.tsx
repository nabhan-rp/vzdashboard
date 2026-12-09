import React, { useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import { apiRequest, translateError, type DashboardUser } from '../../lib/apiClient';
import type { ThemePreference } from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import {
  DangerButton,
  ErrorBanner,
  FloatingInput,
  FloatingSelect,
  ModalDialog,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  SuccessBanner,
} from '../UiPrimitives';

interface DataSettingsSectionProps {
  user: DashboardUser;
  locale: Locale;
  themePreference: ThemePreference;
  onChangeLocale: (next: Locale) => void;
  onChangeThemePreference: (next: ThemePreference) => void;
  onUserUpdated: (next: DashboardUser) => void;
}

export function DataSettingsSection({
  user,
  locale,
  themePreference,
  onChangeLocale,
  onChangeThemePreference,
  onUserUpdated,
}: DataSettingsSectionProps) {
  const t = DICTIONARY[locale];
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Deactivation 2-step modal
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [confirmUsername, setConfirmUsername] = useState('');
  const [deactivateError, setDeactivateError] = useState('');
  const [deactivating, setDeactivating] = useState(false);

  async function handleExportData() {
    setError('');
    setNotice('');
    setExporting(true);
    try {
      const resp = await apiRequest<Record<string, unknown>>('/api/dashboard/export');
      if (!resp.ok) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      const blob = new Blob([JSON.stringify(resp.data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vz-account-${user.username}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(
        locale === 'id'
          ? 'Salinan data Akun VZ Anda mulai diunduh.'
          : 'Your VZ Account data copy download has started.'
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleRequestDeactivation(e: React.FormEvent) {
    e.preventDefault();
    setDeactivateError('');
    setDeactivating(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/deactivate', {
        method: 'POST',
        body: { action: 'request', confirmUsername },
      });
      if (!resp.ok || !resp.data.user) {
        setDeactivateError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setDeactivateOpen(false);
      setConfirmUsername('');
      setNotice(
        locale === 'id'
          ? 'Pengajuan penonaktifan tercatat (masa tenggang 30 hari).'
          : 'Account deactivation requested (30-day grace period).'
      );
    } finally {
      setDeactivating(false);
    }
  }

  async function handleCancelDeactivation() {
    setError('');
    setNotice('');
    setDeactivating(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/deactivate', {
        method: 'POST',
        body: { action: 'cancel' },
      });
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? 'Pengajuan penonaktifan akun dibatalkan.'
          : 'Account deactivation request cancelled.'
      );
    } finally {
      setDeactivating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
          {t.dataTitle}
        </h1>
        <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.dataSubtitle}</p>
      </div>

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice('')} />}
      {error && <ErrorBanner message={error} />}

      {/* 1. Data Export */}
      <SectionCard title={t.exportTitle} subtitle={t.exportDesc}>
        <div className="flex items-center justify-between border-t border-[#E8EAED] px-6 py-4 dark:border-[#2A303B]">
          <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            {locale === 'id' ? 'Format arsip portabel (.json)' : 'Portable archive format (.json)'}
          </span>
          <SecondaryButton disabled={exporting} onClick={handleExportData}>
            <Download className="h-4 w-4" />
            <span>{t.exportBtn}</span>
          </SecondaryButton>
        </div>
      </SectionCard>

      {/* 2. Language & Theme Preferences */}
      <SectionCard title={t.preferencesTitle}>
        <div className="grid grid-cols-1 gap-4 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B] sm:grid-cols-2">
          <FloatingSelect
            label={t.languageLabel}
            value={locale}
            options={[
              { value: 'id', label: 'Bahasa Indonesia' },
              { value: 'en', label: 'English' },
            ]}
            onChange={(e) => onChangeLocale(e.target.value as Locale)}
          />
          <FloatingSelect
            label={t.appearanceLabel}
            value={themePreference}
            options={[
              { value: 'system', label: locale === 'id' ? 'Ikuti perangkat' : 'Match device' },
              { value: 'light', label: t.themeLight },
              { value: 'dark', label: t.themeDark },
            ]}
            onChange={(e) => onChangeThemePreference(e.target.value as ThemePreference)}
          />
        </div>
      </SectionCard>

      {/* 3. Account Status Controls / Deactivation */}
      <SectionCard title={t.dangerZoneTitle}>
        <div className="flex flex-col gap-4 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B3261E] dark:text-[#F2B8B5]" />
            <div>
              <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {t.deactivateTitle}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                {user.deactivationRequestedAt
                  ? locale === 'id'
                    ? 'Akun Anda sedang dalam masa tenggang penonaktifan 30 hari. Anda masih dapat membatalkannya kapan saja sebelum periode berakhir.'
                    : 'Your account is currently in a 30-day deactivation grace period. You can cancel anytime before it concludes.'
                  : t.deactivateDesc}
              </p>
            </div>
          </div>

          {user.deactivationRequestedAt ? (
            <SecondaryButton disabled={deactivating} onClick={handleCancelDeactivation}>
              {t.cancelDeactivationBtn}
            </SecondaryButton>
          ) : (
            <DangerButton
              onClick={() => {
                setConfirmUsername('');
                setDeactivateError('');
                setDeactivateOpen(true);
              }}
            >
              {t.deactivateBtn}
            </DangerButton>
          )}
        </div>
      </SectionCard>

      {/* Deactivation 2-step Confirmation Modal */}
      <ModalDialog
        open={deactivateOpen}
        title={t.deactivateTitle}
        onClose={() => setDeactivateOpen(false)}
      >
        <form onSubmit={handleRequestDeactivation} className="space-y-4">
          <p className="text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? `Untuk mengonfirmasi pengajuan penonaktifan Akun VZ Anda, ketik nama pengguna Anda (${user.username}) di bawah ini.`
              : `To confirm your VZ Account deactivation request, type your username (${user.username}) below.`}
          </p>
          {deactivateError && <ErrorBanner message={deactivateError} />}
          <FloatingInput
            label={locale === 'id' ? `Ketik "${user.username}"` : `Type "${user.username}"`}
            value={confirmUsername}
            onChange={(e) => setConfirmUsername(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setDeactivateOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={deactivating}>
              {t.deactivateBtn}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
