import { useEffect, useState } from 'react';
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
  Rocket,
  Settings2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityProduct,
  CommunityZone,
  EntitySiteConfig,
  ProjectKind,
  ServiceMarketSection,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  formatFreeDomainUrl,
  isSafeHttpUrl,
  sanitizeSiteSlug,
} from '../../utils/entitySite';
import { EntitySiteConfigModal } from './EntitySiteConfigModal';
import {
  SiteStorefrontPanel,
  type SiteStorefrontCatalog,
  type SiteStorefrontHandlers,
} from './SiteStorefrontPanel';
import type { SiteMountedOfferingRef } from '../../types/agentnexus';

export interface ProjectShowcaseTarget {
  id: string;
  title: string;
  projectKind: ProjectKind;
  tagline: string;
  summary: string;
  ownerName: string;
  ownerHandle?: string;
  ownerRole?: string;
  versionLabel?: string;
  pricingOrBudgetLabel?: string;
  cycleOrSlotsLabel?: string;
  websiteUrl?: string;
  highlights?: string[];
  sourceZoneId?: string;
  linkedWorkspaceId?: string;
  /** Whether this project has active market opportunities to jump to */
  marketSection?: ServiceMarketSection;
  marketCtaLabel?: string;
  isMine?: boolean;
}

export const PROJECT_KIND_META: Record<ProjectKind, { label: string; cls: string }> = {
  delivery: { label: '交付型项目', cls: 'text-blue-700' },
  product: { label: '产品型项目', cls: 'text-emerald-700' },
  open_source: { label: '开源项目', cls: 'text-indigo-700' },
  venture: { label: '孵化型项目', cls: 'text-violet-700' },
};

export function buildShowcaseFromZoneProject(proj: ZoneProjectOpportunity): ProjectShowcaseTarget {
  return {
    id: proj.id,
    title: proj.title,
    projectKind: proj.projectKind || 'delivery',
    tagline:
      proj.tagline ||
      `预计 ${proj.durationDays} 天交付 · 需求角色：${proj.requiredRoles.join(' / ')}`,
    summary: proj.summary,
    ownerName: proj.publisher,
    ownerRole: '项目发起方',
    versionLabel: proj.versionLabel,
    pricingOrBudgetLabel: `预算参考 $${proj.budgetUsd.toLocaleString('en-US')}`,
    cycleOrSlotsLabel: `周期 ${proj.durationDays} 天`,
    websiteUrl: proj.websiteUrl,
    highlights: proj.highlights && proj.highlights.length > 0 ? proj.highlights : proj.requiredRoles,
    sourceZoneId: proj.zoneId !== 'zone_public' ? proj.zoneId : undefined,
    linkedWorkspaceId: proj.linkedWorkspaceId,
    marketSection: 'recruit',
    marketCtaLabel: '前往「市场 · 机会 → 招募合伙」响应',
    isMine: proj.direction === 'published_by_me',
  };
}

export function buildShowcaseFromProductProject(prod: CommunityProduct): ProjectShowcaseTarget {
  const hasCrowdfund =
    prod.recruitModes?.includes('crowdfunding') || prod.recruitModes?.includes('beta_tester');
  return {
    id: prod.id,
    title: prod.name,
    projectKind: prod.category === 'open_source' ? 'open_source' : 'product',
    tagline: prod.tagline,
    summary: prod.summary,
    ownerName: prod.creatorName,
    ownerHandle: prod.creatorHandle,
    ownerRole: prod.creatorTags.slice(0, 2).join(' · ') || '项目主理人',
    pricingOrBudgetLabel: prod.pricingModel,
    cycleOrSlotsLabel: prod.recruitSlots ? `开放共创/体验 ${prod.recruitSlots} 席` : '持续迭代中',
    websiteUrl: prod.websiteUrl,
    highlights: prod.highlights,
    sourceZoneId: prod.sourceZoneId,
    marketSection: hasCrowdfund ? 'crowdfund' : 'recruit',
    marketCtaLabel: hasCrowdfund
      ? '前往「市场 · 机会 → 众筹体验」参与'
      : '前往「市场 · 机会 → 招募合伙」申请共创',
    isMine: prod.creatorExpertId === 'human_me',
  };
}

interface ProjectShowcaseModalProps {
  target: ProjectShowcaseTarget | null;
  zones: CommunityZone[];
  siteConfig?: EntitySiteConfig;
  onSaveSiteConfig?: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
  storefront?: {
    catalog: SiteStorefrontCatalog;
    handlers?: SiteStorefrontHandlers;
    onToggleMount?: (
      entityKey: string,
      ref: SiteMountedOfferingRef,
      mode?: 'toggle' | 'add',
      fallbackMeta?: {
        entityKind: EntitySiteConfig['entityKind'];
        entityId: string;
        ownerName: string;
      },
    ) => void;
  };
  onClose: () => void;
  onJumpToMarketSection?: (section: ServiceMarketSection) => void;
  onOpenProjectChat?: (workspaceId: string) => void;
  onJumpToKanban?: (workspaceId?: string) => void;
  onInspectCommunity?: (zoneId: string) => void;
}

export function ProjectShowcaseModal({
  target,
  zones,
  siteConfig,
  onSaveSiteConfig,
  storefront,
  onClose,
  onJumpToMarketSection,
  onOpenProjectChat,
  onJumpToKanban,
  onInspectCommunity,
}: ProjectShowcaseModalProps) {
  const hasVibeSite = Boolean(siteConfig?.mode === 'vibe' && siteConfig.customHtml?.trim());
  const [viewMode, setViewMode] = useState<'vibe' | 'standard'>('standard');
  const [configOpen, setConfigOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    setViewMode(hasVibeSite ? 'vibe' : 'standard');
    setCopiedUrl(false);
  }, [hasVibeSite, target?.id]);

  if (!target) return null;

  const kindMeta = PROJECT_KIND_META[target.projectKind] || PROJECT_KIND_META.delivery;
  const hostZone = target.sourceZoneId ? zones.find((z) => z.id === target.sourceZoneId) : undefined;
  const resolvedSlug = siteConfig?.slug || sanitizeSiteSlug(target.title, target.id);
  const freeDomainUrl = formatFreeDomainUrl(resolvedSlug);
  const safeExternalUrl = isSafeHttpUrl(target.websiteUrl) ? target.websiteUrl!.trim() : null;

  const handleCopyUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`https://${freeDomainUrl}`).catch(() => undefined);
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-[1px] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          className={`w-full ${
            hasVibeSite && viewMode === 'vibe' ? 'max-w-3xl' : 'max-w-xl'
          } rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden transition-[max-width] duration-200`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-slate-500">
                <span className={`font-semibold ${kindMeta.cls}`}>{kindMeta.label}</span>
                {target.versionLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-600">{target.versionLabel}</span>
                  </>
                )}
                {target.pricingOrBudgetLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-700 font-medium">
                      {target.pricingOrBudgetLabel}
                    </span>
                  </>
                )}
                {target.cycleOrSlotsLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{target.cycleOrSlotsLabel}</span>
                  </>
                )}
              </div>
              <h2 className="text-lg font-bold text-slate-950 leading-snug">{target.title}</h2>
              <p className="text-xs text-slate-500 leading-relaxed">{target.tagline}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭项目主页"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Restrained Free-Domain Site Strip (Address + Dual-Mode Toggle + Owner Config) */}
          <div className="px-6 py-2 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
            <div className="flex items-center gap-1.5 min-w-0 text-slate-500">
              <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-mono text-slate-600 truncate">{freeDomainUrl}</span>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 cursor-pointer shrink-0"
                title="复制空间站点路径"
              >
                {copiedUrl ? (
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

            <div className="flex items-center gap-2 shrink-0">
              {hasVibeSite && (
                <div className="inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewMode('vibe')}
                    className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                      viewMode === 'vibe'
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Vibe 站点
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('standard')}
                    className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                      viewMode === 'standard'
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    标准主页
                  </button>
                </div>
              )}

              {target.isMine && onSaveSiteConfig && (
                <button
                  type="button"
                  onClick={() => setConfigOpen(true)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>配置对外站点</span>
                </button>
              )}
            </div>
          </div>

          {/* Body: Sandboxed Vibe Site OR Clean Standard Homepage */}
          {hasVibeSite && viewMode === 'vibe' ? (
            <div className="bg-white max-h-[72vh] overflow-y-auto">
              <iframe
                title={`${target.title} 自由站点`}
                srcDoc={siteConfig!.customHtml!}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                className="w-full h-[46vh] min-h-[320px] border-0 bg-white block"
              />
              {storefront && siteConfig && (
                <SiteStorefrontPanel
                  site={siteConfig}
                  catalog={storefront.catalog}
                  handlers={storefront.handlers}
                  canManage={Boolean(target.isMine && storefront.onToggleMount)}
                  onToggleMount={
                    storefront.onToggleMount
                      ? (ref) => storefront.onToggleMount?.(siteConfig.entityKey, ref, 'toggle')
                      : undefined
                  }
                  compact
                />
              )}
            </div>
          ) : (
            <div className="px-6 py-5 space-y-5 max-h-[65vh] overflow-y-auto clean-scroll">
              {/* Owner & Host Community */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 text-xs">
                <div className="flex items-center gap-2 text-slate-600">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-semibold text-slate-900">{target.ownerName}</span>
                  {target.ownerRole && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500">{target.ownerRole}</span>
                    </>
                  )}
                </div>

                {hostZone ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectCommunity?.(hostZone.id);
                    }}
                    className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 font-medium cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>归属社区：{hostZone.name}</span>
                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>个人 / OPC 工作区项目</span>
                  </span>
                )}
              </div>

              {/* Public Introduction */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400 tracking-wide">
                  项目对外介绍
                </div>
                <p className="text-[13.5px] text-slate-700 leading-[1.7] whitespace-pre-wrap">
                  {target.summary}
                </p>
              </div>

              {/* Highlights */}
              {target.highlights && target.highlights.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-400 tracking-wide">
                    核心特性与方向
                  </div>
                  <ul className="space-y-1.5">
                    {target.highlights.map((item) => (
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

              {/* Project Site Mounted Storefront (优惠 / 活动 / 服务 / 产品 / 招募) */}
              {storefront &&
                siteConfig &&
                ((siteConfig.mountedOfferings && siteConfig.mountedOfferings.length > 0) ||
                  Boolean(target.isMine && storefront.onToggleMount)) && (
                  <div className="rounded-xl border border-slate-200/85 overflow-hidden">
                    <SiteStorefrontPanel
                      site={siteConfig}
                      catalog={storefront.catalog}
                      handlers={storefront.handlers}
                      canManage={Boolean(target.isMine && storefront.onToggleMount)}
                      onToggleMount={
                        storefront.onToggleMount
                          ? (ref) =>
                              storefront.onToggleMount?.(siteConfig.entityKey, ref, 'toggle')
                          : undefined
                      }
                      compact
                    />
                  </div>
                )}

              {/* External Website / Demo (strictly validated http/https) */}
              {safeExternalUrl && (
                <div className="pt-1">
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>外部演示链接：{safeExternalUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              )}

              {/* Boundary Hint */}
              <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-[11.5px] text-slate-500 leading-relaxed">
                当前展示为项目对外主页（不含内部研发群聊与私密任务看板）。如需参与交付、联创分销或早鸟众筹，请前往「市场 · 机会」提交撮合申请，录用后自动开放对内协作空间。
              </div>
            </div>
          )}

          {/* Trusted Platform Footer Bar (always hosted outside iframe to prevent spoofing) */}
          {(siteConfig?.showNativeTrustBar ?? true) && (
            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {target.isMine && target.linkedWorkspaceId && onOpenProjectChat && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProjectChat(target.linkedWorkspaceId!);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>进入内部项目群</span>
                  </button>
                )}
                {target.isMine && target.linkedWorkspaceId && onJumpToKanban && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToKanban(target.linkedWorkspaceId);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <FolderKanban className="w-3.5 h-3.5" />
                    <span>工作看板</span>
                  </button>
                )}
                {hasVibeSite && viewMode === 'vibe' && hostZone && onInspectCommunity && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectCommunity(hostZone.id);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>归属社区：{hostZone.name}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {target.marketSection && onJumpToMarketSection && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToMarketSection(target.marketSection!);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>{target.marketCtaLabel || '前往市场机会参与'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {onSaveSiteConfig && (
        <EntitySiteConfigModal
          open={configOpen}
          seed={{
            entityKind: 'project',
            entityId: target.id,
            title: target.title,
            tagline: target.tagline,
            summary: target.summary,
            ownerName: target.ownerName,
            highlights: target.highlights,
            defaultSlug: resolvedSlug,
          }}
          existing={siteConfig}
          onClose={() => setConfigOpen(false)}
          onSave={onSaveSiteConfig}
        />
      )}
    </>
  );
}
