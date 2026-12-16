import React, { useMemo, useState } from 'react';
import { Moon, Paperclip, Send, Sun } from 'lucide-react';
import type { DashboardUser } from '../lib/apiClient';
import {
  buildPreviewNotificationEmail,
  DASHBOARD_NOTIFICATION_CATEGORIES,
  formatAttachmentSize,
  isOptionalSubscriptionCategory,
  resolveNotificationSender,
  resolveNotificationSenderName,
  type NotificationCategory,
} from '../lib/emailNotifications';
import type { Locale } from '../lib/i18n';
import { FloatingSelect, ModalDialog, PrimaryButton, SecondaryButton } from './UiPrimitives';

interface EmailPreviewModalProps {
  open: boolean;
  onClose: () => void;
  user: DashboardUser;
  locale: Locale;
  category: NotificationCategory;
  onChangeCategory: (next: NotificationCategory) => void;
  sendingTest: boolean;
  onSendTest: (category: NotificationCategory) => void;
}

export function EmailPreviewModal({
  open,
  onClose,
  user,
  locale,
  category,
  onChangeCategory,
  sendingTest,
  onSendTest,
}: EmailPreviewModalProps) {
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');

  const previewMessage = useMemo(
    () =>
      buildPreviewNotificationEmail({
        category,
        to: user.primaryEmail,
        locale,
        displayName: user.displayName || user.fullName || user.username,
        username: user.username,
        previewTheme,
      }),
    [category, locale, previewTheme, user.displayName, user.fullName, user.primaryEmail, user.username]
  );

  const channelOptions = useMemo(
    () =>
      DASHBOARD_NOTIFICATION_CATEGORIES.map((cat) => ({
        value: cat,
        label: `${resolveNotificationSenderName(cat, locale)} (${resolveNotificationSender(cat)})`,
      })),
    [locale]
  );

  const isOptional = isOptionalSubscriptionCategory(category);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidth="max-w-[760px]"
      title={locale === 'id' ? 'Pratinjau tampilan email resmi' : 'Official email template preview'}
    >
      <div className="space-y-4">
        {/* Top Controls: Channel selector + Light/Dark preview switch */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <FloatingSelect
              label={locale === 'id' ? 'Kanal email' : 'Email channel'}
              value={category}
              options={channelOptions}
              onChange={(e) => onChangeCategory(e.target.value as NotificationCategory)}
            />
          </div>

          <div
            role="group"
            aria-label={locale === 'id' ? 'Tema pratinjau email' : 'Email preview theme'}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F0F4F9] p-1 dark:bg-[#252B36]"
          >
            <button
              type="button"
              onClick={() => setPreviewTheme('light')}
              aria-pressed={previewTheme === 'light'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                previewTheme === 'light'
                  ? 'bg-white text-[#1F1F1F] shadow-xs dark:bg-[#1B1F27] dark:text-[#E8EAED]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F] dark:text-[#9AA0A6] dark:hover:text-[#E8EAED]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{locale === 'id' ? 'Terang' : 'Light'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewTheme('dark')}
              aria-pressed={previewTheme === 'dark'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                previewTheme === 'dark'
                  ? 'bg-white text-[#1F1F1F] shadow-xs dark:bg-[#1B1F27] dark:text-[#E8EAED]'
                  : 'text-[#5F6368] hover:text-[#1F1F1F] dark:text-[#9AA0A6] dark:hover:text-[#E8EAED]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>{locale === 'id' ? 'Gelap' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* Inbox Metadata Header Preview */}
        {previewMessage && (
          <div className="rounded-xl border border-[#E0E2E0] bg-[#F8FAFD] px-4 py-3 text-xs dark:border-[#2E3440] dark:bg-[#141820]">
            <dl className="grid grid-cols-1 gap-1.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <dt className="w-16 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                  {locale === 'id' ? 'Dari' : 'From'}
                </dt>
                <dd className="min-w-0 flex-1 text-[#1F1F1F] dark:text-[#E8EAED]">
                  <span className="font-semibold">{previewMessage.fromName}</span>{' '}
                  <span className="font-mono text-[#5F6368] dark:text-[#9AA0A6]">
                    &lt;{previewMessage.from}&gt;
                  </span>
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <dt className="w-16 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                  {locale === 'id' ? 'Subjek' : 'Subject'}
                </dt>
                <dd className="min-w-0 flex-1 font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  {previewMessage.subject}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <dt className="w-16 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                  {locale === 'id' ? 'Pratinjau' : 'Snippet'}
                </dt>
                <dd className="min-w-0 flex-1 text-[#5F6368] dark:text-[#9AA0A6]">
                  {previewMessage.preheader}
                </dd>
              </div>
              {previewMessage.attachments && previewMessage.attachments.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 pt-0.5">
                  <dt className="w-16 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                    {locale === 'id' ? 'Lampiran' : 'Attached'}
                  </dt>
                  <dd className="inline-flex items-center gap-1.5 font-mono text-[#1F1F1F] tabular-nums dark:text-[#E8EAED]">
                    <Paperclip className="h-3.5 w-3.5 text-[#0B57D0] dark:text-[#8AB4F8]" />
                    <span>
                      {previewMessage.attachments
                        .map((a) => `${a.filename} · ${formatAttachmentSize(a.sizeBytes)}`)
                        .join(', ')}
                    </span>
                  </dd>
                </div>
              )}
              {isOptional && (
                <div className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
                  <dt className="w-16 shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                    {locale === 'id' ? 'Kontrol' : 'Control'}
                  </dt>
                  <dd className="min-w-0 flex-1 text-[#137333] dark:text-[#81C995]">
                    {locale === 'id'
                      ? 'Menyertakan tautan dan tombol berhenti berlangganan satu klik otomatis'
                      : 'Includes automatic one-click unsubscribe header and footer link'}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* Sandboxed Real HTML+CSS Preview Frame */}
        {previewMessage && (
          <div className="overflow-hidden rounded-xl border border-[#E0E2E0] dark:border-[#2E3440]">
            <iframe
              title={locale === 'id' ? 'Pratinjau isi email' : 'Email message preview'}
              sandbox=""
              srcDoc={previewMessage.html}
              className={`h-[440px] w-full border-0 ${
                previewTheme === 'dark' ? 'bg-[#0D1117]' : 'bg-[#F6F8FA]'
              }`}
            />
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col gap-3 border-t border-[#E8EAED] pt-4 dark:border-[#2A303B] sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
            {locale === 'id'
              ? `Uji kirim akan dikirim ke ${user.primaryEmail}`
              : `Test message will be sent to ${user.primaryEmail}`}
          </span>
          <div className="flex items-center justify-end gap-2">
            <SecondaryButton onClick={onClose}>
              {locale === 'id' ? 'Tutup' : 'Close'}
            </SecondaryButton>
            <PrimaryButton
              type="button"
              loading={sendingTest}
              onClick={() => onSendTest(category)}
            >
              <Send className="h-4 w-4" />
              <span>
                {sendingTest
                  ? locale === 'id'
                    ? 'Mengirim...'
                    : 'Sending...'
                  : locale === 'id'
                  ? 'Kirim email uji coba'
                  : 'Send test email'}
              </span>
            </PrimaryButton>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
