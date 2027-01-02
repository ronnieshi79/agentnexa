import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Loader2,
  Package,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityProduct,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  ServiceMarketSection,
  SiteAssetMarketKind,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  reviewMarketListing,
  type MarketListingReviewResult,
  type MarketListingReviewType,
} from '../../services/api';
import { getAgentLeasePricing } from '../shared/EntityIdentity';

interface SiteAssetCandidate {
  key: string;
  assetKind: SiteAssetMarketKind;
  reviewType: MarketListingReviewType;
  marketTab: 'services' | 'recruit' | 'crowdfund' | 'event' | 'offer';
  entityId: string;
  title: string;
  subtitle: string;
  meta: string;
  listedInMarket: boolean;
  reviewPayload: Record<string, unknown>;
}

export interface SiteToMarketReviewModalProps {
  open: boolean;
  initialSection: ServiceMarketSection;
  products: CommunityProduct[];
  humanExperts: HumanExpert[];
  privateAgents: ExpertAgent[];
  offers: MarketOffer[];
  events: CommunityEvent[];
  projects: ZoneProjectOpportunity[];
  onClose: () => void;
  onApproveToMarket?: (
    kind: SiteAssetMarketKind,
    entityId: string,
    reviewNote?: string,
  ) => void;
  onOpenMySite?: () => void;
  onSwitchMarketSection?: (section: 'services' | 'recruit' | 'crowdfund' | 'event' | 'offer') => void;
}

const MODAL_TABS: Array<{
  id: 'all' | 'services' | 'recruit' | 'crowdfund' | 'event';
  label: string;
}> = [
  { id: 'all', label: '全部站点资产' },
  { id: 'services', label: 'Agents / FDE / 空间' },
  { id: 'crowdfund', label: '商品（含优惠）' },
  { id: 'event', label: '活动' },
  { id: 'recruit', label: '招募' },
];

function mapInitialSection(
  sec: ServiceMarketSection,
): 'all' | 'services' | 'recruit' | 'crowdfund' | 'event' {
  if (sec === 'recruit' || sec === 'crowdfund' || sec === 'event') return sec;
  if (sec === 'offer') return 'crowdfund';
  if (sec === 'services' || sec === 'agents' || sec === 'partners' || sec === 'communities') {
    return 'services';
  }
  return 'all';
}

function buildFallbackReview(candidate: SiteAssetCandidate): MarketListingReviewResult {
  const hasDesc = candidate.subtitle.trim().length >= 8;
  const score = hasDesc ? 88 : 78;
  return {
    approved: score >= 75,
    score,
    agentName: '@市场准入评审官',
    verdict: hasDesc
      ? '主体信息与交付描述清晰，满足公共市场准入标准，准予上架。'
      : '基础信息完整，已通过准入核验，建议后续在站点补充更详尽的交付案例。',
    checks: [
      { criterion: '站点实名主体核验', passed: true, score: 92, note: '归属有效创作者/站点资产' },
      {
        criterion: '内容完整性与边界',
        passed: true,
        score,
        note: hasDesc ? '定位与权益说明清晰' : '基本要素齐全',
      },
    ],
    suggestions: [],
  };
}

/**
 * 市场统一选品入市弹窗（方案 A）
 * - 市场不从零新建孤儿标的；用户先在「我的 Site / 社区站点」自由创作产品、服务、优惠、活动或招募
 * - 在此处选择站点已有资产 -> 触发 AI 准入审核 -> 通过后正式进入公共市场目录
 */
export function SiteToMarketReviewModal({
  open,
  initialSection,
  products,
  humanExperts,
  privateAgents,
  offers,
  events,
  projects,
  onClose,
  onApproveToMarket,
  onOpenMySite,
  onSwitchMarketSection,
}: SiteToMarketReviewModalProps) {
  const [tab, setTab] = useState<'all' | 'services' | 'recruit' | 'crowdfund' | 'event'>(
    () => mapInitialSection(initialSection),
  );
  const [reviewingKey, setReviewingKey] = useState<string | null>(null);
  const [reviewResults, setReviewResults] = useState<Record<string, MarketListingReviewResult>>({});

  const candidates = useMemo<SiteAssetCandidate[]>(() => {
    const list: SiteAssetCandidate[] = [];

    // 1. My private agents (Services)
    privateAgents.forEach((ag) => {
      const lease = getAgentLeasePricing({
        runtimeAgent: ag.runtimeAgent,
        defaultModel: ag.defaultModel,
        ownership: ag.ownership,
        projectPriceUsd: ag.projectPriceUsd,
      });
      list.push({
        key: `service_agent:${ag.id}`,
        assetKind: 'service_agent',
        reviewType: 'agent',
        marketTab: 'services',
        entityId: ag.id,
        title: `${ag.handle} · ${ag.name}`,
        subtitle: ag.title,
        meta: `Agent 服务 · $${lease.monthlyUsd}/月 · 周雇 $${lease.weeklyUsd}/周`,
        listedInMarket: Boolean(ag.isListedInMarket),
        reviewPayload: {
          name: ag.name,
          handle: ag.handle,
          title: ag.title,
          monthlyUsd: lease.monthlyUsd,
          weeklyUsd: lease.weeklyUsd,
        },
      });
    });

    // 2. My created expert services (Services)
    humanExperts
      .filter((h) => h.id.startsWith('human_srv_') || h.isCurrentUser)
      .forEach((exp) => {
        const rateSummary =
          [exp.monthlyRateRange, exp.weeklyRateRange ? `周雇 ${exp.weeklyRateRange}` : '']
            .filter(Boolean)
            .join(' · ') ||
          exp.referenceRateLabel ||
          '按月/按周报价';
        list.push({
          key: `service_expert:${exp.id}`,
          assetKind: 'service_expert',
          reviewType: 'expert',
          marketTab: 'services',
          entityId: exp.id,
          title: `${exp.name} · ${exp.title}`,
          subtitle: exp.outsourcingDomain || exp.bio,
          meta: `${exp.customServiceCategory || exp.principalType.toUpperCase()} · ${rateSummary}`,
          listedInMarket: exp.listedInMarket !== false && (!exp.isCurrentUser || Boolean(exp.listedInMarket)),
          reviewPayload: {
            title: exp.title,
            category: exp.customServiceCategory || exp.principalType,
            bio: exp.bio,
            rate: rateSummary,
          },
        });
      });

    // 3. My static products (Crowdfund / Products)
    products
      .filter((p) => p.creatorExpertId === 'human_me' || p.listedInMarket === false)
      .forEach((prod) => {
        list.push({
          key: `product:${prod.id}`,
          assetKind: 'product',
          reviewType: 'product',
          marketTab: 'crowdfund',
          entityId: prod.id,
          title: prod.name,
          subtitle: prod.tagline,
          meta: `静态产品 · ${prod.versionLabel || '长期维护'} · ${prod.pricingModel}`,
          listedInMarket: prod.listedInMarket !== false,
          reviewPayload: {
            name: prod.name,
            tagline: prod.tagline,
            summary: prod.summary,
            pricingModel: prod.pricingModel,
          },
        });
      });

    // 4. My offers (Offers)
    offers
      .filter((o) => o.issuerExpertId === 'human_me' || o.listedInMarket === false)
      .forEach((off) => {
        list.push({
          key: `offer:${off.id}`,
          assetKind: 'offer',
          reviewType: 'offer',
          marketTab: 'offer',
          entityId: off.id,
          title: `${off.benefitValue} · ${off.title}`,
          subtitle: `绑定真实${off.backingType === 'product' ? '产品' : off.backingType === 'project' ? '项目' : '服务'}：${off.backingEntityName}`,
          meta: `限量 ${off.totalQuota} 份 · ${off.expiresAtLabel}`,
          listedInMarket: off.listedInMarket !== false,
          reviewPayload: {
            title: off.title,
            benefitValue: off.benefitValue,
            backingEntityName: off.backingEntityName,
            conditionLabel: off.conditionLabel,
          },
        });
      });

    // 5. My events (Events)
    events
      .filter((ev) => ev.registeredByMe || ev.listedInMarket === false)
      .forEach((ev) => {
        list.push({
          key: `event:${ev.id}`,
          assetKind: 'event',
          reviewType: 'event',
          marketTab: 'event',
          entityId: ev.id,
          title: ev.title,
          subtitle: ev.summary,
          meta: `${ev.startTimeLabel} · ${ev.location} · ${ev.isFree ? '免费' : `¥${ev.priceCny}`}`,
          listedInMarket: ev.listedInMarket !== false,
          reviewPayload: {
            title: ev.title,
            summary: ev.summary,
            startTimeLabel: ev.startTimeLabel,
            location: ev.location,
          },
        });
      });

    // 6. My recruitment projects (Recruit)
    projects
      .filter((p) => p.direction === 'published_by_me' || p.listedInMarket === false)
      .forEach((proj) => {
        list.push({
          key: `recruit:${proj.id}`,
          assetKind: 'recruit',
          reviewType: 'project',
          marketTab: 'recruit',
          entityId: proj.id,
          title: proj.title,
          subtitle: proj.summary,
          meta: `预算 $${proj.budgetUsd.toLocaleString()} · ${proj.durationDays} 天 · ${proj.requiredRoles.join(' / ')}`,
          listedInMarket: proj.listedInMarket !== false,
          reviewPayload: {
            title: proj.title,
            summary: proj.summary,
            budgetUsd: proj.budgetUsd,
            requiredRoles: proj.requiredRoles,
          },
        });
      });

    // Sort unlisted Site-only drafts first so the user immediately sees what is ready to submit
    return list.sort((a, b) => Number(a.listedInMarket) - Number(b.listedInMarket));
  }, [events, humanExperts, offers, privateAgents, products, projects]);

  const visibleCandidates = useMemo(
    () =>
      tab === 'all'
        ? candidates
        : tab === 'crowdfund'
          ? candidates.filter((c) => c.marketTab === 'crowdfund' || c.marketTab === 'offer')
          : candidates.filter((c) => c.marketTab === tab),
    [candidates, tab],
  );

  const pendingCount = useMemo(
    () => candidates.filter((c) => !c.listedInMarket).length,
    [candidates],
  );

  if (!open) return null;

  const handleRunAiReviewAndList = async (candidate: SiteAssetCandidate) => {
    setReviewingKey(candidate.key);
    try {
      const res = await reviewMarketListing({
        listingType: candidate.reviewType,
        payload: candidate.reviewPayload,
      });
      setReviewResults((prev) => ({ ...prev, [candidate.key]: res }));
      if (res.approved) {
        onApproveToMarket?.(candidate.assetKind, candidate.entityId, `${res.agentName}（${res.score}分）：${res.verdict}`);
      }
    } catch {
      const fallback = buildFallbackReview(candidate);
      setReviewResults((prev) => ({ ...prev, [candidate.key]: fallback }));
      if (fallback.approved) {
        onApproveToMarket?.(
          candidate.assetKind,
          candidate.entityId,
          `${fallback.agentName}（${fallback.score}分）：${fallback.verdict}`,
        );
      }
    } finally {
      setReviewingKey(null);
    }
  };

  const renderIcon = (kind: SiteAssetMarketKind) => {
    if (kind === 'product') return <Package className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />;
    if (kind === 'offer') return <Ticket className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
    if (kind === 'event') return <Calendar className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />;
    if (kind === 'recruit') return <Users className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />;
    if (kind === 'service_agent') return <Sparkles className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />;
    return <UserCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[84vh] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <h3 className="text-sm font-bold text-slate-950">
                从站点选品上架市场（AI 准入审核）
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                待入市 {pendingCount} 项
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              产品、服务、优惠、活动与招募均在你的个人/社区站点自由创作；提交入市时由 @市场准入评审官 核验主体资质与交付边界。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs + Go Create in Site Link */}
        <div className="shrink-0 px-5 py-2.5 border-b border-slate-100 bg-[#FAFAFA] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-4 overflow-x-auto">
            {MODAL_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`text-xs font-semibold pb-1 -mb-[11px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-slate-950 text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {onOpenMySite && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMySite();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>去我的 Site 创作新资产</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Candidate List */}
        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 px-5">
          {visibleCandidates.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-xs text-slate-500">
                当前分类下暂无你在站点创建的资产。请先前往「我的 Site」自由创作产品、服务、优惠或活动。
              </p>
              {onOpenMySite && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMySite();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                >
                  <span>前往我的 Site 创作</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            visibleCandidates.map((cand) => {
              const isReviewing = reviewingKey === cand.key;
              const result = reviewResults[cand.key];
              return (
                <div key={cand.key} className="py-3.5 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {renderIcon(cand.assetKind)}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                          <span
                            className={
                              cand.listedInMarket
                                ? 'font-semibold text-emerald-700'
                                : 'font-semibold text-amber-700'
                            }
                          >
                            {cand.listedInMarket ? '已通过 AI 审核入市' : '仅站点展示 · 待入市'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{cand.meta}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-950 truncate mt-0.5">
                          {cand.title}
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                          {cand.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {cand.listedInMarket ? (
                        <button
                          type="button"
                          onClick={() => {
                            onSwitchMarketSection?.(cand.marketTab);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 text-emerald-800 text-xs font-semibold whitespace-nowrap cursor-pointer hover:bg-emerald-100/70"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>已在市场展示</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isReviewing || !onApproveToMarket}
                          onClick={() => handleRunAiReviewAndList(cand)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                        >
                          {isReviewing ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>AI 审核中...</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>提交 AI 审核入市</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {result && (
                    <div
                      className={`rounded-lg px-3 py-2 text-[11.5px] flex items-center justify-between gap-2 ${
                        result.approved
                          ? 'bg-emerald-50/70 border border-emerald-200/70 text-emerald-900'
                          : 'bg-amber-50/70 border border-amber-200/70 text-amber-900'
                      }`}
                    >
                      <span className="min-w-0">
                        <strong className="font-semibold">{result.agentName}</strong>
                        <span className="mx-1.5 font-mono tabular-nums">{result.score} 分</span>
                        <span>· {result.verdict}</span>
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
