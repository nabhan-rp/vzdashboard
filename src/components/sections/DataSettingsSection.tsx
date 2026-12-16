import React, { useState } from 'react';
import { AlertTriangle, Download, Eye, Mail, Send } from 'lucide-react';
import { apiRequest, translateError, type DashboardUser } from '../../lib/apiClient';
import type { ThemePreference } from '../../lib/dashboardCore';
import {
  DASHBOARD_NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  resolveNotificationSender,
  resolveNotificationSenderName,
  type NotificationCategory,
  type OptionalSubscriptionCategory,
} from '../../lib/emailNotifications';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import { EmailPreviewModal } from '../EmailPreviewModal';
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
  ToggleSwitch,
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

  // Official email notification verification, preferences & preview
  const [testCategory, setTestCategory] = useState<NotificationCategory>('info');
  const [sendingTest, setSendingTest] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [savingEmailPref, setSavingEmailPref] = useState<OptionalSubscriptionCategory | null>(null);

  const emailPrefs = user.emailPreferences ?? { promo: false, news: true };
  const mandatoryChannels = NOTIFICATION_CHANNELS.filter((ch) => !ch.optional);
  const optionalChannels = NOTIFICATION_CHANNELS.filter((ch) => ch.optional);

  async function handleToggleEmailSubscription(
    channel: OptionalSubscriptionCategory,
    nextEnabled: boolean
  ) {
    setError('');
    setNotice('');
    setSavingEmailPref(channel);
    const previousUser = user;
    const optimisticPrefs = {
      ...emailPrefs,
      [channel]: nextEnabled,
    };
    onUserUpdated({
      ...user,
      emailPreferences: optimisticPrefs,
    });

    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/preferences', {
        method: 'PATCH',
        body:
          channel === 'promo'
            ? { emailPromo: nextEnabled }
            : { emailNews: nextEnabled },
      });
      if (!resp.ok || !resp.data.user) {
        onUserUpdated(previousUser);
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      const label = resolveNotificationSenderName(channel, locale);
      setNotice(
        nextEnabled
          ? locale === 'id'
            ? `Langganan email ${label} diaktifkan.`
            : `${label} email subscription enabled.`
          : locale === 'id'
          ? `Langganan email ${label} dinonaktifkan.`
          : `${label} email subscription turned off.`
      );
    } catch {
      onUserUpdated(previousUser);
      setError(translateError('DEFAULT', locale));
    } finally {
      setSavingEmailPref(null);
    }
  }

  async function handleSendTestEmail(categoryToSend: NotificationCategory = testCategory) {
    setError('');
    setNotice('');
    setSendingTest(true);
    try {
      const resp = await apiRequest<{
        sentFrom?: string;
        sentFromName?: string;
        sentTo?: string;
        category?: string;
      }>('/api/dashboard/notifications/test', {
        method: 'POST',
        body: { category: categoryToSend },
      });
      if (!resp.ok) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      const fromAddr = resp.data.sentFrom || resolveNotificationSender(categoryToSend);
      const fromName =
        resp.data.sentFromName || resolveNotificationSenderName(categoryToSend, locale);
      const toAddr = resp.data.sentTo || user.primaryEmail;
      setNotice(
        locale === 'id'
          ? `Email uji coba dari ${fromName} (${fromAddr}) berhasil dikirim ke ${toAddr}.`
          : `Test email from ${fromName} (${fromAddr}) was sent to ${toAddr}.`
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

      {/* 2b. Official Email Notifications & Subscription Preferences (@noreply.vz.gay) */}
      <SectionCard
        title={
          locale === 'id'
            ? 'Notifikasi & preferensi email resmi'
            : 'Official email notifications & preferences'
        }
        subtitle={
          locale === 'id'
            ? `Email dikirim ke ${user.primaryEmail} dengan nama pengirim resmi sesuai bahasa akun Anda.`
            : `Emails are delivered to ${user.primaryEmail} with verified sender names matching your account language.`
        }
        action={
          <SecondaryButton onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" />
            <span>{locale === 'id' ? 'Pratinjau email' : 'Preview email'}</span>
          </SecondaryButton>
        }
      >
        {/* Optional Subscription Channels (VZ News & VZ Promo) */}
        <div className="border-t border-[#E8EAED] dark:border-[#2A303B]">
          <div className="px-6 pt-4 pb-2">
            <h3 className="text-xs font-semibold text-[#444746] dark:text-[#9AA0A6]">
              {locale === 'id'
                ? 'Langganan opsional (dapat diatur kapan saja)'
                : 'Optional subscriptions (manage anytime)'}
            </h3>
          </div>
          <div className="divide-y divide-[#E8EAED] dark:divide-[#2A303B]">
            {optionalChannels.map((ch) => {
              const cat = ch.category as OptionalSubscriptionCategory;
              const enabled = cat === 'promo' ? emailPrefs.promo : emailPrefs.news;
              const senderName = resolveNotificationSenderName(cat, locale);
              return (
                <div
                  key={ch.category}
                  className="flex items-start justify-between gap-4 px-6 py-3.5 sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0B57D0] dark:text-[#8AB4F8]" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                        {senderName}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                        {locale === 'id' ? ch.descId : ch.descEn}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                        {ch.defaultAddress}
                        <span aria-hidden="true"> · </span>
                        <span className="font-sans">
                          {enabled
                            ? locale === 'id'
                              ? 'Aktif'
                              : 'Subscribed'
                            : locale === 'id'
                            ? 'Nonaktif'
                            : 'Off'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={enabled}
                    disabled={savingEmailPref === cat}
                    ariaLabel={
                      locale === 'id'
                        ? `Aktifkan atau nonaktifkan email ${senderName}`
                        : `Toggle ${senderName} emails`
                    }
                    onChange={(next) => handleToggleEmailSubscription(cat, next)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Mandatory Account & Billing Channels */}
        <div className="border-t border-[#E8EAED] dark:border-[#2A303B]">
          <div className="px-6 pt-4 pb-2">
            <h3 className="text-xs font-semibold text-[#444746] dark:text-[#9AA0A6]">
              {locale === 'id'
                ? 'Notifikasi wajib keamanan & transaksi akun'
                : 'Essential account security & billing alerts'}
            </h3>
          </div>
          <div className="divide-y divide-[#E8EAED] dark:divide-[#2A303B]">
            {mandatoryChannels.map((item) => {
              const senderName = resolveNotificationSenderName(item.category, locale);
              return (
                <div
                  key={item.category}
                  className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                        {senderName}
                      </p>
                      <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                        {locale === 'id' ? item.descId : item.descEn}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 pl-7 text-xs text-[#5F6368] dark:text-[#9AA0A6] sm:shrink-0 sm:pl-0">
                    <span className="font-mono text-[#444746] dark:text-[#C4C7C5]">
                      {item.defaultAddress}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{locale === 'id' ? 'Wajib' : 'Required'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Preview & Test Send Row */}
        <div className="flex flex-col gap-3 border-t border-[#E8EAED] px-6 py-4 dark:border-[#2A303B] sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-[340px]">
            <FloatingSelect
              label={locale === 'id' ? 'Kanal uji coba & pratinjau' : 'Test & preview channel'}
              value={testCategory}
              options={DASHBOARD_NOTIFICATION_CATEGORIES.map((cat) => ({
                value: cat,
                label: `${resolveNotificationSenderName(cat, locale)} · ${resolveNotificationSender(cat)}`,
              }))}
              onChange={(e) => setTestCategory(e.target.value as NotificationCategory)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryButton onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" />
              <span>{locale === 'id' ? 'Lihat pratinjau' : 'Preview'}</span>
            </SecondaryButton>
            <SecondaryButton disabled={sendingTest} onClick={() => handleSendTestEmail(testCategory)}>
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

      {/* Interactive Email Preview Modal */}
      <EmailPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        user={user}
        locale={locale}
        category={testCategory}
        onChangeCategory={setTestCategory}
        sendingTest={sendingTest}
        onSendTest={handleSendTestEmail}
      />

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
