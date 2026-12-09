import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Grid,
  Home,
  Laptop,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { DashboardUser } from '../lib/apiClient';
import {
  searchDashboardActions,
  VZ_ECOSYSTEM_SERVICES,
  type DashboardSection,
} from '../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../lib/i18n';
import { ModalDialog, PrimaryButton, UserAvatar, VzLogo } from './UiPrimitives';

interface DashboardShellProps {
  user: DashboardUser;
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  locale: Locale;
  onChangeLocale: (next: Locale) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  activeSection,
  onSelectSection,
  locale,
  onChangeLocale,
  isDark,
  onToggleTheme,
  onSignOut,
  children,
}: DashboardShellProps) {
  const t = DICTIONARY[locale];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const appsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const searchResults = searchDashboardActions(searchQuery);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (appsRef.current && !appsRef.current.contains(target)) {
        setAppsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navItems: Array<{
    id: DashboardSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'services', label: t.navServices, icon: Layers },
    { id: 'personal', label: t.navPersonal, icon: User },
    { id: 'security', label: t.navSecurity, icon: Shield },
    { id: 'devices', label: t.navDevices, icon: Laptop },
    { id: 'privacy', label: t.navPrivacy, icon: Globe },
    { id: 'apps', label: t.navApps, icon: LayoutGrid },
    { id: 'data', label: t.navData, icon: Database },
  ];

  function handleNavClick(section: DashboardSection) {
    onSelectSection(section);
    setMobileMenuOpen(false);
    setSearchFocused(false);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFD] text-[#1F1F1F] dark:bg-[#111318] dark:text-[#E8EAED]">
      {/* Compact Sticky Header (h-16) */}
      <header className="sticky top-0 z-30 h-16 border-b border-[#E0E2E0] bg-white/95 backdrop-blur-sm dark:border-[#282D37] dark:bg-[#161920]/95">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Left: Mobile Drawer Button + Brand */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={locale === 'id' ? 'Buka menu navigasi' : 'Open navigation menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#F0F4F9] dark:text-[#C4C7C5] dark:hover:bg-[#252B36] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2.5 rounded-lg py-1 pr-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
            >
              <VzLogo size={32} />
              <span className="font-display text-[19px] font-medium tracking-tight text-[#1F1F1F] whitespace-nowrap dark:text-[#E8EAED]">
                {t.brandName}
              </span>
            </button>
          </div>

          {/* Center: Live Settings Search */}
          <div ref={searchRef} className="relative hidden max-w-[520px] flex-1 md:block">
            <div
              className={`flex h-11 items-center gap-2.5 rounded-full border px-4 transition-colors ${
                searchFocused
                  ? 'border-[#0B57D0] bg-white shadow-sm dark:border-[#8AB4F8] dark:bg-[#1B1F27]'
                  : 'border-transparent bg-[#EEF2F7] dark:bg-[#222732]'
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full bg-transparent text-sm text-[#1F1F1F] placeholder-[#5F6368] outline-none dark:text-[#E8EAED] dark:placeholder-[#9AA0A6]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t.close}
                  className="rounded-full p-1 text-[#5F6368] hover:bg-black/5 dark:text-[#9AA0A6] dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-[#E0E2E0] bg-white py-2 shadow-lg dark:border-[#2E3440] dark:bg-[#1B1F27]">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-[#5F6368] dark:text-[#9AA0A6]">
                    {t.searchEmpty}
                  </p>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.section)}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9] dark:text-[#E8EAED] dark:hover:bg-[#252B36]"
                    >
                      <span>{locale === 'id' ? item.titleId : item.titleEn}</span>
                      <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                        {navItems.find((n) => n.id === item.section)?.label}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right: Theme Toggle, Language, VZ Apps Launcher, Profile Menu */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? t.themeLight : t.themeDark}
              title={isDark ? t.themeLight : t.themeDark}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#F0F4F9] dark:text-[#C4C7C5] dark:hover:bg-[#252B36]"
            >
              {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>

            <button
              type="button"
              onClick={() => onChangeLocale(locale === 'id' ? 'en' : 'id')}
              aria-label={locale === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
              className="inline-flex h-9 items-center justify-center rounded-full px-2.5 text-xs font-semibold uppercase tracking-wide text-[#444746] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F0F4F9] dark:text-[#C4C7C5] dark:hover:bg-[#252B36]"
            >
              {locale === 'id' ? 'ID' : 'EN'}
            </button>

            {/* VZ Apps Launcher */}
            <div ref={appsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setAppsOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-expanded={appsOpen}
                aria-label={t.appsLauncherLabel}
                title={t.appsLauncherLabel}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#F0F4F9] dark:text-[#C4C7C5] dark:hover:bg-[#252B36]"
              >
                <Grid className="h-[18px] w-[18px]" />
              </button>

              {appsOpen && (
                <div className="absolute right-0 top-12 z-40 w-[320px] rounded-2xl border border-[#E0E2E0] bg-white p-3 shadow-xl dark:border-[#2E3440] dark:bg-[#1B1F27]">
                  <div className="flex items-center justify-between px-2 pb-2">
                    <p className="text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                      {t.appsLauncherLabel}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAppsOpen(false);
                        handleNavClick('services');
                      }}
                      className="text-xs font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                    >
                      {locale === 'id'
                        ? `Lihat semua (${VZ_ECOSYSTEM_SERVICES.length})`
                        : `View all (${VZ_ECOSYSTEM_SERVICES.length})`}
                    </button>
                  </div>
                  <div className="grid max-h-[300px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                    {VZ_ECOSYSTEM_SERVICES.filter(
                      (s) => s.status === 'live' && s.accountScope === 'account'
                    )
                      .slice(0, 12)
                      .map((svc) => (
                        <a
                          key={svc.id}
                          href={svc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex flex-col rounded-xl px-3 py-2 transition-colors hover:bg-[#F0F4F9] dark:hover:bg-[#252B36]"
                        >
                          <span className="flex items-center justify-between text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                            <span className="truncate">{svc.name}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]" />
                          </span>
                          <span className="mt-0.5 truncate text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                            {svc.domain}
                          </span>
                        </a>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Popover */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setAppsOpen(false);
                }}
                aria-expanded={profileOpen}
                aria-label={user.displayName}
                className="flex h-10 w-10 items-center justify-center rounded-full p-0.5 transition-colors hover:bg-[#F0F4F9] dark:hover:bg-[#252B36]"
              >
                <UserAvatar name={user.displayName} avatarUrl={user.avatarUrl} size="sm" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 z-40 w-[300px] rounded-2xl border border-[#E0E2E0] bg-white p-4 shadow-xl dark:border-[#2E3440] dark:bg-[#1B1F27]">
                  <div className="flex items-center gap-3">
                    <UserAvatar name={user.displayName} avatarUrl={user.avatarUrl} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-[#1F1F1F] dark:text-[#E8EAED]">
                        {user.displayName}
                      </p>
                      <p className="truncate text-xs text-[#444746] dark:text-[#9AA0A6]">
                        {user.vzMail}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F8FAFD] px-3 py-2 text-xs dark:bg-[#14171D]">
                    <span className="truncate font-mono text-[#444746] dark:text-[#9AA0A6]">
                      {user.id}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="ml-2 inline-flex shrink-0 items-center gap-1 font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
                    >
                      {copiedId ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId ? t.copied : t.copy}</span>
                    </button>
                  </div>

                  <div className="mt-3 border-t border-[#E8EAED] pt-3 dark:border-[#2A303B]">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void onSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9] dark:text-[#E8EAED] dark:hover:bg-[#252B36]"
                    >
                      <LogOut className="h-4 w-4 text-[#5F6368] dark:text-[#9AA0A6]" />
                      <span>{t.signOut}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/45 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="flex h-full w-[280px] max-w-[85vw] flex-col bg-white py-4 shadow-2xl dark:bg-[#161920]">
            <div className="flex items-center justify-between px-5 pb-4">
              <div className="flex items-center gap-2.5">
                <VzLogo size={28} />
                <span className="font-display text-lg font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {t.brandName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#444746] hover:bg-[#F0F4F9] dark:text-[#9AA0A6] dark:hover:bg-[#252B36]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Menu Akun VZ" className="flex-1 space-y-1 pr-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-3.5 rounded-r-full py-3 pl-6 pr-4 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#D3E3FD] text-[#041E49] dark:bg-[#1E3354] dark:text-[#C2E7FF]'
                        : 'text-[#444746] hover:bg-[#F0F4F9] dark:text-[#C4C7C5] dark:hover:bg-[#222732]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#E8EAED] px-5 pt-4 text-xs text-[#5F6368] dark:border-[#282D37] dark:text-[#9AA0A6]">
              <p className="truncate font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {user.displayName}
              </p>
              <p className="truncate">{user.vzMail}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Layout: 260px Sidebar + Content Canvas */}
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-[264px] shrink-0 flex-col justify-between overflow-y-auto py-5 pr-3 lg:flex">
          <nav aria-label="Navigasi Akun VZ" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3.5 rounded-r-full py-2.5 pl-6 pr-4 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#D3E3FD] text-[#041E49] dark:bg-[#1E3354] dark:text-[#C2E7FF]'
                      : 'text-[#444746] hover:bg-[#EEF2F7] dark:text-[#C4C7C5] dark:hover:bg-[#1F242E]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <footer className="mt-8 border-t border-[#E8EAED] px-6 pt-4 text-xs text-[#5F6368] dark:border-[#282D37] dark:text-[#9AA0A6]">
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              <a
                href="https://support.vz.gay"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#1F1F1F] hover:underline dark:hover:text-[#E8EAED]"
              >
                {t.footerHelp}
              </a>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-[#1F1F1F] hover:underline dark:hover:text-[#E8EAED]"
              >
                {t.footerPrivacy}
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-[#1F1F1F] hover:underline dark:hover:text-[#E8EAED]"
              >
                {t.footerTerms}
              </button>
            </div>
          </footer>
        </aside>

        {/* Primary Content Column */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-[920px]">{children}</div>

          {/* Mobile Footer */}
          <footer className="mx-auto mt-10 flex max-w-[920px] flex-wrap items-center justify-center gap-6 border-t border-[#E8EAED] pt-5 text-xs text-[#5F6368] dark:border-[#282D37] dark:text-[#9AA0A6] lg:hidden">
            <a
              href="https://support.vz.gay"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              {t.footerHelp}
            </a>
            <button type="button" onClick={() => setLegalModal('privacy')} className="hover:underline">
              {t.footerPrivacy}
            </button>
            <button type="button" onClick={() => setLegalModal('terms')} className="hover:underline">
              {t.footerTerms}
            </button>
          </footer>
        </main>
      </div>

      {/* Legal Summary Modals (links to official vz.gay legal docs) */}
      <ModalDialog
        open={legalModal === 'privacy'}
        title={locale === 'id' ? 'Kebijakan Privasi Akun VZ' : 'VZ Account Privacy Policy'}
        onClose={() => setLegalModal(null)}
      >
        <div className="space-y-3 text-sm leading-relaxed text-[#444746] dark:text-[#C4C7C5]">
          <p>
            {locale === 'id'
              ? 'Akun VZ menyimpan data profil dasar, keamanan, dan preferensi privasi Anda untuk memberikan pengalaman masuk tunggal di seluruh layanan ekosistem VZ.'
              : 'VZ Account stores your basic profile, security settings, and privacy preferences to provide a seamless single sign-in experience across VZ services.'}
          </p>
          <p>
            {locale === 'id'
              ? 'Anda memiliki kendali penuh atas apa yang tampil di halaman profil publik profile.vz.gay dan dapat mengunduh salinan data Anda kapan saja.'
              : 'You have full control over what appears on your profile.vz.gay public page and can download a copy of your account data anytime.'}
          </p>
          <div className="flex items-center justify-between pt-3">
            <a
              href="https://vz.gay/legal/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
            >
              <span>vz.gay/legal/privacy</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <PrimaryButton type="button" onClick={() => setLegalModal(null)}>
              {t.close}
            </PrimaryButton>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={legalModal === 'terms'}
        title={locale === 'id' ? 'Ketentuan Layanan Akun VZ' : 'VZ Account Terms of Service'}
        onClose={() => setLegalModal(null)}
      >
        <div className="space-y-3 text-sm leading-relaxed text-[#444746] dark:text-[#C4C7C5]">
          <p>
            {locale === 'id'
              ? 'Dengan menggunakan Akun VZ dan alamat @imy.li, Anda menyetujui ketentuan penggunaan layanan, perlindungan nama pengguna terhadap penyalahgunaan, serta kebijakan privasi ekosistem VZ.'
              : 'By using a VZ Account and @imy.li address, you agree to the VZ terms of service, username protection rules against impersonation, and ecosystem privacy policies.'}
          </p>
          <div className="flex items-center justify-between pt-3">
            <a
              href="https://vz.gay/legal/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B57D0] hover:underline dark:text-[#8AB4F8]"
            >
              <span>vz.gay/legal/terms</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <PrimaryButton type="button" onClick={() => setLegalModal(null)}>
              {t.close}
            </PrimaryButton>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
