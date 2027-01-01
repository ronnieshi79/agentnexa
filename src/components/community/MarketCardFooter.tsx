import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageSquare,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { CommunityPost } from '../../types/agentnexus';
import type { AiServiceEvaluation, ServiceUserReview } from '../../utils/marketEvaluation';
import { computeUserRatingSummary } from '../../utils/marketEvaluation';

export interface PublisherMeta {
  name: string;
  role: string;
  handle?: string;
  avatarCode: string;
  avatarAccent: string;
  timestamp: string;
  expertId?: string;
  zoneId?: string;
  creatorTags?: string[];
}

interface MarketCardSocialBlockProps {
  publisher: PublisherMeta;
  aiEval: AiServiceEvaluation;
  seedReviews?: ServiceUserReview[];
  linkedPost?: CommunityPost;
  onInspectPublisher: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onSubmitComment: (content: string, rating?: number) => void;
  onJumpToPost?: (postId: string) => void;
  primaryAction?: ReactNode;
  showUserReviewHighlight?: boolean;
  /** Compact mode renders AI evaluation as a slim 1-line collapsible indicator so domain visuals lead */
  compact?: boolean;
}

export function StarRatingRow({
  stars,
  size = 'xs',
}: {
  stars: number;
  size?: 'xs' | 'sm';
}) {
  const fullCount = Math.floor(stars);
  const hasHalf = stars - fullCount >= 0.4;
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  return (
    <span
      className="inline-flex items-center gap-0.5 shrink-0"
      aria-label={`${stars.toFixed(1)} 星`}
    >
      {[0, 1, 2, 3, 4].map((idx) => {
        const filled = idx < fullCount || (idx === fullCount && hasHalf);
        return (
          <Star
            key={idx}
            className={`${iconCls} ${
              filled ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-100'
            }`}
          />
        );
      })}
    </span>
  );
}

export function MarketCardPublisherRow({
  publisher,
  linkedPost,
  onInspectPublisher,
  onJumpToPost,
}: {
  publisher: PublisherMeta;
  linkedPost?: CommunityPost;
  onInspectPublisher: () => void;
  onJumpToPost?: (postId: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11.5px]">
      <button
        type="button"
        onClick={onInspectPublisher}
        className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
      >
        <span
          className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0"
          style={{ backgroundColor: publisher.avatarAccent }}
        >
          {publisher.avatarCode.slice(0, 2)}
        </span>
        <span className="font-semibold text-slate-800 group-hover:text-blue-700 group-hover:underline truncate">
          {publisher.name}
        </span>
        <span className="text-slate-400 truncate hidden sm:inline">
          {publisher.role}
        </span>
        <span className="text-slate-300 shrink-0" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-400 shrink-0">{publisher.timestamp}</span>
      </button>

      {linkedPost && onJumpToPost && (
        <button
          type="button"
          onClick={() => onJumpToPost(linkedPost.id)}
          className="text-[11px] font-medium text-slate-400 hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          原动态 →
        </button>
      )}
    </div>
  );
}

/**
 * 市场卡片专用次级署名行（实体优先、发布人居次，与「交流」动态的作者优先布局形成清晰区隔）
 */
export function MarketCardByline({
  label,
  publisher,
  communityName,
  linkedPost,
  onInspectPublisher,
  onJumpToPost,
  extraSlot,
}: {
  label: string;
  publisher: PublisherMeta;
  communityName?: string;
  linkedPost?: CommunityPost;
  onInspectPublisher: () => void;
  onJumpToPost?: (postId: string) => void;
  extraSlot?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-slate-400 shrink-0">{label}</span>
        <button
          type="button"
          onClick={onInspectPublisher}
          className="inline-flex items-center gap-1.5 min-w-0 text-left group cursor-pointer"
        >
          <span
            className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[9px] font-bold text-white shrink-0"
            style={{ backgroundColor: publisher.avatarAccent }}
          >
            {publisher.avatarCode.slice(0, 2)}
          </span>
          <span className="font-medium text-slate-700 group-hover:text-blue-700 group-hover:underline truncate">
            {publisher.name}
          </span>
        </button>
        {publisher.role && (
          <>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-400 truncate hidden sm:inline">{publisher.role}</span>
          </>
        )}
        {communityName && (
          <>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-500 truncate">{communityName}</span>
          </>
        )}
        <span className="text-slate-300 shrink-0" aria-hidden="true">
          ·
        </span>
        <span className="text-slate-400 shrink-0">{publisher.timestamp}</span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {extraSlot}
        {linkedPost && onJumpToPost && (
          <button
            type="button"
            onClick={() => onJumpToPost(linkedPost.id)}
            className="text-[11px] font-medium text-slate-400 hover:text-blue-700 whitespace-nowrap cursor-pointer transition-colors"
          >
            原动态 →
          </button>
        )}
      </div>
    </div>
  );
}

export function MarketCardAiEvaluationBlock({
  aiEval,
  compact = false,
}: {
  aiEval: AiServiceEvaluation;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="font-medium text-emerald-700 shrink-0">{aiEval.tierLabel}</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-700 shrink-0">
              AI {aiEval.score}
            </span>
            <span className="text-slate-400 truncate hidden sm:inline">{aiEval.verdict}</span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-0.5 text-[10.5px] text-slate-400 hover:text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>评比</span>
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {expanded && (
          <div className="rounded-lg bg-slate-50/90 border border-slate-200/70 px-3 py-2 space-y-2">
            <p className="text-[11px] text-slate-600 leading-relaxed">
              <span className="font-medium text-slate-700">{aiEval.reviewerName}：</span>
              {aiEval.verdict}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {aiEval.dimensions.map((dim) => {
                const pct = Math.min(100, Math.round((dim.score / dim.max) * 100));
                return (
                  <div key={dim.label} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-medium text-slate-700">{dim.label}</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {dim.score}/{dim.max}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-slate-50/90 border border-slate-200/70 px-3 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{aiEval.tierLabel}</span>
          </span>
          <StarRatingRow stars={aiEval.stars} />
          <span className="font-mono tabular-nums font-bold text-slate-900">
            {aiEval.stars.toFixed(1)}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            AI 评审 {aiEval.score}/100
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
        >
          <span>四维评比</span>
          {expanded ? (
            <ChevronUp className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </button>
      </div>

      <p className="text-[11.5px] text-slate-600 leading-relaxed">
        <span className="font-medium text-slate-700">{aiEval.reviewerName}：</span>
        {aiEval.verdict}
      </p>

      {expanded && (
        <div className="pt-1.5 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {aiEval.dimensions.map((dim) => {
            const pct = Math.min(100, Math.round((dim.score / dim.max) * 100));
            return (
              <div key={dim.label} className="space-y-0.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-medium text-slate-700">{dim.label}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {dim.score}/{dim.max}
                  </span>
                </div>
                <div className="h-1 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 truncate">{dim.note}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MarketCardSocialFooter({
  aiEval,
  seedReviews = [],
  linkedPost,
  onToggleLike,
  onToggleBookmark,
  onSubmitComment,
  onJumpToPost,
  primaryAction,
  showUserReviewHighlight = false,
  compact = false,
}: Omit<MarketCardSocialBlockProps, 'publisher' | 'onInspectPublisher'>) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftRating, setDraftRating] = useState<number>(5);

  const likesCount = linkedPost?.likes ?? 0;
  const likedByMe = Boolean(linkedPost?.likedByMe);
  const bookmarkedByMe = Boolean(linkedPost?.bookmarkedByMe);
  const comments = linkedPost?.comments ?? [];

  const ratingSummary = computeUserRatingSummary(seedReviews, linkedPost);
  const totalInteractionCount = comments.length + seedReviews.length;

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSubmitComment(cleaned, showUserReviewHighlight ? draftRating : undefined);
    setDraft('');
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {/* AI Gatekeeper Star Rating & Verdict */}
      <MarketCardAiEvaluationBlock aiEval={aiEval} compact={compact} />

      {/* User Review Highlight */}
      {!compact && showUserReviewHighlight && ratingSummary.topReview && (
        <div className="flex items-start justify-between gap-2 text-[11.5px] text-slate-600 px-0.5">
          <div className="min-w-0 flex-1 leading-relaxed">
            <span className="font-semibold text-slate-800 mr-1.5 font-mono tabular-nums">
              用户评价 {ratingSummary.avgRating.toFixed(1)}
            </span>
            <span className="text-slate-400 mr-1.5 font-mono tabular-nums">
              ({ratingSummary.reviewCount}条)
            </span>
            <span className="text-slate-600">
              「{ratingSummary.topReview.comment}」
            </span>
            <span className="text-slate-400 ml-1">
              — {ratingSummary.topReview.authorName}
              {ratingSummary.topReview.verifiedDelivery ? ' · 已验收交付' : ''}
            </span>
          </div>
        </div>
      )}

      {/* Unified Social Interaction Bar + Primary Market Action */}
      <div
        className={`${
          compact ? 'pt-2' : 'pt-2.5'
        } border-t border-slate-100 flex flex-wrap items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <button
            type="button"
            onClick={onToggleLike}
            className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
              likedByMe ? 'text-rose-600 font-semibold' : 'hover:text-slate-900'
            }`}
            title="点赞（与交流动态同步）"
          >
            <Heart className={`w-3.5 h-3.5 ${likedByMe ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span className="font-mono tabular-nums text-[11.5px]">{likesCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
              drawerOpen ? 'text-slate-900 font-semibold' : 'hover:text-slate-900'
            }`}
            title="查看与发表评论 / 用户评价（与交流动态同步）"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums text-[11.5px]">
              {totalInteractionCount > 0 ? totalInteractionCount : '评价'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleBookmark}
            className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
              bookmarkedByMe ? 'text-amber-600 font-semibold' : 'hover:text-slate-900'
            }`}
            title="收藏（与交流动态同步）"
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${bookmarkedByMe ? 'fill-amber-500 text-amber-500' : ''}`}
            />
          </button>

          {linkedPost && onJumpToPost && (
            <button
              type="button"
              onClick={() => onJumpToPost(linkedPost.id)}
              className="hidden sm:inline text-[11px] text-slate-400 hover:text-blue-700 cursor-pointer transition-colors whitespace-nowrap"
            >
              原动态
            </button>
          )}
        </div>

        {primaryAction && <div className="shrink-0">{primaryAction}</div>}
      </div>

      {/* Expandable Synchronized Comments & User Reviews Drawer */}
      {drawerOpen && (
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="font-semibold text-slate-700">
              交流评论与用户评价（与「交流动态」实时同步）
            </span>
            {ratingSummary.reviewCount > 0 && (
              <span className="font-mono tabular-nums text-slate-600">
                综合 {ratingSummary.avgRating.toFixed(1)} ★ · {ratingSummary.reviewCount} 条
              </span>
            )}
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
            {seedReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-md bg-white border border-slate-200/70 px-2.5 py-2 space-y-1 text-[11.5px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-slate-800 truncate">{rev.authorName}</span>
                    <span className="text-[10.5px] text-slate-400 truncate">{rev.authorRole}</span>
                    {rev.verifiedDelivery && (
                      <span className="text-[10.5px] font-medium text-emerald-700 shrink-0">
                        · 已验收评价
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <StarRatingRow stars={rev.rating} />
                    <span className="font-mono tabular-nums text-[10.5px] text-slate-500">
                      {rev.rating.toFixed(1)}
                    </span>
                  </div>
                </div>
                <p className="text-slate-600 leading-relaxed">{rev.comment}</p>
              </div>
            ))}

            {comments.map((c) => {
              const starMatch = c.content.match(/^\[(\d(?:\.\d)?)星\]\s*/);
              const parsedStar = starMatch ? Number(starMatch[1]) : null;
              const displayBody = starMatch ? c.content.replace(starMatch[0], '') : c.content;
              return (
                <div
                  key={c.id}
                  className="rounded-md bg-white border border-slate-200/70 px-2.5 py-2 space-y-1 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-800 truncate">{c.authorName}</span>
                      <span className="text-[10.5px] text-slate-400 truncate">{c.authorRole}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {parsedStar && <StarRatingRow stars={parsedStar} />}
                      <span className="text-[10.5px] text-slate-400">{c.timestamp}</span>
                    </div>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{displayBody}</p>
                </div>
              );
            })}

            {seedReviews.length === 0 && comments.length === 0 && (
              <p className="text-[11px] text-slate-400 py-1">
                暂无评论或评价，发表第一条反馈将同步展示在交流动态中。
              </p>
            )}
          </div>

          <form onSubmit={handleSend} className="space-y-2 pt-1 border-t border-slate-200/70">
            {showUserReviewHighlight && (
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <span>服务打分：</span>
                <div className="inline-flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setDraftRating(starVal)}
                      aria-label={`打 ${starVal} 星`}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          starVal <= draftRating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="font-mono tabular-nums text-slate-500">{draftRating}.0</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  showUserReviewHighlight
                    ? '写下你的合作体验或咨询问题（同步至交流动态）...'
                    : '发表评论、提问或使用反馈（同步至交流动态）...'
                }
                className="flex-1 min-w-0 h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white shrink-0 cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>发送</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
