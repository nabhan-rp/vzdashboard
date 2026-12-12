import React, { useState } from 'react';
import { AlertTriangle, Download, Mail, Send } from 'lucide-react';
import { apiRequest, translateError, type DashboardUser } from '../../lib/apiClient';
import type { ThemePreference } from '../../lib/dashboardCore';
import type { NotificationCategory } from '../../lib/emailNotifications';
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

  // Official email notification verification
  const [testCategory, setTestCategory] = useState<NotificationCategory>('info');
  const [sendingTest, setSendingTest] = useState(false);

  async function handleSendTestEmail() {
    setError('');
    setNotice('');
    setSendingTest(true);
    try {
      const resp = await apiRequest<{
        sentFrom?: string;
        sentTo?: string;
        category?: string;
      }>('/api/dashboard/notifications/test', {
        method: 'POST',
        body: { category: testCategory },
      });
      if (!resp.ok) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      const fromAddr = resp.data.sentFrom || `${testCategory}@noreply.vz.gay`;
      const toAddr = resp.data.sentTo || user.primaryEmail;
      setNotice(
        locale === 'id'
          ? `Email uji coba dari ${fromAddr} berhasil dikirim ke ${toAddr}.`
          : `Test email from ${fromAddr} was sent to ${toAddr}.`
      );
    } finally {
      setSendingTest(false);
    }
  }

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

      {/* 2b. Official Email Notifications (@noreply.vz.gay) */}
      <SectionCard
        title={locale === 'id' ? 'Notifikasi email resmi' : 'Official email notifications'}
        subtitle={
          locale === 'id'
            ? `Pemberitahuan otomatis Akun VZ dikirim ke ${user.primaryEmail} dari alamat resmi @noreply.vz.gay.`
            : `Automated VZ Account alerts are sent to ${user.primaryEmail} from official @noreply.vz.gay addresses.`
        }
      >
        <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
          {[
            {
              address: 'security@noreply.vz.gay',
              titleId: 'Peringatan keamanan & perangkat',
              titleEn: 'Security & device alerts',
              descId: 'Login baru, perubahan kata sandi, tautan akun, dan pencabutan sesi perangkat.',
              descEn: 'New sign-ins, password changes, linked accounts, and device sign-outs.',
            },
            {
              address: 'info@noreply.vz.gay',
              titleId: 'Informasi akun & VZ Mail',
              titleEn: 'Account info & VZ Mail',
              descId: 'Pembaruan info pribadi, klaim nama pengguna permanen, dan aktivasi VZ Mail.',
              descEn: 'Personal info updates, permanent username claim, and VZ Mail activation.',
            },
            {
              address: 'billing@noreply.vz.gay',
              titleId: 'Penagihan & faktur VZ Pay',
              titleEn: 'VZ Pay billing & receipts',
              descId: 'Pembaruan profil penagihan serta struk dan faktur digital VZ Pay.',
              descEn: 'Billing profile updates and VZ Pay digital receipts and invoices.',
            },
            {
              address: 'privacy@noreply.vz.gay',
              titleId: 'Privasi & salinan data',
              titleEn: 'Privacy & data exports',
              descId: 'Perubahan profil publik serta konfirmasi pengunduhan salinan data.',
              descEn: 'Public profile updates and personal data export confirmations.',
            },
          ].map((item) => (
            <div
              key={item.address}
              className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
                <div>
                  <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                    {locale === 'id' ? item.titleId : item.titleEn}
                  </p>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    {locale === 'id' ? item.descId : item.descEn}
                  </p>
                </div>
              </div>
              <span className="pl-7 font-mono text-xs text-[#444746] dark:text-[#C4C7C5] sm:pl-0">
                {item.address}
              </span>
            </div>
          ))}

          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-[260px]">
              <FloatingSelect
                label={locale === 'id' ? 'Pengirim uji coba' : 'Test sender'}
                value={testCategory}
                options={[
                  { value: 'info', label: 'info@noreply.vz.gay' },
                  { value: 'security', label: 'security@noreply.vz.gay' },
                  { value: 'billing', label: 'billing@noreply.vz.gay' },
                  { value: 'privacy', label: 'privacy@noreply.vz.gay' },
                  { value: 'account', label: 'account@noreply.vz.gay' },
                ]}
                onChange={(e) => setTestCategory(e.target.value as NotificationCategory)}
              />
            </div>
            <SecondaryButton disabled={sendingTest} onClick={handleSendTestEmail}>
              <Send className="h-4 w-4" />
              <span>
                {sendingTest
                  ? locale === 'id'
                    ? 'Mengirim...'
                    : 'Sending...'
                  : locale === 'id'
                  ? 'Kirim email uji coba'
                  : 'Send test email'}
              </span>
            </SecondaryButton>
          </div>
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
