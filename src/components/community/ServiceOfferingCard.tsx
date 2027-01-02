import type { ReactNode } from 'react';
import { Bot, Building2, Globe, Sparkles, Star, UserCheck } from 'lucide-react';
import type { ServiceOffering } from '../../types/serviceOffering';
import { MarketCardSocialFooter } from './MarketCardFooter';

interface ServiceOfferingCardProps {
  offering: ServiceOffering;
  onInspectPrimary: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onSubmitComment: (content: string, rating?: number) => void;
  onJumpToPost?: (postId: string) => void;
  primaryAction: ReactNode;
}

/**
 * 市场 · 服务（专业服务商橱窗卡片）
 * Emphasizes:
 * 1. Explicit Service Category (服务类目) & Provider Identity
 * 2. Transparent Weekly / Monthly Hiring Quotes (Agent / FDE) or Workstation / Living Space Quotes (Community)
 * 3. Direct Provider Consultation & Booking Entry
 * 4. Compact Social & Collapsible AI Verification Strip
 */
export function ServiceOfferingCard({
  offering,
  onInspectPrimary,
  onToggleLike,
  onToggleBookmark,
  onSubmitComment,
  onJumpToPost,
  primaryAction,
}: ServiceOfferingCardProps) {
  const { identity, metrics, pricing, providerType } = offering;

  const ProviderIcon =
    providerType === 'agent' ? Bot : providerType === 'community' ? Building2 : UserCheck;

  const topAccentClass =
    providerType === 'agent'
      ? 'from-indigo-50/70 via-white to-white'
      : providerType === 'community'
        ? 'from-blue-50/70 via-white to-white'
        : 'from-emerald-50/60 via-white to-white';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white overflow-hidden hover:border-slate-300 hover:shadow-[0_6px_20px_-10px_rgba(15,23,42,0.12)] transition-all duration-200">
      {/* Studio Provider Header Band */}
      <div className={`bg-gradient-to-b ${topAccentClass} p-4 pb-3 space-y-3`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {identity.avatarText && (
              <span
                className={`shrink-0 inline-flex items-center justify-center text-xs font-bold text-white shadow-xs ${
                  identity.avatarShape === 'circle'
                    ? 'w-10 h-10 rounded-full'
                    : 'w-10 h-10 rounded-xl'
                }`}
                style={{ backgroundColor: identity.avatarAccent || '#0f172a' }}
              >
                {identity.avatarText}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[12px] min-w-0">
                <span className="font-semibold text-slate-900 truncate">
                  {identity.providerName}
                </span>
                <span className="text-slate-300 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${identity.typeBadgeClassName}`}
                >
                  <ProviderIcon className="w-3 h-3 shrink-0" />
                  <span>{identity.typeBadgeLabel}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate mt-0.5">
                <span className="truncate">{identity.providerIdentity}</span>
                {offering.hasSite && (
                  <>
                    <span className="text-slate-300 shrink-0" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={onInspectPrimary}
                      className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:underline shrink-0 cursor-pointer"
                    >
                      <Globe className="w-3 h-3" />
                      <span>Site</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span className="font-mono tabular-nums text-xs font-bold text-slate-900">
              {offering.aiEval.stars.toFixed(1)}
            </span>
          </div>
        </div>

        {/* Explicit Service Category + Headline + Scope */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0 truncate">
              <span className="text-slate-400">服务类目</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-slate-900">{offering.primaryCategoryLabel}</span>
            </div>
            {offering.availabilityLabel && (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium shrink-0 whitespace-nowrap">
                <Sparkles className="w-3 h-3" />
                <span>{offering.availabilityLabel}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onInspectPrimary}
            className="block text-left text-[15px] font-bold text-slate-950 group-hover:text-blue-700 leading-snug line-clamp-1 cursor-pointer transition-colors"
          >
            {identity.name}
          </button>

          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
            {offering.summary}
          </p>
        </div>

        {/* Capability Tags (plain unboxed text with typographic separators) */}
        {offering.serviceTags.length > 0 && (
          <div className="text-[11px] text-slate-500 truncate pt-0.5">
            <span>{offering.serviceTags.slice(0, 4).join(' / ')}</span>
          </div>
        )}
      </div>

      {/* Storefront Commercial Band: Structured Weekly/Monthly Quotes + Provider Consult / Booking CTA */}
      <div className="px-4 py-3 bg-slate-50/75 border-y border-slate-100 space-y-2.5">
        {providerType === 'community' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
              <span className="font-medium text-slate-500">{pricing.billingModelLabel}</span>
              <span className="font-mono tabular-nums truncate">{metrics.caption}</span>
            </div>
            <div className="divide-y divide-slate-200/60">
              {pricing.rows.map((row) => (
                <div
                  key={row.label}
                  className="py-1 first:pt-0 last:pb-0 flex items-baseline justify-between gap-2 text-xs"
                >
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <span className="font-semibold text-slate-800 whitespace-nowrap shrink-0">
                      {row.label}
                    </span>
                    {row.note && (
                      <span className="text-[11px] text-slate-400 truncate">{row.note}</span>
                    )}
                  </div>
                  <div className="font-mono tabular-nums text-right whitespace-nowrap shrink-0">
                    {row.monthly && (
                      <span className="font-bold text-slate-950">{row.monthly}</span>
                    )}
                    {row.weekly && (
                      <>
                        {row.monthly && (
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-slate-600">{row.weekly}</span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
              <span className="font-medium text-slate-500">{pricing.billingModelLabel}</span>
              <span className="font-mono tabular-nums truncate">{metrics.caption}</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="font-mono tabular-nums text-[15px] font-bold text-slate-950 leading-tight">
                {pricing.primaryRate}
              </span>
              {pricing.secondaryRate && (
                <span className="font-mono tabular-nums text-[11.5px] font-medium text-slate-600">
                  {pricing.secondaryRate}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-1.5 pt-0.5">{primaryAction}</div>
      </div>

      {/* Compact Verification & Social Strip */}
      <div className="px-4 py-2.5">
        <MarketCardSocialFooter
          compact
          aiEval={offering.aiEval}
          seedReviews={offering.seedReviews}
          showUserReviewHighlight
          linkedPost={offering.linkedPost}
          onToggleLike={onToggleLike}
          onToggleBookmark={onToggleBookmark}
          onSubmitComment={onSubmitComment}
          onJumpToPost={onJumpToPost}
        />
      </div>
    </article>
  );
}
