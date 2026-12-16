import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUpRight, Megaphone, Plus, TrendingUp } from 'lucide-react';
import type {
  CommunityPost,
  CommunityPostType,
  CommunitySponsoredSlot,
  CreateSponsoredBidInput,
  SponsoredSlotKind,
} from '../../types/agentnexus';
import { ModalShell } from '../shared/UiPrimitives';

interface CommunityBiddingRailProps {
  allPosts: CommunityPost[];
  sponsoredSlots: CommunitySponsoredSlot[];
  onFocusPost: (postId: string) => void;
  onCreateSponsoredBid?: (input: CreateSponsoredBidInput) => string;
}

type BidFilterKind = 'all' | 'product' | 'service' | 'agent';

const SLOT_KIND_LABELS: Record<SponsoredSlotKind, string> = {
  product: '产品',
  service: '服务',
  agent: 'Agents',
  project: '项目',
  event: '活动',
  discussion: '讨论',
};

const POST_TYPE_SHORT_LABELS: Record<CommunityPostType, string> = {
  product: '产品',
  service_promo: '服务',
  agn_recommend: 'Agents',
  project: '项目',
  event: '活动',
  discussion: '讨论',
  announcement: '动态',
};

const FILTER_TABS: { id: BidFilterKind; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'product', label: '产品' },
  { id: 'service', label: '服务' },
  { id: 'agent', label: 'Agents' },
];

const PRESET_BIDS = [199, 399, 599, 899];

export function CommunityBiddingRail({
  allPosts,
  sponsoredSlots,
  onFocusPost,
  onCreateSponsoredBid,
}: CommunityBiddingRailProps) {
  const [kindFilter, setKindFilter] = useState<BidFilterKind>('all');

  // Bid submission modal state (strictly bound to published posts only)
  const [bidModalOpen, setBidModalOpen] = useState(false);
  const [linkedPostId, setLinkedPostId] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [bidAmount, setBidAmount] = useState(499);

  const postMap = useMemo(() => {
    const map = new Map<string, CommunityPost>();
    allPosts.forEach((p) => map.set(p.id, p));
    return map;
  }, [allPosts]);

  // Only render bidding slots whose linked published post still exists
  const sortedBids = useMemo(
    () =>
      sponsoredSlots
        .filter((slot) => Boolean(slot.linkedPostId && postMap.has(slot.linkedPostId)))
        .sort((a, b) => b.bidCnyPerDay - a.bidCnyPerDay),
    [postMap, sponsoredSlots],
  );

  const visibleBids = useMemo(() => {
    if (kindFilter === 'all') return sortedBids;
    return sortedBids.filter((slot) => slot.kind === kindFilter);
  }, [kindFilter, sortedBids]);

  const selectedPost = linkedPostId ? postMap.get(linkedPostId) : undefined;
  const existingBidForSelected = useMemo(
    () => sortedBids.find((s) => s.linkedPostId === linkedPostId),
    [linkedPostId, sortedBids],
  );

  const estimatedRank = useMemo(() => {
    const others = sortedBids.filter((s) => s.linkedPostId !== linkedPostId);
    const higher = others.filter((s) => s.bidCnyPerDay > bidAmount).length;
    return higher + 1;
  }, [bidAmount, linkedPostId, sortedBids]);

  const openBidModal = () => {
    const defaultPost = allPosts[0];
    if (defaultPost) {
      setLinkedPostId(defaultPost.id);
      const existing = sortedBids.find((s) => s.linkedPostId === defaultPost.id);
      setBidAmount(existing ? existing.bidCnyPerDay + 100 : 499);
    } else {
      setLinkedPostId('');
    }
    setCustomTitle('');
    setBidModalOpen(true);
  };

  const handleSelectPost = (postId: string) => {
    setLinkedPostId(postId);
    setCustomTitle('');
    const existing = sortedBids.find((s) => s.linkedPostId === postId);
    if (existing) {
      setBidAmount(existing.bidCnyPerDay + 100);
    }
  };

  const handleSubmitBid = (e: FormEvent) => {
    e.preventDefault();
    if (!linkedPostId || !onCreateSponsoredBid) return;
    onCreateSponsoredBid({
      linkedPostId,
      title: customTitle.trim() || undefined,
      bidCnyPerDay: bidAmount,
    });
    setCustomTitle('');
    setBidModalOpen(false);
    setKindFilter('all');
  };

  return (
    <>
      {/* Borderless transparent left-rail section matching the primary nav above */}
      <section aria-label="内容竞价榜" className="pt-3 border-t border-slate-200/75 space-y-2">
        {/* Header */}
        <div className="px-2 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 min-w-0">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <h3 className="text-[12px] font-semibold text-slate-700 tracking-wide truncate">
              竞价榜
            </h3>
          </div>
          {onCreateSponsoredBid && (
            <button
              type="button"
              onClick={openBidModal}
              disabled={allPosts.length === 0}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:text-blue-800 hover:underline cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-40"
            >
              <Plus className="w-3 h-3" />
              <span>投流</span>
            </button>
          )}
        </div>

        {/* Hairline Filter Tabs (Zero-Pill, borderless) */}
        <div
          className="px-2 border-b border-slate-200/70 flex items-center gap-2.5 overflow-x-auto"
          role="tablist"
          aria-label="竞价榜分类筛选"
        >
          {FILTER_TABS.map((tab) => {
            const active = kindFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setKindFilter(tab.id)}
                className={`relative pb-1.5 pt-0.5 text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-700 font-medium'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-slate-900 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* Ranked Bidding List (Borderless, subtle hover matching RailNavButton) */}
        <div className="space-y-0.5">
          {visibleBids.length === 0 ? (
            <p className="px-2 py-3 text-[11px] text-slate-400">该分类暂无竞价内容</p>
          ) : (
            visibleBids.slice(0, 6).map((slot, index) => {
              const rank = index + 1;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => onFocusPost(slot.linkedPostId)}
                  className="w-full text-left flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-white/75 group cursor-pointer transition-colors"
                >
                  <span
                    className={`w-3.5 mt-0.5 text-center text-[11px] font-mono tabular-nums shrink-0 ${
                      rank === 1
                        ? 'text-blue-600 font-bold'
                        : rank <= 3
                          ? 'text-slate-800 font-semibold'
                          : 'text-slate-400'
                    }`}
                  >
                    {rank}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[12px] font-medium text-slate-800 group-hover:text-blue-600 leading-snug line-clamp-2 transition-colors">
                        {slot.title}
                      </span>
                      <ArrowUpRight className="w-3 h-3 text-slate-300 group-hover:text-blue-600 shrink-0 mt-0.5 transition-colors" />
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[10.5px] text-slate-400">
                      <span className="truncate">
                        {SLOT_KIND_LABELS[slot.kind]} · {slot.promoterName}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-500 shrink-0">
                        ¥{slot.bidCnyPerDay}/天
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Bid Submission Modal — Strictly Targets Published Community Posts */}
      <ModalShell
        open={bidModalOpen}
        onClose={() => setBidModalOpen(false)}
        icon={<Megaphone className="w-4 h-4 text-blue-600" />}
        title="为已发布内容竞价上榜"
        subtitle="竞价排名仅针对社区内已发布动态，按日出价实时排序并点击直达原帖"
        maxWidthClass="max-w-md"
        onSubmit={handleSubmitBid}
        footer={
          <>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              出价 ¥{bidAmount}/天 · 预计排第 {estimatedRank} 位
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBidModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!selectedPost}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
              >
                {existingBidForSelected ? '更新竞价排名' : '立即竞价上榜'}
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              选择已发布的社区内容 *
            </label>
            <select
              required
              value={linkedPostId}
              onChange={(e) => handleSelectPost(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {allPosts.map((p) => {
                const alreadyBidding = sortedBids.find((s) => s.linkedPostId === p.id);
                return (
                  <option key={p.id} value={p.id}>
                    [{POST_TYPE_SHORT_LABELS[p.type] || '动态'}] {p.title.slice(0, 28)}
                    {alreadyBidding ? `（当前 ¥${alreadyBidding.bidCnyPerDay}/天）` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {selectedPost && (
            <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  {POST_TYPE_SHORT_LABELS[selectedPost.type] || '动态'} ·{' '}
                  {selectedPost.authorName.replace(/（我）$/, '')}
                </span>
                {existingBidForSelected && (
                  <span className="font-mono tabular-nums text-blue-700 font-medium">
                    当前出价 ¥{existingBidForSelected.bidCnyPerDay}/天
                  </span>
                )}
              </div>
              <div className="font-semibold text-slate-900 leading-snug">
                {selectedPost.title}
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                {selectedPost.content}
              </p>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              榜单展示短标题（可选，默认使用原帖标题）
            </label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={selectedPost?.title || '留空则直接使用原帖标题'}
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">日竞价出价（CNY / 天）</label>
            <div className="flex items-center gap-1.5">
              {PRESET_BIDS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setBidAmount(val)}
                  className={`flex-1 h-8 rounded-lg border text-xs font-mono tabular-nums font-semibold cursor-pointer transition-colors ${
                    bidAmount === val
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  ¥{val}
                </button>
              ))}
              <input
                type="number"
                min={99}
                step={50}
                value={bidAmount}
                onChange={(e) => setBidAmount(Math.max(99, Number(e.target.value) || 99))}
                aria-label="自定义日出价"
                className="w-20 h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-mono tabular-nums text-slate-900 focus:bg-white"
              />
            </div>
          </div>
        </div>
      </ModalShell>
    </>
  );
}
