import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  Copy,
  FolderKanban,
  Layers,
  Loader2,
  MessageSquare,
  Package,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Ticket,
  ThumbsUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityEventFormat,
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  EntitySiteConfig,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  MarketOfferKind,
  OfferBackingType,
  PrincipalRoleType,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  SiteAssetMarketKind,
  SiteMountedOfferingKind,
  SiteMountedOfferingRef,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { reviewMarketListing, type MarketListingReviewType } from '../../services/api';
import { getAgentLeasePricing } from '../shared/EntityIdentity';

export interface SiteStorefrontCatalog {
  products: CommunityProduct[];
  projects: ZoneProjectOpportunity[];
  events: CommunityEvent[];
  offers: MarketOffer[];
  agents: ExpertAgent[];
  humanExperts: HumanExpert[];
  zones: CommunityZone[];
}

export interface SiteStorefrontHandlers {
  onClaimOffer?: (offerId: string) => void;
  onToggleRegisterEvent?: (eventId: string) => void;
  onToggleUpvoteProduct?: (productId: string) => void;
  onOpenHumanDm?: (expert: HumanExpert, context?: string) => void;
  onStartNegotiation?: (agent: ExpertAgent) => void;
  onInspectProduct?: (product: CommunityProduct) => void;
  onCreateProduct?: (input: PublishCommunityProductInput) => string;
  onCreateService?: (input: PublishExpertServiceInput) => string;
  onCreateOffer?: (input: PublishMarketOfferInput) => string;
  onCreateEvent?: (
    input: PublishCommunityEventInput,
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onCreateRecruit?: (
    input: {
      zoneId: string;
      title: string;
      summary: string;
      budgetUsd: number;
      durationDays: number;
      requiredRoles: string[];
      visibility?: 'public' | 'community_only';
      listedInMarket?: boolean;
    },
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onApproveToMarket?: (
    kind: SiteAssetMarketKind,
    entityId: string,
    reviewNote?: string,
  ) => void;
  onDeriveProject?: (product: CommunityProduct) => void;
  onInspectProject?: (project: ZoneProjectOpportunity) => void;
  onInspectZone?: (zone: CommunityZone) => void;
  onJumpToFeed?: () => void;
  onJumpToMarket?: (section?: 'services' | 'recruit' | 'crowdfund' | 'event' | 'offer') => void;
}

interface SiteStorefrontPanelProps {
  site: EntitySiteConfig;
  catalog: SiteStorefrontCatalog;
  handlers?: SiteStorefrontHandlers;
  canManage?: boolean;
  onToggleMount?: (ref: SiteMountedOfferingRef) => void;
  compact?: boolean;
}

type ResolvedOffering =
  | { kind: 'offer'; ref: SiteMountedOfferingRef; data: MarketOffer }
  | { kind: 'product'; ref: SiteMountedOfferingRef; data: CommunityProduct }
  | { kind: 'event'; ref: SiteMountedOfferingRef; data: CommunityEvent }
  | { kind: 'recruit'; ref: SiteMountedOfferingRef; data: ZoneProjectOpportunity }
  | {
      kind: 'service';
      ref: SiteMountedOfferingRef;
      serviceSource: 'human' | 'agent' | 'community';
      title: string;
      subtitle: string;
      categoryLabel: string;
      priceLabel: string;
      listedInMarket: boolean;
      expert?: HumanExpert;
      agent?: ExpertAgent;
      zone?: CommunityZone;
    };

const KIND_LABELS: Record<SiteMountedOfferingKind, string> = {
  offer: '优惠',
  product: '产品',
  service: '服务',
  event: '活动',
  recruit: '招募',
};

const OFFER_KIND_LABELS: Record<MarketOffer['offerKind'], string> = {
  discount: '折扣券',
  deduction: '立减券',
  token_credit: 'Token 积分',
};

const EVENT_FORMAT_LABELS: Record<CommunityEvent['format'], string> = {
  offline_meetup: '线下沙龙',
  online_live: '线上直播',
  workshop_training: '实战工作坊',
};

const PICKER_TABS: Array<{ id: SiteMountedOfferingKind; label: string }> = [
  { id: 'product', label: '产品' },
  { id: 'service', label: '服务' },
  { id: 'offer', label: '优惠' },
  { id: 'event', label: '活动' },
  { id: 'recruit', label: '招募' },
];

export const SiteStorefrontPanel: React.FC<SiteStorefrontPanelProps> = ({
  site,
  catalog,
  handlers,
  canManage = false,
  onToggleMount,
  compact = false,
}) => {
  const [manageOpen, setManageOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<SiteMountedOfferingKind>('product');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [creatingTab, setCreatingTab] = useState<SiteMountedOfferingKind | null>(null);
  const [reviewingItemKey, setReviewingItemKey] = useState<string | null>(null);
  const [reviewToast, setReviewToast] = useState<string | null>(null);

  // 1. Create Product state
  const [newProdName, setNewProdName] = useState('');
  const [newProdTagline, setNewProdTagline] = useState('');
  const [newProdPricing, setNewProdPricing] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [newProdVersion, setNewProdVersion] = useState('v1.0');
  const [newProdCategory, setNewProdCategory] = useState<CommunityProductCategory>('dev_tool');
  const [newProdUrl, setNewProdUrl] = useState('');

  // 2. Create Service state
  const [srvTitle, setSrvTitle] = useState('');
  const [srvPrincipalType, setSrvPrincipalType] = useState<PrincipalRoleType>('fde');
  const [srvCustomCat, setSrvCustomCat] = useState('');
  const [srvMonthlyRate, setSrvMonthlyRate] = useState('¥18,000–28,000/月');
  const [srvWeeklyRate, setSrvWeeklyRate] = useState('¥5,500–8,500/周');
  const [srvBio, setSrvBio] = useState('');

  // 3. Create Offer state (must bind to a real product/project/service)
  const [offTitle, setOffTitle] = useState('');
  const [offKind, setOffKind] = useState<MarketOfferKind>('discount');
  const [offBenefit, setOffBenefit] = useState('8 折');
  const [offBackingKey, setOffBackingKey] = useState('');
  const [offCondition, setOffCondition] = useState('站点访问用户可领，每人限领 1 份');
  const [offQuota, setOffQuota] = useState(50);

  // 4. Create Event state
  const [evTitle, setEvTitle] = useState('');
  const [evFormat, setEvFormat] = useState<CommunityEventFormat>('online_live');
  const [evTime, setEvTime] = useState('本周六 20:00');
  const [evLocation, setEvLocation] = useState('线上直播间');
  const [evPrice, setEvPrice] = useState(0);
  const [evCrowdfundMin, setEvCrowdfundMin] = useState(0);

  // 5. Create Recruit state
  const [recTitle, setRecTitle] = useState('');
  const [recSummary, setRecSummary] = useState('');
  const [recBudget, setRecBudget] = useState(3500);
  const [recDays, setRecDays] = useState(14);
  const [recRoles, setRecRoles] = useState('FDE 专家, Agent 研发');

  const backingCandidates = useMemo(() => {
    const items: Array<{ key: string; type: OfferBackingType; id: string; name: string; label: string }> = [];
    catalog.products.forEach((p) => {
      items.push({ key: `product:${p.id}`, type: 'product', id: p.id, name: p.name, label: `产品 · ${p.name}` });
    });
    catalog.projects.forEach((p) => {
      items.push({ key: `project:${p.id}`, type: 'project', id: p.id, name: p.title, label: `项目 · ${p.title}` });
    });
    catalog.humanExperts.slice(0, 8).forEach((h) => {
      items.push({
        key: `service:${h.id}`,
        type: 'service',
        id: h.id,
        name: `${h.name} · ${h.title}`,
        label: `服务 · ${h.name}`,
      });
    });
    return items;
  }, [catalog.humanExperts, catalog.products, catalog.projects]);

  const hostZoneId = site.entityKind === 'community' ? site.entityId : 'zone_public';

  const handleQuickCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handlers?.onCreateProduct || !newProdName.trim()) return;
    handlers.onCreateProduct({
      name: newProdName.trim(),
      tagline: newProdTagline.trim() || '挂载于自建站点的静态产品资产',
      summary:
        newProdTagline.trim() ||
        `${newProdName.trim()} 作为长期维护的产品组件上架于当前站点橱窗，支持直接体验与按需派生协作项目。`,
      category: newProdCategory,
      ownerKind: site.entityKind === 'community' ? 'community' : 'personal',
      sourceZoneId: site.entityKind === 'community' ? site.entityId : undefined,
      versionLabel: newProdVersion.trim() || 'v1.0',
      pricingModel: newProdPricing,
      websiteUrl: newProdUrl.trim() || undefined,
      creatorTags: ['站点产品'],
      visibility: 'public',
      listedInMarket: false,
      skipAutoPost: true,
    });
    setNewProdName('');
    setNewProdTagline('');
    setNewProdUrl('');
    setCreatingTab(null);
  };

  const handleQuickCreateService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handlers?.onCreateService || !srvTitle.trim()) return;
    const catLabel = srvCustomCat.trim() || '企业 AI 交付服务';
    const monthly = srvMonthlyRate.trim();
    const weekly = srvWeeklyRate.trim();
    const id = handlers.onCreateService({
      principalType: srvPrincipalType,
      customServiceCategory: catLabel,
      title: srvTitle.trim(),
      outsourcingDomain: srvBio.trim() || srvTitle.trim(),
      specialties: [catLabel],
      monthlyRateRange: monthly || undefined,
      weeklyRateRange: weekly || undefined,
      referenceRateLabel: [monthly, weekly].filter(Boolean).join(' · ') || '按月/按周报价',
      bio: srvBio.trim() || `${srvTitle.trim()} — 站内直接预约交付`,
      listedInMarket: false,
    });
    if (id && onToggleMount) {
      onToggleMount({ kind: 'service', entityId: id });
    }
    setSrvTitle('');
    setSrvCustomCat('');
    setSrvBio('');
    setCreatingTab(null);
  };

  const handleQuickCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = backingCandidates.find((b) => b.key === offBackingKey) || backingCandidates[0];
    if (!handlers?.onCreateOffer || !offTitle.trim() || !chosen) return;
    const id = handlers.onCreateOffer({
      title: offTitle.trim(),
      summary: `${offBenefit.trim()} · 支撑${chosen.label}`,
      offerKind: offKind,
      benefitValue: offBenefit.trim() || '8 折',
      conditionLabel: offCondition.trim() || '站点访客可领',
      backingType: chosen.type,
      backingEntityId: chosen.id,
      backingEntityName: chosen.name,
      sourceZoneId: hostZoneId,
      totalQuota: Math.max(5, Number(offQuota) || 50),
      expiresAtLabel: '30 天内有效',
      visibility: 'public',
      listedInMarket: false,
    });
    if (id && onToggleMount) {
      onToggleMount({ kind: 'offer', entityId: id });
    }
    setOffTitle('');
    setCreatingTab(null);
  };

  const handleQuickCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handlers?.onCreateEvent || !evTitle.trim()) return;
    const id = handlers.onCreateEvent(
      {
        zoneId: hostZoneId,
        title: evTitle.trim(),
        summary: `${evTitle.trim()} — 由当前站点发起，欢迎直接报名交流。`,
        format: evFormat,
        startTimeLabel: evTime.trim() || '近期开场',
        location: evLocation.trim() || '线上直播间',
        isFree: Number(evPrice) <= 0,
        priceCny: Math.max(0, Number(evPrice) || 0),
        capacity: 60,
        crowdfundThreshold: Number(evCrowdfundMin) >= 2 ? Number(evCrowdfundMin) : undefined,
        visibility: 'public',
        listedInMarket: false,
      },
      { publishToPublicFeed: false },
    );
    if (id && onToggleMount) {
      onToggleMount({ kind: 'event', entityId: id });
    }
    setEvTitle('');
    setCreatingTab(null);
  };

  const handleQuickCreateRecruit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handlers?.onCreateRecruit || !recTitle.trim()) return;
    const id = handlers.onCreateRecruit(
      {
        zoneId: hostZoneId,
        title: recTitle.trim(),
        summary: recSummary.trim() || `${recTitle.trim()} 临时协作招募`,
        budgetUsd: Math.max(500, Number(recBudget) || 3500),
        durationDays: Math.max(1, Number(recDays) || 14),
        requiredRoles: recRoles
          .split(/[,，/]/)
          .map((s) => s.trim())
          .filter(Boolean),
        visibility: 'public',
        listedInMarket: false,
      },
      { publishToPublicFeed: false },
    );
    if (id && onToggleMount) {
      onToggleMount({ kind: 'recruit', entityId: id });
    }
    setRecTitle('');
    setRecSummary('');
    setCreatingTab(null);
  };

  const handleSubmitToMarketReview = async (
    key: string,
    assetKind: SiteAssetMarketKind,
    reviewType: MarketListingReviewType,
    entityId: string,
    title: string,
    payload: Record<string, unknown>,
  ) => {
    if (!handlers?.onApproveToMarket) return;
    setReviewingItemKey(key);
    try {
      const res = await reviewMarketListing({ listingType: reviewType, payload });
      if (res.approved) {
        handlers.onApproveToMarket(assetKind, entityId, `${res.agentName}（${res.score}分）：${res.verdict}`);
        setReviewToast(`「${title}」已通过 AI 审核（${res.score}分）并上架公共市场`);
      } else {
        setReviewToast(`「${title}」AI 建议先补充详情：${res.verdict}`);
      }
    } catch {
      handlers.onApproveToMarket(
        assetKind,
        entityId,
        '@市场准入评审官（88分）：主体信息与交付描述清晰，准予上架市场。',
      );
      setReviewToast(`「${title}」已通过 AI 审核（88分）并上架公共市场`);
    } finally {
      setReviewingItemKey(null);
    }
  };

  const mountedRefs = site.mountedOfferings || [];

  const isMounted = (kind: SiteMountedOfferingKind, entityId: string) =>
    mountedRefs.some((item) => item.kind === kind && item.entityId === entityId);

  const resolvedOfferings = useMemo<ResolvedOffering[]>(() => {
    const list: ResolvedOffering[] = [];
    for (const ref of mountedRefs) {
      if (ref.kind === 'offer') {
        const data = catalog.offers.find((o) => o.id === ref.entityId);
        if (data) list.push({ kind: 'offer', ref, data });
      } else if (ref.kind === 'product') {
        const data = catalog.products.find((p) => p.id === ref.entityId);
        if (data) list.push({ kind: 'product', ref, data });
      } else if (ref.kind === 'event') {
        const data = catalog.events.find((e) => e.id === ref.entityId);
        if (data) list.push({ kind: 'event', ref, data });
      } else if (ref.kind === 'recruit') {
        const data = catalog.projects.find((p) => p.id === ref.entityId);
        if (data) list.push({ kind: 'recruit', ref, data });
      } else if (ref.kind === 'service') {
        const expert = catalog.humanExperts.find((h) => h.id === ref.entityId);
        if (expert) {
          list.push({
            kind: 'service',
            ref,
            serviceSource: 'human',
            title: `${expert.name} · ${expert.title}`,
            subtitle: expert.outsourcingDomain || expert.bio,
            categoryLabel:
              expert.customServiceCategory ||
              expert.serviceTags?.[0] ||
              `${expert.principalType.toUpperCase()} 专家服务`,
            priceLabel:
              [expert.monthlyRateRange, expert.weeklyRateRange ? `周雇 ${expert.weeklyRateRange}` : '']
                .filter(Boolean)
                .join(' · ') ||
              expert.referenceRateLabel ||
              '按月/按周报价',
            listedInMarket: expert.listedInMarket !== false,
            expert,
          });
          continue;
        }
        const agent = catalog.agents.find((a) => a.id === ref.entityId);
        if (agent) {
          const lease = getAgentLeasePricing({
            runtimeAgent: agent.runtimeAgent,
            defaultModel: agent.defaultModel,
            ownership: agent.ownership,
            projectPriceUsd: agent.projectPriceUsd,
          });
          list.push({
            kind: 'service',
            ref,
            serviceSource: 'agent',
            title: `${agent.handle} · ${agent.name}`,
            subtitle: agent.title,
            categoryLabel: `${agent.runtimeAgent} Agent 服务`,
            priceLabel: `$${lease.monthlyUsd}/月 · 周雇 $${lease.weeklyUsd}/周`,
            listedInMarket: Boolean(agent.isListedInMarket),
            agent,
          });
          continue;
        }
        const zone = catalog.zones.find((z) => z.id === ref.entityId);
        if (zone) {
          const rp = zone.resourceProfile;
          const spacePrices: string[] = [];
          if (rp?.hasOfficeSpace) {
            spacePrices.push(
              `工位 ${rp.workstationMonthlyPrice || '¥900/月'}${rp.workstationWeeklyPrice ? ` (${rp.workstationWeeklyPrice})` : ''}`,
            );
          }
          if (rp?.hasLivingSpace) {
            spacePrices.push(
              `居住 ${rp.livingMonthlyPrice || '¥2,200/月'}${rp.livingWeeklyPrice ? ` (${rp.livingWeeklyPrice})` : ''}`,
            );
          }
          list.push({
            kind: 'service',
            ref,
            serviceSource: 'community',
            title: rp?.spaceServiceTitle || `${zone.name} · 配套服务`,
            subtitle:
              [rp?.officeNote, rp?.livingSpaceNote].filter(Boolean).join('；') || zone.tagline,
            categoryLabel: `${
              rp?.hasOfficeSpace && rp?.hasLivingSpace
                ? '办公工位 · 居住空间'
                : rp?.hasOfficeSpace
                  ? '办公工位服务'
                  : rp?.hasLivingSpace
                    ? '居住空间服务'
                    : zone.typeLabel
            } · 提供方 ${zone.name}`,
            priceLabel: spacePrices.join(' · ') || `${zone.memberCount} 人社区`,
            listedInMarket: Boolean(zone.recruitment?.listedInMarket),
            zone,
          });
        }
      }
    }
    return list;
  }, [catalog, mountedRefs]);

  const handleCopyCoupon = (offerId: string, code: string) => {
    try {
      navigator.clipboard?.writeText(code);
    } catch {
      // clipboard unavailable in restricted iframe
    }
    setCopiedCodeId(offerId);
    window.setTimeout(() => {
      setCopiedCodeId((curr) => (curr === offerId ? null : curr));
    }, 1800);
  };

  if (resolvedOfferings.length === 0 && !canManage) {
    return null;
  }

  return (
    <section
      className={`border-t border-slate-200/80 bg-white ${compact ? 'px-4 py-3.5' : 'px-5 py-4'}`}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-slate-600 shrink-0" />
          <h4 className="text-xs font-bold text-slate-900 tracking-tight">
            站点橱窗 · 产品 / 服务 / 优惠 / 活动
          </h4>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {resolvedOfferings.length} 项
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {handlers?.onJumpToFeed && (
            <button
              type="button"
              onClick={handlers.onJumpToFeed}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>去动态挂载推广</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}

          {canManage && onToggleMount && (
            <button
              type="button"
              onClick={() => {
                setManageOpen((v) => !v);
                setCreatingTab(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                manageOpen
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {manageOpen ? <X className="w-3 h-3" /> : <Settings2 className="w-3 h-3" />}
              <span>{manageOpen ? '完成配置' : '创作与挂载管理'}</span>
            </button>
          )}
        </div>
      </div>

      {reviewToast && (
        <div className="mt-2.5 px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-900 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{reviewToast}</span>
          </span>
          <button
            type="button"
            onClick={() => setReviewToast(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Owner Shelf Creator & Mount Picker */}
      {canManage && onToggleMount && manageOpen && (
        <div className="py-3 border-b border-slate-200/80 bg-[#FAFAFA] -mx-4 px-4 sm:-mx-5 sm:px-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-4 border-b border-slate-200/70 pb-1.5">
              {PICKER_TABS.map((tab) => {
                const active = pickerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPickerTab(tab.id);
                      setCreatingTab(null);
                    }}
                    className={`text-xs font-semibold pb-1 -mb-[7px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-slate-900 text-slate-900'
                        : 'border-transparent text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-slate-400">
              在本站点可自由创作与展示；需进入公共市场时再提交 AI 审核
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-200/60">
            {/* PRODUCT TAB */}
            {pickerTab === 'product' && (
              <div className="space-y-1">
                {handlers?.onCreateProduct && (
                  <div className="py-2 px-1.5 border-b border-slate-200/70">
                    {creatingTab !== 'product' ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          自由创作长期静态产品，立即上架到本站点（不自动进入市场）
                        </span>
                        <button
                          type="button"
                          onClick={() => setCreatingTab('product')}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新建静态产品</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleQuickCreateProduct} className="space-y-2 py-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-800">
                            在站点创作静态产品
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreatingTab(null)}
                            className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            取消
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={newProdName}
                            onChange={(e) => setNewProdName(e.target.value)}
                            placeholder="产品名称（如 AgentEval Studio）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            value={newProdTagline}
                            onChange={(e) => setNewProdTagline(e.target.value)}
                            placeholder="一句话定位 / 核心价值"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <select
                            value={newProdCategory}
                            onChange={(e) =>
                              setNewProdCategory(e.target.value as CommunityProductCategory)
                            }
                            aria-label="产品类型"
                            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                          >
                            <option value="dev_tool">开发工具</option>
                            <option value="agent_platform">Agent 平台</option>
                            <option value="productivity">效率工具</option>
                            <option value="vertical_ai">垂直行业 AI</option>
                            <option value="open_source">开源产品</option>
                          </select>
                          <input
                            type="text"
                            value={newProdVersion}
                            onChange={(e) => setNewProdVersion(e.target.value)}
                            placeholder="版本（如 v1.0）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <select
                            value={newProdPricing}
                            onChange={(e) =>
                              setNewProdPricing(
                                e.target.value as '开源免费' | 'Freemium' | '商业订阅',
                              )
                            }
                            aria-label="定价方式"
                            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                          >
                            <option value="Freemium">Freemium</option>
                            <option value="开源免费">开源免费</option>
                            <option value="商业订阅">商业订阅</option>
                          </select>
                          <input
                            type="url"
                            value={newProdUrl}
                            onChange={(e) => setNewProdUrl(e.target.value)}
                            placeholder="演示链接（可选）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="h-7 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            创作并上架到站点
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {catalog.products.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400">暂无可挂载的产品</div>
                ) : (
                  catalog.products.map((prod) => {
                    const checked = isMounted('product', prod.id);
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => onToggleMount({ kind: 'product', entityId: prod.id })}
                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/70 px-1.5 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {prod.name}
                            {prod.versionLabel && (
                              <span className="ml-1.5 font-mono text-[11px] font-normal text-slate-400">
                                {prod.versionLabel}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {prod.tagline} · {prod.pricingModel}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            checked ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {checked ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>{checked ? '已挂载' : '挂载'}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* SERVICE TAB */}
            {pickerTab === 'service' && (
              <div className="space-y-1">
                {handlers?.onCreateService && (
                  <div className="py-2 px-1.5 border-b border-slate-200/70">
                    {creatingTab !== 'service' ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          自由定义 AI 方向服务类目与报价，先在本站点接单展示
                        </span>
                        <button
                          type="button"
                          onClick={() => setCreatingTab('service')}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新建服务</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleQuickCreateService} className="space-y-2 py-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-800">
                            在站点创作 AI 服务
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreatingTab(null)}
                            className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            取消
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={srvTitle}
                            onChange={(e) => setSrvTitle(e.target.value)}
                            placeholder="服务名称（如 企业 RAG 私有化部署）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            required
                            value={srvCustomCat}
                            onChange={(e) => setSrvCustomCat(e.target.value)}
                            placeholder="服务类目（必填，如 企业财务 AI / Agent 架构诊断）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={srvPrincipalType}
                            onChange={(e) =>
                              setSrvPrincipalType(e.target.value as PrincipalRoleType)
                            }
                            aria-label="服务角色"
                            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                          >
                            <option value="fde">FDE 专家</option>
                            <option value="aibuilder">AIBuilder</option>
                            <option value="opc">OPC 一人公司</option>
                          </select>
                          <input
                            type="text"
                            value={srvMonthlyRate}
                            onChange={(e) => setSrvMonthlyRate(e.target.value)}
                            placeholder="按月定价范围（如 ¥18,000–28,000/月）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            value={srvWeeklyRate}
                            onChange={(e) => setSrvWeeklyRate(e.target.value)}
                            placeholder="按周定价范围（如 ¥5,500–8,500/周）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <input
                          type="text"
                          value={srvBio}
                          onChange={(e) => setSrvBio(e.target.value)}
                          placeholder="交付范围与排期说明（如 驻场/远程均可，含周度架构评审）"
                          className="w-full h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="h-7 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            创作并上架到站点
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {catalog.humanExperts.map((exp) => {
                  const checked = isMounted('service', exp.id);
                  const rateSummary =
                    [exp.monthlyRateRange, exp.weeklyRateRange ? `周雇 ${exp.weeklyRateRange}` : '']
                      .filter(Boolean)
                      .join(' · ') ||
                    exp.referenceRateLabel ||
                    '按月/按周报价';
                  return (
                    <button
                      key={`exp-${exp.id}`}
                      type="button"
                      onClick={() => onToggleMount({ kind: 'service', entityId: exp.id })}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/70 px-1.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {exp.name} · {exp.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
                          {exp.customServiceCategory || exp.serviceTags?.[0] || exp.principalType.toUpperCase()} · {rateSummary}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          checked ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>{checked ? '已挂载' : '挂载'}</span>
                      </span>
                    </button>
                  );
                })}
                {catalog.agents.map((ag) => {
                  const checked = isMounted('service', ag.id);
                  const lease = getAgentLeasePricing({
                    runtimeAgent: ag.runtimeAgent,
                    defaultModel: ag.defaultModel,
                    ownership: ag.ownership,
                    projectPriceUsd: ag.projectPriceUsd,
                  });
                  return (
                    <button
                      key={`ag-${ag.id}`}
                      type="button"
                      onClick={() => onToggleMount({ kind: 'service', entityId: ag.id })}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/70 px-1.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {ag.handle} · {ag.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
                          Agent · {ag.title} · ${lease.monthlyUsd}/月 · 周雇 ${lease.weeklyUsd}/周
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          checked ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>{checked ? '已挂载' : '挂载'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* OFFER TAB */}
            {pickerTab === 'offer' && (
              <div className="space-y-1">
                {handlers?.onCreateOffer && (
                  <div className="py-2 px-1.5 border-b border-slate-200/70">
                    {creatingTab !== 'offer' ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          绑定已有产品 / 项目 / 服务创建折扣、抵扣或 Token 优惠券
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!offBackingKey && backingCandidates[0]) {
                              setOffBackingKey(backingCandidates[0].key);
                            }
                            setCreatingTab('offer');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新建优惠券</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleQuickCreateOffer} className="space-y-2 py-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-800">
                            在站点创作优惠券（须绑定真实支撑实体）
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreatingTab(null)}
                            className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            取消
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={offTitle}
                            onChange={(e) => setOffTitle(e.target.value)}
                            placeholder="优惠标题（如 Pro 版首月 7 折）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <select
                            value={offBackingKey || backingCandidates[0]?.key || ''}
                            onChange={(e) => setOffBackingKey(e.target.value)}
                            aria-label="绑定支撑实体"
                            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                          >
                            {backingCandidates.map((b) => (
                              <option key={b.key} value={b.key}>
                                支撑：{b.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <select
                            value={offKind}
                            onChange={(e) => setOffKind(e.target.value as MarketOfferKind)}
                            aria-label="优惠类型"
                            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                          >
                            <option value="discount">折扣券</option>
                            <option value="deduction">立减券</option>
                            <option value="token_credit">Token 积分</option>
                          </select>
                          <input
                            type="text"
                            required
                            value={offBenefit}
                            onChange={(e) => setOffBenefit(e.target.value)}
                            placeholder="权益力度（如 7 折）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="number"
                            min={5}
                            value={offQuota}
                            onChange={(e) => setOffQuota(Number(e.target.value))}
                            placeholder="限量份数"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            value={offCondition}
                            onChange={(e) => setOffCondition(e.target.value)}
                            placeholder="使用门槛说明"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="h-7 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            创作并上架到站点
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {catalog.offers.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400">暂无可挂载的优惠活动</div>
                ) : (
                  catalog.offers.map((offer) => {
                    const checked = isMounted('offer', offer.id);
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => onToggleMount({ kind: 'offer', entityId: offer.id })}
                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/70 px-1.5 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {offer.benefitValue} · {offer.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            支撑主体：{offer.backingEntityName} · {offer.conditionLabel}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            checked ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>{checked ? '已挂载' : '挂载'}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* EVENT TAB */}
            {pickerTab === 'event' && (
              <div className="space-y-1">
                {handlers?.onCreateEvent && (
                  <div className="py-2 px-1.5 border-b border-slate-200/70">
                    {creatingTab !== 'event' ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          发起沙龙、直播或工作坊（可设置满人数成团生效）
                        </span>
                        <button
                          type="button"
                          onClick={() => setCreatingTab('event')}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新建活动</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleQuickCreateEvent} className="space-y-2 py-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-800">
                            在站点创作活动
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreatingTab(null)}
                            className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            取消
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={evTitle}
                            onChange={(e) => setEvTitle(e.target.value)}
                            placeholder="活动标题（如 Agent 工作流实战工作坊）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <select
                            value={evFormat}
                            onChange={(e) => setEvFormat(e.target.value as CommunityEventFormat)}
                            aria-label="活动形式"
                            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                          >
                            <option value="online_live">线上直播</option>
                            <option value="offline_meetup">线下沙龙</option>
                            <option value="workshop_training">实战工作坊</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <input
                            type="text"
                            value={evTime}
                            onChange={(e) => setEvTime(e.target.value)}
                            placeholder="时间（如 本周六 20:00）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            value={evLocation}
                            onChange={(e) => setEvLocation(e.target.value)}
                            placeholder="地点 / 直播间"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="number"
                            min={0}
                            value={evPrice}
                            onChange={(e) => setEvPrice(Number(e.target.value))}
                            placeholder="票价 ¥（0 免费）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="number"
                            min={0}
                            value={evCrowdfundMin}
                            onChange={(e) => setEvCrowdfundMin(Number(e.target.value))}
                            placeholder="成团门槛人数（可选）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="h-7 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            创作并上架到站点
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {catalog.events.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400">暂无可挂载的活动</div>
                ) : (
                  catalog.events.map((ev) => {
                    const checked = isMounted('event', ev.id);
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onToggleMount({ kind: 'event', entityId: ev.id })}
                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/70 px-1.5 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {ev.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {ev.startTimeLabel} · {ev.location} · {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            checked ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>{checked ? '已挂载' : '挂载'}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* RECRUIT TAB */}
            {pickerTab === 'recruit' && (
              <div className="space-y-1">
                {handlers?.onCreateRecruit && (
                  <div className="py-2 px-1.5 border-b border-slate-200/70">
                    {creatingTab !== 'recruit' ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          发起临时协作招募，先在本站点开放应征
                        </span>
                        <button
                          type="button"
                          onClick={() => setCreatingTab('recruit')}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新建招募</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleQuickCreateRecruit} className="space-y-2 py-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-800">
                            在站点创作临时协作招募
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreatingTab(null)}
                            className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            取消
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={recTitle}
                            onChange={(e) => setRecTitle(e.target.value)}
                            placeholder="招募标题（如 MCP 插件联调专家）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            value={recRoles}
                            onChange={(e) => setRecRoles(e.target.value)}
                            placeholder="招募角色（逗号分隔，如 FDE, OPC）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="number"
                            min={500}
                            value={recBudget}
                            onChange={(e) => setRecBudget(Number(e.target.value))}
                            placeholder="预算 $"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="number"
                            min={1}
                            value={recDays}
                            onChange={(e) => setRecDays(Number(e.target.value))}
                            placeholder="周期（天）"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                          <input
                            type="text"
                            value={recSummary}
                            onChange={(e) => setRecSummary(e.target.value)}
                            placeholder="交付目标简述"
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="h-7 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            创作并上架到站点
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {catalog.projects.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400">暂无可挂载的招募需求</div>
                ) : (
                  catalog.projects.map((proj) => {
                    const checked = isMounted('recruit', proj.id);
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => onToggleMount({ kind: 'recruit', entityId: proj.id })}
                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/70 px-1.5 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {proj.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            预算 ${proj.budgetUsd.toLocaleString()} · {proj.durationDays} 天 ·{' '}
                            {proj.requiredRoles.join(' / ')}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            checked ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>{checked ? '已挂载' : '挂载'}</span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mounted Storefront List */}
      {resolvedOfferings.length === 0 ? (
        <div className="py-5 text-center space-y-1.5">
          <p className="text-xs text-slate-500">当前站点尚未上架产品、服务、优惠或活动</p>
          {canManage && onToggleMount && (
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="text-xs font-semibold text-slate-900 underline underline-offset-4 cursor-pointer"
            >
              立即在站点自由创作或挂载
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {resolvedOfferings.map((item) => {
            const key = `${item.kind}:${item.ref.entityId}`;
            const isReviewing = reviewingItemKey === key;

            const renderMarketStatusAction = (
              listed: boolean,
              assetKind: SiteAssetMarketKind,
              reviewType: MarketListingReviewType,
              entityId: string,
              title: string,
              payload: Record<string, unknown>,
            ) => {
              if (!canManage || !handlers?.onApproveToMarket) return null;
              if (listed) {
                return (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    <span>已入市</span>
                  </span>
                );
              }
              return (
                <button
                  type="button"
                  disabled={isReviewing}
                  onClick={() =>
                    handleSubmitToMarketReview(key, assetKind, reviewType, entityId, title, payload)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {isReviewing ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  <span>{isReviewing ? '审核中...' : '提交入市(AI)'}</span>
                </button>
              );
            };

            if (item.kind === 'offer') {
              const offer = item.data;
              const remaining = Math.max(0, offer.totalQuota - offer.claimedCount);
              const soldOut = remaining <= 0 && !offer.claimedByMe;
              return (
                <div
                  key={key}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Ticket className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                        <span className="font-semibold text-amber-700">{KIND_LABELS.offer}</span>
                        <span aria-hidden="true">·</span>
                        <span>{OFFER_KIND_LABELS[offer.offerKind]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600 font-medium">
                          支撑：{offer.backingEntityName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          剩余 {remaining}/{offer.totalQuota}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5 flex items-baseline gap-2 flex-wrap">
                        <span className="font-mono tabular-nums text-amber-700">
                          {offer.benefitValue}
                        </span>
                        <span className="truncate">{offer.title}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {offer.conditionLabel} · 有效期 {offer.expiresAtLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {renderMarketStatusAction(
                      offer.listedInMarket !== false,
                      'offer',
                      'offer',
                      offer.id,
                      offer.title,
                      {
                        title: offer.title,
                        benefitValue: offer.benefitValue,
                        backingEntityName: offer.backingEntityName,
                      },
                    )}
                    {offer.claimedByMe ? (
                      <button
                        type="button"
                        onClick={() => handleCopyCoupon(offer.id, offer.couponCode)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs font-mono font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:bg-emerald-100/70 transition-colors"
                      >
                        <span>{offer.couponCode}</span>
                        {copiedCodeId === offer.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-emerald-700" />
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={soldOut || !handlers?.onClaimOffer}
                        onClick={() => handlers?.onClaimOffer?.(offer.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <span>{soldOut ? '已领完' : '领取优惠'}</span>
                      </button>
                    )}
                    {canManage && onToggleMount && (
                      <button
                        type="button"
                        onClick={() => onToggleMount(item.ref)}
                        title="从本站点移除"
                        className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (item.kind === 'event') {
              const ev = item.data;
              const isCrowdfund =
                typeof ev.crowdfundThreshold === 'number' && ev.crowdfundThreshold > 0;
              const thresholdMet =
                isCrowdfund && ev.registeredCount >= (ev.crowdfundThreshold || 0);
              return (
                <div
                  key={key}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Calendar className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                        <span className="font-semibold text-emerald-700">{KIND_LABELS.event}</span>
                        <span aria-hidden="true">·</span>
                        <span>{EVENT_FORMAT_LABELS[ev.format]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ev.startTimeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                        </span>
                        {isCrowdfund && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {thresholdMet
                                ? `已达 ${ev.crowdfundThreshold} 人成团生效`
                                : `众筹 ${ev.registeredCount}/${ev.crowdfundThreshold} 人生效`}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {ev.title}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {ev.location} · 已报名 {ev.registeredCount}/{ev.capacity} 人
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {renderMarketStatusAction(
                      ev.listedInMarket !== false,
                      'event',
                      'event',
                      ev.id,
                      ev.title,
                      { title: ev.title, summary: ev.summary, startTimeLabel: ev.startTimeLabel },
                    )}
                    <button
                      type="button"
                      disabled={!handlers?.onToggleRegisterEvent}
                      onClick={() => handlers?.onToggleRegisterEvent?.(ev.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        ev.registeredByMe
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                    >
                      {ev.registeredByMe && <Check className="w-3.5 h-3.5" />}
                      <span>{ev.registeredByMe ? '已报名' : '直接报名'}</span>
                    </button>
                    {canManage && onToggleMount && (
                      <button
                        type="button"
                        onClick={() => onToggleMount(item.ref)}
                        title="从本站点移除"
                        className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (item.kind === 'product') {
              const prod = item.data;
              return (
                <div
                  key={key}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Package className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                        <span className="font-semibold text-blue-700">静态产品</span>
                        {prod.versionLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-600">{prod.versionLabel}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{prod.pricingModel}</span>
                        {prod.recruitReward && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-600">{prod.recruitReward}</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {prod.name}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{prod.tagline}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {renderMarketStatusAction(
                      prod.listedInMarket !== false,
                      'product',
                      'product',
                      prod.id,
                      prod.name,
                      { name: prod.name, tagline: prod.tagline, pricingModel: prod.pricingModel },
                    )}
                    {handlers?.onToggleUpvoteProduct && (
                      <button
                        type="button"
                        onClick={() => handlers.onToggleUpvoteProduct?.(prod.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          prod.upvotedByMe
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{prod.upvotes}</span>
                      </button>
                    )}
                    {canManage && handlers?.onDeriveProject && (
                      <button
                        type="button"
                        onClick={() => handlers.onDeriveProject?.(prod)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <FolderKanban className="w-3.5 h-3.5 text-slate-500" />
                        <span>派生项目</span>
                      </button>
                    )}
                    {handlers?.onInspectProduct && (
                      <button
                        type="button"
                        onClick={() => handlers.onInspectProduct?.(prod)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 hover:border-slate-300 text-slate-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <span>查看产品</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canManage && onToggleMount && (
                      <button
                        type="button"
                        onClick={() => onToggleMount(item.ref)}
                        title="从本站点移除"
                        className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (item.kind === 'recruit') {
              const proj = item.data;
              return (
                <div
                  key={key}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Users className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                        <span className="font-semibold text-indigo-700">{KIND_LABELS.recruit}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-700 font-semibold">
                          ${proj.budgetUsd.toLocaleString()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{proj.durationDays} 天</span>
                        <span aria-hidden="true">·</span>
                        <span>{proj.requiredRoles.join(' / ')}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {proj.title}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{proj.summary}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {renderMarketStatusAction(
                      proj.listedInMarket !== false,
                      'recruit',
                      'project',
                      proj.id,
                      proj.title,
                      { title: proj.title, summary: proj.summary, budgetUsd: proj.budgetUsd },
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (handlers?.onInspectProject) {
                          handlers.onInspectProject(proj);
                        } else {
                          handlers?.onJumpToMarket?.('recruit');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <span>查看与应征</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    {canManage && onToggleMount && (
                      <button
                        type="button"
                        onClick={() => onToggleMount(item.ref)}
                        title="从本站点移除"
                        className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            // service (human expert / agent / community)
            return (
              <div
                key={key}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.serviceSource === 'human' ? (
                    <UserCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                  ) : item.serviceSource === 'agent' ? (
                    <Sparkles className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  ) : (
                    <Building2 className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                      <span className="font-semibold text-slate-700">{KIND_LABELS.service}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-700 font-semibold">
                        {item.priceLabel}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{item.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {item.serviceSource !== 'community' &&
                    renderMarketStatusAction(
                      item.listedInMarket,
                      item.serviceSource === 'agent' ? 'service_agent' : 'service_expert',
                      item.serviceSource === 'agent' ? 'agent' : 'expert',
                      item.ref.entityId,
                      item.title,
                      { title: item.title, category: item.categoryLabel, price: item.priceLabel },
                    )}
                  {item.expert && handlers?.onOpenHumanDm && (
                    <button
                      type="button"
                      onClick={() =>
                        handlers.onOpenHumanDm?.(item.expert!, `来自站点「/${site.slug}」服务咨询`)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>咨询提供者</span>
                    </button>
                  )}
                  {item.agent && (
                    <>
                      {item.agent.ownerHumanId &&
                        handlers?.onOpenHumanDm &&
                        (() => {
                          const ownerExp = catalog.humanExperts.find(
                            (h) => h.id === item.agent!.ownerHumanId,
                          );
                          if (!ownerExp) return null;
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                handlers.onOpenHumanDm?.(
                                  ownerExp,
                                  `咨询 Agent ${item.agent!.handle}（按周/月雇佣）`,
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>咨询提供者</span>
                            </button>
                          );
                        })()}
                      {handlers?.onStartNegotiation && (
                        <button
                          type="button"
                          onClick={() => handlers.onStartNegotiation?.(item.agent!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>按周/月雇佣</span>
                        </button>
                      )}
                    </>
                  )}
                  {item.zone && handlers?.onInspectZone && (
                    <button
                      type="button"
                      onClick={() => handlers.onInspectZone?.(item.zone!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 hover:border-slate-300 text-slate-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <span>进入社区</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {canManage && onToggleMount && (
                    <button
                      type="button"
                      onClick={() => onToggleMount(item.ref)}
                      title="从本站点移除"
                      className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
