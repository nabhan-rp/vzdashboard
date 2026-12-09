import React, { useEffect, useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { apiRequest, translateError, type DashboardUser } from '../../lib/apiClient';
import type { BirthdayDisplayMode, ProfileVisibility } from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import {
  ErrorBanner,
  FloatingInput,
  FloatingSelect,
  PrimaryButton,
  SectionCard,
  SuccessBanner,
  ToggleSwitch,
} from '../UiPrimitives';

interface PrivacyProfileSectionProps {
  user: DashboardUser;
  locale: Locale;
  onUserUpdated: (next: DashboardUser) => void;
}

function formatRetiredDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function PrivacyProfileSection({
  user,
  locale,
  onUserUpdated,
}: PrivacyProfileSectionProps) {
  const t = DICTIONARY[locale];
  const [form, setForm] = useState(user.publicProfile);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(user.publicProfile);
  }, [user]);

  async function handleSaveAll(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const resp = await apiRequest<{ user: DashboardUser }>('/api/dashboard/public-profile', {
        method: 'PATCH',
        body: {
          publicSlug: form.publicSlug,
          visibility: form.visibility,
          allowSearchIndexing: form.allowSearchIndexing,
          allowVerifiedPublicDirectory: form.allowVerifiedPublicDirectory,
          headline: form.headline,
          bio: form.bio,
          location: form.location,
          websiteUrl: form.websiteUrl,
          showAvatar: form.showAvatar,
          showBio: form.showBio,
          showSocialLinks: form.showSocialLinks,
          showEcosystemBadges: form.showEcosystemBadges,
          showVzMail: form.showVzMail,
          showBirthdayMode: form.showBirthdayMode,
        },
      });
      if (!resp.ok || !resp.data.user) {
        setError(translateError(resp.data.error, locale));
        return;
      }
      onUserUpdated(resp.data.user);
      setNotice(
        locale === 'id'
          ? 'Pengaturan privasi & profil publik berhasil disimpan.'
          : 'Privacy & public profile settings saved.'
      );
    } finally {
      setSaving(false);
    }
  }

  const visibilityOptions: Array<{ value: ProfileVisibility; label: string }> = [
    { value: 'public', label: t.visPublic },
    { value: 'unlisted', label: t.visUnlisted },
    { value: 'private', label: t.visPrivate },
  ];

  const fieldSwitches: Array<{
    key: 'showAvatar' | 'showBio' | 'showSocialLinks' | 'showEcosystemBadges' | 'showVzMail';
    label: string;
  }> = [
    {
      key: 'showAvatar',
      label: locale === 'id' ? 'Foto profil' : 'Profile picture',
    },
    {
      key: 'showBio',
      label: locale === 'id' ? 'Judul singkat & bio' : 'Headline & short bio',
    },
    {
      key: 'showSocialLinks',
      label: locale === 'id' ? 'Tautan media sosial & situs web' : 'Social links & website',
    },
    {
      key: 'showEcosystemBadges',
      label: locale === 'id' ? 'Lencana layanan ekosistem VZ' : 'VZ ecosystem badges',
    },
    {
      key: 'showVzMail',
      label: locale === 'id' ? 'Alamat email @imy.li' : '@imy.li email address',
    },
  ];

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
            {t.privacyTitle}
          </h1>
          <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.privacySubtitle}</p>
        </div>
        <a
          href={`https://profile.vz.gay/${encodeURIComponent(user.publicProfile.publicSlug)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#C4C7C5] bg-white px-4 py-1.5 text-sm font-medium text-[#0B57D0] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F0F4F9] dark:border-[#3A404D] dark:bg-[#1B1F27] dark:text-[#8AB4F8] dark:hover:bg-[#252B36]"
        >
          <span>{t.openPublicProfile}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice('')} />}
      {error && <ErrorBanner message={error} />}

      {/* 1. Public Profile Slug + Protected Retired Slugs */}
      <SectionCard title={t.publicSlugTitle} subtitle={t.publicSlugSubtitle}>
        <div className="space-y-4 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex h-[54px] shrink-0 items-center rounded-xl border border-[#E0E2E0] bg-[#F8FAFD] px-3.5 font-mono text-sm text-[#444746] dark:border-[#2E3440] dark:bg-[#14171D] dark:text-[#9AA0A6]">
              profile.vz.gay/
            </div>
            <FloatingInput
              label={locale === 'id' ? 'Slug profil publik' : 'Public profile slug'}
              value={form.publicSlug}
              onChange={(e) => setForm((prev) => ({ ...prev, publicSlug: e.target.value }))}
              helperText={
                locale === 'id'
                  ? '3–32 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).'
                  : '3–32 characters (lowercase letters, numbers, dots, underscores, or hyphens).'
              }
            />
          </div>

          {user.publicProfile.retiredSlugs.length > 0 && (
            <div className="border-t border-[#E8EAED] pt-4 dark:border-[#2A303B]">
              <p className="text-xs font-medium uppercase tracking-wide text-[#5F6368] dark:text-[#9AA0A6]">
                {t.retiredSlugsTitle}
              </p>
              <ul className="mt-2 divide-y divide-[#E8EAED] dark:divide-[#2A303B]">
                {user.publicProfile.retiredSlugs.map((item) => (
                  <li
                    key={`${item.slug}-${item.retiredAt}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-[#444746] dark:text-[#9AA0A6]"
                  >
                    <span className="inline-flex items-center gap-2 font-mono text-[#1F1F1F] dark:text-[#E8EAED]">
                      <Lock className="h-3.5 w-3.5 text-[#5F6368] dark:text-[#9AA0A6]" />
                      <span>profile.vz.gay/{item.slug}</span>
                    </span>
                    <span className="tabular-nums">
                      {locale === 'id' ? 'Dikunci permanen · ' : 'Permanently locked · '}
                      {formatRetiredDate(item.retiredAt, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 2. Profile Visibility & Discovery */}
      <SectionCard title={t.visibilityTitle}>
        <div className="space-y-4 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B]">
          <fieldset className="space-y-2.5">
            <legend className="sr-only">{t.visibilityTitle}</legend>
            {visibilityOptions.map((opt) => (
              <label
                key={opt.value}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-sm text-[#1F1F1F] transition-colors hover:bg-[#F5F8FD] dark:text-[#E8EAED] dark:hover:bg-[#222834]"
              >
                <input
                  type="radio"
                  name="profileVisibility"
                  value={opt.value}
                  checked={form.visibility === opt.value}
                  onChange={() => setForm((prev) => ({ ...prev, visibility: opt.value }))}
                  className="h-4 w-4 accent-[#0B57D0]"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="space-y-3 border-t border-[#E8EAED] pt-4 dark:border-[#2A303B]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {t.searchIndexingLabel}
                </p>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  {t.searchIndexingDesc}
                </p>
              </div>
              <ToggleSwitch
                checked={form.allowSearchIndexing}
                onChange={(next) => setForm((prev) => ({ ...prev, allowSearchIndexing: next }))}
                ariaLabel={t.searchIndexingLabel}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {t.verifiedDirectoryLabel}
                </p>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  {t.verifiedDirectoryDesc}
                </p>
              </div>
              <ToggleSwitch
                checked={form.allowVerifiedPublicDirectory}
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, allowVerifiedPublicDirectory: next }))
                }
                ariaLabel={t.verifiedDirectoryLabel}
              />
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 3. Public Bio & Details */}
      <SectionCard title={t.bioSectionTitle}>
        <div className="space-y-4 border-t border-[#E8EAED] px-6 py-5 dark:border-[#2A303B]">
          <FloatingInput
            label={t.headlineLabel}
            value={form.headline}
            maxLength={100}
            onChange={(e) => setForm((prev) => ({ ...prev, headline: e.target.value }))}
          />
          <div>
            <label
              htmlFor="vz-bio-textarea"
              className="mb-1.5 block text-xs font-medium text-[#444746] dark:text-[#9AA0A6]"
            >
              {t.bioLabel}
            </label>
            <textarea
              id="vz-bio-textarea"
              rows={3}
              maxLength={280}
              value={form.bio}
              onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
              className="w-full rounded-xl border border-[#747775] bg-transparent px-3.5 py-2.5 text-sm text-[#1F1F1F] outline-none focus:border-[#0B57D0] dark:border-[#5C6370] dark:text-[#E8EAED] dark:focus:border-[#8AB4F8]"
            />
            <p className="mt-1 text-right text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
              {form.bio.length} / 280
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FloatingInput
              label={t.locationLabel}
              value={form.location}
              maxLength={80}
              onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
            />
            <FloatingInput
              label={t.websiteLabel}
              value={form.websiteUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, websiteUrl: e.target.value }))}
            />
          </div>
        </div>
      </SectionCard>

      {/* 4. Per-Field Public Visibility */}
      <SectionCard title={t.fieldVisibilityTitle}>
        <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B]">
          {fieldSwitches.map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 px-6 py-3.5">
              <span className="text-sm text-[#1F1F1F] dark:text-[#E8EAED]">{item.label}</span>
              <ToggleSwitch
                checked={form[item.key]}
                onChange={(next) => setForm((prev) => ({ ...prev, [item.key]: next }))}
                ariaLabel={item.label}
              />
            </div>
          ))}
          <div className="px-6 py-4">
            <FloatingSelect
              label={locale === 'id' ? 'Tampilan tanggal lahir di profil publik' : 'Birthday visibility on public profile'}
              value={form.showBirthdayMode}
              options={[
                { value: 'hidden', label: locale === 'id' ? 'Sembunyikan' : 'Hidden' },
                {
                  value: 'day_month',
                  label: locale === 'id' ? 'Tampilkan tanggal & bulan saja' : 'Show day & month only',
                },
                { value: 'full', label: locale === 'id' ? 'Tampilkan lengkap' : 'Show full date' },
              ]}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  showBirthdayMode: e.target.value as BirthdayDisplayMode,
                }))
              }
            />
          </div>
        </div>
      </SectionCard>

      <div className="flex justify-end">
        <PrimaryButton type="submit" loading={saving}>
          {t.save}
        </PrimaryButton>
      </div>
    </form>
  );
}
