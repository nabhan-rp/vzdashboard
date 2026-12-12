import React, { useEffect, useState } from 'react';
import {
  BookKey,
  Check,
  Copy,
  ExternalLink,
  Fingerprint,
  KeyRound,
  Mail,
  Phone,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  apiRequest,
  translateError,
  type DashboardUser,
  type SocialConfigResponse,
} from '../../lib/apiClient';
import type { PhoneChannel } from '../../lib/authCore';
import {
  ALL_SOCIAL_PROVIDERS,
  buildAccountsSocialLinkUrl,
  type OAuthSocialProvider,
} from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import { SOCIAL_PROVIDER_LABELS, SocialProviderIcon } from '../SocialBrandIcons';
import {
  DangerButton,
  ErrorBanner,
  FloatingInput,
  FloatingSelect,
  ModalDialog,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  SettingRow,
  SuccessBanner,
  TextButton,
  ToggleSwitch,
} from '../UiPrimitives';

interface SecuritySectionProps {
  user: DashboardUser;
  locale: Locale;
  onUserUpdated: (next: DashboardUser) => void;
}

function formatTimestamp(iso: string, locale: Locale): string {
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

export function SecuritySection({ user, locale, onUserUpdated }: SecuritySectionProps) {
  const t = DICTIONARY[locale];
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Change password modal
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');

  // TOTP setup modal
  const [totpOpen, setTotpOpen] = useState(false);
  const [totpSecret, setTotpSecret] = useState('');
  const [totpOtpauthUri, setTotpOtpauthUri] = useState('');
  const [totpPreviewCode, setTotpPreviewCode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState('');

  // Recovery email modal
  const [recEmailOpen, setRecEmailOpen] = useState(false);
  const [recEmailInput, setRecEmailInput] = useState(user.recoveryEmail || '');
  const [recEmailError, setRecEmailError] = useState('');

  // 12-Word Recovery Phrase modal
  const [phraseOpen, setPhraseOpen] = useState(false);
  const [phraseWords, setPhraseWords] = useState<string[]>([]);
  const [phraseCopied, setPhraseCopied] = useState(false);

  // Passkey modal
  const [passkeyOpen, setPasskeyOpen] = useState(false);
  const [passkeyLabel, setPasskeyLabel] = useState('');

  // Phone OTP modal
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState(user.phoneNumber || '');
  const [phoneChannel, setPhoneChannel] = useState<PhoneChannel>(user.phoneChannel || 'telegram');
  const [phoneStep, setPhoneStep] = useState<'input' | 'verify'>('input');
  const [phonePreviewCode, setPhonePreviewCode] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneError, setPhoneError] = useState('');

  // Live OAuth provider readiness from accounts.vz.gay (centralized OAuth credentials)
  const [socialConfig, setSocialConfig] = useState<{
    loaded: boolean;
    accountsUrl: string;
    previewMode: boolean;
    providers: Record<string, boolean>;
  }>({
    loaded: false,
    accountsUrl: 'https://accounts.vz.gay',
    previewMode: false,
    providers: {},
  });

  useEffect(() => {
    let active = true;
    void apiRequest<SocialConfigResponse>('/api/dashboard/social/config').then((resp) => {
      if (!active || !resp.ok) return;
      setSocialConfig({
        loaded: true,
        accountsUrl: resp.data.accountsUrl || 'https://accounts.vz.gay',
        previewMode: Boolean(resp.data.previewMode),
        providers: resp.data.providers || {},
      });
    });

    const params = new URLSearchParams(window.location.search);
    const linkedParam = params.get('social_linked') as OAuthSocialProvider | null;
    const socialErr = params.get('social_error');
    if (linkedParam && ALL_SOCIAL_PROVIDERS.includes(linkedParam)) {
      const label = SOCIAL_PROVIDER_LABELS[linkedParam];
      setNotice(
        locale === 'id'
          ? `Akun ${label} berhasil ditautkan melalui accounts.vz.gay.`
          : `${label} account successfully linked via accounts.vz.gay.`
      );
      params.delete('social_linked');
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', cleanUrl);
    } else if (socialErr) {
      setError(translateError(socialErr, locale));
      params.delete('social_error');
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', cleanUrl);
    }
    return () => {
      active = false;
    };
  }, [locale]);

  async function handleTogglePassword(next: boolean) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/password-toggle', {
        method: 'POST',
        body: { enabled: next },
      });
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        next
          ? locale === 'id'
            ? 'Login dengan kata sandi diaktifkan.'
            : 'Password sign-in enabled.'
          : locale === 'id'
          ? 'Mode masuk tanpa sandi diaktifkan.'
          : 'Passwordless sign-in enabled.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError('');
    if (newPassword !== confirmPassword) {
      setPwError(
        locale === 'id' ? 'Konfirmasi kata sandi tidak cocok.' : 'Passwords do not match.'
      );
      return;
    }
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/password-change', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      if (!resp.ok || !resp.data.user) {
        setPwError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice(locale === 'id' ? 'Kata sandi berhasil diperbarui.' : 'Password updated.');
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenTotpSetup() {
    setTotpError('');
    setTotpCode('');
    setBusy(true);
    try {
      const resp = await apiRequest<{
        secret: string;
        otpauthUri: string;
        previewCode?: string;
      }>('/api/dashboard/security/totp/setup', { method: 'POST' });
      if (!resp.ok) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      setTotpSecret(resp.data.secret);
      setTotpOtpauthUri(resp.data.otpauthUri);
      setTotpPreviewCode(resp.data.previewCode || '');
      setTotpOpen(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmTotp(e: React.FormEvent) {
    e.preventDefault();
    setTotpError('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/totp/confirm', {
        method: 'POST',
        body: { code: totpCode },
      });
      if (!resp.ok || !resp.data.user) {
        setTotpError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setTotpOpen(false);
      setNotice(locale === 'id' ? 'Aplikasi Authenticator berhasil diaktifkan.' : 'Authenticator app enabled.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisableTotp() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/totp', {
        method: 'DELETE',
      });
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(locale === 'id' ? 'Aplikasi Authenticator dinonaktifkan.' : 'Authenticator app removed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveRecoveryEmail(e: React.FormEvent) {
    e.preventDefault();
    setRecEmailError('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/recovery-email', {
        method: 'POST',
        body: { email: recEmailInput, enabled: true },
      });
      if (!resp.ok || !resp.data.user) {
        setRecEmailError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setRecEmailOpen(false);
      setNotice(locale === 'id' ? 'Email pemulihan diperbarui.' : 'Recovery email updated.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveRecoveryEmail() {
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/recovery-email', {
        method: 'POST',
        body: { enabled: false },
      });
      if (resp.ok && resp.data.user) {
        onUserUpdated(resp.data.user);
        setNotice(locale === 'id' ? 'Email pemulihan dihapus.' : 'Recovery email removed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGeneratePhrase() {
    setBusy(true);
    setPhraseCopied(false);
    try {
      const resp = await apiRequest<{ words: string[]; user: DashboardUser }>(
        '/api/dashboard/security/recovery-phrase',
        { method: 'POST' }
      );
      if (resp.ok && resp.data.user) {
        setPhraseWords(resp.data.words || []);
        onUserUpdated(resp.data.user);
        setPhraseOpen(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyPhrase() {
    try {
      await navigator.clipboard.writeText(phraseWords.join(' '));
      setPhraseCopied(true);
      setTimeout(() => setPhraseCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleAddPasskey(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/passkey', {
        method: 'POST',
        body: { label: passkeyLabel.trim() || (locale === 'id' ? 'Perangkat Ini' : 'This Device') },
      });
      if (resp.ok && resp.data.user) {
        onUserUpdated(resp.data.user);
        setPasskeyLabel('');
        setPasskeyOpen(false);
        setNotice(locale === 'id' ? 'Kunci sandi baru ditambahkan.' : 'New passkey added.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePasskey(id: string) {
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>(
        `/api/dashboard/security/passkey/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (resp.ok && resp.data.user) {
        onUserUpdated(resp.data.user);
        setNotice(locale === 'id' ? 'Kunci sandi dihapus.' : 'Passkey removed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSendPhoneOtp(e: React.FormEvent) {
    e.preventDefault();
    setPhoneError('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ previewCode?: string }>('/api/dashboard/security/phone/send', {
        method: 'POST',
        body: { phone: phoneInput, channel: phoneChannel },
      });
      if (!resp.ok) {
        setPhoneError(translateError(resp.data.error, locale));
        return;
      }
      setPhonePreviewCode(resp.data.previewCode || '');
      setPhoneCode('');
      setPhoneStep('verify');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmPhoneOtp(e: React.FormEvent) {
    e.preventDefault();
    setPhoneError('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/phone/confirm', {
        method: 'POST',
        body: { code: phoneCode },
      });
      if (!resp.ok || !resp.data.user) {
        setPhoneError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setPhoneOpen(false);
      setPhoneStep('input');
      setNotice(locale === 'id' ? 'Nomor telepon berhasil diverifikasi.' : 'Phone number verified.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemovePhone() {
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/security/phone', {
        method: 'DELETE',
      });
      if (resp.ok && resp.data.user) {
        onUserUpdated(resp.data.user);
        setNotice(locale === 'id' ? 'Nomor telepon dihapus.' : 'Phone number removed.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleStartLinkSocial(provider: OAuthSocialProvider) {
    setError('');
    setNotice('');
    if (!socialConfig.previewMode) {
      const targetUrl = buildAccountsSocialLinkUrl({
        accountsOrigin: socialConfig.accountsUrl || 'https://accounts.vz.gay',
        provider,
        returnTo: `${window.location.origin}/?section=security`,
      });
      window.location.assign(targetUrl);
      return;
    }

    // Local preview simulation (no live accounts.vz.gay redirect in preview container)
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/social/link', {
        method: 'POST',
        body: { provider, email: user.primaryEmail },
      });
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? `Akun ${SOCIAL_PROVIDER_LABELS[provider]} berhasil ditautkan.`
          : `${SOCIAL_PROVIDER_LABELS[provider]} account linked.`
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlinkSocial(provider: OAuthSocialProvider) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>(
        `/api/dashboard/social/${encodeURIComponent(provider)}`,
        { method: 'DELETE' }
      );
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? `Tautan ${SOCIAL_PROVIDER_LABELS[provider]} diputuskan.`
          : `${SOCIAL_PROVIDER_LABELS[provider]} account unlinked.`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
          {t.securityTitle}
        </h1>
        <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.securitySubtitle}</p>
      </div>

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice('')} />}
      {error && <ErrorBanner message={error} />}

      {/* 1. Password & Passwordless Sign-in */}
      <SectionCard title={t.signInOptionsTitle}>
        <SettingRow
          icon={<KeyRound className="h-5 w-5" />}
          label={t.passwordSignInLabel}
          value={user.passwordEnabled ? t.enabled : t.disabled}
          secondaryText={t.passwordSignInDesc}
          action={
            <div className="flex items-center gap-3">
              <SecondaryButton onClick={() => setPwModalOpen(true)}>
                {t.changePasswordBtn}
              </SecondaryButton>
              <ToggleSwitch
                checked={user.passwordEnabled}
                disabled={busy}
                onChange={handleTogglePassword}
                ariaLabel={t.passwordSignInLabel}
              />
            </div>
          }
        />
      </SectionCard>

      {/* 2. 5-Method 2-Step Verification */}
      <SectionCard title={t.twoFactorTitle} subtitle={t.twoFactorSubtitle}>
        {/* Authenticator App (TOTP) */}
        <SettingRow
          icon={<Smartphone className="h-5 w-5" />}
          label={t.methodTotp}
          value={user.totpEnabled ? t.enabled : t.notSet}
          secondaryText={
            locale === 'id'
              ? 'Kode 6 digit dari Google Authenticator, Authy, atau 1Password.'
              : '6-digit codes from Google Authenticator, Authy, or 1Password.'
          }
          action={
            user.totpEnabled ? (
              <DangerButton disabled={busy} onClick={handleDisableTotp}>
                {t.remove}
              </DangerButton>
            ) : (
              <SecondaryButton disabled={busy} onClick={handleOpenTotpSetup}>
                {t.setup}
              </SecondaryButton>
            )
          }
        />

        {/* Recovery Email */}
        <SettingRow
          icon={<Mail className="h-5 w-5" />}
          label={t.methodRecoveryEmail}
          value={user.recoveryEmail || t.notSet}
          secondaryText={
            user.recoveryEmailVerified
              ? locale === 'id'
                ? 'Terverifikasi untuk pemulihan dan kode keamanan.'
                : 'Verified for account recovery and security codes.'
              : locale === 'id'
              ? 'Tambahkan alamat email cadangan di luar @imy.li.'
              : 'Add a backup email outside @imy.li.'
          }
          action={
            <div className="flex items-center gap-2">
              <SecondaryButton
                onClick={() => {
                  setRecEmailInput(user.recoveryEmail || '');
                  setRecEmailError('');
                  setRecEmailOpen(true);
                }}
              >
                {user.recoveryEmail ? t.edit : t.setup}
              </SecondaryButton>
              {user.recoveryEmail && (
                <TextButton disabled={busy} onClick={handleRemoveRecoveryEmail}>
                  {t.remove}
                </TextButton>
              )}
            </div>
          }
        />

        {/* 12-Word Recovery Phrase */}
        <SettingRow
          icon={<BookKey className="h-5 w-5" />}
          label={t.methodRecoveryPhrase}
          value={user.recoveryPhraseEnabled ? t.enabled : t.notSet}
          secondaryText={
            locale === 'id'
              ? 'Simpan 12 kata pemulihan di tempat aman untuk memulihkan akses darurat.'
              : 'Store 12 recovery words safely for emergency account recovery.'
          }
          action={
            <SecondaryButton disabled={busy} onClick={handleGeneratePhrase}>
              {user.recoveryPhraseEnabled
                ? locale === 'id'
                  ? 'Buat ulang'
                  : 'Regenerate'
                : t.setup}
            </SecondaryButton>
          }
        />

        {/* Passkeys */}
        <div className="border-t border-[#E8EAED] px-6 py-4 dark:border-[#2A303B]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
              <Fingerprint className="mt-0.5 h-5 w-5 shrink-0 text-[#444746] dark:text-[#9AA0A6] sm:mt-0" />
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 sm:grid-cols-12 sm:items-center sm:gap-4">
                <span className="text-xs font-medium uppercase tracking-wide text-[#5F6368] dark:text-[#9AA0A6] sm:col-span-4">
                  {t.methodPasskey}
                </span>
                <div className="min-w-0 sm:col-span-8">
                  <p className="text-sm font-medium tabular-nums text-[#1F1F1F] dark:text-[#E8EAED]">
                    {user.passkeys.length > 0
                      ? `${user.passkeys.length} ${locale === 'id' ? 'kunci terdaftar' : 'registered keys'}`
                      : t.notSet}
                  </p>
                  <p className="mt-0.5 text-xs text-[#444746] dark:text-[#9AA0A6]">
                    {locale === 'id'
                      ? 'Masuk cepat menggunakan sidik jari, Face ID, atau kunci keamanan perangkat.'
                      : 'Sign in quickly with fingerprint, Face ID, or a hardware security key.'}
                  </p>
                </div>
              </div>
            </div>
            <SecondaryButton onClick={() => setPasskeyOpen(true)}>
              {locale === 'id' ? 'Tambah kunci sandi' : 'Add passkey'}
            </SecondaryButton>
          </div>

          {user.passkeys.length > 0 && (
            <ul className="mt-3 divide-y divide-[#E8EAED] pl-0 dark:divide-[#2A303B] sm:pl-9">
              {user.passkeys.map((pk) => (
                <li
                  key={pk.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                      {pk.label}
                    </p>
                    <p className="text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                      {formatTimestamp(pk.createdAt, locale)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeletePasskey(pk.id)}
                    aria-label={`${t.remove} ${pk.label}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#5F6368] transition-colors hover:bg-[#FCEEEE] hover:text-[#B3261E] dark:text-[#9AA0A6] dark:hover:bg-[#3A1C1B] dark:hover:text-[#F2B8B5]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Phone Number OTP */}
        <SettingRow
          icon={<Phone className="h-5 w-5" />}
          label={t.methodPhone}
          value={
            user.phoneVerified && user.phoneNumber
              ? `${user.phoneNumber} · ${user.phoneChannel.toUpperCase()}`
              : t.notSet
          }
          secondaryText={
            locale === 'id'
              ? 'Terima kode keamanan melalui Telegram, WhatsApp, atau SMS.'
              : 'Receive security codes via Telegram, WhatsApp, or SMS.'
          }
          action={
            <div className="flex items-center gap-2">
              <SecondaryButton
                onClick={() => {
                  setPhoneInput(user.phoneNumber || '');
                  setPhoneChannel(user.phoneChannel || 'telegram');
                  setPhoneStep('input');
                  setPhoneError('');
                  setPhoneOpen(true);
                }}
              >
                {user.phoneVerified ? t.edit : t.setup}
              </SecondaryButton>
              {user.phoneVerified && (
                <TextButton disabled={busy} onClick={handleRemovePhone}>
                  {t.remove}
                </TextButton>
              )}
            </div>
          }
        />
      </SectionCard>

      {/* 3. Linked Third-Party Social Accounts (13 Providers via accounts.vz.gay) */}
      <SectionCard
        title={t.linkedAccountsTitle}
        subtitle={
          locale === 'id'
            ? 'Hubungkan atau putuskan penyedia login pihak ketiga melalui autentikasi resmi di accounts.vz.gay.'
            : 'Connect or disconnect third-party sign-in providers through official authentication at accounts.vz.gay.'
        }
      >
        <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
          {ALL_SOCIAL_PROVIDERS.map((provider) => {
            const linked = user.socialProviders.find((item) => item.provider === provider);
            const providerLabel = SOCIAL_PROVIDER_LABELS[provider];
            const isConfigured = !socialConfig.loaded || socialConfig.providers[provider] === true;
            return (
              <div
                key={provider}
                data-social-provider={provider}
                className="flex flex-col gap-3 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E0E2E0] bg-white text-[#1F1F1F] dark:border-[#343B48] dark:bg-[#222732] dark:text-[#E8EAED]">
                    <SocialProviderIcon provider={provider} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                      {providerLabel}
                    </p>
                    <p className="truncate text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                      {linked
                        ? `${linked.email} · ${locale === 'id' ? 'Tertaut' : 'Linked'}`
                        : isConfigured
                        ? locale === 'id'
                          ? 'Siap ditautkan melalui accounts.vz.gay'
                          : 'Ready to link via accounts.vz.gay'
                        : locale === 'id'
                        ? 'Belum diaktifkan'
                        : 'Not enabled yet'}
                    </p>
                  </div>
                </div>

                {linked ? (
                  <DangerButton disabled={busy} onClick={() => handleUnlinkSocial(provider)}>
                    {t.unlinkAccount}
                  </DangerButton>
                ) : isConfigured ? (
                  <SecondaryButton
                    disabled={busy}
                    onClick={() => {
                      void handleStartLinkSocial(provider);
                    }}
                  >
                    <span>{t.linkAccount}</span>
                    {!socialConfig.previewMode && <ExternalLink className="h-3.5 w-3.5" />}
                  </SecondaryButton>
                ) : (
                  <SecondaryButton disabled>
                    {locale === 'id' ? 'Belum tersedia' : 'Unavailable'}
                  </SecondaryButton>
                )}
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* 4. Recent Security Activity */}
      <SectionCard title={t.recentActivityTitle} subtitle={t.recentActivitySubtitle}>
        <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
          {user.activityLogs.slice(0, 8).map((log) => (
            <div
              key={log.id}
              className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                    {locale === 'id' ? log.summaryId : log.summaryEn}
                  </p>
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    {log.deviceLabel} · {log.locationLabel}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                {formatTimestamp(log.createdAt, locale)}
              </span>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Change Password Modal */}
      <ModalDialog
        open={pwModalOpen}
        title={t.changePasswordBtn}
        onClose={() => setPwModalOpen(false)}
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {pwError && <ErrorBanner message={pwError} />}
          <FloatingInput
            type="password"
            label={t.currentPasswordLabel}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <FloatingInput
            type="password"
            label={t.newPasswordLabel}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            helperText={
              locale === 'id'
                ? 'Minimal 8 karakter dengan kombinasi huruf dan angka.'
                : 'At least 8 characters with letters and numbers.'
            }
            required
          />
          <FloatingInput
            type="password"
            label={t.confirmPasswordLabel}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setPwModalOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={busy}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* TOTP Authenticator Setup Modal */}
      <ModalDialog
        open={totpOpen}
        title={t.methodTotp}
        onClose={() => setTotpOpen(false)}
      >
        <form onSubmit={handleConfirmTotp} className="space-y-4">
          <p className="text-sm text-[#444746] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? 'Pindai kode QR di bawah menggunakan aplikasi Authenticator Anda, atau salin kunci rahasia secara manual.'
              : 'Scan the QR code below with your authenticator app, or enter the secret key manually.'}
          </p>
          {totpError && <ErrorBanner message={totpError} />}
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-[#F8FAFD] p-4 dark:bg-[#14171D]">
            {totpOtpauthUri && (
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=168x168&data=${encodeURIComponent(totpOtpauthUri)}`}
                alt="QR Authenticator"
                className="h-40 w-40 rounded-lg bg-white p-2"
              />
            )}
            <code className="break-all text-center font-mono text-xs text-[#1F1F1F] dark:text-[#E8EAED]">
              {totpSecret}
            </code>
            {totpPreviewCode && (
              <p className="text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                {locale === 'id' ? 'Kode uji saat ini: ' : 'Current test code: '}
                <strong className="font-mono text-[#0B57D0] dark:text-[#8AB4F8]">
                  {totpPreviewCode}
                </strong>
              </p>
            )}
          </div>
          <FloatingInput
            label={locale === 'id' ? 'Kode 6 digit dari aplikasi' : '6-digit code from app'}
            value={totpCode}
            inputMode="numeric"
            maxLength={6}
            onChange={(e) => setTotpCode(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setTotpOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={busy}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* Recovery Email Modal */}
      <ModalDialog
        open={recEmailOpen}
        title={t.methodRecoveryEmail}
        onClose={() => setRecEmailOpen(false)}
      >
        <form onSubmit={handleSaveRecoveryEmail} className="space-y-4">
          {recEmailError && <ErrorBanner message={recEmailError} />}
          <FloatingInput
            type="email"
            label={t.methodRecoveryEmail}
            value={recEmailInput}
            onChange={(e) => setRecEmailInput(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setRecEmailOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={busy}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* 12-Word Recovery Phrase Modal */}
      <ModalDialog
        open={phraseOpen}
        title={t.methodRecoveryPhrase}
        onClose={() => setPhraseOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#444746] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? 'Catat ke-12 kata berikut secara berurutan dan simpan di tempat aman. Jangan bagikan kepada siapa pun.'
              : 'Write down these 12 words in exact order and keep them somewhere safe. Never share them.'}
          </p>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F8FAFD] p-4 dark:bg-[#14171D] sm:grid-cols-3">
            {phraseWords.map((word, idx) => (
              <div
                key={`${idx}-${word}`}
                className="flex items-center gap-2 text-sm tabular-nums text-[#1F1F1F] dark:text-[#E8EAED]"
              >
                <span className="w-5 text-right text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  {idx + 1}.
                </span>
                <span className="font-mono font-medium">{word}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            <SecondaryButton onClick={handleCopyPhrase}>
              {phraseCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{phraseCopied ? t.copied : t.copy}</span>
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => setPhraseOpen(false)}>
              {t.close}
            </PrimaryButton>
          </div>
        </div>
      </ModalDialog>

      {/* Add Passkey Modal */}
      <ModalDialog
        open={passkeyOpen}
        title={locale === 'id' ? 'Tambah kunci sandi baru' : 'Add a new passkey'}
        onClose={() => setPasskeyOpen(false)}
      >
        <form onSubmit={handleAddPasskey} className="space-y-4">
          <p className="text-sm text-[#444746] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? 'Beri nama perangkat agar Anda mudah mengenalinya di daftar keamanan.'
              : 'Give this device a clear label so you can recognize it easily.'}
          </p>
          <FloatingInput
            label={locale === 'id' ? 'Nama perangkat / kunci' : 'Device or key name'}
            value={passkeyLabel}
            onChange={(e) => setPasskeyLabel(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setPasskeyOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={busy}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* Phone OTP Modal */}
      <ModalDialog
        open={phoneOpen}
        title={t.methodPhone}
        onClose={() => setPhoneOpen(false)}
      >
        {phoneStep === 'input' ? (
          <form onSubmit={handleSendPhoneOtp} className="space-y-4">
            {phoneError && <ErrorBanner message={phoneError} />}
            <FloatingInput
              label={locale === 'id' ? 'Nomor telepon' : 'Phone number'}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              helperText={locale === 'id' ? 'Contoh: +6281234567890' : 'Example: +6281234567890'}
              required
            />
            <FloatingSelect
              label={locale === 'id' ? 'Saluran pengiriman kode' : 'Delivery channel'}
              value={phoneChannel}
              options={[
                { value: 'telegram', label: 'Telegram' },
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'sms', label: 'SMS' },
              ]}
              onChange={(e) => setPhoneChannel(e.target.value as PhoneChannel)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setPhoneOpen(false)}>{t.cancel}</SecondaryButton>
              <PrimaryButton type="submit" loading={busy}>
                {locale === 'id' ? 'Kirim kode' : 'Send code'}
              </PrimaryButton>
            </div>
          </form>
        ) : (
          <form onSubmit={handleConfirmPhoneOtp} className="space-y-4">
            {phoneError && <ErrorBanner message={phoneError} />}
            <p className="text-sm text-[#444746] dark:text-[#9AA0A6]">
              {locale === 'id'
                ? `Masukkan kode 6 digit yang dikirim melalui ${phoneChannel.toUpperCase()}.`
                : `Enter the 6-digit code sent via ${phoneChannel.toUpperCase()}.`}
            </p>
            {phonePreviewCode && (
              <p className="text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                {locale === 'id' ? 'Kode uji: ' : 'Test code: '}
                <strong className="font-mono text-[#0B57D0] dark:text-[#8AB4F8]">
                  {phonePreviewCode}
                </strong>
              </p>
            )}
            <FloatingInput
              label={locale === 'id' ? 'Kode verifikasi 6 digit' : '6-digit verification code'}
              value={phoneCode}
              inputMode="numeric"
              maxLength={6}
              onChange={(e) => setPhoneCode(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setPhoneStep('input')}>
                {locale === 'id' ? 'Kembali' : 'Back'}
              </SecondaryButton>
              <PrimaryButton type="submit" loading={busy}>
                {t.save}
              </PrimaryButton>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
