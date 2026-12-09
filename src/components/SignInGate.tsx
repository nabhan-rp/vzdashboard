import React, { useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { DICTIONARY, type Locale } from '../lib/i18n';
import { ErrorBanner, PrimaryButton, VzLogo } from './UiPrimitives';

interface SignInGateProps {
  locale: Locale;
  onChangeLocale: (next: Locale) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignIn: () => Promise<void>;
}

export function SignInGate({
  locale,
  onChangeLocale,
  isDark,
  onToggleTheme,
  onSignIn,
}: SignInGateProps) {
  const t = DICTIONARY[locale];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleStartSignIn() {
    setLoading(true);
    setError('');
    try {
      await onSignIn();
    } catch {
      setError(
        locale === 'id'
          ? 'Tidak dapat menghubungkan ke halaman masuk Akun VZ. Coba lagi.'
          : 'Could not reach the VZ Account sign-in page. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F0F4F9] px-4 py-6 dark:bg-[#111318]">
      <div className="mx-auto flex w-full max-w-[520px] items-center justify-end gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? t.themeLight : t.themeDark}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-black/5 dark:text-[#C4C7C5] dark:hover:bg-white/10"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <select
          aria-label={t.languageLabel}
          value={locale}
          onChange={(e) => onChangeLocale(e.target.value as Locale)}
          className="rounded-lg border border-[#C4C7C5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F1F1F] dark:border-[#3A404D] dark:bg-[#1B1F27] dark:text-[#E8EAED]"
        >
          <option value="id">Bahasa Indonesia</option>
          <option value="en">English</option>
        </select>
      </div>

      <main className="mx-auto my-8 w-full max-w-[480px] rounded-[28px] border border-[#E0E2E0] bg-white p-8 shadow-sm dark:border-[#2E3440] dark:bg-[#1B1F27] sm:p-10">
        <VzLogo size={48} />
        <h1 className="mt-5 font-display text-[26px] font-medium tracking-tight text-[#1F1F1F] dark:text-[#E8EAED]">
          {t.signInGateTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#444746] dark:text-[#9AA0A6]">
          {t.signInGateSubtitle}
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        <div className="mt-7">
          <PrimaryButton
            type="button"
            loading={loading}
            onClick={handleStartSignIn}
            className="w-full py-3"
          >
            <span>{t.signInWithVz}</span>
            <ArrowRight className="h-4 w-4" />
          </PrimaryButton>
        </div>

        <p className="mt-5 text-xs text-[#5F6368] dark:text-[#9AA0A6]">{t.signInGateHint}</p>
      </main>

      <footer className="mx-auto flex w-full max-w-[480px] items-center justify-center gap-6 text-xs text-[#444746] dark:text-[#9AA0A6]">
        <a
          href="https://support.vz.gay"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          {t.footerHelp}
        </a>
        <a
          href="https://vz.gay/legal/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          {t.footerPrivacy}
        </a>
        <a
          href="https://vz.gay/legal/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          {t.footerTerms}
        </a>
      </footer>
    </div>
  );
}
