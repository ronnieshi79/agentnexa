import type { ReactNode } from 'react';
import { CheckCircle2, KeyRound, Lock } from 'lucide-react';
import type { CrowdfundOffering, RecruitOffering } from '../../services/marketCatalog';
import { MarketCardSocialFooter } from './MarketCardFooter';

export interface RecruitOfferingCardProps {
  offering: RecruitOffering;
  onInspectPrimary: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onSubmitComment: (content: string, rating?: number) => void;
  onJumpToPost?: (postId: string) => void;
  primaryAction: ReactNode;
}

/**
 * Unified minimalist card for 市场 · 招募 across 项目 / 产品 / 社区.
 */
export function RecruitOfferingCard({
  offering,
  onInspectPrimary,
  onToggleLike,
  onToggleBookmark,
  onSubmitComment,
  onJumpToPost,
  primaryAction,
}: RecruitOfferingCardProps) {
  return (
    <article className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
            <span className={`font-semibold ${offering.sourceBadgeClassName}`}>
              {offering.sourceBadgeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{offering.modeLabel}</span>
            {offering.hasSite && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-blue-700">Site</span>
              </>
            )}
            {offering.visibility === 'community_only' && offering.sourceZoneName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>仅「{offering.sourceZoneName}」可见</span>
                </span>
              </>
            )}
            {offering.visibility === 'public_preview_members_only' && offering.sourceZoneName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-indigo-700">
                  <KeyRound className="w-3 h-3 shrink-0" />
                  <span>仅「{offering.sourceZoneName}」成员可申请</span>
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onInspectPrimary}
            className="text-left text-[15px] font-bold text-slate-950 hover:text-blue-700 leading-snug truncate cursor-pointer transition-colors block max-w-full"
          >
            {offering.title}
          </button>

          <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 truncate">
            <span className="font-medium text-slate-700 shrink-0">{offering.sponsorName}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="truncate">{offering.sponsorIdentity}</span>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono tabular-nums text-[14px] font-bold text-slate-950 leading-tight">
            {offering.highlightMetric}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{offering.highlightCaption}</div>
        </div>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{offering.summary}</p>

      <div className="space-y-1 pt-1.5 border-t border-slate-100 text-[11.5px]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 truncate text-slate-600">
            <span className="font-semibold text-slate-800 mr-1.5">招募对象</span>
            <span>{offering.targetAudiences.join(' · ')}</span>
            {offering.roleNotes.length > 0 && (
              <span className="text-slate-400 ml-1.5">
                （{offering.roleNotes.slice(0, 3).join(' / ')}）
              </span>
            )}
          </div>
        </div>
        {offering.detailNote && (
          <p className="text-[11px] text-slate-500 truncate">{offering.detailNote}</p>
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

export interface CrowdfundOfferingCardProps {
  offering: CrowdfundOffering;
  onInspectPrimary: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onSubmitComment: (content: string, rating?: number) => void;
  onJumpToPost?: (postId: string) => void;
  topRightSlot?: ReactNode;
  primaryAction: ReactNode;
}

/**
 * Unified minimalist card for 市场 · 众筹 across 产品 (早鸟/内测) and 活动 (达标成团生效).
 */
export function CrowdfundOfferingCard({
  offering,
  onInspectPrimary,
  onToggleLike,
  onToggleBookmark,
  onSubmitComment,
  onJumpToPost,
  topRightSlot,
  primaryAction,
}: CrowdfundOfferingCardProps) {
  return (
    <article className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
            <span className={`font-semibold ${offering.sourceBadgeClassName}`}>
              {offering.sourceBadgeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{offering.modeLabel}</span>
            {offering.hasSite && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-blue-700">Site</span>
              </>
            )}
            {offering.visibility === 'community_only' && offering.sourceZoneName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>仅「{offering.sourceZoneName}」可见</span>
                </span>
              </>
            )}
            {offering.visibility === 'public_preview_members_only' && offering.sourceZoneName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-indigo-700">
                  <KeyRound className="w-3 h-3 shrink-0" />
                  <span>仅「{offering.sourceZoneName}」成员可参与</span>
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onInspectPrimary}
            className="text-left text-[15px] font-bold text-slate-950 hover:text-blue-700 leading-snug truncate cursor-pointer transition-colors block max-w-full"
          >
            {offering.title}
          </button>

          <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 truncate">
            <span className="font-medium text-slate-700 shrink-0">{offering.sponsorName}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="truncate">{offering.sponsorIdentity}</span>
          </div>
        </div>

        {topRightSlot ? (
          topRightSlot
        ) : (
          <div className="text-right shrink-0">
            <div
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                offering.isActivated ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {offering.isActivated && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{offering.statusLabel}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
              {offering.rightMeta}
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{offering.summary}</p>

      {/* Progress & Threshold Activation Strip */}
      <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-mono tabular-nums text-slate-700">
            <strong className="text-slate-950">
              {offering.sourceType === 'event' ? '已报名' : '已支持'} {offering.currentCount}
            </strong>{' '}
            / 目标 {offering.targetCount} {offering.progressUnit} ·{' '}
            <span
              className={`font-semibold ${
                offering.isActivated ? 'text-emerald-700' : 'text-slate-800'
              }`}
            >
              {offering.progressPct}%
            </span>
          </span>
          <span className="text-slate-400 shrink-0">
            {offering.sourceType === 'event'
              ? offering.isActivated
                ? '已达门槛 · 活动生效'
                : `满 ${offering.targetCount} 人生效`
              : offering.rightMeta}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              offering.isActivated ? 'bg-emerald-600' : 'bg-slate-900'
            }`}
            style={{ width: `${offering.progressPct}%` }}
          />
        </div>
        {offering.ruleNote && (
          <p className="text-[11px] text-slate-500 truncate">{offering.ruleNote}</p>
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
