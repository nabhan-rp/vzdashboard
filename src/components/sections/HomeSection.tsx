import React from 'react';
import {
  Building2,
  Camera,
  ChevronRight,
  Globe,
  KeyRound,
  Laptop,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { DashboardUser } from '../../lib/apiClient';
import type { DashboardSection } from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import { SectionCard, UserAvatar } from '../UiPrimitives';

interface HomeSectionProps {
  user: DashboardUser;
  locale: Locale;
  onNavigate: (section: DashboardSection) => void;
}

export function HomeSection({ user, locale, onNavigate }: HomeSectionProps) {
  const t = DICTIONARY[locale];
  const activeTwoFaCount = user.enabled2faMethods.length;
  const activeDeviceCount = user.devices.length;
  const billingComplete = Boolean(
    user.billing.addressLine1 && user.billing.city && user.billing.postalCode
  );

  const quickActions: Array<{
    label: string;
    section: DashboardSection;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      label: locale === 'id' ? 'Ubah foto & info' : 'Edit photo & info',
      section: 'personal',
      icon: UserCheck,
    },
    {
      label: locale === 'id' ? 'Verifikasi 2 Langkah' : '2-Step Verification',
      section: 'security',
      icon: KeyRound,
    },
    {
      label: locale === 'id' ? 'Slug profil publik' : 'Public profile slug',
      section: 'privacy',
      icon: Globe,
    },
    {
      label: locale === 'id' ? 'Kelola perangkat' : 'Manage devices',
      section: 'devices',
      icon: Laptop,
    },
  ];

  const visibilityLabel =
    user.publicProfile.visibility === 'public'
      ? locale === 'id'
        ? 'Publik'
        : 'Public'
      : user.publicProfile.visibility === 'unlisted'
      ? locale === 'id'
        ? 'Hanya tautan'
        : 'Link only'
      : locale === 'id'
      ? 'Privat'
      : 'Private';

  return (
    <div className="space-y-7">
      {/* Centered Google-Account-Style Hero Greeting */}
      <div className="flex flex-col items-center pt-2 text-center">
        <button
          type="button"
          onClick={() => onNavigate('personal')}
          aria-label={t.uploadPhoto}
          className="group relative rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B57D0]"
        >
          <UserAvatar name={user.displayName} avatarUrl={user.avatarUrl} size="xl" />
          <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border border-[#E0E2E0] bg-white text-[#1F1F1F] shadow-sm transition-transform group-hover:scale-105 dark:border-[#3A404D] dark:bg-[#222732] dark:text-[#E8EAED]">
            <Camera className="h-4 w-4" />
          </span>
        </button>

        <h1 className="mt-4 font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED] sm:text-[28px]">
          {t.welcomeGreeting(user.displayName)}
        </h1>
        <p className="mt-1.5 max-w-[600px] text-sm text-[#444746] dark:text-[#9AA0A6]">
          {t.homeSubtitle}
        </p>

        {/* Quick Jump Interactive Action Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.section}
                type="button"
                onClick={() => onNavigate(item.section)}
                className="inline-flex items-center gap-2 rounded-full border border-[#D3D7DC] bg-white px-4 py-2 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9] dark:border-[#343B48] dark:bg-[#1B1F27] dark:text-[#E8EAED] dark:hover:bg-[#252B36]"
              >
                <Icon className="h-3.5 w-3.5 text-[#0B57D0] dark:text-[#8AB4F8]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Column Clean Overview Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Card 1: Privacy & Public Profile */}
        <SectionCard className="flex flex-col justify-between overflow-hidden">
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-[19px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id' ? 'Privasi & profil publik' : 'Privacy & public profile'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                  {locale === 'id'
                    ? 'Atur halaman profil Anda di profile.vz.gay serta kontrol informasi yang boleh dilihat publik.'
                    : 'Control your profile.vz.gay page and decide which details are visible to others.'}
                </p>
              </div>
              <Globe className="h-9 w-9 shrink-0 text-[#0B57D0] dark:text-[#8AB4F8]" />
            </div>
            <p className="mt-4 text-xs text-[#444746] dark:text-[#9AA0A6]">
              <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                profile.vz.gay/{user.publicProfile.publicSlug}
              </span>
              {' · '}
              {visibilityLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="flex w-full items-center justify-between border-t border-[#E8EAED] px-6 py-3.5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#F5F8FD] dark:border-[#2A303B] dark:text-[#8AB4F8] dark:hover:bg-[#222834]"
          >
            <span>{locale === 'id' ? 'Kelola profil publik' : 'Manage public profile'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </SectionCard>

        {/* Card 2: Account Security */}
        <SectionCard className="flex flex-col justify-between overflow-hidden">
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-[19px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id' ? 'Keamanan akun Anda' : 'Your account is protected'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                  {locale === 'id'
                    ? 'Kelola sandi, metode Verifikasi 2 Langkah, akun pihak ketiga tertaut, dan sesi perangkat.'
                    : 'Review passwordless options, 2-Step Verification, linked social accounts, and signed-in devices.'}
                </p>
              </div>
              <ShieldCheck className="h-9 w-9 shrink-0 text-[#137333] dark:text-[#81C995]" />
            </div>
            <p className="mt-4 text-xs tabular-nums text-[#444746] dark:text-[#9AA0A6]">
              <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {activeTwoFaCount}{' '}
                {locale === 'id' ? 'metode 2FA aktif' : '2FA methods active'}
              </span>
              {' · '}
              {activeDeviceCount} {locale === 'id' ? 'perangkat aktif' : 'active devices'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('security')}
            className="flex w-full items-center justify-between border-t border-[#E8EAED] px-6 py-3.5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#F5F8FD] dark:border-[#2A303B] dark:text-[#8AB4F8] dark:hover:bg-[#222834]"
          >
            <span>{locale === 'id' ? 'Tinjau pengaturan keamanan' : 'Review security settings'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </SectionCard>

        {/* Card 3: VZ Identity & Mail */}
        <SectionCard className="flex flex-col justify-between overflow-hidden">
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-[19px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id' ? 'Identitas & VZ Mail' : 'Identity & VZ Mail'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                  {locale === 'id'
                    ? 'Satu identitas tetap yang terhubung otomatis ke kotak surat @imy.li dan seluruh layanan VZ.'
                    : 'One permanent identity connected automatically to your @imy.li inbox and all VZ services.'}
                </p>
              </div>
              <Mail className="h-9 w-9 shrink-0 text-[#0B57D0] dark:text-[#8AB4F8]" />
            </div>
            <p className="mt-4 truncate text-xs text-[#444746] dark:text-[#9AA0A6]">
              <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">{user.vzMail}</span>
              {' · '}
              <span className="font-mono">{user.id}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('personal')}
            className="flex w-full items-center justify-between border-t border-[#E8EAED] px-6 py-3.5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#F5F8FD] dark:border-[#2A303B] dark:text-[#8AB4F8] dark:hover:bg-[#222834]"
          >
            <span>{locale === 'id' ? 'Lihat info pribadi' : 'View personal info'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </SectionCard>

        {/* Card 4: Billing & Domain Registrar */}
        <SectionCard className="flex flex-col justify-between overflow-hidden">
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-[19px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id' ? 'Penagihan & registrar domain' : 'Billing & domain registrar'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                  {locale === 'id'
                    ? 'Lengkapi alamat kontak dan preferensi privasi WHOIS untuk layanan hosting serta domain.'
                    : 'Keep your contact address and WHOIS privacy preferences ready for hosting and domains.'}
                </p>
              </div>
              <Building2 className="h-9 w-9 shrink-0 text-[#0B57D0] dark:text-[#8AB4F8]" />
            </div>
            <p className="mt-4 truncate text-xs text-[#444746] dark:text-[#9AA0A6]">
              <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {billingComplete
                  ? `${user.billing.city}, ${user.billing.countryCode}`
                  : t.notSet}
              </span>
              {' · '}
              {user.billing.preferredCurrency}
              {user.billing.whoisPrivacyDefault
                ? locale === 'id'
                  ? ' · Privasi WHOIS aktif'
                  : ' · WHOIS privacy on'
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('personal')}
            className="flex w-full items-center justify-between border-t border-[#E8EAED] px-6 py-3.5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#F5F8FD] dark:border-[#2A303B] dark:text-[#8AB4F8] dark:hover:bg-[#222834]"
          >
            <span>{locale === 'id' ? 'Kelola profil penagihan' : 'Manage billing profile'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </SectionCard>
      </div>
    </div>
  );
}
