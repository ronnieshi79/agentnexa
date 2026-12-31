import type { ReactNode } from 'react';
import type { ServiceOffering } from '../../types/serviceOffering';
import { MarketCardSocialFooter, StarRatingRow } from './MarketCardFooter';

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
 * Unified, minimalist card component for ANY ServiceOffering
 * (Agent / 专家 / 社区 / future service types).
 * Every card presents the exact same hierarchy:
 * 1. Service Title + Service Type + Service Category (+ Site)
 * 2. Provider Name · Provider Identity
 * 3. Service Description
 * 4. Service Tags (+ optional availability / detail note)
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
  const { identity, metrics } = offering;

  return (
    <article className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {identity.avatarText && (
            <span
              className={`shrink-0 inline-flex items-center justify-center text-xs font-bold text-white ${
                identity.avatarShape === 'circle' ? 'w-10 h-10 rounded-full' : 'w-9 h-9 rounded-lg'
              }`}
              style={{ backgroundColor: identity.avatarAccent || '#0f172a' }}
            >
              {identity.avatarText}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
              <button
                type="button"
                onClick={onInspectPrimary}
                className="text-left text-[15px] font-bold text-slate-950 hover:text-blue-700 hover:underline truncate leading-snug cursor-pointer"
              >
                {identity.name}
              </button>
              <span className={`text-[11px] font-semibold shrink-0 ${identity.typeBadgeClassName}`}>
                {identity.typeBadgeLabel}
              </span>
              <span className="text-[11px] font-medium text-slate-700 shrink-0">
                · {offering.primaryCategoryLabel}
              </span>
              {offering.hasSite && (
                <span className="text-[11px] font-medium text-blue-700 shrink-0">· Site</span>
              )}
            </div>

            <div className="text-[11.5px] text-slate-500 truncate mt-0.5">
              <span className="text-slate-700 font-medium">{identity.providerName}</span>
              {identity.providerIdentity && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{identity.providerIdentity}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          {metrics.displayStyle === 'rating' ? (
            <div className="flex items-center justify-end gap-1">
              <StarRatingRow stars={offering.aiEval.stars} size="sm" />
              <span className="font-mono tabular-nums text-xs font-bold text-slate-900">
                {offering.aiEval.stars.toFixed(1)}
              </span>
            </div>
          ) : (
            <div className="font-mono tabular-nums text-sm font-bold text-slate-950 leading-tight">
              {metrics.headline}
            </div>
          )}
          <div className="font-mono tabular-nums text-[11px] text-slate-400 mt-0.5">
            {metrics.caption}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{offering.summary}</p>

      <div className="pt-1 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="truncate">
            <span className="font-semibold text-slate-700 mr-1.5">服务标签</span>
            {offering.serviceTags.join(' · ')}
          </span>
          {offering.availabilityLabel && (
            <span className="text-slate-600 shrink-0">{offering.availabilityLabel}</span>
          )}
        </div>
        {offering.detailNote && (
          <div className="text-[11px] text-slate-500 truncate">{offering.detailNote}</div>
        )}
      </div>

      <MarketCardSocialFooter
        aiEval={offering.aiEval}
        seedReviews={offering.seedReviews}
        showUserReviewHighlight
        linkedPost={offering.linkedPost}
        onToggleLike={onToggleLike}
        onToggleBookmark={onToggleBookmark}
        onSubmitComment={onSubmitComment}
        onJumpToPost={onJumpToPost}
        primaryAction={primaryAction}
      />
    </article>
  );
}
