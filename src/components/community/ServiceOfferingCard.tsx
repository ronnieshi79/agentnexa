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
 * 市场 · 服务（Fiverr Pro / Contra 专业服务商橱窗卡片）
 * 2-column storefront card structure:
 * 1. Provider Studio Header (distinct emblem + provider type + rating)
 * 2. Service Title, Publisher-defined Category & Deliverable Scope
 * 3. Dedicated Price / Metric & Primary Booking Bar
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
  const { identity, metrics, providerType } = offering;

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

        {/* Service Headline + Publisher-Defined Category */}
        <div className="space-y-1.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <button
              type="button"
              onClick={onInspectPrimary}
              className="text-left text-[15px] font-bold text-slate-950 group-hover:text-blue-700 leading-snug line-clamp-1 cursor-pointer transition-colors"
            >
              {identity.name}
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
            {offering.summary}
          </p>
        </div>

        {/* Custom Category & Capabilities Metadata (plain text, zero pill clutter) */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5">
          <span className="truncate">
            <span className="font-semibold text-slate-800">{offering.primaryCategoryLabel}</span>
            {offering.serviceTags.length > 0 && (
              <>
                <span className="mx-1.5 text-slate-300">·</span>
                <span>{offering.serviceTags.slice(0, 3).join(' / ')}</span>
              </>
            )}
          </span>
          {offering.availabilityLabel && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium shrink-0">
              <Sparkles className="w-3 h-3" />
              <span>{offering.availabilityLabel}</span>
            </span>
          )}
        </div>
      </div>

      {/* Storefront Commercial Bar: Pricing / Scale + Direct CTA */}
      <div className="px-4 py-2.5 bg-slate-50/75 border-y border-slate-100 flex items-center justify-between gap-3">
        <div className="min-w-0">
          {metrics.displayStyle === 'headline' && metrics.headline ? (
            <>
              <div className="font-mono tabular-nums text-[15px] font-bold text-slate-950 leading-tight truncate">
                {metrics.headline}
              </div>
              <div className="font-mono tabular-nums text-[10.5px] text-slate-500 truncate mt-0.5">
                {metrics.caption}
              </div>
            </>
          ) : (
            <>
              <div className="font-mono tabular-nums text-[13px] font-bold text-slate-900 leading-tight truncate">
                {offering.detailNote || metrics.caption}
              </div>
              <div className="font-mono tabular-nums text-[10.5px] text-slate-500 truncate mt-0.5">
                {metrics.caption}
              </div>
            </>
          )}
        </div>

        <div className="shrink-0">{primaryAction}</div>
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
