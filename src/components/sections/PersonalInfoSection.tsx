import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Copy, ExternalLink, Lock, Mail, Trash2 } from 'lucide-react';
import {
  apiRequest,
  translateError,
  uploadAvatarBinary,
  type DashboardUser,
} from '../../lib/apiClient';
import type { AccountType, GenderOption } from '../../lib/authCore';
import type { BillingProfileInput } from '../../lib/dashboardCore';
import { DICTIONARY, MONTHS, type Locale } from '../../lib/i18n';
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
  UserAvatar,
} from '../UiPrimitives';

interface PersonalInfoSectionProps {
  user: DashboardUser;
  locale: Locale;
  onUserUpdated: (next: DashboardUser) => void;
}

const COUNTRY_OPTIONS = [
  { value: 'ID', label: 'Indonesia (ID)' },
  { value: 'SG', label: 'Singapore (SG)' },
  { value: 'MY', label: 'Malaysia (MY)' },
  { value: 'US', label: 'United States (US)' },
  { value: 'GB', label: 'United Kingdom (GB)' },
  { value: 'AU', label: 'Australia (AU)' },
  { value: 'JP', label: 'Japan (JP)' },
  { value: 'NL', label: 'Netherlands (NL)' },
  { value: 'DE', label: 'Germany (DE)' },
];

function formatDisplayDate(iso: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso || '—';
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const monthName = MONTHS[locale][monthIdx] ?? m[2];
  return locale === 'id' ? `${day} ${monthName} ${year}` : `${monthName} ${day}, ${year}`;
}

export function PersonalInfoSection({
  user,
  locale,
  onUserUpdated,
}: PersonalInfoSectionProps) {
  const t = DICTIONARY[locale];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Basic Info modal state
  const [editBasicOpen, setEditBasicOpen] = useState(false);
  const [savingBasic, setSavingBasic] = useState(false);
  const [basicError, setBasicError] = useState('');
  const [displayName, setDisplayName] = useState(user.displayName);
  const [firstName, setFirstName] = useState(user.firstName);
  const [middleName, setMiddleName] = useState(user.middleName);
  const [lastName, setLastName] = useState(user.lastName);
  const [birthPlace, setBirthPlace] = useState(user.birthPlace);
  const [birthDate, setBirthDate] = useState(user.birthDate);
  const [gender, setGender] = useState<GenderOption>(user.gender);
  const [customGender, setCustomGender] = useState(user.customGender);
  const [accountType, setAccountType] = useState<AccountType>(user.accountType);

  // One-time username claim modal
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimCandidate, setClaimCandidate] = useState('');
  const [claimError, setClaimError] = useState('');
  const [claiming, setClaiming] = useState(false);

  // Explicit Opt-In VZ Mail (@imy.li) activation modal
  const [mailOptInOpen, setMailOptInOpen] = useState(false);
  const [mailConsentAccepted, setMailConsentAccepted] = useState(false);
  const [mailOptInError, setMailOptInError] = useState('');
  const [activatingMail, setActivatingMail] = useState(false);

  // VZ Pay billing profile form state
  const [billing, setBilling] = useState<BillingProfileInput>(user.billing);
  const [billingErrors, setBillingErrors] = useState<Partial<Record<keyof BillingProfileInput, string>>>({});
  const [savingBilling, setSavingBilling] = useState(false);

  useEffect(() => {
    setDisplayName(user.displayName);
    setFirstName(user.firstName);
    setMiddleName(user.middleName);
    setLastName(user.lastName);
    setBirthPlace(user.birthPlace);
    setBirthDate(user.birthDate);
    setGender(user.gender);
    setCustomGender(user.customGender);
    setAccountType(user.accountType);
    setBilling(user.billing);
  }, [user]);

  function openBasicModal() {
    setBasicError('');
    setDisplayName(user.displayName);
    setFirstName(user.firstName);
    setMiddleName(user.middleName);
    setLastName(user.lastName);
    setBirthPlace(user.birthPlace);
    setBirthDate(user.birthDate);
    setGender(user.gender);
    setCustomGender(user.customGender);
    setAccountType(user.accountType);
    setEditBasicOpen(true);
  }

  async function handleAvatarSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    setUploadingAvatar(true);
    try {
      const resp = await uploadAvatarBinary(file);
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(locale === 'id' ? 'Foto profil berhasil diperbarui.' : 'Profile picture updated.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    setError('');
    setNotice('');
    setUploadingAvatar(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/avatar', {
        method: 'DELETE',
      });
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(locale === 'id' ? 'Foto profil dihapus.' : 'Profile picture removed.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveBasic(e: React.FormEvent) {
    e.preventDefault();
    setBasicError('');
    setSavingBasic(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/profile', {
        method: 'PATCH',
        body: {
          displayName,
          firstName,
          middleName,
          lastName,
          birthPlace,
          birthDate,
          gender,
          customGender,
          accountType,
        },
      });
      if (!resp.ok || !resp.data.user) {
        setBasicError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setEditBasicOpen(false);
      setNotice(locale === 'id' ? 'Info pribadi berhasil disimpan.' : 'Personal info saved.');
    } finally {
      setSavingBasic(false);
    }
  }

  async function handleClaimUsername(e: React.FormEvent) {
    e.preventDefault();
    setClaimError('');
    setClaiming(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/username/claim', {
        method: 'POST',
        body: { username: claimCandidate },
      });
      if (!resp.ok || !resp.data.user) {
        setClaimError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setClaimOpen(false);
      setClaimCandidate('');
      setNotice(
        locale === 'id'
          ? 'Nama pengguna permanen Anda berhasil diklaim.'
          : 'Your permanent username has been claimed.'
      );
    } finally {
      setClaiming(false);
    }
  }

  async function handleActivateVzMail(e: React.FormEvent) {
    e.preventDefault();
    setMailOptInError('');
    if (!mailConsentAccepted) {
      setMailOptInError(translateError('VZMAIL_CONSENT_REQUIRED', locale));
      return;
    }
    setActivatingMail(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/vzmail/activate', {
        method: 'POST',
        body: { acceptTerms: true },
      });
      if (!resp.ok || !resp.data.user) {
        setMailOptInError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setMailOptInOpen(false);
      setMailConsentAccepted(false);
      setNotice(
        locale === 'id'
          ? `Kotak masuk VZ Mail (${resp.data.user.vzMail}) berhasil diaktifkan.`
          : `VZ Mail inbox (${resp.data.user.vzMail}) has been activated.`
      );
    } finally {
      setActivatingMail(false);
    }
  }

  async function handleSaveBilling(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBillingErrors({});
    setSavingBilling(true);
    try {
      const resp = await apiRequest<{
        user: DashboardUser;
        fieldErrors?: Partial<Record<keyof BillingProfileInput, string>>;
      }>('/api/dashboard/billing', {
        method: 'PUT',
        body: billing as unknown as Record<string, unknown>,
      });
      if (!resp.ok || !resp.data.user) {
        if (resp.data.fieldErrors) {
          setBillingErrors(resp.data.fieldErrors);
        }
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? 'Profil penagihan & pembayaran VZ Pay berhasil disimpan.'
          : 'VZ Pay billing & payment profile saved.'
      );
    } finally {
      setSavingBilling(false);
    }
  }

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  }

  const genderDisplay =
    user.gender === 'female'
      ? t.genderFemale
      : user.gender === 'male'
      ? t.genderMale
      : user.gender === 'custom'
      ? user.customGender || t.genderCustom
      : t.genderPreferNot;

  const accountTypeDisplay =
    user.accountType === 'organization'
      ? t.accountTypeOrg
      : user.accountType === 'business'
      ? t.accountTypeBusiness
      : t.accountTypePersonal;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
          {t.personalTitle}
        </h1>
        <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.personalSubtitle}</p>
      </div>

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice('')} />}
      {error && <ErrorBanner message={error} />}

      {/* 1. Profile Picture Card */}
      <SectionCard title={t.photoTitle} subtitle={t.photoSubtitle}>
        <div className="flex flex-col gap-5 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar name={user.displayName} avatarUrl={user.avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {user.displayName}
              </p>
              <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                {locale === 'id'
                  ? 'PNG, JPG, WebP, atau AVIF · Maks. 2 MB'
                  : 'PNG, JPG, WebP, or AVIF · Max 2 MB'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif"
              onChange={handleAvatarSelect}
              className="hidden"
            />
            <SecondaryButton
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="h-4 w-4" />
              <span>{t.uploadPhoto}</span>
            </SecondaryButton>
            {user.avatarUrl && (
              <DangerButton disabled={uploadingAvatar} onClick={handleRemoveAvatar}>
                <Trash2 className="h-4 w-4" />
                <span>{t.removePhoto}</span>
              </DangerButton>
            )}
          </div>
        </div>
      </SectionCard>

      {/* 2. Basic Personal Info */}
      <SectionCard
        title={t.basicInfoTitle}
        subtitle={t.basicInfoSubtitle}
        action={<TextButton onClick={openBasicModal}>{t.edit}</TextButton>}
      >
        <SettingRow label={t.displayNameLabel} value={user.displayName} />
        <SettingRow label={t.fullNameLabel} value={user.fullName || '—'} />
        <SettingRow
          label={t.birthDateLabel}
          value={
            <span className="tabular-nums">
              {user.birthPlace ? `${user.birthPlace}, ` : ''}
              {formatDisplayDate(user.birthDate, locale)}
            </span>
          }
        />
        <SettingRow label={t.genderLabel} value={genderDisplay} />
        <SettingRow label={t.accountTypeLabel} value={accountTypeDisplay} />
      </SectionCard>

      {/* 3. Core Immutable Identity */}
      <SectionCard title={t.coreIdentityTitle} subtitle={t.coreIdentitySubtitle}>
        <SettingRow
          label={t.permanentIdLabel}
          value={<span className="font-mono text-[13px]">{user.id}</span>}
          secondaryText={t.permanentIdNote}
          action={
            <SecondaryButton onClick={handleCopyId}>
              {copiedId ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedId ? t.copied : t.copy}</span>
            </SecondaryButton>
          }
        />
        <SettingRow
          label={t.usernameLabel}
          value={`@${user.username}`}
          secondaryText={
            user.oneTimeUsernameEligible
              ? locale === 'id'
                ? 'Tersedia 1× klaim nama pengguna pilihan Anda.'
                : 'One-time custom username claim available.'
              : locale === 'id'
              ? 'Nama pengguna permanen · tidak dapat diubah lagi.'
              : 'Permanent username · locked against changes.'
          }
          action={
            user.oneTimeUsernameEligible ? (
              <SecondaryButton onClick={() => setClaimOpen(true)}>
                {t.claimUsernameBtn}
              </SecondaryButton>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <Lock className="h-3.5 w-3.5" />
                <span>{locale === 'id' ? 'Terkunci' : 'Locked'}</span>
              </span>
            )
          }
        />
        <SettingRow
          label={t.vzMailLabel}
          value={user.vzMail}
          secondaryText={
            user.vzMailActivated
              ? locale === 'id'
                ? 'Kotak masuk aktif · siap menerima dan mengirim pesan di mail.vz.gay'
                : 'Inbox active · ready to send and receive messages on mail.vz.gay'
              : locale === 'id'
              ? 'Alamat sudah dicadangkan untuk akun Anda · Belum diaktifkan (Opt-in)'
              : 'Address reserved for your account · Not yet activated (Opt-in)'
          }
          action={
            user.vzMailActivated ? (
              <a
                href="https://mail.vz.gay"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
              >
                <span>{locale === 'id' ? 'Buka VZ Mail' : 'Open VZ Mail'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <SecondaryButton
                onClick={() => {
                  setMailOptInError('');
                  setMailConsentAccepted(false);
                  setMailOptInOpen(true);
                }}
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{locale === 'id' ? 'Aktifkan VZ Mail' : 'Activate VZ Mail'}</span>
              </SecondaryButton>
            )
          }
        />
        <SettingRow
          label={t.primaryEmailLabel}
          value={user.primaryEmail}
          secondaryText={
            user.primaryEmailVerified
              ? locale === 'id'
                ? 'Terverifikasi'
                : 'Verified'
              : locale === 'id'
              ? 'Belum diverifikasi'
              : 'Not verified'
          }
        />
      </SectionCard>

      {/* 4. VZ Pay Billing Profile */}
      <SectionCard title={t.billingTitle} subtitle={t.billingSubtitle}>
        <form
          onSubmit={handleSaveBilling}
          className="space-y-4 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B]"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FloatingInput
              label={t.companyLabel}
              value={billing.companyName}
              onChange={(e) => setBilling((prev) => ({ ...prev, companyName: e.target.value }))}
            />
            <FloatingInput
              label={t.billingPhoneLabel}
              value={billing.billingPhone}
              error={billingErrors.billingPhone ? translateError(billingErrors.billingPhone, locale) : undefined}
              onChange={(e) => setBilling((prev) => ({ ...prev, billingPhone: e.target.value }))}
            />
          </div>

          <FloatingInput
            label={t.address1Label}
            value={billing.addressLine1}
            error={billingErrors.addressLine1 ? translateError(billingErrors.addressLine1, locale) : undefined}
            onChange={(e) => setBilling((prev) => ({ ...prev, addressLine1: e.target.value }))}
          />
          <FloatingInput
            label={t.address2Label}
            value={billing.addressLine2}
            onChange={(e) => setBilling((prev) => ({ ...prev, addressLine2: e.target.value }))}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FloatingInput
              label={t.cityLabel}
              value={billing.city}
              error={billingErrors.city ? translateError(billingErrors.city, locale) : undefined}
              onChange={(e) => setBilling((prev) => ({ ...prev, city: e.target.value }))}
            />
            <FloatingInput
              label={t.stateLabel}
              value={billing.stateProvince}
              error={billingErrors.stateProvince ? translateError(billingErrors.stateProvince, locale) : undefined}
              onChange={(e) => setBilling((prev) => ({ ...prev, stateProvince: e.target.value }))}
            />
            <FloatingInput
              label={t.postalCodeLabel}
              value={billing.postalCode}
              error={billingErrors.postalCode ? translateError(billingErrors.postalCode, locale) : undefined}
              onChange={(e) => setBilling((prev) => ({ ...prev, postalCode: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FloatingSelect
              label={t.countryLabel}
              value={billing.countryCode}
              options={COUNTRY_OPTIONS}
              onChange={(e) => setBilling((prev) => ({ ...prev, countryCode: e.target.value }))}
            />
            <FloatingInput
              label={t.taxIdLabel}
              value={billing.taxId}
              onChange={(e) => setBilling((prev) => ({ ...prev, taxId: e.target.value }))}
            />
            <FloatingSelect
              label={t.currencyLabel}
              value={billing.preferredCurrency}
              options={[
                { value: 'IDR', label: 'IDR (Rupiah)' },
                { value: 'USD', label: 'USD (US Dollar)' },
              ]}
              onChange={(e) =>
                setBilling((prev) => ({
                  ...prev,
                  preferredCurrency: e.target.value === 'USD' ? 'USD' : 'IDR',
                }))
              }
            />
          </div>

          <div className="space-y-3 border-t border-[#E8EAED] pt-4 dark:border-[#2A303B]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-[#1F1F1F] dark:text-[#E8EAED]">
                  {t.paperlessReceiptLabel}
                </p>
                <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  {locale === 'id'
                    ? `Dikirim ke ${user.primaryEmail} dari billing@noreply.vz.gay`
                    : `Delivered to ${user.primaryEmail} from billing@noreply.vz.gay`}
                </p>
              </div>
              <ToggleSwitch
                checked={billing.paperlessReceiptDefault}
                onChange={(next) =>
                  setBilling((prev) => ({ ...prev, paperlessReceiptDefault: next }))
                }
                ariaLabel={t.paperlessReceiptLabel}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm text-[#1F1F1F] dark:text-[#E8EAED]">
                {t.autoRenewLabel}
              </span>
              <ToggleSwitch
                checked={billing.autoRenewDefault}
                onChange={(next) => setBilling((prev) => ({ ...prev, autoRenewDefault: next }))}
                ariaLabel={t.autoRenewLabel}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <PrimaryButton type="submit" loading={savingBilling}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </SectionCard>

      {/* Edit Basic Info Modal */}
      <ModalDialog
        open={editBasicOpen}
        title={t.basicInfoTitle}
        onClose={() => setEditBasicOpen(false)}
      >
        <form onSubmit={handleSaveBasic} className="space-y-4">
          {basicError && <ErrorBanner message={basicError} />}
          <FloatingInput
            label={t.displayNameLabel}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FloatingInput
              label={t.firstNameLabel}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
            />
            <FloatingInput
              label={t.middleNameLabel}
              value={middleName}
              onChange={(e) => setMiddleName(e.target.value)}
            />
          </div>
          <FloatingInput
            label={t.lastNameLabel}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FloatingInput
              label={t.birthPlaceLabel}
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
            />
            <FloatingInput
              type="date"
              label={t.birthDateLabel}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FloatingSelect
              label={t.genderLabel}
              value={gender}
              options={[
                { value: 'female', label: t.genderFemale },
                { value: 'male', label: t.genderMale },
                { value: 'prefer_not_to_say', label: t.genderPreferNot },
                { value: 'custom', label: t.genderCustom },
              ]}
              onChange={(e) => setGender(e.target.value as GenderOption)}
            />
            <FloatingSelect
              label={t.accountTypeLabel}
              value={accountType}
              options={[
                { value: 'personal', label: t.accountTypePersonal },
                { value: 'organization', label: t.accountTypeOrg },
                { value: 'business', label: t.accountTypeBusiness },
              ]}
              onChange={(e) => setAccountType(e.target.value as AccountType)}
            />
          </div>
          {gender === 'custom' && (
            <FloatingInput
              label={t.customGenderLabel}
              value={customGender}
              onChange={(e) => setCustomGender(e.target.value)}
            />
          )}

          <div className="flex justify-end gap-2 pt-3">
            <SecondaryButton onClick={() => setEditBasicOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={savingBasic}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* One-Time Username Claim Modal */}
      <ModalDialog
        open={claimOpen}
        title={t.claimUsernameTitle}
        onClose={() => setClaimOpen(false)}
      >
        <form onSubmit={handleClaimUsername} className="space-y-4">
          <p className="text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
            {t.claimUsernameDesc}
          </p>
          {claimError && <ErrorBanner message={claimError} />}
          <FloatingInput
            label={t.usernameLabel}
            suffix="@imy.li"
            value={claimCandidate}
            onChange={(e) => setClaimCandidate(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setClaimOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={claiming}>
              {t.save}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>

      {/* Explicit Opt-In VZ Mail (@imy.li) Activation Modal */}
      <ModalDialog
        open={mailOptInOpen}
        title={locale === 'id' ? 'Aktifkan kotak masuk VZ Mail' : 'Activate VZ Mail inbox'}
        onClose={() => setMailOptInOpen(false)}
      >
        <form onSubmit={handleActivateVzMail} className="space-y-4">
          <div className="rounded-xl border border-[#E0E2E0] bg-[#F8FAFD] px-4 py-3 dark:border-[#2E3440] dark:bg-[#14171D]">
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              {locale === 'id' ? 'Alamat yang dicadangkan untuk Anda' : 'Reserved address for your account'}
            </p>
            <p className="mt-0.5 font-mono text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
              {user.vzMail}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? 'Bagian sebelum @ sudah resmi dicadangkan untuk Akun VZ Anda agar tidak dipakai orang lain. Kotak masuk VZ Mail baru aktif setelah Anda memberikan persetujuan di bawah ini.'
              : 'Your handle before @ is already reserved exclusively for your VZ Account. Your VZ Mail inbox will only be activated once you opt in below.'}
          </p>

          {user.oneTimeUsernameEligible && (
            <div className="rounded-xl border border-[#D3E3FD] bg-[#F0F4F9] px-4 py-3 text-xs leading-relaxed text-[#041E49] dark:border-[#2A3F66] dark:bg-[#162135] dark:text-[#C2E7FF]">
              <p>
                {locale === 'id'
                  ? `Anda masih memiliki hak 1× ganti nama pengguna sebelum memakai ${user.vzMail} secara aktif.`
                  : `You still have a 1× permanent username claim available before activating ${user.vzMail}.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMailOptInOpen(false);
                  setClaimError('');
                  setClaimOpen(true);
                }}
                className="mt-1.5 font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
              >
                {locale === 'id'
                  ? 'Ganti nama pengguna dulu (1×)'
                  : 'Change username first (1×)'}
              </button>
            </div>
          )}

          {mailOptInError && <ErrorBanner message={mailOptInError} />}

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E0E2E0] p-3.5 text-xs leading-relaxed text-[#1F1F1F] transition-colors hover:bg-[#F8FAFD] dark:border-[#2E3440] dark:text-[#E8EAED] dark:hover:bg-[#222834]">
            <input
              type="checkbox"
              checked={mailConsentAccepted}
              onChange={(e) => {
                setMailConsentAccepted(e.target.checked);
                if (e.target.checked) setMailOptInError('');
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#747775] accent-[#0B57D0]"
            />
            <span>
              {locale === 'id' ? (
                <>
                  Saya menyetujui pengaktifan kotak masuk{' '}
                  <strong className="font-medium">{user.vzMail}</strong> serta menerima{' '}
                  <a
                    href="https://vz.gay/legal/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                  >
                    Persyaratan Layanan
                  </a>{' '}
                  dan{' '}
                  <a
                    href="https://vz.gay/legal/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                  >
                    Kebijakan Privasi
                  </a>{' '}
                  VZ.
                </>
              ) : (
                <>
                  I opt in to activate the <strong className="font-medium">{user.vzMail}</strong>{' '}
                  inbox and accept the VZ{' '}
                  <a
                    href="https://vz.gay/legal/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                  >
                    Terms of Service
                  </a>{' '}
                  and{' '}
                  <a
                    href="https://vz.gay/legal/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                  >
                    Privacy Policy
                  </a>
                  .
                </>
              )}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setMailOptInOpen(false)}>{t.cancel}</SecondaryButton>
            <PrimaryButton type="submit" loading={activatingMail} disabled={!mailConsentAccepted}>
              {locale === 'id' ? 'Aktifkan VZ Mail' : 'Activate VZ Mail'}
            </PrimaryButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
