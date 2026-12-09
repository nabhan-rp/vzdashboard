import React, { useEffect, useId } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, X } from 'lucide-react';

export function VzLogo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#0B0D11" />
      <path d="M16 20L27 44L38 20H32.5L27 33.2L21.5 20H16Z" fill="#FFFFFF" />
      <path
        d="M36 24H48L36 44H48"
        stroke="#3B82F6"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'VZ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  className = '',
}: {
  name: string;
  avatarUrl: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizeClasses: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string> = {
    xs: 'h-7 w-7 text-[11px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-12 w-12 text-sm',
    lg: 'h-20 w-20 text-2xl',
    xl: 'h-24 w-24 text-3xl',
  };

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeClasses[size]} shrink-0 rounded-full object-cover ring-1 ring-[#E0E2E0] dark:ring-[#3A404D] ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClasses[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-[#0B57D0] font-display font-semibold text-white dark:bg-[#2B59A2] dark:text-[#E8F0FE] ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}

interface FloatingInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
  suffix?: string;
}

export function FloatingInput({
  label,
  error,
  helperText,
  suffix,
  className = '',
  id,
  ...props
}: FloatingInputProps) {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <div className="w-full min-w-0">
      <div className="vz-field">
        <input
          id={inputId}
          placeholder=" "
          aria-invalid={error ? 'true' : 'false'}
          className={`vz-field-input ${suffix ? 'pr-24' : ''} ${className}`}
          {...props}
        />
        <label htmlFor={inputId} className="vz-field-label">
          {label}
        </label>
        {suffix && (
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#444746] dark:text-[#9AA0A6]">
            {suffix}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-[#B3261E] dark:text-[#F2B8B5]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      {!error && helperText && (
        <p className="mt-1.5 text-xs text-[#444746] dark:text-[#9AA0A6]">{helperText}</p>
      )}
    </div>
  );
}

interface FloatingSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
}

export function FloatingSelect({
  label,
  error,
  options,
  value,
  id,
  className = '',
  ...props
}: FloatingSelectProps) {
  const autoId = useId();
  const selectId = id || autoId;
  const hasValue = Boolean(value);

  return (
    <div className="w-full min-w-0">
      <div className="vz-field">
        <select
          id={selectId}
          value={value}
          aria-invalid={error ? 'true' : 'false'}
          className={`vz-field-input appearance-none pr-10 ${!hasValue ? 'text-transparent' : ''} ${className}`}
          {...props}
        >
          <option value="" disabled hidden />
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-white text-[#1F1F1F] dark:bg-[#1B1F27] dark:text-[#E8EAED]"
            >
              {opt.label}
            </option>
          ))}
        </select>
        <label
          htmlFor={selectId}
          data-floated={hasValue ? 'true' : 'false'}
          className="vz-field-label"
        >
          {label}
        </label>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#444746] dark:text-[#9AA0A6]"
        />
      </div>
      {error && (
        <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-[#B3261E] dark:text-[#F2B8B5]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function PrimaryButton({
  children,
  className = '',
  disabled,
  loading,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#0842A0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#8AB4F8] dark:text-[#0B1426] dark:hover:bg-[#A8C7FA] dark:focus-visible:outline-[#8AB4F8] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-full border border-[#C4C7C5] bg-transparent px-4 py-1.5 text-sm font-medium text-[#1F1F1F] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F0F4F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#3A404D] dark:text-[#E8EAED] dark:hover:bg-[#252B36] dark:focus-visible:outline-[#8AB4F8] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function DangerButton({
  children,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-full border border-[#F2B8B5] bg-transparent px-4 py-1.5 text-sm font-medium text-[#B3261E] whitespace-nowrap shrink-0 transition-colors hover:bg-[#FCEEEE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B3261E] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#6E2623] dark:text-[#F2B8B5] dark:hover:bg-[#3A1C1B] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-[#0B57D0] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E8F0FE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#8AB4F8] dark:hover:bg-[#1E3354]/60 dark:focus-visible:outline-[#8AB4F8] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:outline-[#8AB4F8] ${
        checked
          ? 'border-[#0B57D0] bg-[#0B57D0] dark:border-[#8AB4F8] dark:bg-[#8AB4F8]'
          : 'border-[#747775] bg-[#E3E5E8] dark:border-[#5C6370] dark:bg-[#2C313C]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full transition-transform ${
          checked
            ? 'translate-x-6 bg-white dark:bg-[#0B1426]'
            : 'translate-x-1 bg-[#444746] dark:bg-[#C4C7C5]'
        }`}
      />
    </button>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#E0E2E0] bg-white dark:border-[#2E3440] dark:bg-[#1B1F27] ${className}`}
    >
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6 pb-4">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-[18px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-1 text-sm text-[#444746] dark:text-[#9AA0A6]">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function SettingRow({
  label,
  value,
  secondaryText,
  action,
  icon,
  bordered = true,
}: {
  label: string;
  value?: React.ReactNode;
  secondaryText?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  bordered?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between ${
        bordered ? 'border-t border-[#E8EAED] dark:border-[#2A303B]' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
        {icon && (
          <span className="mt-0.5 shrink-0 text-[#444746] dark:text-[#9AA0A6] sm:mt-0">{icon}</span>
        )}
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 sm:grid-cols-12 sm:items-center sm:gap-4">
          <span className="text-xs font-medium uppercase tracking-wide text-[#5F6368] dark:text-[#9AA0A6] sm:col-span-4">
            {label}
          </span>
          <div className="min-w-0 sm:col-span-8">
            {value && (
              <div className="break-words text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {value}
              </div>
            )}
            {secondaryText && (
              <div className="mt-0.5 break-words text-xs text-[#444746] dark:text-[#9AA0A6]">
                {secondaryText}
              </div>
            )}
          </div>
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-[#F2B8B5] bg-[#FCEEEE] px-4 py-3 text-sm text-[#8C1D18] dark:border-[#6E2623] dark:bg-[#361B1A] dark:text-[#F2B8B5]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function SuccessBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-xl border border-[#A8DAB5] bg-[#E6F4EA] px-4 py-3 text-sm text-[#137333] dark:border-[#2B5939] dark:bg-[#192D21] dark:text-[#81C995]"
    >
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan"
          className="rounded-full p-1 hover:bg-black/5 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-[520px]',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vz-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] overflow-y-auto rounded-[28px] border border-[#E0E2E0] bg-white p-6 shadow-2xl dark:border-[#2E3440] dark:bg-[#1B1F27] sm:p-7`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2
            id="vz-modal-title"
            className="font-display text-[20px] font-medium text-[#1F1F1F] dark:text-[#E8EAED]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#F0F4F9] dark:text-[#9AA0A6] dark:hover:bg-[#252B36]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
