import React, { useCallback, useEffect, useState } from 'react';
import {
  apiRequest,
  clearSessionToken,
  type DashboardSessionResponse,
  type DashboardUser,
} from './lib/apiClient';
import type { DashboardSection, ThemePreference } from './lib/dashboardCore';
import type { Locale } from './lib/i18n';
import { DashboardShell } from './components/DashboardShell';
import { SignInGate } from './components/SignInGate';
import { ConnectedAppsSection } from './components/sections/ConnectedAppsSection';
import { DataSettingsSection } from './components/sections/DataSettingsSection';
import { DevicesSection } from './components/sections/DevicesSection';
import { HomeSection } from './components/sections/HomeSection';
import { PersonalInfoSection } from './components/sections/PersonalInfoSection';
import { PrivacyProfileSection } from './components/sections/PrivacyProfileSection';
import { SecuritySection } from './components/sections/SecuritySection';
import { VzLogo } from './components/UiPrimitives';

const VALID_SECTIONS: readonly DashboardSection[] = [
  'home',
  'personal',
  'security',
  'devices',
  'privacy',
  'apps',
  'data',
];

function readInitialSection(): DashboardSection {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('section') as DashboardSection | null;
  if (raw && VALID_SECTIONS.includes(raw)) return raw;
  return 'home';
}

function readInitialLocale(): Locale {
  try {
    const saved = window.localStorage.getItem('vz_dashboard_locale');
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // ignore
  }
  return 'id';
}

function readInitialTheme(): ThemePreference {
  try {
    const saved = window.localStorage.getItem('vz_dashboard_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [previewMode, setPreviewMode] = useState(true);
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [section, setSection] = useState<DashboardSection>(readInitialSection);
  const [locale, setLocale] = useState<Locale>(readInitialLocale);
  const [themePreference, setThemePreference] = useState<ThemePreference>(readInitialTheme);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  const isDark = themePreference === 'dark' || (themePreference === 'system' && systemDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const loadSession = useCallback(async () => {
    setBooting(true);
    try {
      const resp = await apiRequest<DashboardSessionResponse>('/api/dashboard/me');
      setPreviewMode(Boolean(resp.data.previewMode));
      if (resp.ok && resp.data.authenticated && resp.data.user) {
        setUser(resp.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  function handleSelectSection(next: DashboardSection) {
    setSection(next);
    const url = new URL(window.location.href);
    if (next === 'home') {
      url.searchParams.delete('section');
    } else {
      url.searchParams.set('section', next);
    }
    window.history.replaceState({}, '', url.toString());
  }

  function handleChangeLocale(next: Locale) {
    setLocale(next);
    try {
      window.localStorage.setItem('vz_dashboard_locale', next);
    } catch {
      // ignore
    }
    if (user) {
      void apiRequest('/api/dashboard/preferences', {
        method: 'PATCH',
        body: { locale: next },
      });
    }
  }

  function handleChangeThemePreference(next: ThemePreference) {
    setThemePreference(next);
    try {
      window.localStorage.setItem('vz_dashboard_theme', next);
    } catch {
      // ignore
    }
    if (user) {
      void apiRequest('/api/dashboard/preferences', {
        method: 'PATCH',
        body: { theme: next },
      });
    }
  }

  function handleToggleTheme() {
    handleChangeThemePreference(isDark ? 'light' : 'dark');
  }

  async function handleSignOut() {
    await apiRequest('/api/dashboard/logout', { method: 'POST' });
    clearSessionToken();
    setUser(null);
  }

  async function handleSignIn() {
    if (previewMode) {
      const resp = await apiRequest<{ ok: boolean; user?: DashboardUser }>(
        '/api/auth/preview-signin',
        { method: 'POST' }
      );
      if (resp.ok && resp.data.user) {
        setUser(resp.data.user);
        return;
      }
    }
    const resp = await apiRequest<{ ok: boolean; authorizeUrl?: string }>('/api/auth/login-url');
    if (resp.ok && resp.data.authorizeUrl) {
      window.location.assign(resp.data.authorizeUrl);
    }
  }

  if (booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFD] dark:bg-[#111318]">
        <VzLogo size={44} />
        <p className="text-sm text-[#444746] dark:text-[#9AA0A6]">
          {locale === 'id' ? 'Memuat Akun VZ...' : 'Loading VZ Account...'}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInGate
        locale={locale}
        onChangeLocale={handleChangeLocale}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onSignIn={handleSignIn}
      />
    );
  }

  return (
    <DashboardShell
      user={user}
      activeSection={section}
      onSelectSection={handleSelectSection}
      locale={locale}
      onChangeLocale={handleChangeLocale}
      isDark={isDark}
      onToggleTheme={handleToggleTheme}
      onSignOut={handleSignOut}
    >
      {section === 'home' && (
        <HomeSection user={user} locale={locale} onNavigate={handleSelectSection} />
      )}
      {section === 'personal' && (
        <PersonalInfoSection user={user} locale={locale} onUserUpdated={setUser} />
      )}
      {section === 'security' && (
        <SecuritySection user={user} locale={locale} onUserUpdated={setUser} />
      )}
      {section === 'devices' && (
        <DevicesSection user={user} locale={locale} onUserUpdated={setUser} />
      )}
      {section === 'privacy' && (
        <PrivacyProfileSection user={user} locale={locale} onUserUpdated={setUser} />
      )}
      {section === 'apps' && (
        <ConnectedAppsSection user={user} locale={locale} onUserUpdated={setUser} />
      )}
      {section === 'data' && (
        <DataSettingsSection
          user={user}
          locale={locale}
          themePreference={themePreference}
          onChangeLocale={handleChangeLocale}
          onChangeThemePreference={handleChangeThemePreference}
          onUserUpdated={setUser}
        />
      )}
    </DashboardShell>
  );
}
