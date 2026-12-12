import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronRight,
  CreditCard,
  Globe,
  KeyRound,
  Laptop,
  Layers,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { DashboardUser, ServiceUserSnapshot } from '../../lib/apiClient';
import {
  getEcosystemCatalogStats,
  VZ_ECOSYSTEM_SERVICES,
  type DashboardSection,
  type VzEcosystemService,
} from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import { ServiceDetailModal } from '../ServiceDetailModal';
import { SectionCard, UserAvatar } from '../UiPrimitives';
import { ServiceGlyph } from './ServicesHubSection';

interface HomeSectionProps {
  user: DashboardUser;
  locale: Locale;
  snapshots: ServiceUserSnapshot[];
  onNavigate: (section: DashboardSection) => void;
}

export function HomeSection({ user, locale, snapshots, onNavigate }: HomeSectionProps) {
  const t = DICTIONARY[locale];
  const [selectedService, setSelectedService] = useState<VzEcosystemService | null>(null);
  const catalogStats = useMemo(() => getEcosystemCatalogStats(VZ_ECOSYSTEM_SERVICES), []);
  const activeTwoFaCount = user.enabled2faMethods.length;
  const activeDeviceCount = user.devices.length;
  const billingComplete = Boolean(
    user.billing.addressLine1 && user.billing.city && user.billing.postalCode
  );

  const snapshotMap = useMemo(() => {
    const map = new Map<string, ServiceUserSnapshot>();
    for (const s of snapshots) map.set(s.serviceId, s);
    return map;
  }, [snapshots]);

  const spotlightServices = useMemo(
    () => VZ_ECOSYSTEM_SERVICES.filter((svc) => svc.featured).slice(0, 6),
    []
  );

  const quickActions: Array<{
    label: string;
    section: DashboardSection;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      label:
        locale === 'id'
          ? `Semua layanan (${catalogStats.total})`
          : `All services (${catalogStats.total})`,
      section: 'services',
      icon: Layers,
    },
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
      label: locale === 'id' ? 'Perangkat aktif' : 'Active devices',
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
      {/* Centered Unified Greeting */}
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
        <p className="mt-1.5 max-w-[620px] text-sm text-[#444746] dark:text-[#9AA0A6]">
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

      {/* Unified Ecosystem Services Spotlight (Microsoft Account style) */}
      <SectionCard
        title={locale === 'id' ? 'Layanan ekosistem VZ Anda' : 'Your VZ ecosystem services'}
        subtitle={
          locale === 'id'
            ? 'Klik layanan untuk melihat ringkasan dan isi akun Anda secara hanya-baca sebelum membuka aplikasinya.'
            : 'Click any service to inspect your read-only account summary and items before opening the app.'
        }
        className="overflow-hidden"
      >
        <div className="grid grid-cols-1 divide-y divide-[#E8EAED] border-t border-[#E8EAED] dark:divide-[#2A303B] dark:border-[#2A303B] sm:grid-cols-2 sm:divide-y-0">
          {spotlightServices.map((svc, idx) => {
            const snap = snapshotMap.get(svc.id);
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => setSelectedService(svc)}
                className={`group flex w-full items-start justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-[#F5F8FD] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B57D0] dark:hover:bg-[#222834] dark:focus-visible:outline-[#8AB4F8] ${
                  idx >= 2 ? 'sm:border-t sm:border-[#E8EAED] sm:dark:border-[#2A303B]' : ''
                } ${idx % 2 === 1 ? 'sm:border-l sm:border-[#E8EAED] sm:dark:border-[#2A303B]' : ''}`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2F7] text-[#0B57D0] dark:bg-[#222836] dark:text-[#8AB4F8]">
                    <ServiceGlyph iconKey={svc.iconKey} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                      {svc.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs tabular-nums text-[#444746] dark:text-[#9AA0A6]">
                      {snap
                        ? locale === 'id'
                          ? snap.summaryId
                          : snap.summaryEn
                        : svc.domain}
                    </p>
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#5F6368] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-[#9AA0A6]" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('services')}
          className="flex w-full items-center justify-between border-t border-[#E8EAED] px-6 py-3.5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#F5F8FD] dark:border-[#2A303B] dark:text-[#8AB4F8] dark:hover:bg-[#222834]"
        >
          <span>
            {locale === 'id'
              ? `Jelajahi seluruh ${catalogStats.total} layanan VZ (${catalogStats.live} aktif)`
              : `Explore all ${catalogStats.total} VZ services (${catalogStats.live} live)`}
          </span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </SectionCard>

      {/* 2-Column Core Account Overview Grid */}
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
                  {user.vzMailActivated
                    ? locale === 'id'
                      ? 'Satu identitas tetap yang terhubung ke kotak surat @imy.li aktif dan seluruh layanan VZ.'
                      : 'One permanent identity connected to your active @imy.li inbox and all VZ services.'
                    : locale === 'id'
                    ? 'Nama pengguna & alamat @imy.li sudah dicadangkan untuk Anda. Aktifkan VZ Mail kapan saja lewat persetujuan opt-in.'
                    : 'Your username & @imy.li address are reserved for you. Activate VZ Mail anytime with opt-in consent.'}
                </p>
              </div>
              <Mail className="h-9 w-9 shrink-0 text-[#0B57D0] dark:text-[#8AB4F8]" />
            </div>
            <p className="mt-4 truncate text-xs text-[#444746] dark:text-[#9AA0A6]">
              <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">{user.vzMail}</span>
              {' · '}
              <span
                className={
                  user.vzMailActivated
                    ? 'font-medium text-[#137333] dark:text-[#81C995]'
                    : 'text-[#5F6368] dark:text-[#9AA0A6]'
                }
              >
                {user.vzMailActivated
                  ? locale === 'id'
                    ? 'Aktif'
                    : 'Active'
                  : locale === 'id'
                  ? 'Di-reserve (belum aktif)'
                  : 'Reserved (not activated)'}
              </span>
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

        {/* Card 4: Billing & VZ Pay */}
        <SectionCard className="flex flex-col justify-between overflow-hidden">
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-[19px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id' ? 'Penagihan & VZ Pay' : 'Billing & VZ Pay'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                  {locale === 'id'
                    ? 'Siapkan alamat penagihan, preferensi mata uang, dan faktur digital untuk pembayaran di pay.vz.gay.'
                    : 'Prepare your billing address, currency preference, and digital receipts for pay.vz.gay.'}
                </p>
              </div>
              <CreditCard className="h-9 w-9 shrink-0 text-[#0B57D0] dark:text-[#8AB4F8]" />
            </div>
            <p className="mt-4 truncate text-xs text-[#444746] dark:text-[#9AA0A6]">
              <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {billingComplete
                  ? `${user.billing.city}, ${user.billing.countryCode}`
                  : t.notSet}
              </span>
              {' · '}
              {user.billing.preferredCurrency}
              {user.billing.paperlessReceiptDefault
                ? locale === 'id'
                  ? ' · Faktur digital aktif'
                  : ' · Digital receipts on'
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('personal')}
            className="flex w-full items-center justify-between border-t border-[#E8EAED] px-6 py-3.5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#F5F8FD] dark:border-[#2A303B] dark:text-[#8AB4F8] dark:hover:bg-[#222834]"
          >
            <span>{locale === 'id' ? 'Kelola profil VZ Pay' : 'Manage VZ Pay profile'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </SectionCard>
      </div>

      <ServiceDetailModal
        service={selectedService}
        snapshot={selectedService ? snapshotMap.get(selectedService.id) : undefined}
        locale={locale}
        onClose={() => setSelectedService(null)}
      />
    </div>
  );
}
