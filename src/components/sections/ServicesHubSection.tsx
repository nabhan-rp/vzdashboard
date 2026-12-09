import React, { useMemo, useState } from 'react';
import {
  Activity,
  Atom,
  BookMarked,
  BookOpen,
  Briefcase,
  Cloud,
  Code2,
  Compass,
  CreditCard,
  Database,
  ExternalLink,
  FileCode2,
  FileText,
  Film,
  FolderArchive,
  Gamepad2,
  Globe,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Landmark,
  Layers,
  Leaf,
  Link2,
  Mail,
  Megaphone,
  MessageCircleHeart,
  MessageSquare,
  Newspaper,
  PlayCircle,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Server,
  Shield,
  Sparkles,
  UserCircle2,
  Video,
  X,
} from 'lucide-react';
import type { ServiceUserSnapshot } from '../../lib/apiClient';
import {
  filterEcosystemServices,
  getEcosystemCatalogStats,
  isServiceLiveAvailable,
  VZ_ECOSYSTEM_SERVICES,
  type ServiceAccountScope,
  type ServiceAccountScopeFilter,
  type ServiceAvailabilityFilter,
  type ServiceCategoryKey,
  type VzEcosystemService,
} from '../../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../../lib/i18n';
import { ModalDialog, SecondaryButton } from '../UiPrimitives';

interface ServicesHubSectionProps {
  locale: Locale;
  snapshots: ServiceUserSnapshot[];
  loadingSnapshots: boolean;
  onRefreshSnapshots: () => Promise<void>;
}

export function ServiceGlyph({
  iconKey,
  className = 'h-5 w-5',
}: {
  iconKey: VzEcosystemService['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'mail':
      return <Mail className={className} />;
    case 'links':
      return <Link2 className={className} />;
    case 'desk':
      return <FileText className={className} />;
    case 'rtc':
      return <Video className={className} />;
    case 'files':
      return <FolderArchive className={className} />;
    case 'convert':
      return <Repeat className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'builder':
      return <Briefcase className={className} />;
    case 'library':
      return <BookOpen className={className} />;
    case 'books':
      return <BookMarked className={className} />;
    case 'comic':
    case 'manga':
      return <BookOpen className={className} />;
    case 'science':
      return <Atom className={className} />;
    case 'journal':
    case 'edu':
      return <GraduationCap className={className} />;
    case 'culture':
      return <Landmark className={className} />;
    case 'green':
      return <Leaf className={className} />;
    case 'menfess':
      return <MessageCircleHeart className={className} />;
    case 'forum':
      return <MessageSquare className={className} />;
    case 'fithealth':
      return <HeartPulse className={className} />;
    case 'tour':
      return <Compass className={className} />;
    case 'games':
      return <Gamepad2 className={className} />;
    case 'app':
      return <Layers className={className} />;
    case 'play':
      return <PlayCircle className={className} />;
    case 'blog':
      return <Newspaper className={className} />;
    case 'ads':
      return <Megaphone className={className} />;
    case 'wonderplace':
      return <Server className={className} />;
    case 'pay':
    case 'unify':
      return <CreditCard className={className} />;
    case 'ai':
      return <Sparkles className={className} />;
    case 'codeplace':
      return <FileCode2 className={className} />;
    case 'platform':
      return <Code2 className={className} />;
    case 'profile':
      return <UserCircle2 className={className} />;
    case 'support':
      return <HelpCircle className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'media':
      return <Film className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'activity':
      return <Activity className={className} />;
    default:
      return <Globe className={className} />;
  }
}

function getAvailabilityLabel(svc: VzEcosystemService, locale: Locale): string {
  if (svc.status === 'live') {
    return locale === 'id' ? 'Aktif' : 'Live';
  }
  if (svc.liveChildren && svc.liveChildren.length > 0) {
    return locale === 'id'
      ? `${svc.liveChildren.length} aplikasi aktif`
      : `${svc.liveChildren.length} live app`;
  }
  return locale === 'id' ? 'Dalam pengembangan' : 'In development';
}

function getScopeLabel(scope: ServiceAccountScope, locale: Locale): string {
  if (scope === 'account') {
    return locale === 'id' ? 'Layanan Berakun' : 'Account Service';
  }
  if (scope === 'public') {
    return locale === 'id' ? 'Akses Publik' : 'Public Access';
  }
  return locale === 'id' ? 'Showcase & Mitra' : 'Showcase & Partner';
}

function getScopeDescription(scope: ServiceAccountScope, locale: Locale): string {
  if (scope === 'account') {
    return locale === 'id'
      ? 'Terhubung dengan Akun VZ Anda. Ringkasan di atas bersifat hanya-baca dan hanya menampilkan aktivitas milik akun Anda sendiri.'
      : 'Connected to your VZ Account. The summary above is read-only and scoped strictly to your own account activity.';
  }
  if (scope === 'public') {
    return locale === 'id'
      ? 'Layanan terbuka yang dapat diakses langsung oleh siapa saja tanpa menyimpan data akun pribadi di dasbor ini.'
      : 'Open public service accessible directly without personal account data stored in this dashboard.';
  }
  return locale === 'id'
    ? 'Aplikasi showcase atau karya mitra dalam ekosistem VZ yang dapat dicoba langsung melalui tautan layanan.'
    : 'Live showcase or partner application within the VZ ecosystem that you can open directly.';
}

export function ServicesHubSection({
  locale,
  snapshots,
  loadingSnapshots,
  onRefreshSnapshots,
}: ServicesHubSectionProps) {
  const t = DICTIONARY[locale];
  const [availability, setAvailability] = useState<ServiceAvailabilityFilter>('all');
  const [accountScope, setAccountScope] = useState<ServiceAccountScopeFilter>('all');
  const [category, setCategory] = useState<ServiceCategoryKey>('all');
  const [query, setQuery] = useState('');
  const [selectedService, setSelectedService] = useState<VzEcosystemService | null>(null);

  const catalogStats = useMemo(() => getEcosystemCatalogStats(VZ_ECOSYSTEM_SERVICES), []);

  const snapshotMap = useMemo(() => {
    const map = new Map<string, ServiceUserSnapshot>();
    for (const s of snapshots) {
      map.set(s.serviceId, s);
    }
    return map;
  }, [snapshots]);

  const filtered = useMemo(
    () =>
      filterEcosystemServices(VZ_ECOSYSTEM_SERVICES, {
        availability,
        accountScope,
        category,
        query,
      }),
    [availability, accountScope, category, query]
  );

  const activeUserServicesCount = snapshots.filter((s) => s.hasActivity).length;
  const hasActiveFilter =
    availability !== 'all' ||
    accountScope !== 'all' ||
    category !== 'all' ||
    query.trim().length > 0;

  const resetFilters = () => {
    setAvailability('all');
    setAccountScope('all');
    setCategory('all');
    setQuery('');
  };

  const availabilityTabs: Array<{ key: ServiceAvailabilityFilter; label: string }> = [
    {
      key: 'all',
      label:
        locale === 'id'
          ? `Semua (${catalogStats.total})`
          : `All (${catalogStats.total})`,
    },
    {
      key: 'live',
      label:
        locale === 'id'
          ? `Sudah Tersedia (${catalogStats.live})`
          : `Live (${catalogStats.live})`,
    },
    {
      key: 'upcoming',
      label:
        locale === 'id'
          ? `Dalam Pengembangan (${catalogStats.upcoming})`
          : `Upcoming (${catalogStats.upcoming})`,
    },
  ];

  const scopeTabs: Array<{ key: ServiceAccountScopeFilter; label: string }> = [
    {
      key: 'all',
      label: locale === 'id' ? 'Semua Tipe' : 'All Types',
    },
    {
      key: 'account',
      label:
        locale === 'id'
          ? `Layanan Berakun (${catalogStats.account})`
          : `Account Services (${catalogStats.account})`,
    },
    {
      key: 'public',
      label:
        locale === 'id'
          ? `Akses Publik (${catalogStats.public})`
          : `Public Access (${catalogStats.public})`,
    },
    {
      key: 'showcase',
      label:
        locale === 'id'
          ? `Showcase & Mitra (${catalogStats.showcase})`
          : `Showcase & Partner (${catalogStats.showcase})`,
    },
  ];

  const categories: Array<{ key: ServiceCategoryKey; label: string }> = [
    { key: 'all', label: locale === 'id' ? 'Semua Kategori' : 'All Categories' },
    { key: 'productivity', label: locale === 'id' ? 'Utilitas & Kerja' : 'Productivity' },
    { key: 'web_business', label: locale === 'id' ? 'Web & Bisnis' : 'Web & Business' },
    { key: 'developer_cloud', label: locale === 'id' ? 'Developer & Cloud' : 'Developer & Cloud' },
    { key: 'media_content', label: locale === 'id' ? 'Media & Hiburan' : 'Media & Content' },
    { key: 'education', label: locale === 'id' ? 'Edukasi' : 'Education' },
    {
      key: 'system_community',
      label: locale === 'id' ? 'Sistem & Komunitas' : 'System & Community',
    },
  ];

  const selectedSnap = selectedService ? snapshotMap.get(selectedService.id) : undefined;

  return (
    <div className="space-y-6">
      {/* Header & Refresh */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
            {t.servicesTitle}
          </h1>
          <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{t.servicesSubtitle}</p>
          <p className="mt-2 text-xs tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
            {catalogStats.total} {locale === 'id' ? 'layanan ekosistem' : 'ecosystem services'}
            {' · '}
            {catalogStats.live} {locale === 'id' ? 'sudah tersedia' : 'live'}
            {' · '}
            {catalogStats.upcoming}{' '}
            {locale === 'id' ? 'dalam pengembangan' : 'in development'}
            {' · '}
            {activeUserServicesCount}{' '}
            {locale === 'id' ? 'memiliki aktivitas akun Anda' : 'with your account activity'}
          </p>
        </div>

        <SecondaryButton
          disabled={loadingSnapshots}
          onClick={() => {
            void onRefreshSnapshots();
          }}
        >
          <RefreshCw className={`h-4 w-4 ${loadingSnapshots ? 'animate-spin' : ''}`} />
          <span>{t.servicesRefreshBtn}</span>
        </SecondaryButton>
      </div>

      {/* Unified Multi-Axis Filter Panel */}
      <div className="space-y-3 rounded-2xl border border-[#E0E2E0] bg-white p-4 dark:border-[#2E3440] dark:bg-[#1B1F27]">
        {/* Search Input */}
        <div className="flex h-11 items-center gap-2.5 rounded-full border border-[#D3D7DC] bg-[#F8FAFD] px-4 focus-within:border-[#0B57D0] focus-within:bg-white dark:border-[#343B48] dark:bg-[#14171D] dark:focus-within:border-[#8AB4F8] dark:focus-within:bg-[#1B1F27]">
          <Search className="h-4 w-4 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'id'
                ? 'Cari dari 64 layanan VZ (contoh: Books, Mail, RTC, Blog, WiyataxLMS, NurDB...)'
                : 'Search all 64 VZ services (e.g., Books, Mail, RTC, Blog, WiyataxLMS, NurDB...)'
            }
            aria-label={t.servicesSearchPlaceholder}
            className="w-full bg-transparent text-sm text-[#1F1F1F] placeholder-[#5F6368] outline-none dark:text-[#E8EAED] dark:placeholder-[#9AA0A6]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t.close}
              className="rounded-full p-1 text-[#5F6368] hover:bg-black/5 dark:text-[#9AA0A6] dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Row 1: Availability + Account Scope Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
          <div
            role="tablist"
            aria-label={locale === 'id' ? 'Status ketersediaan layanan' : 'Service availability'}
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F0F4F9] p-1 dark:bg-[#14171D]"
          >
            {availabilityTabs.map((tab) => {
              const active = availability === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAvailability(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium tabular-nums whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#0B57D0] shadow-xs dark:bg-[#222836] dark:text-[#8AB4F8]'
                      : 'text-[#444746] hover:text-[#1F1F1F] dark:text-[#9AA0A6] dark:hover:text-[#E8EAED]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            role="tablist"
            aria-label={locale === 'id' ? 'Tipe akses layanan' : 'Service access type'}
            className="flex flex-wrap items-center gap-1.5"
          >
            {scopeTabs.map((tab) => {
              const active = accountScope === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAccountScope(tab.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium tabular-nums whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#D3E3FD] text-[#041E49] dark:bg-[#1E3354] dark:text-[#C2E7FF]'
                      : 'border border-[#D3D7DC] bg-white text-[#444746] hover:bg-[#F0F4F9] dark:border-[#343B48] dark:bg-[#1B1F27] dark:text-[#C4C7C5] dark:hover:bg-[#252B36]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: 6 Official Directory Categories */}
        <div
          role="tablist"
          aria-label={locale === 'id' ? 'Kategori layanan VZ' : 'VZ service categories'}
          className="flex flex-wrap items-center gap-1.5 border-t border-[#ECEEF1] pt-3 dark:border-[#2A303B]"
        >
          {categories.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1F1F1F] text-white dark:bg-[#E8EAED] dark:text-[#111318]'
                    : 'text-[#444746] hover:bg-[#F0F4F9] dark:text-[#9AA0A6] dark:hover:bg-[#252B36]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Result Count & Quick Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEEF1] pt-2.5 text-xs text-[#5F6368] dark:border-[#2A303B] dark:text-[#9AA0A6]">
          <span className="tabular-nums">
            {locale === 'id'
              ? `Menampilkan ${filtered.length} dari ${catalogStats.total} layanan`
              : `Showing ${filtered.length} of ${catalogStats.total} services`}
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{locale === 'id' ? 'Reset filter' : 'Reset filters'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Service Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E0E2E0] bg-white px-6 py-10 text-center text-sm text-[#5F6368] dark:border-[#2E3440] dark:bg-[#1B1F27] dark:text-[#9AA0A6]">
          <p>{t.servicesNoResults}</p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{locale === 'id' ? 'Tampilkan seluruh 64 layanan' : 'Show all 64 services'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="services-grid">
          {filtered.map((svc) => {
            const snap = snapshotMap.get(svc.id);
            const liveAvailable = isServiceLiveAvailable(svc);
            const availabilityText = getAvailabilityLabel(svc, locale);
            const scopeText = getScopeLabel(svc.accountScope, locale);

            const defaultSummaryText =
              svc.accountScope === 'public'
                ? locale === 'id'
                  ? 'Akses terbuka publik tanpa data akun pribadi'
                  : 'Open public service without personal account data'
                : svc.accountScope === 'showcase'
                ? locale === 'id'
                  ? 'Aplikasi showcase & mitra ekosistem VZ'
                  : 'VZ ecosystem showcase & partner app'
                : liveAvailable
                ? locale === 'id'
                  ? 'Tersedia dengan Akun VZ Anda'
                  : 'Available with your VZ Account'
                : locale === 'id'
                ? 'Sedang dalam pengembangan untuk ekosistem VZ'
                : 'Currently in development for the VZ ecosystem';

            return (
              <article
                key={svc.id}
                data-service-id={svc.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E0E2E0] bg-white dark:border-[#2E3440] dark:bg-[#1B1F27]"
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          liveAvailable
                            ? 'bg-[#EEF2F7] text-[#0B57D0] dark:bg-[#222836] dark:text-[#8AB4F8]'
                            : 'bg-[#F4F5F7] text-[#5F6368] dark:bg-[#20242E] dark:text-[#9AA0A6]'
                        }`}
                      >
                        <ServiceGlyph iconKey={svc.iconKey} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-[16px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                          {svc.name}
                        </h2>
                        <p className="mt-0.5 truncate text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                          <span>{svc.domain}</span>
                          {' · '}
                          <span
                            className={
                              liveAvailable
                                ? 'font-medium text-[#137333] dark:text-[#81C995]'
                                : 'text-[#5F6368] dark:text-[#9AA0A6]'
                            }
                          >
                            {availabilityText}
                          </span>
                          {' · '}
                          <span>{scopeText}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
                    {locale === 'id' ? svc.summary.id : svc.summary.en}
                  </p>

                  {svc.liveChildren && svc.liveChildren.length > 0 && (
                    <p className="mt-2 truncate text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                      <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                        {locale === 'id' ? 'Mencakup: ' : 'Includes: '}
                      </span>
                      {svc.liveChildren.map((c) => c.name).join(' · ')}
                    </p>
                  )}

                  {/* Personal Read-Only Activity Summary or Access Note */}
                  <div className="mt-3.5 border-t border-[#ECEEF1] pt-3 dark:border-[#2A303B]">
                    <p
                      className={`text-xs tabular-nums ${
                        snap?.hasActivity
                          ? 'font-medium text-[#1F1F1F] dark:text-[#E8EAED]'
                          : 'text-[#5F6368] dark:text-[#9AA0A6]'
                      }`}
                    >
                      {snap
                        ? locale === 'id'
                          ? snap.summaryId
                          : snap.summaryEn
                        : defaultSummaryText}
                    </p>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="flex items-center justify-between border-t border-[#E8EAED] px-5 py-3 text-xs font-medium dark:border-[#2A303B]">
                  <button
                    type="button"
                    onClick={() => setSelectedService(svc)}
                    className="text-[#444746] transition-colors hover:text-[#1F1F1F] hover:underline dark:text-[#9AA0A6] dark:hover:text-[#E8EAED]"
                  >
                    {svc.accountScope === 'account'
                      ? t.servicesDetailsBtn
                      : locale === 'id'
                      ? 'Detail layanan'
                      : 'Service details'}
                  </button>
                  <a
                    href={svc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                  >
                    <span>
                      {liveAvailable
                        ? t.servicesOpenBtn
                        : locale === 'id'
                        ? 'Lihat pratinjau'
                        : 'Preview'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Per-Service Read-Only Account Summary / Detail Modal */}
      <ModalDialog
        open={Boolean(selectedService)}
        title={selectedService ? selectedService.name : ''}
        onClose={() => setSelectedService(null)}
      >
        {selectedService && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF2F7] text-[#0B57D0] dark:bg-[#222836] dark:text-[#8AB4F8]">
                <ServiceGlyph iconKey={selectedService.iconKey} className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {selectedService.domain}
                </p>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  {locale === 'id' ? selectedService.category.id : selectedService.category.en}
                  {' · '}
                  {getAvailabilityLabel(selectedService, locale)}
                  {' · '}
                  {getScopeLabel(selectedService.accountScope, locale)}
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#444746] dark:text-[#C4C7C5]">
              {locale === 'id' ? selectedService.summary.id : selectedService.summary.en}
            </p>

            {selectedService.relatedDomains && selectedService.relatedDomains.length > 0 && (
              <div className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id' ? 'Alamat terkait: ' : 'Related addresses: '}
                </span>
                {selectedService.relatedDomains.join(' · ')}
              </div>
            )}

            {selectedService.liveChildren && selectedService.liveChildren.length > 0 && (
              <div className="rounded-2xl border border-[#E8EAED] p-3.5 dark:border-[#2A303B]">
                <p className="text-xs font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {locale === 'id'
                    ? 'Layanan aktif di dalam grup ini'
                    : 'Active apps included in this group'}
                </p>
                <div className="mt-2 divide-y divide-[#ECEEF1] dark:divide-[#2A303B]">
                  {selectedService.liveChildren.map((child) => (
                    <a
                      key={child.domain}
                      href={`https://${child.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between py-2 text-xs transition-colors hover:text-[#0B57D0] dark:hover:text-[#8AB4F8]"
                    >
                      <span className="font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                        {child.name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#5F6368] dark:text-[#9AA0A6]">
                        <span>{child.domain}</span>
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[#F8FAFD] p-4 dark:bg-[#14171D]">
              <p className="text-xs font-medium uppercase tracking-wide text-[#5F6368] dark:text-[#9AA0A6]">
                {selectedService.accountScope === 'account'
                  ? locale === 'id'
                    ? 'Ringkasan aktivitas akun Anda'
                    : 'Your account activity summary'
                  : locale === 'id'
                  ? 'Status akses layanan'
                  : 'Service access status'}
              </p>
              <p className="mt-1.5 text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {selectedSnap
                  ? locale === 'id'
                    ? selectedSnap.summaryId
                    : selectedSnap.summaryEn
                  : getScopeLabel(selectedService.accountScope, locale)}
              </p>

              {selectedSnap && selectedSnap.highlights.length > 0 && (
                <dl className="mt-3 divide-y divide-[#E8EAED] border-t border-[#E8EAED] pt-2 dark:divide-[#2A303B] dark:border-[#2A303B]">
                  {selectedSnap.highlights.map((h) => (
                    <div key={h.labelEn} className="flex items-center justify-between py-2 text-xs">
                      <dt className="text-[#5F6368] dark:text-[#9AA0A6]">
                        {locale === 'id' ? h.labelId : h.labelEn}
                      </dt>
                      <dd className="font-medium tabular-nums text-[#1F1F1F] dark:text-[#E8EAED]">
                        {h.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="mt-2.5 text-[11px] leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                {getScopeDescription(selectedService.accountScope, locale)}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setSelectedService(null)}>{t.close}</SecondaryButton>
              <a
                href={selectedService.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#0842A0] dark:bg-[#8AB4F8] dark:text-[#0B1426] dark:hover:bg-[#A8C7FA]"
              >
                <span>{t.servicesOpenBtn}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
