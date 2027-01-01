import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderKanban,
  Globe,
  MessageSquare,
  Package,
  Plus,
  Rocket,
  Sparkles,
  ThumbsUp,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  DeriveProjectFromProductInput,
  MarketOffer,
  ProjectWorkspace,
  ServiceMarketSection,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { isSafeHttpUrl } from '../../utils/entitySite';

const PRODUCT_CATEGORY_LABELS: Record<CommunityProductCategory, string> = {
  dev_tool: '开发工具',
  agent_platform: 'Agent 平台',
  productivity: '效率工具',
  vertical_ai: '垂直行业 AI',
  open_source: '开源产品',
};

export interface ProductAssetModalProps {
  product: CommunityProduct | null;
  zones: CommunityZone[];
  offers?: MarketOffer[];
  workspaces?: ProjectWorkspace[];
  zoneProjects?: ZoneProjectOpportunity[];
  onClose: () => void;
  onToggleUpvote?: (productId: string) => void;
  onClaimOffer?: (offerId: string) => void;
  onInspectCommunity?: (zoneId: string) => void;
  onInspectCreator?: (product: CommunityProduct) => void;
  onDeriveProject?: (input: DeriveProjectFromProductInput) => string;
  onOpenProjectChat?: (workspaceId: string) => void;
  onJumpToKanban?: (workspaceId?: string) => void;
  onJumpToMarketSection?: (section: ServiceMarketSection) => void;
}

/**
 * 静态产品 / 商品资产详情橱窗（与临时协作空间 ProjectShowcaseModal 彻底解耦）
 * - 归属于「社区 / 组织」或「个人 OPC Site」货架组件
 * - 展示版本、定价、外部演示、强绑定的真实优惠券
 * - 支持 1:N 派生「临时协作项目空间」推进阶段研发或增长交付
 */
export function ProductAssetModal({
  product,
  zones,
  offers = [],
  workspaces = [],
  zoneProjects = [],
  onClose,
  onToggleUpvote,
  onClaimOffer,
  onInspectCommunity,
  onInspectCreator,
  onDeriveProject,
  onOpenProjectChat,
  onJumpToKanban,
  onJumpToMarketSection,
}: ProductAssetModalProps) {
  const [deriveOpen, setDeriveOpen] = useState(false);
  const [deriveTitle, setDeriveTitle] = useState('');
  const [deriveGoal, setDeriveGoal] = useState('');
  const [deriveBudget, setDeriveBudget] = useState('2500');
  const [deriveDays, setDeriveDays] = useState('10');
  const [derivePublishRecruit, setDerivePublishRecruit] = useState(true);
  const [createdWorkspaceId, setCreatedWorkspaceId] = useState<string | null>(null);
  const [copiedOfferId, setCopiedOfferId] = useState<string | null>(null);

  if (!product) return null;

  const hostZone = product.sourceZoneId
    ? zones.find((z) => z.id === product.sourceZoneId)
    : undefined;
  const safeExternalUrl = isSafeHttpUrl(product.websiteUrl) ? product.websiteUrl!.trim() : null;
  const isOwner =
    product.creatorExpertId === 'human_me' ||
    Boolean(hostZone && (hostZone.createdByMe || hostZone.isCurrentUserPrincipal));

  const backedOffers = offers.filter(
    (o) => o.backingType === 'product' && o.backingEntityId === product.id,
  );
  const derivedWorkspaces = workspaces.filter((w) => w.derivedFromProductId === product.id);
  const derivedOpps = zoneProjects.filter((p) => p.derivedFromProductId === product.id);

  const hasCrowdfund =
    product.recruitModes?.includes('crowdfunding') ||
    product.recruitModes?.includes('beta_tester');
  const hasRecruit =
    product.recruitModes?.includes('co_builder') || product.recruitModes?.includes('distributor');

  const handleCopyCode = (offerId: string, code: string) => {
    try {
      navigator.clipboard?.writeText(code);
    } catch {
      // ignore restricted clipboard
    }
    setCopiedOfferId(offerId);
    window.setTimeout(() => setCopiedOfferId((curr) => (curr === offerId ? null : curr)), 1800);
  };

  const handleDeriveSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onDeriveProject) return;
    const wsId = onDeriveProject({
      productId: product.id,
      title: deriveTitle.trim() || `${product.name} · 阶段迭代冲刺`,
      goal:
        deriveGoal.trim() ||
        `围绕产品「${product.name}」发起阶段协作项目，组织异构 Agent 与专家交付验收。`,
      budgetUsd: Number(deriveBudget) || 2500,
      durationDays: Number(deriveDays) || 10,
      publishRecruit: derivePublishRecruit,
    });
    if (wsId) {
      setCreatedWorkspaceId(wsId);
      setDeriveOpen(false);
      setDeriveTitle('');
      setDeriveGoal('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                <Package className="w-3.5 h-3.5 shrink-0" />
                <span>{hostZone ? '社区产品组件' : '站点产品资产'}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{PRODUCT_CATEGORY_LABELS[product.category]}</span>
              {product.versionLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {product.versionLabel}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-800">{product.pricingModel}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-950 leading-snug">{product.name}</h2>
            <p className="text-xs text-slate-500 leading-relaxed">{product.tagline}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleUpvote && (
              <button
                type="button"
                onClick={() => onToggleUpvote(product.id)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-mono tabular-nums font-semibold cursor-pointer transition-colors ${
                  product.upvotedByMe
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>{product.upvotes}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭产品橱窗"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Owner / Community Host Strip */}
        <div className="px-6 py-2.5 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 text-slate-600">
            <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button
              type="button"
              onClick={() => {
                if (onInspectCreator) {
                  onClose();
                  onInspectCreator(product);
                }
              }}
              className="font-semibold text-slate-900 hover:text-blue-700 hover:underline cursor-pointer truncate"
            >
              {product.creatorName}
            </button>
            <span className="text-slate-400 truncate">{product.creatorHandle}</span>
          </div>

          {hostZone ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onInspectCommunity?.(hostZone.id);
              }}
              className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 font-semibold cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>归属社区：{hostZone.name}</span>
              <ArrowUpRight className="w-3 h-3 shrink-0" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>归属个人 OPC 自建站货架</span>
            </span>
          )}
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5 max-h-[66vh] overflow-y-auto clean-scroll">
          {/* Product Description */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400 tracking-wide">产品介绍</div>
            <p className="text-[13.5px] text-slate-700 leading-[1.7] whitespace-pre-wrap">
              {product.summary}
            </p>
          </div>

          {/* Highlights */}
          {product.highlights.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-400 tracking-wide">核心能力</div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {product.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* External Product URL */}
          {safeExternalUrl && (
            <div>
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>访问产品官网 / 演示：{safeExternalUrl}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          )}

          {/* Backed Offers anchored to this Product */}
          {backedOffers.length > 0 && (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                  <Ticket className="w-3.5 h-3.5 text-amber-600" />
                  <span>本产品关联优惠 ({backedOffers.length})</span>
                </span>
                <span className="text-[11px] text-slate-400">可直接在产品页领取核销</span>
              </div>
              <div className="divide-y divide-amber-200/50">
                {backedOffers.map((offer) => {
                  const remaining = Math.max(0, offer.totalQuota - offer.claimedCount);
                  const soldOut = remaining <= 0 && !offer.claimedByMe;
                  return (
                    <div
                      key={offer.id}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          <span className="font-mono tabular-nums text-amber-700 mr-1.5">
                            {offer.benefitValue}
                          </span>
                          <span>{offer.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {offer.conditionLabel} · 剩余 {remaining}/{offer.totalQuota}
                        </div>
                      </div>
                      {offer.claimedByMe ? (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(offer.id, offer.couponCode)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-white text-emerald-700 text-[11px] font-mono font-semibold shrink-0 cursor-pointer"
                        >
                          <span>{offer.couponCode}</span>
                          {copiedOfferId === offer.id ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={soldOut || !onClaimOffer}
                          onClick={() => onClaimOffer?.(offer.id)}
                          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {soldOut ? '已领完' : '领取'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1:N Derived Temporary Collaboration Projects Section */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <FolderKanban className="w-3.5 h-3.5 text-slate-600" />
                  <span>关联的临时协作项目 ({derivedWorkspaces.length + derivedOpps.filter((o) => !o.linkedWorkspaceId).length})</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  产品是长周期静态资产；需要版本冲刺、功能外包或增长推广时，可按需派生 1~N 个临时项目空间，交付完结后归档。
                </p>
              </div>
              {isOwner && onDeriveProject && (
                <button
                  type="button"
                  onClick={() => setDeriveOpen((v) => !v)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11.5px] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>{deriveOpen ? '收起表单' : '派生协作项目'}</span>
                </button>
              )}
            </div>

            {createdWorkspaceId && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-emerald-800 font-medium">
                  已基于本产品创建临时协作项目空间与异构 Agent 班底
                </span>
                {onOpenProjectChat && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProjectChat(createdWorkspaceId);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>进入项目群</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {deriveOpen && onDeriveProject && (
              <form
                onSubmit={handleDeriveSubmit}
                className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={deriveTitle}
                    onChange={(e) => setDeriveTitle(e.target.value)}
                    placeholder={`例：${product.name} v2.0 接入多 Agent 协议`}
                    className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={500}
                      step={500}
                      value={deriveBudget}
                      onChange={(e) => setDeriveBudget(e.target.value)}
                      placeholder="预算 USD"
                      className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-mono text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={deriveDays}
                      onChange={(e) => setDeriveDays(e.target.value)}
                      placeholder="周期(天)"
                      className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-mono text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={deriveGoal}
                  onChange={(e) => setDeriveGoal(e.target.value)}
                  placeholder="说明本次临时协作项目的交付目标与验收标准..."
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none resize-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={derivePublishRecruit}
                      onChange={(e) => setDerivePublishRecruit(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>同步发布到「市场 · 招募」寻找外部 FDE / Agents 协作</span>
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 h-7 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>创建临时协作空间</span>
                  </button>
                </div>
              </form>
            )}

            {derivedWorkspaces.length > 0 ? (
              <div className="divide-y divide-slate-200/70 rounded-lg border border-slate-200/80 bg-white">
                {derivedWorkspaces.map((ws) => (
                  <div
                    key={ws.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{ws.name}</div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        预算 ${ws.budgetCapUsd.toLocaleString('en-US')} · {ws.hiredAgentIds.length}{' '}
                        Agents · {ws.lifecycleStatus === 'completed' ? '已完结' : '协作中'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {onOpenProjectChat && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProjectChat(ws.id);
                          }}
                          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>协作群</span>
                        </button>
                      )}
                      {onJumpToKanban && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumpToKanban(ws.id);
                          }}
                          className="text-[11.5px] font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap cursor-pointer"
                        >
                          看板
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              !deriveOpen && (
                <div className="text-[11.5px] text-slate-400">
                  当前暂无正在进行的衍生协作项目。
                </div>
              )
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-slate-500">
            {hostZone && onInspectCommunity && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInspectCommunity(hostZone.id);
                }}
                className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>进入「{hostZone.name}」站点</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {hasCrowdfund && onJumpToMarketSection && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToMarketSection('crowdfund');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>前往市场 · 众筹参与</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
            {!hasCrowdfund && hasRecruit && onJumpToMarketSection && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToMarketSection('recruit');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>前往市场 · 招募申请</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
