import { useState, type ReactNode } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  KeyRound,
  Link2,
  Lock,
  MapPin,
  Ticket,
  Users,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityEventFormat,
  CommunityPost,
  ContentVisibility,
} from '../../types/agentnexus';
import type {
  CrowdfundOffering,
  OfferOffering,
  RecruitOffering,
} from '../../services/marketCatalog';
import type { AiServiceEvaluation } from '../../utils/marketEvaluation';
import {
  parseEventDateStub,
  resolveCrowdfundCover,
  resolveEventCover,
} from '../../utils/marketVisualCovers';
import { MarketCardSocialFooter, type PublisherMeta } from './MarketCardFooter';

const EVENT_FORMAT_LABELS: Record<CommunityEventFormat, string> = {
  online_live: '线上直播',
  offline_meetup: '线下交流',
  workshop_training: '实战工作坊',
};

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
 * 市场 · 招募（Wellfound / Linear Jobs / Boss直聘 岗位与赏金列表卡片）
 * Structured horizontal split row for fast left-to-right scanning:
 * Left: Source & opportunity headline, target audiences, role scope, sponsor
 * Right: Dedicated tabular compensation/budget column + primary CTA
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
    <article className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden hover:border-slate-300 hover:shadow-[0_6px_20px_-10px_rgba(15,23,42,0.1)] transition-all duration-200">
      <div className="p-4 flex flex-col sm:flex-row sm:items-stretch gap-4">
        {/* Left Main Opportunity Column */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
            <span className={`font-semibold ${offering.sourceBadgeClassName}`}>
              {offering.sourceBadgeLabel}招募
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>{offering.modeLabel}</span>
            {offering.hasSite && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-0.5 font-medium text-blue-700">
                  <Globe className="w-3 h-3" />
                  <span>Site</span>
                </span>
              </>
            )}
            {offering.visibility === 'community_only' && offering.sourceZoneName && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>仅「{offering.sourceZoneName}」可见</span>
                </span>
              </>
            )}
            {offering.visibility === 'public_preview_members_only' && offering.sourceZoneName && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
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
            className="text-left text-[15.5px] font-bold text-slate-950 group-hover:text-blue-700 leading-snug cursor-pointer transition-colors block max-w-full truncate"
          >
            {offering.title}
          </button>

          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{offering.summary}</p>

          {/* Structured Role Requirements & Sponsor Meta */}
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold text-slate-800 shrink-0">
                {offering.targetAudiences.join(' · ')}
              </span>
              {offering.roleNotes.length > 0 && (
                <span className="text-slate-400 truncate">
                  / {offering.roleNotes.slice(0, 3).join(' · ')}
                </span>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
            <span className="font-medium text-slate-700">{offering.sponsorName}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="truncate">{offering.sponsorIdentity}</span>
            {offering.detailNote && (
              <>
                <span aria-hidden="true" className="text-slate-300 hidden md:inline">
                  ·
                </span>
                <span className="truncate hidden md:inline text-slate-400">
                  {offering.detailNote}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Compensation / Budget & Action Column */}
        <div className="sm:w-52 shrink-0 sm:border-l sm:border-slate-100 sm:pl-4 flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100">
          <div className="sm:text-right">
            <div className="font-mono tabular-nums text-[18px] font-extrabold text-slate-950 tracking-tight leading-tight">
              {offering.highlightMetric}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
              {offering.highlightCaption}
            </div>
          </div>
          <div className="shrink-0">{primaryAction}</div>
        </div>
      </div>

      {/* Compact Verification & Social Strip */}
      <div className="px-4 py-2.5 bg-slate-50/50 border-t border-slate-100">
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
 * 市场 · 产品（虚拟产品 / AI 产品货架卡片：支持早鸟众筹、现货购买、开源免费）
 * 2-column visual storefront card:
 * 1. 16:9 editorial studio visual cover + shelf mode & category badge + upvote slot + price corner tag
 * 2. Product headline, creator & pitch
 * 3. Either Kickstarter-style early-bird crowdfunding progress bar OR clean direct-buy pricing & highlights band
 * 4. Compact footer with direct Back / Buy / Free Get CTA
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
  const coverSrc = resolveCrowdfundCover(
    'product',
    offering.source.entity.category,
    offering.id,
  );

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white overflow-hidden hover:border-slate-300 hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.14)] transition-all duration-200">
      <div>
        {/* 16:9 Editorial Visual Cover */}
        <div
          onClick={onInspectPrimary}
          className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 cursor-pointer"
        >
          <img
            src={coverSrc}
            alt={offering.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent" />

          {/* Top-Left Shelf Mode & Category Indicator */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[11px] font-semibold text-white/95 bg-slate-950/55 backdrop-blur-sm px-2.5 py-1 rounded-md">
            <span>{offering.sourceBadgeLabel}</span>
            <span className="text-white/40" aria-hidden="true">
              ·
            </span>
            <span>{offering.categoryLabel}</span>
          </div>

          {/* Top-Right Upvote Slot or Status */}
          <div
            className="absolute top-3 right-3"
            onClick={(e) => e.stopPropagation()}
          >
            {topRightSlot ? (
              topRightSlot
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold backdrop-blur-sm ${
                  offering.isActivated
                    ? 'bg-emerald-600/90 text-white'
                    : 'bg-slate-950/60 text-amber-200'
                }`}
              >
                {offering.isActivated && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                <span>{offering.statusLabel}</span>
              </span>
            )}
          </div>

          {/* Bottom-Left Creator & Site + Bottom-Right Price Tag */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] text-white/90">
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate font-medium">
                {offering.sponsorName} · {offering.sponsorIdentity}
              </span>
              {offering.hasSite && (
                <span className="inline-flex items-center gap-0.5 shrink-0 font-semibold text-white/95">
                  <Globe className="w-3 h-3" />
                  <span>Site</span>
                </span>
              )}
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-xs font-mono tabular-nums text-[11.5px] font-extrabold text-slate-950 shadow-xs">
              {offering.priceLabel}
            </span>
          </div>
        </div>

        {/* Product Body */}
        <div className="p-4 pb-3 space-y-3">
          <div className="space-y-1">
            {(offering.visibility === 'community_only' ||
              offering.visibility === 'public_preview_members_only') &&
              offering.sourceZoneName && (
                <div className="text-[11px] font-semibold flex items-center gap-1 text-amber-700">
                  {offering.visibility === 'community_only' ? (
                    <>
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>仅「{offering.sourceZoneName}」可见</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-3 h-3 shrink-0 text-indigo-700" />
                      <span className="text-indigo-700">
                        仅「{offering.sourceZoneName}」成员可购 / 参与
                      </span>
                    </>
                  )}
                </div>
              )}

            <button
              type="button"
              onClick={onInspectPrimary}
              className="text-left text-[15.5px] font-bold text-slate-950 group-hover:text-blue-700 leading-snug line-clamp-1 cursor-pointer transition-colors block w-full"
            >
              {offering.title}
            </button>
            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
              {offering.summary}
            </p>
          </div>

          {offering.hasCrowdfunding ? (
            /* Kickstarter-Style Early-Bird Crowdfunding Progress Strip */
            <div className="space-y-2 pt-1">
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    offering.isActivated ? 'bg-emerald-600' : 'bg-slate-900'
                  }`}
                  style={{ width: `${Math.min(100, offering.progressPct)}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-0.5">
                <div>
                  <div
                    className={`font-mono tabular-nums text-[14px] font-extrabold leading-tight ${
                      offering.isActivated ? 'text-emerald-700' : 'text-slate-950'
                    }`}
                  >
                    {offering.progressPct}%
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5">众筹进度</div>
                </div>
                <div>
                  <div className="font-mono tabular-nums text-[14px] font-bold text-slate-900 leading-tight">
                    {offering.currentCount}
                    <span className="text-slate-400 font-normal text-xs">
                      /{offering.targetCount}
                      {offering.progressUnit}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5">早鸟支持席位</div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] font-semibold text-slate-800 leading-tight truncate">
                    {offering.rightMeta}
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                    {offering.secondaryPriceLabel || '早鸟回报'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Digital Product / AI Product Direct-Purchase & Open-Source Storefront Strip */
            <div className="pt-1.5 border-t border-slate-100 space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono tabular-nums text-[15px] font-extrabold text-slate-950 leading-tight truncate">
                    {offering.priceLabel}
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                    {offering.secondaryPriceLabel || offering.modeLabel}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11.5px] font-semibold text-emerald-700 leading-tight">
                    {offering.statusLabel}
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 truncate max-w-[160px]">
                    {offering.rightMeta}
                  </div>
                </div>
              </div>

              {offering.highlights.length > 0 && (
                <div className="text-[11px] text-slate-500 truncate">
                  {offering.highlights.slice(0, 3).join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer with Direct Action */}
      <div className="px-4 py-2.5 bg-slate-50/50 border-t border-slate-100">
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
          primaryAction={primaryAction}
        />
      </div>
    </article>
  );
}

export interface EventOfferingCardProps {
  event: CommunityEvent;
  aiEval: AiServiceEvaluation;
  publisher: PublisherMeta;
  sourceZoneName?: string;
  visibility: ContentVisibility;
  linkedPost?: CommunityPost;
  onInspectHost: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onSubmitComment: (content: string, rating?: number) => void;
  onJumpToPost?: (postId: string) => void;
  visibilityUpgradeAction?: ReactNode;
  primaryAction: ReactNode;
}

/**
 * 市场 · 活动（Luma / Eventbrite 日历撕页 + 视觉封面的活动排期卡片）
 * 3-zone horizontal calendar card:
 * Left: Crisp architectural Date-Stub block (month/weekday + large day + time)
 * Center: Format, venue, event headline, host, agenda & headcount bar
 * Right: Clean 16:10 studio visual cover thumbnail with ticket price corner label
 */
export function EventOfferingCard({
  event,
  aiEval,
  publisher,
  sourceZoneName,
  visibility,
  linkedPost,
  onInspectHost,
  onToggleLike,
  onToggleBookmark,
  onSubmitComment,
  onJumpToPost,
  visibilityUpgradeAction,
  primaryAction,
}: EventOfferingCardProps) {
  const dateStub = parseEventDateStub(event.startTimeLabel);
  const coverSrc = resolveEventCover(event.format);
  const fillPct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100));
  const hasGroupThreshold = Boolean(event.crowdfundThreshold && event.crowdfundThreshold >= 2);
  const groupThreshold = event.crowdfundThreshold || 0;
  const isGroupActivated = hasGroupThreshold && event.registeredCount >= groupThreshold;
  const groupPct = hasGroupThreshold
    ? Math.min(100, Math.round((event.registeredCount / Math.max(1, groupThreshold)) * 100))
    : 0;
  const groupRemaining = hasGroupThreshold ? Math.max(0, groupThreshold - event.registeredCount) : 0;

  return (
    <article className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden hover:border-slate-300 hover:shadow-[0_6px_20px_-10px_rgba(15,23,42,0.1)] transition-all duration-200">
      <div className="p-4 flex flex-col md:flex-row md:items-start gap-4">
        {/* Zone 1: Luma-style Left Calendar Date-Stub */}
        <div className="flex md:flex-col items-center md:w-[76px] shrink-0 rounded-xl border border-slate-200/90 bg-slate-50/70 overflow-hidden">
          <div className="md:w-full bg-slate-900 text-white text-[10.5px] font-semibold tracking-wider px-2.5 md:px-0 py-1.5 md:py-1 text-center shrink-0">
            {dateStub.topLabel}
          </div>
          <div className="flex md:flex-col items-baseline md:items-center gap-2 md:gap-0.5 px-3 md:px-1 py-1.5 md:py-2">
            <span className="font-mono tabular-nums text-[17px] font-extrabold text-slate-950 leading-none">
              {dateStub.mainDay}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500">
              {dateStub.timeText}
            </span>
          </div>
        </div>

        {/* Zone 2: Center Event Info & Agenda */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-900">
              {EVENT_FORMAT_LABELS[event.format]}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{event.location}</span>
            </span>
            {event.crowdfundThreshold && event.crowdfundThreshold >= 2 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span
                  className={`font-semibold ${
                    event.registeredCount >= event.crowdfundThreshold
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {event.registeredCount >= event.crowdfundThreshold
                    ? `满 ${event.crowdfundThreshold} 人已成团`
                    : `满 ${event.crowdfundThreshold} 人生效`}
                </span>
              </>
            )}
            {visibility === 'community_only' && sourceZoneName && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>仅「{sourceZoneName}」可见</span>
                </span>
              </>
            )}
            {visibility === 'public_preview_members_only' && sourceZoneName && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-indigo-700">
                  <KeyRound className="w-3 h-3 shrink-0" />
                  <span>仅「{sourceZoneName}」成员可报</span>
                </span>
              </>
            )}
          </div>

          <h3 className="text-[15.5px] font-bold text-slate-950 leading-snug">
            {event.title}
          </h3>

          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{event.summary}</p>

          {event.agenda.length > 0 && (
            <div className="text-[11px] text-slate-500 truncate">
              <span className="font-semibold text-slate-700 mr-1.5">议程</span>
              {event.agenda.slice(0, 3).join(' · ')}
            </div>
          )}

          {/* 成团生效进度条（达到门槛人数活动正式生效） */}
          {hasGroupThreshold && (
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/75 px-3 py-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <span>成团活动</span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 font-medium">
                    已参团 {event.registeredCount} / {groupThreshold} 人
                  </span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold font-mono tabular-nums ${
                    isGroupActivated ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {isGroupActivated ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>已成团生效（{groupPct}%）</span>
                    </>
                  ) : (
                    <span>还差 {groupRemaining} 人成团生效</span>
                  )}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    isGroupActivated ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  style={{ width: `${groupPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Host + Live Attendance Capacity */}
          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={onInspectHost}
                className="inline-flex items-center gap-1.5 min-w-0 text-left group/host cursor-pointer"
              >
                <span
                  className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                  style={{ backgroundColor: publisher.avatarAccent }}
                >
                  {publisher.avatarCode.slice(0, 2)}
                </span>
                <span className="font-medium text-slate-700 group-hover/host:text-blue-700 group-hover/host:underline truncate">
                  {publisher.name}
                </span>
              </button>
              {sourceZoneName && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="truncate">{sourceZoneName}</span>
                </>
              )}
              {visibilityUpgradeAction && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  {visibilityUpgradeAction}
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-600">
                <Users className="w-3 h-3 text-slate-400" />
                <span>
                  {event.registeredCount}/{event.capacity}
                </span>
              </span>
              <span className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden inline-block">
                <span
                  className="block h-full rounded-full bg-slate-800"
                  style={{ width: `${fillPct}%` }}
                />
              </span>
            </div>
          </div>
        </div>

        {/* Zone 3: Right Studio Event Thumbnail + Ticket Price Corner Badge */}
        <div className="relative w-full md:w-44 aspect-[16/9] md:aspect-[16/10] shrink-0 rounded-xl overflow-hidden bg-slate-100">
          <img
            src={coverSrc}
            alt={event.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
          <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-xs font-mono tabular-nums text-xs font-extrabold text-slate-950 shadow-xs">
            {event.isFree ? '免费' : `¥${event.priceCny}`}
          </div>
        </div>
      </div>

      {/* Compact Footer Strip + Register Action */}
      <div className="px-4 py-2.5 bg-slate-50/50 border-t border-slate-100">
        <MarketCardSocialFooter
          compact
          aiEval={aiEval}
          linkedPost={linkedPost}
          onToggleLike={onToggleLike}
          onToggleBookmark={onToggleBookmark}
          onSubmitComment={onSubmitComment}
          onJumpToPost={onJumpToPost}
          primaryAction={primaryAction}
        />
      </div>
    </article>
  );
}

export interface OfferOfferingCardProps {
  offering: OfferOffering;
  onInspectBacking: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onSubmitComment: (content: string, rating?: number) => void;
  onJumpToPost?: (postId: string) => void;
  primaryAction: ReactNode;
}

/**
 * 市场 · 优惠（AppSumo / 美团 / 京东 分栏虚线撕口卡券样式）
 * Authentic split perforated voucher geometry:
 * Left stub: Bold tabular benefit figure + kind label + semicircle ticket notches
 * Right body: Mandatory verified backing entity link, offer headline, quota bar & copyable code
 */
export function OfferOfferingCard({
  offering,
  onInspectBacking,
  onToggleLike,
  onToggleBookmark,
  onSubmitComment,
  onJumpToPost,
  primaryAction,
}: OfferOfferingCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(offering.couponCode).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const remainingPct = Math.max(
    0,
    Math.min(100, Math.round((offering.remainingQuota / Math.max(1, offering.totalQuota)) * 100)),
  );

  // Domain-subtle tint per offer kind (restrained editorial tones, never neon)
  const stubStyle =
    offering.offerKind === 'token_credit'
      ? 'bg-indigo-50/75 border-indigo-200/90 text-indigo-950'
      : offering.offerKind === 'deduction'
        ? 'bg-emerald-50/70 border-emerald-200/90 text-emerald-950'
        : 'bg-amber-50/80 border-amber-200/90 text-amber-950';

  const stubKindAccent =
    offering.offerKind === 'token_credit'
      ? 'text-indigo-700'
      : offering.offerKind === 'deduction'
        ? 'text-emerald-700'
        : 'text-amber-700';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white overflow-hidden hover:border-slate-300 hover:shadow-[0_6px_20px_-10px_rgba(15,23,42,0.12)] transition-all duration-200">
      {/* Split Perforated Coupon Body */}
      <div className="flex items-stretch relative flex-1">
        {/* Left Benefit Stub */}
        <div
          className={`relative w-[122px] sm:w-[136px] shrink-0 border-r border-dashed px-3 py-4 flex flex-col items-center justify-center text-center ${stubStyle}`}
        >
          {/* Classic Top & Bottom Semicircle Perforation Cutouts */}
          <span
            aria-hidden="true"
            className="absolute -top-2 -right-[7px] w-3.5 h-3.5 rounded-full bg-slate-50 border border-slate-200/90"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-2 -right-[7px] w-3.5 h-3.5 rounded-full bg-slate-50 border border-slate-200/90"
          />

          <div
            className={`inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-wide ${stubKindAccent}`}
          >
            <Ticket className="w-3 h-3 shrink-0" />
            <span>{offering.offerKindLabel}</span>
          </div>

          <div className="font-mono tabular-nums text-[19px] sm:text-[21px] font-black tracking-tight leading-tight my-1.5 break-words max-w-full">
            {offering.benefitValue}
          </div>

          <div className="text-[10.5px] text-slate-500 line-clamp-2 leading-snug">
            {offering.conditionLabel}
          </div>
        </div>

        {/* Right Voucher Details */}
        <div className="min-w-0 flex-1 p-3.5 flex flex-col justify-between gap-2.5">
          <div className="space-y-1.5">
            {/* Mandatory Verified Backing Entity Anchor */}
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
              <button
                type="button"
                onClick={onInspectBacking}
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline min-w-0 cursor-pointer"
              >
                <Link2 className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {offering.backingTypeLabel}：{offering.backingEntityName}
                </span>
              </button>
              {offering.visibility === 'community_only' && offering.sourceZoneName && (
                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 shrink-0">
                  <Lock className="w-3 h-3" />
                  <span>私域</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onInspectBacking}
              className="text-left text-[14.5px] font-bold text-slate-950 group-hover:text-blue-700 leading-snug line-clamp-1 cursor-pointer transition-colors block w-full"
            >
              {offering.title}
            </button>

            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
              {offering.summary}
            </p>
          </div>

          {/* Quota Progress + Expiry or Claimed Code Strip */}
          <div className="space-y-1.5">
            {offering.claimedByMe ? (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 px-2.5 py-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <code className="font-mono text-xs font-bold tracking-wide text-slate-950 truncate">
                    {offering.couponCode}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950 cursor-pointer shrink-0 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>复制</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-500">
                  <span className="font-mono tabular-nums">
                    {offering.isSoldOut
                      ? '已领完'
                      : `剩余 ${offering.remainingQuota}/${offering.totalQuota} 份`}
                  </span>
                  <span className="truncate text-slate-400">{offering.expiresAtLabel}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      offering.isSoldOut ? 'bg-slate-300' : 'bg-slate-800'
                    }`}
                    style={{ width: `${remainingPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Voucher Action & Compact Social Strip */}
      <div className="px-3.5 py-2.5 bg-slate-50/50 border-t border-slate-100">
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
          primaryAction={primaryAction}
        />
      </div>
    </article>
  );
}
