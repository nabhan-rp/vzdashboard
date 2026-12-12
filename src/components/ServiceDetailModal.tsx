import React from 'react';
import { Clock, ExternalLink, Eye, FileText, Globe } from 'lucide-react';
import type { ServiceUserSnapshot } from '../lib/apiClient';
import {
  isServiceLiveAvailable,
  type ServiceAccountScope,
  type VzEcosystemService,
} from '../lib/dashboardCore';
import { DICTIONARY, type Locale } from '../lib/i18n';
import { ModalDialog, SecondaryButton } from './UiPrimitives';
import { ServiceGlyph } from './sections/ServicesHubSection';

interface ServiceDetailModalProps {
  service: VzEcosystemService | null;
  snapshot?: ServiceUserSnapshot;
  locale: Locale;
  onClose: () => void;
}

export function getServiceAvailabilityLabel(svc: VzEcosystemService, locale: Locale): string {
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

export function getServiceScopeLabel(scope: ServiceAccountScope, locale: Locale): string {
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
      ? 'Pratinjau ini bersifat hanya-baca dan hanya menampilkan data milik Akun VZ Anda sendiri.'
      : 'This preview is strictly read-only and displays data belonging only to your own VZ Account.';
  }
  if (scope === 'public') {
    return locale === 'id'
      ? 'Layanan terbuka yang dapat diakses langsung oleh siapa saja tanpa menyimpan data akun pribadi di dasbor ini.'
      : 'Open public service accessible directly without storing personal account data in this dashboard.';
  }
  return locale === 'id'
    ? 'Aplikasi showcase atau karya mitra dalam ekosistem VZ yang dapat dicoba langsung melalui tautan layanan.'
    : 'Live showcase or partner application within the VZ ecosystem that you can open directly.';
}

function formatIsoDate(iso: string | null | undefined, locale: Locale): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return null;
  }
}

export function ServiceDetailModal({
  service,
  snapshot,
  locale,
  onClose,
}: ServiceDetailModalProps) {
  const t = DICTIONARY[locale];
  const liveAvailable = service ? isServiceLiveAvailable(service) : false;
  const items = snapshot?.items ?? [];
  const lastActivityFormatted = formatIsoDate(snapshot?.lastActivityAt, locale);

  const childDomains = new Set((service?.liveChildren ?? []).map((c) => c.domain.toLowerCase()));
  const extraRelatedDomains = (service?.relatedDomains ?? []).filter(
    (d) => !childDomains.has(d.toLowerCase())
  );

  return (
    <ModalDialog
      open={Boolean(service)}
      title={service ? service.name : ''}
      onClose={onClose}
      maxWidth="max-w-[580px]"
    >
      {service && (
        <div className="space-y-4">
          {/* Service Header */}
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                liveAvailable
                  ? 'bg-[#EEF2F7] text-[#0B57D0] dark:bg-[#222836] dark:text-[#8AB4F8]'
                  : 'bg-[#F4F5F7] text-[#5F6368] dark:bg-[#20242E] dark:text-[#9AA0A6]'
              }`}
            >
              <ServiceGlyph iconKey={service.iconKey} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                {service.domain}
              </p>
              <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <span>{locale === 'id' ? service.category.id : service.category.en}</span>
                {' · '}
                <span
                  className={
                    liveAvailable
                      ? 'font-medium text-[#137333] dark:text-[#81C995]'
                      : 'text-[#5F6368] dark:text-[#9AA0A6]'
                  }
                >
                  {getServiceAvailabilityLabel(service, locale)}
                </span>
                {' · '}
                <span>{getServiceScopeLabel(service.accountScope, locale)}</span>
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#444746] dark:text-[#C4C7C5]">
            {locale === 'id' ? service.summary.id : service.summary.en}
          </p>

          {/* Read-only Activity Summary & Metric Highlights */}
          <div className="rounded-2xl border border-[#E8EAED] bg-[#F8FAFD] p-4 dark:border-[#2A303B] dark:bg-[#14171D]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-[#5F6368] dark:text-[#9AA0A6]">
                <Eye className="h-3.5 w-3.5 text-[#0B57D0] dark:text-[#8AB4F8]" />
                <span>
                  {service.accountScope === 'account'
                    ? locale === 'id'
                      ? 'Ringkasan hanya-baca akun Anda'
                      : 'Your read-only account summary'
                    : locale === 'id'
                    ? 'Status akses layanan'
                    : 'Service access status'}
                </span>
              </span>
              {lastActivityFormatted && (
                <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                  <Clock className="h-3 w-3" />
                  <span>
                    {locale === 'id'
                      ? `Aktivitas terakhir ${lastActivityFormatted}`
                      : `Last activity ${lastActivityFormatted}`}
                  </span>
                </span>
              )}
            </div>

            <p className="mt-2 text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
              {snapshot
                ? locale === 'id'
                  ? snapshot.summaryId
                  : snapshot.summaryEn
                : getServiceScopeLabel(service.accountScope, locale)}
            </p>

            {snapshot && snapshot.highlights.length > 0 && (
              <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E8EAED] pt-3 dark:border-[#2A303B] sm:grid-cols-2">
                {snapshot.highlights.map((h) => (
                  <div
                    key={`${h.labelEn}-${h.labelId}`}
                    className="rounded-xl border border-[#E8EAED] bg-white px-3 py-2 dark:border-[#2A303B] dark:bg-[#1B1F27]"
                  >
                    <dt className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                      {locale === 'id' ? h.labelId : h.labelEn}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium tabular-nums text-[#1F1F1F] dark:text-[#E8EAED]">
                      {h.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
              {getScopeDescription(service.accountScope, locale)}
            </p>
          </div>

          {/* Read-Only Item List Section */}
          {service.accountScope === 'account' && (
            <div className="rounded-2xl border border-[#E8EAED] bg-white p-4 dark:border-[#2A303B] dark:bg-[#171B22]">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                  <FileText className="h-3.5 w-3.5 text-[#0B57D0] dark:text-[#8AB4F8]" />
                  <span>
                    {locale === 'id'
                      ? 'Daftar isi terbaru (hanya-baca)'
                      : 'Recent items (read-only)'}
                  </span>
                </p>
                {items.length > 0 && (
                  <span className="text-[11px] tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                    {items.length} {locale === 'id' ? 'item ditampilkan' : 'items shown'}
                  </span>
                )}
              </div>

              {items.length > 0 ? (
                <ul className="mt-2.5 divide-y divide-[#ECEEF1] dark:divide-[#2A303B]">
                  {items.map((item) => {
                    const itemDate = formatIsoDate(item.updatedAt, locale);
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                              {item.title}
                            </p>
                            {item.badge && (
                              <span className="shrink-0 rounded-md bg-[#EEF2F7] px-1.5 py-0.5 text-[10px] font-medium text-[#444746] dark:bg-[#252B36] dark:text-[#C4C7C5]">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          {(item.subtitle || itemDate) && (
                            <p className="mt-0.5 truncate text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                              {item.subtitle}
                              {item.subtitle && itemDate ? ' · ' : ''}
                              {itemDate}
                            </p>
                          )}
                        </div>
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${locale === 'id' ? 'Buka' : 'Open'} ${item.title}`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#0B57D0] transition-colors hover:bg-[#E8F0FE] dark:text-[#8AB4F8] dark:hover:bg-[#1E3354]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                  {snapshot?.hasActivity
                    ? locale === 'id'
                      ? `Saat ini ${service.name} hanya membagikan ringkasan statistik ke dasbor ini. Untuk melihat dan mengelola daftar berkas atau konten lengkapnya, buka langsung ${service.name}.`
                      : `${service.name} currently shares aggregate summary stats with this dashboard. Open ${service.name} directly to browse and manage individual items.`
                    : locale === 'id'
                    ? `Belum ada item tersimpan di ${service.name} untuk akun Anda.`
                    : `No saved items in ${service.name} for your account yet.`}
                </p>
              )}
            </div>
          )}

          {/* Included Sub-apps & Related Subdomains */}
          {((service.liveChildren && service.liveChildren.length > 0) ||
            extraRelatedDomains.length > 0) && (
            <div className="rounded-2xl border border-[#E8EAED] p-3.5 dark:border-[#2A303B]">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F1F1F] dark:text-[#E8EAED]">
                <Globe className="h-3.5 w-3.5 text-[#5F6368] dark:text-[#9AA0A6]" />
                <span>
                  {locale === 'id'
                    ? 'Sub-aplikasi & alamat terkait'
                    : 'Included apps & related addresses'}
                </span>
              </p>

              {service.liveChildren && service.liveChildren.length > 0 && (
                <div className="mt-2 divide-y divide-[#ECEEF1] dark:divide-[#2A303B]">
                  {service.liveChildren.map((child) => (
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
              )}

              {extraRelatedDomains.length > 0 && (
                <div
                  className={`flex flex-wrap gap-1.5 ${
                    service.liveChildren && service.liveChildren.length > 0
                      ? 'mt-2.5 border-t border-[#ECEEF1] pt-2.5 dark:border-[#2A303B]'
                      : 'mt-2'
                  }`}
                >
                  {extraRelatedDomains.map((dom) => (
                    <a
                      key={dom}
                      href={`https://${dom}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E0E2E0] bg-[#F8FAFD] px-2.5 py-1 text-xs text-[#444746] transition-colors hover:border-[#0B57D0] hover:text-[#0B57D0] dark:border-[#343B48] dark:bg-[#14171D] dark:text-[#C4C7C5] dark:hover:border-[#8AB4F8] dark:hover:text-[#8AB4F8]"
                    >
                      <span>{dom}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <SecondaryButton onClick={onClose}>{t.close}</SecondaryButton>
            <a
              href={service.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#0842A0] dark:bg-[#8AB4F8] dark:text-[#0B1426] dark:hover:bg-[#A8C7FA]"
            >
              <span>
                {liveAvailable
                  ? locale === 'id'
                    ? `Buka ${service.name}`
                    : `Open ${service.name}`
                  : locale === 'id'
                  ? 'Lihat pratinjau layanan'
                  : 'Preview service'}
              </span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
