import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  Copy,
  FolderKanban,
  Layers,
  MessageSquare,
  Package,
  Plus,
  Settings2,
  Sparkles,
  Ticket,
  ThumbsUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  EntitySiteConfig,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  PublishCommunityProductInput,
  SiteMountedOfferingKind,
  SiteMountedOfferingRef,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';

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
  { id: 'offer', label: '优惠' },
  { id: 'product', label: '产品' },
  { id: 'service', label: '服务' },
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
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdTagline, setNewProdTagline] = useState('');
  const [newProdPricing, setNewProdPricing] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [newProdVersion, setNewProdVersion] = useState('v1.0');
  const [newProdCategory, setNewProdCategory] = useState<CommunityProductCategory>('dev_tool');
  const [newProdUrl, setNewProdUrl] = useState('');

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
      skipAutoPost: true,
    });
    setNewProdName('');
    setNewProdTagline('');
    setNewProdUrl('');
    setCreatingProduct(false);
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
            priceLabel: expert.referenceRateLabel || '按项目/里程碑报价',
            expert,
          });
          continue;
        }
        const agent = catalog.agents.find((a) => a.id === ref.entityId);
        if (agent) {
          list.push({
            kind: 'service',
            ref,
            serviceSource: 'agent',
            title: `${agent.handle} · ${agent.name}`,
            subtitle: agent.title,
            categoryLabel: `${agent.runtimeAgent} Agent 服务`,
            priceLabel: `$${agent.projectPriceUsd.toLocaleString()}/项目`,
            agent,
          });
          continue;
        }
        const zone = catalog.zones.find((z) => z.id === ref.entityId);
        if (zone) {
          list.push({
            kind: 'service',
            ref,
            serviceSource: 'community',
            title: zone.name,
            subtitle: zone.tagline,
            categoryLabel: zone.typeLabel,
            priceLabel: `${zone.memberCount} 人社区`,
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
              <span>去动态推广</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}

          {canManage && onToggleMount && (
            <button
              type="button"
              onClick={() => setManageOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                manageOpen
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {manageOpen ? <X className="w-3 h-3" /> : <Settings2 className="w-3 h-3" />}
              <span>{manageOpen ? '完成配置' : '管理站点挂载'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Owner Mount Picker */}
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
                    onClick={() => setPickerTab(tab.id)}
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
              勾选即刻上架到本站点橱窗，与市场共享同一底层实体
            </span>
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-200/60">
            {pickerTab === 'offer' &&
              (catalog.offers.length === 0 ? (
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
              ))}

            {pickerTab === 'product' && (
              <div className="space-y-1">
                {handlers?.onCreateProduct && (
                  <div className="py-2 px-1.5 border-b border-slate-200/70">
                    {!creatingProduct ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          产品为长期静态资产，可直接在本站点货架新建上架
                        </span>
                        <button
                          type="button"
                          onClick={() => setCreatingProduct(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>新建静态产品上架</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleQuickCreateProduct} className="space-y-2 py-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-800">
                            新建静态产品并挂载到本站点
                          </span>
                          <button
                            type="button"
                            onClick={() => setCreatingProduct(false)}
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
                            创建并上架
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

            {pickerTab === 'service' && (
              <>
                {catalog.humanExperts.map((exp) => {
                  const checked = isMounted('service', exp.id);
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
                        <div className="text-[11px] text-slate-400 truncate">
                          专家服务 · {exp.customServiceCategory || exp.serviceTags?.[0] || exp.principalType.toUpperCase()} · {exp.referenceRateLabel || '按项目报价'}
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
                        <div className="text-[11px] text-slate-400 truncate">
                          Agent 服务 · {ag.title} · ${ag.projectPriceUsd.toLocaleString()}/项目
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
              </>
            )}

            {pickerTab === 'event' &&
              (catalog.events.length === 0 ? (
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
              ))}

            {pickerTab === 'recruit' &&
              (catalog.projects.length === 0 ? (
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
              ))}
          </div>
        </div>
      )}

      {/* Mounted Storefront List */}
      {resolvedOfferings.length === 0 ? (
        <div className="py-5 text-center space-y-1.5">
          <p className="text-xs text-slate-500">当前站点尚未挂载产品、服务、优惠或活动</p>
          {canManage && onToggleMount && (
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="text-xs font-semibold text-slate-900 underline underline-offset-4 cursor-pointer"
            >
              立即勾选要上架的项目
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {resolvedOfferings.map((item) => {
            const key = `${item.kind}:${item.ref.entityId}`;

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

                  <div className="flex items-center gap-2 shrink-0">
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

                  <div className="flex items-center gap-2 shrink-0">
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

                  <div className="flex items-center gap-2 shrink-0">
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

                  <div className="flex items-center gap-2 shrink-0">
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

                <div className="flex items-center gap-2 shrink-0">
                  {item.expert && handlers?.onOpenHumanDm && (
                    <button
                      type="button"
                      onClick={() =>
                        handlers.onOpenHumanDm?.(item.expert!, `来自站点「/${site.slug}」服务咨询`)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>1v1 预约联系</span>
                    </button>
                  )}
                  {item.agent && handlers?.onStartNegotiation && (
                    <button
                      type="button"
                      onClick={() => handlers.onStartNegotiation?.(item.agent!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI 约谈报价</span>
                    </button>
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
