import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Blocks,
  Bot,
  CalendarDays,
  Check,
  Copy,
  Cpu,
  FolderKanban,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Pin,
  Plus,
  Power,
  RefreshCw,
  Rocket,
  ThumbsUp,
  Trash2,
  UserMinus,
  Users,
  XCircle,
} from 'lucide-react';
import { COMMUNITY_ORG_CATEGORY_META } from '../../data/initialData';
import type {
  CommunityEvent,
  CommunityEventFormat,
  CommunityPost,
  CommunityProduct,
  CommunityProductCategory,
  CommunityResourceAccessLevel,
  CommunityResourceGrant,
  CommunityZone,
  ComputeNode,
  ContentVisibility,
  DeriveProjectFromProductInput,
  EntitySiteConfig,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  MarketSkill,
  ProjectWorkspace,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  SiteAssetMarketKind,
  SiteMountedOfferingRef,
  SpaceJoinApplication,
  SpaceMemberRole,
  StorageVolume,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  buildEntitySiteKey,
  formatFreeDomainUrl,
  sanitizeSiteSlug,
} from '../../utils/entitySite';
import { EmbeddedSiteWorkspace } from '../community/EmbeddedSiteWorkspace';
import { ProductAssetModal } from '../community/ProductAssetModal';
import { EntityTitleDropdown, type EntitySwitcherItem } from './FlatEntitySwitcher';

interface SpaceGroupsPanelProps {
  zones: CommunityZone[];
  joinedZoneIds: string[];
  allAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  communityPosts: CommunityPost[];
  communityProducts?: CommunityProduct[];
  marketOffers?: MarketOffer[];
  workspaces?: ProjectWorkspace[];
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  spaceApplications?: SpaceJoinApplication[];
  computeNodes: ComputeNode[];
  storageVolumes: StorageVolume[];
  marketSkills: MarketSkill[];
  selectedZoneSeed?: string | null;
  onClearSelectedZoneSeed?: () => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onStartNegotiation?: (agentId: string) => void;
  onOpenHumanDm?: (expertId: string) => void;
  onClaimZoneProject?: (oppId: string) => string;
  onEnterProjectChat?: (projectId: string) => void;
  onJumpToKanban?: (workspaceId?: string) => void;
  onOpenMarket?: () => void;
  onPublishProduct?: (input: PublishCommunityProductInput) => string;
  onPublishExpertService?: (input: PublishExpertServiceInput) => string;
  onPublishOffer?: (input: PublishMarketOfferInput) => string;
  onPublishEvent?: (
    input: PublishCommunityEventInput,
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onPublishZoneProject?: (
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
  onApproveAssetToMarket?: (
    kind: SiteAssetMarketKind,
    entityId: string,
    reviewNote?: string,
  ) => void;
  onDeriveProjectFromProduct?: (input: DeriveProjectFromProductInput) => string;
  onToggleUpvoteProduct?: (productId: string) => void;
  onClaimOffer?: (offerId: string) => void;
  onUpdateOpportunityVisibility?: (
    kind: 'project' | 'event' | 'product',
    id: string,
    visibility: ContentVisibility,
  ) => void;
  onToggleRegisterEvent?: (eventId: string, note?: string) => void;
  // Inline role-based operations (Admin / Member)
  onToggleJoinZone?: (zoneId: string) => void;
  onUpdateZoneInviteCode?: (zoneId: string, newCode: string) => void;
  onTogglePinPost?: (postId: string) => void;
  onDeleteCommunityPost?: (postId: string) => void;
  onUpdateCommunityResourceGrant?: (
    zoneId: string,
    grantId: string,
    patch: Partial<Pick<CommunityResourceGrant, 'accessLevel' | 'quotaNote' | 'enabled'>>,
  ) => void;
  onRevokeCommunityResourceGrant?: (zoneId: string, grantId: string) => void;
  onResolveSpaceApplication?: (
    applicationId: string,
    decision: 'approved' | 'rejected',
    assignedRole?: SpaceMemberRole,
  ) => void;
  onUpdateSpaceMemberRole?: (zoneId: string, memberId: string, role: SpaceMemberRole) => void;
  onKickSpaceMember?: (zoneId: string, memberId: string) => void;
  onToggleSpaceAgentOnline?: (zoneId: string, agentId: string) => void;
  entitySites?: Record<string, EntitySiteConfig>;
  onSaveEntitySite?: (config: Omit<EntitySiteConfig, 'updatedAt'> & { versionNote?: string }) => void;
  onRestoreEntitySiteVersion?: (entityKey: string, versionId: string) => void;
  onToggleEntitySiteMount?: (
    entityKey: string,
    ref: SiteMountedOfferingRef,
    mode?: 'toggle' | 'add',
    fallbackMeta?: {
      entityKind: EntitySiteConfig['entityKind'];
      entityId: string;
      ownerName: string;
    },
  ) => void;
}

type CommunityTab =
  | 'summary'
  | 'products'
  | 'digest'
  | 'resources'
  | 'activities'
  | 'members'
  | 'site';

const PRODUCT_CATEGORY_LABELS: Record<CommunityProductCategory, string> = {
  dev_tool: '开发工具',
  agent_platform: 'Agent 平台',
  productivity: '效率工具',
  vertical_ai: '垂直行业 AI',
  open_source: '开源产品',
};

const ACCESS_LEVEL_LABELS: Record<CommunityResourceAccessLevel, string> = {
  owner_only: '仅主理层',
  core_and_above: '核心及以上可用',
  all_members: '全体成员可用',
};

const ROLE_LABELS: Record<SpaceMemberRole, string> = {
  owner: '主理层',
  core: '核心成员',
  member: '普通成员',
};

const EVENT_FORMAT_LABELS: Record<CommunityEventFormat, string> = {
  online_live: '线上直播',
  offline_meetup: '线下交流',
  workshop_training: '实战工作坊',
};

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

/**
 * 空间 · 社区（单社区主标题下拉切换 + 概要 Tab + 角色内联操作）
 * - 顶部与「空间 · 项目」完全同构：单行主标题下拉切换 + Tab 栏，取消常驻头部统计条；
 * - 概要 Tab 汇总社区定位、主理人、基础统计与邀请码；
 * - 主理人（我管理）在同视图内直接管理成员/审批/置顶/删除与共享资源权限；
 * - 普通成员（我参与）可直接认领项目、报名活动、使用共享资源及退出社区。
 */
export function SpaceGroupsPanel({
  zones,
  joinedZoneIds,
  allAgents,
  humanExperts,
  communityPosts,
  communityProducts = [],
  marketOffers = [],
  workspaces = [],
  zoneProjects,
  communityEvents,
  spaceApplications = [],
  computeNodes,
  storageVolumes,
  marketSkills,
  selectedZoneSeed,
  onClearSelectedZoneSeed,
  onEnterAiGroupChat,
  onStartNegotiation,
  onOpenHumanDm,
  onEnterProjectChat,
  onJumpToKanban,
  onOpenMarket,
  onPublishProduct,
  onPublishExpertService,
  onPublishOffer,
  onPublishEvent,
  onPublishZoneProject,
  onApproveAssetToMarket,
  onDeriveProjectFromProduct,
  onToggleUpvoteProduct,
  onClaimOffer,
  onUpdateOpportunityVisibility,
  onToggleRegisterEvent,
  onToggleJoinZone,
  onUpdateZoneInviteCode,
  onTogglePinPost,
  onDeleteCommunityPost,
  onUpdateCommunityResourceGrant,
  onRevokeCommunityResourceGrant,
  onResolveSpaceApplication,
  onUpdateSpaceMemberRole,
  onKickSpaceMember,
  onToggleSpaceAgentOnline,
  entitySites,
  onSaveEntitySite,
  onRestoreEntitySiteVersion,
  onToggleEntitySiteMount,
}: SpaceGroupsPanelProps) {
  const myZones = useMemo(
    () =>
      zones.filter(
        (z) =>
          !z.isPlatformDefault &&
          !z.comingSoon &&
          (Boolean(z.createdByMe || z.isCurrentUserPrincipal) || joinedZoneIds.includes(z.id)),
      ),
    [zones, joinedZoneIds],
  );

  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    selectedZoneSeed || myZones[0]?.id || '',
  );
  const [activeTab, setActiveTab] = useState<CommunityTab>('summary');
  const [copiedCode, setCopiedCode] = useState(false);
  const [inspectingProductId, setInspectingProductId] = useState<string | null>(null);
  const [createProdOpen, setCreateProdOpen] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodTagline, setProdTagline] = useState('');
  const [prodCategory, setProdCategory] = useState<CommunityProductCategory>('dev_tool');
  const [prodVersion, setProdVersion] = useState('v1.0');
  const [prodPricing, setProdPricing] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [prodDemoUrl, setProdDemoUrl] = useState('');

  useEffect(() => {
    if (selectedZoneSeed && myZones.some((z) => z.id === selectedZoneSeed)) {
      setSelectedZoneId(selectedZoneSeed);
      onClearSelectedZoneSeed?.();
    }
  }, [selectedZoneSeed, myZones, onClearSelectedZoneSeed]);

  useEffect(() => {
    if (!myZones.some((z) => z.id === selectedZoneId) && myZones[0]) {
      setSelectedZoneId(myZones[0].id);
    }
  }, [myZones, selectedZoneId]);

  const switcherItems = useMemo<EntitySwitcherItem[]>(
    () =>
      myZones.map((z) => {
        const isManaged = Boolean(z.createdByMe || z.isCurrentUserPrincipal);
        return {
          id: z.id,
          label: z.name,
          accentColor: z.accentColor,
          isManagedByMe: isManaged,
          managedLabel: '我管理',
          memberLabel: '我参与',
          meta: `${z.memberCount} 人 · ${z.kind === 'private' ? '私域' : '公开'}`,
        };
      }),
    [myZones],
  );

  const zone = useMemo(
    () => myZones.find((z) => z.id === selectedZoneId) || myZones[0] || null,
    [myZones, selectedZoneId],
  );

  const nodeMap = useMemo(() => new Map(computeNodes.map((n) => [n.id, n])), [computeNodes]);
  const storageMap = useMemo(() => new Map(storageVolumes.map((s) => [s.id, s])), [storageVolumes]);
  const skillMap = useMemo(() => new Map(marketSkills.map((s) => [s.id, s])), [marketSkills]);
  const expertMap = useMemo(() => new Map(humanExperts.map((h) => [h.id, h])), [humanExperts]);

  const zonePosts = useMemo(() => {
    if (!zone) return [];
    return communityPosts
      .filter((p) => p.zoneId === zone.id)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.likes - a.likes);
  }, [communityPosts, zone]);

  const zoneProjectList = useMemo(
    () => (zone ? zoneProjects.filter((p) => p.zoneId === zone.id) : []),
    [zoneProjects, zone],
  );

  const zoneEventList = useMemo(
    () => (zone ? communityEvents.filter((e) => e.zoneId === zone.id) : []),
    [communityEvents, zone],
  );

  const zoneProductList = useMemo(() => {
    if (!zone) return [];
    const commSiteKey = buildEntitySiteKey('community', zone.id);
    const mountedProdIds = new Set(
      (entitySites?.[commSiteKey]?.mountedOfferings || [])
        .filter((ref) => ref.kind === 'product')
        .map((ref) => ref.entityId),
    );
    return communityProducts.filter(
      (p) => p.sourceZoneId === zone.id || mountedProdIds.has(p.id),
    );
  }, [communityProducts, entitySites, zone]);

  const inspectingProduct = useMemo(
    () =>
      inspectingProductId
        ? communityProducts.find((p) => p.id === inspectingProductId) || null
        : null,
    [communityProducts, inspectingProductId],
  );

  const zoneAgents = useMemo(() => {
    if (!zone) return [];
    return allAgents.filter((a) => a.primaryZoneId === zone.id);
  }, [allAgents, zone]);

  const pendingApps = useMemo(() => {
    if (!zone) return [];
    return spaceApplications.filter((a) => a.zoneId === zone.id && a.status === 'pending');
  }, [spaceApplications, zone]);

  if (!zone) {
    return (
      <div className="flex-1 min-w-0 h-full overflow-y-auto px-6 py-10">
        <div className="max-w-[960px] mx-auto rounded-xl border border-dashed border-slate-200 bg-white py-14 text-center space-y-1.5">
          <Globe className="w-5 h-5 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">暂未加入任何社区</p>
          <p className="text-xs text-slate-500">
            可在左侧「对话」点击「+ 新建社群」创建私域社区，或在「广场」加入感兴趣的创作者社区。
          </p>
        </div>
      </div>
    );
  }

  const isManager = Boolean(zone.createdByMe || zone.isCurrentUserPrincipal);
  const orgMeta = zone.orgCategory ? COMMUNITY_ORG_CATEGORY_META[zone.orgCategory] : null;
  const allGrants = zone.resourceGrants || [];
  const visibleGrants = isManager ? allGrants : allGrants.filter((g) => g.enabled);
  const members = zone.members || [];
  const suspendedAgents = new Set(zone.suspendedAgentIds || []);

  const handleCopyInviteCode = () => {
    if (!zone.inviteCode) return;
    navigator.clipboard?.writeText(zone.inviteCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleRegenerateInvite = () => {
    if (!onUpdateZoneInviteCode) return;
    const prefix = (zone.shortCode || 'NEX').slice(0, 3).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    onUpdateZoneInviteCode(zone.id, `${prefix}-${rand}`);
  };

  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto">
      <div className="max-w-[960px] mx-auto w-full px-5 py-5 space-y-5">
        {/* Clean 2-Row Top Skeleton: Primary Title Dropdown + Tabs (No Permanent Header Stats) */}
        <div className="space-y-3 border-b border-slate-200/80 pb-3">
          <EntityTitleDropdown
            items={switcherItems}
            activeId={zone.id}
            onSelect={(id) => setSelectedZoneId(id)}
            searchPlaceholder="搜索社区名称..."
            rightSlot={
              <button
                type="button"
                onClick={() => onEnterAiGroupChat(zone.id)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>进入社群</span>
              </button>
            }
          />

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 flex-wrap">
            {(
              [
                { id: 'summary', label: '概要' },
                { id: 'products', label: `产品 (${zoneProductList.length})` },
                { id: 'digest', label: '精华沉淀' },
                { id: 'resources', label: '共享资源' },
                { id: 'activities', label: '临时项目与活动' },
                { id: 'members', label: '成员与 Agents' },
                { id: 'site', label: 'Site' },
              ] as { id: CommunityTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab 1: 概要 (Community Summary, Principal, Basic Metrics, Invite Code) */}
        {activeTab === 'summary' && (
          <div className="space-y-5 pb-8">
            <section className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span>主理人：{zone.principalName}</span>
                    {orgMeta && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{orgMeta.label}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{zone.kind === 'private' ? '私域邀请制' : '公开社区'}</span>
                    {zone.regionCulture && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{zone.regionCulture}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{zone.tagline}</p>
                  {zone.focusDomains.length > 0 && (
                    <div className="text-xs text-slate-400">{zone.focusDomains.join(' · ')}</div>
                  )}
                </div>

                {!isManager && onToggleJoinZone && (
                  <button
                    type="button"
                    onClick={() => onToggleJoinZone(zone.id)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-600 cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>退出社区</span>
                  </button>
                )}
              </div>

              {/* 4-Column Basic Statistics inside Summary Tab */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
                <div>
                  <div className="text-[11px] text-slate-500">成员规模</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {zone.memberCount}
                  </div>
                  <div className="text-[11px] text-slate-400">含 {zoneAgents.length} 个 Agents</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">静态产品</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {zoneProductList.length}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    可挂载至社区 Site 橱窗
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">共享基础设施</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {allGrants.filter((g) => g.enabled).length}
                  </div>
                  <div className="text-[11px] text-slate-400">节点、存储与 Skills</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">临时项目与活动</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {zoneProjectList.length + zoneEventList.length}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {zoneProjectList.length} 项目 · {zoneEventList.length} 活动
                  </div>
                </div>
              </div>

              {/* Attached Community Space Site (Value-Added Homepage) */}
              {(() => {
                const commSite = entitySites?.[buildEntitySiteKey('community', zone.id)];
                const siteSlug =
                  commSite?.slug || sanitizeSiteSlug(zone.shortCode || zone.id, zone.id);
                const isVibe = Boolean(
                  commSite && commSite.mode === 'vibe' && commSite.published && commSite.customHtml,
                );
                return (
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-600 min-w-0">
                      <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>附属主页：</span>
                      <span className="font-mono text-slate-800 truncate">
                        {formatFreeDomainUrl(siteSlug)}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        · {isVibe ? 'Vibe 站点已开启' : '标准主页'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('site')}
                      className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isManager ? '查看 / 编辑 Site →' : '查看社区 Site →'}
                    </button>
                  </div>
                );
              })()}

              {/* Invite Code Row */}
              {zone.inviteCode && (
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-600">
                    <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                    <span>私域邀请码：</span>
                    <span className="font-mono font-semibold text-slate-950">
                      {zone.inviteCode}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInviteCode}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-slate-400" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                    {isManager && onUpdateZoneInviteCode && (
                      <button
                        type="button"
                        onClick={handleRegenerateInvite}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 text-slate-400" />
                        <span>重置邀请码</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 1.5: 社区静态产品货架（长期资产，与临时项目空间分离） */}
        {activeTab === 'products' && (() => {
          const commSiteKey = buildEntitySiteKey('community', zone.id);
          const mountedSet = new Set(
            (entitySites?.[commSiteKey]?.mountedOfferings || [])
              .filter((ref) => ref.kind === 'product')
              .map((ref) => ref.entityId),
          );
          const handleCreateCommunityProduct = (e: FormEvent) => {
            e.preventDefault();
            if (!onPublishProduct || !prodName.trim()) return;
            onPublishProduct({
              name: prodName.trim(),
              tagline: prodTagline.trim() || `${zone.name} 社区静态产品资产`,
              summary:
                prodTagline.trim() ||
                `由「${zone.name}」长期维护的静态产品组件，挂载于社区 Site，并可按需 1:N 派生临时协作项目。`,
              category: prodCategory,
              ownerKind: 'community',
              sourceZoneId: zone.id,
              versionLabel: prodVersion.trim() || 'v1.0',
              pricingModel: prodPricing,
              websiteUrl: prodDemoUrl.trim() || undefined,
              creatorTags: [zone.shortCode || '社区产品'],
              visibility: 'public',
              skipAutoPost: true,
            });
            setProdName('');
            setProdTagline('');
            setProdDemoUrl('');
            setCreateProdOpen(false);
          };

          return (
            <div className="space-y-4 pb-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Package className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>社区静态产品货架</span>
                  </div>
                  <p className="text-[11.5px] text-slate-500">
                    产品是社区长期沉淀的静态组件，自动同步至社区 Site 橱窗；需要阶段迭代或发版时，可从任一产品按需派生 1~N 个临时协作项目。
                  </p>
                </div>
                {isManager && onPublishProduct && (
                  <button
                    type="button"
                    onClick={() => setCreateProdOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{createProdOpen ? '收起表单' : '上架静态产品'}</span>
                  </button>
                )}
              </div>

              {isManager && onPublishProduct && createProdOpen && (
                <form
                  onSubmit={handleCreateCommunityProduct}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="text-xs font-bold text-slate-900">
                    新增社区静态产品（自动挂载至「{zone.name}」Site）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="产品名称（如 FlowBench CLI）"
                      className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="text"
                      value={prodTagline}
                      onChange={(e) => setProdTagline(e.target.value)}
                      placeholder="一句话产品定位"
                      className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <select
                      value={prodCategory}
                      onChange={(e) =>
                        setProdCategory(e.target.value as CommunityProductCategory)
                      }
                      aria-label="产品类型"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800"
                    >
                      <option value="dev_tool">开发工具</option>
                      <option value="agent_platform">Agent 平台</option>
                      <option value="productivity">效率工具</option>
                      <option value="vertical_ai">垂直行业 AI</option>
                      <option value="open_source">开源产品</option>
                    </select>
                    <input
                      type="text"
                      value={prodVersion}
                      onChange={(e) => setProdVersion(e.target.value)}
                      placeholder="版本（如 v1.0）"
                      className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                    />
                    <select
                      value={prodPricing}
                      onChange={(e) =>
                        setProdPricing(e.target.value as '开源免费' | 'Freemium' | '商业订阅')
                      }
                      aria-label="定价模式"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800"
                    >
                      <option value="Freemium">Freemium</option>
                      <option value="开源免费">开源免费</option>
                      <option value="商业订阅">商业订阅</option>
                    </select>
                    <input
                      type="url"
                      value={prodDemoUrl}
                      onChange={(e) => setProdDemoUrl(e.target.value)}
                      placeholder="演示 / 文档 URL（可选）"
                      className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCreateProdOpen(false)}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                    >
                      创建并上架到社区
                    </button>
                  </div>
                </form>
              )}

              {zoneProductList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
                  该社区尚未上架静态产品组件。{isManager ? '点击右上角「上架静态产品」即可添加。' : ''}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                  {zoneProductList.map((prod) => {
                    const isMountedOnSite = mountedSet.has(prod.id);
                    const derivedCount = workspaces.filter(
                      (w) => w.derivedFromProductId === prod.id,
                    ).length;
                    return (
                      <div
                        key={prod.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                            <span className="font-semibold text-blue-700">
                              {PRODUCT_CATEGORY_LABELS[prod.category]}
                            </span>
                            {prod.versionLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-slate-700">{prod.versionLabel}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{prod.pricingModel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              已派生 {derivedCount} 个临时项目
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectingProductId(prod.id)}
                            className="text-sm font-bold text-slate-950 hover:text-blue-700 text-left cursor-pointer"
                          >
                            {prod.name}
                          </button>
                          <p className="text-xs text-slate-600 line-clamp-2">{prod.tagline}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {onToggleUpvoteProduct && (
                            <button
                              type="button"
                              onClick={() => onToggleUpvoteProduct(prod.id)}
                              className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-mono tabular-nums font-semibold cursor-pointer ${
                                prod.upvotedByMe
                                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <ThumbsUp className="w-3 h-3" />
                              <span>{prod.upvotes}</span>
                            </button>
                          )}
                          {isManager && onToggleEntitySiteMount && (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleEntitySiteMount(
                                  commSiteKey,
                                  { kind: 'product', entityId: prod.id },
                                  'toggle',
                                  {
                                    entityKind: 'community',
                                    entityId: zone.id,
                                    ownerName: zone.name,
                                  },
                                )
                              }
                              className={`h-8 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer ${
                                isMountedOnSite
                                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {isMountedOnSite ? '已挂社区 Site' : '挂载到 Site'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setInspectingProductId(prod.id)}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                          >
                            <FolderKanban className="w-3.5 h-3.5" />
                            <span>详情 / 派生项目</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* Tab 2: 精华沉淀 (Principal can pin/unpin & delete inline) */}
        {activeTab === 'digest' && (
          <div className="space-y-3 pb-8">
            {zonePosts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
                该社区暂无沉淀内容，社群内的精华公告与动态会自动归档至此。
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                {zonePosts.map((post) => (
                  <article key={post.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {post.pinned && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-blue-700 shrink-0">
                            <Pin className="w-3 h-3" />
                            置顶
                          </span>
                        )}
                        <span className="font-semibold text-slate-800">{post.authorName}</span>
                        <span>·</span>
                        <span className="truncate">{post.authorRole}</span>
                        <span>·</span>
                        <span className="text-slate-400">{post.createdAt}</span>
                      </div>

                      {isManager && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onTogglePinPost && (
                            <button
                              type="button"
                              onClick={() => onTogglePinPost(post.id)}
                              className="text-[11px] font-medium text-slate-600 hover:text-blue-700 cursor-pointer"
                            >
                              {post.pinned ? '取消置顶' : '置顶'}
                            </button>
                          )}
                          {onDeleteCommunityPost && (
                            <button
                              type="button"
                              onClick={() => onDeleteCommunityPost(post.id)}
                              title="删除内容"
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {post.title && (
                      <h3 className="text-sm font-bold text-slate-950">{post.title}</h3>
                    )}
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line line-clamp-4">
                      {post.content}
                    </p>
                    <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>{post.tags.slice(0, 4).join(' · ')}</span>
                      <span className="font-mono tabular-nums">
                        赞同 {post.likes} · 评论 {post.comments.length}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: 共享资源 (Principal can change access level, toggle enabled, or revoke inline) */}
        {activeTab === 'resources' && (
          <div className="space-y-3 pb-8">
            {visibleGrants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
                当前社区暂无共享算力节点、存储卷或 Skills，可在社群内「社群管理」中新增授权。
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleGrants.map((grant) => {
                  const node =
                    grant.resourceKind === 'node' ? nodeMap.get(grant.resourceId) : undefined;
                  const vol =
                    grant.resourceKind === 'volume' ? storageMap.get(grant.resourceId) : undefined;
                  const skill =
                    grant.resourceKind === 'skill' ? skillMap.get(grant.resourceId) : undefined;
                  const title = node?.name || vol?.name || skill?.name || grant.resourceId;
                  const detail = node
                    ? `${node.os} · ${node.cpuCores}C / ${node.memoryGb}GB · ${node.region}`
                    : vol
                      ? `${vol.mountPath} · 已用 ${vol.usedGb}/${vol.quotaGb}GB`
                      : skill
                        ? skill.summary
                        : '社区共享资源';
                  const Icon =
                    grant.resourceKind === 'node'
                      ? Cpu
                      : grant.resourceKind === 'volume'
                        ? HardDrive
                        : Blocks;
                  return (
                    <div
                      key={grant.id}
                      className={`rounded-xl border bg-white p-4 space-y-2 ${
                        grant.enabled ? 'border-slate-200/90' : 'border-slate-200/60 opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Icon className="w-3.5 h-3.5 text-slate-500" />
                          <span>
                            {grant.resourceKind === 'node'
                              ? '算力节点'
                              : grant.resourceKind === 'volume'
                                ? '共享存储'
                                : 'Skill / MCP'}
                          </span>
                        </span>
                        {!isManager ? (
                          <span className="text-emerald-700 font-medium">
                            {ACCESS_LEVEL_LABELS[grant.accessLevel]}
                          </span>
                        ) : (
                          <span className={grant.enabled ? 'text-emerald-700' : 'text-slate-400'}>
                            {grant.enabled ? '已开放' : '已暂停'}
                          </span>
                        )}
                      </div>

                      <div className="text-xs font-bold text-slate-950 truncate">{title}</div>
                      <p className="text-[11.5px] text-slate-600 line-clamp-2">{detail}</p>
                      {grant.quotaNote && (
                        <div className="text-[11px] text-slate-400">配额：{grant.quotaNote}</div>
                      )}

                      {isManager &&
                        (onUpdateCommunityResourceGrant || onRevokeCommunityResourceGrant) && (
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            {onUpdateCommunityResourceGrant && (
                              <select
                                value={grant.accessLevel}
                                onChange={(e) =>
                                  onUpdateCommunityResourceGrant(zone.id, grant.id, {
                                    accessLevel: e.target.value as CommunityResourceAccessLevel,
                                  })
                                }
                                aria-label="调整共享资源权限"
                                className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-700"
                              >
                                <option value="all_members">全体成员可用</option>
                                <option value="core_and_above">核心及以上可用</option>
                                <option value="owner_only">仅主理层</option>
                              </select>
                            )}
                            <div className="flex items-center gap-1.5">
                              {onUpdateCommunityResourceGrant && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateCommunityResourceGrant(zone.id, grant.id, {
                                      enabled: !grant.enabled,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer"
                                >
                                  <Power className="w-3 h-3" />
                                  <span>{grant.enabled ? '暂停' : '启用'}</span>
                                </button>
                              )}
                              {onRevokeCommunityResourceGrant && (
                                <button
                                  type="button"
                                  onClick={() => onRevokeCommunityResourceGrant(zone.id, grant.id)}
                                  title="取消授权"
                                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: 项目与活动 */}
        {activeTab === 'activities' && (
          <div className="space-y-6 pb-8">
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Rocket className="w-3.5 h-3.5 text-slate-500" />
                <span>社区项目</span>
              </div>
              {zoneProjectList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
                  暂无关联项目
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                  {zoneProjectList.map((proj) => {
                    const vis: ContentVisibility = proj.visibility || 'public';
                    const canSwitchVis =
                      (isManager || proj.direction === 'published_by_me') &&
                      Boolean(onUpdateOpportunityVisibility);
                    return (
                      <div key={proj.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                            <span>{formatUsd(proj.budgetUsd)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{proj.durationDays} 天</span>
                            <span aria-hidden="true">·</span>
                            <span>{proj.status === 'claimed' ? '实施中' : '招募中'}</span>
                            <span aria-hidden="true">·</span>
                            {vis === 'community_only' ? (
                              <span className="inline-flex items-center gap-1 font-sans font-semibold text-amber-700">
                                <Lock className="w-3 h-3" />
                                <span>仅本社区可见</span>
                              </span>
                            ) : vis === 'public_preview_members_only' ? (
                              <span className="inline-flex items-center gap-1 font-sans font-semibold text-indigo-700">
                                <KeyRound className="w-3 h-3" />
                                <span>公开展示 · 仅成员可申请</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-sans text-emerald-700">
                                <Globe className="w-3 h-3" />
                                <span>全网公开</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-slate-950">{proj.title}</div>
                          <p className="text-xs text-slate-600 line-clamp-2">{proj.summary}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {canSwitchVis && onUpdateOpportunityVisibility && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOpportunityVisibility(
                                  'project',
                                  proj.id,
                                  vis === 'public' ? 'community_only' : 'public',
                                )
                              }
                              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                            >
                              {vis === 'public' ? '设为仅本社区' : '转为全网公开'}
                            </button>
                          )}
                          {proj.linkedWorkspaceId &&
                          (proj.direction === 'published_by_me' || proj.status === 'claimed') &&
                          onEnterProjectChat ? (
                            <button
                              type="button"
                              onClick={() => onEnterProjectChat(proj.linkedWorkspaceId!)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>{proj.status === 'claimed' ? '进入项目群' : '进入招募项目群'}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenMarket?.()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>去市场申请</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
                <span>社区活动</span>
              </div>
              {zoneEventList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
                  暂无活动记录
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                  {zoneEventList.map((ev) => {
                    const vis: ContentVisibility = ev.visibility || 'public';
                    return (
                      <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                            <span>{EVENT_FORMAT_LABELS[ev.format]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{ev.startTimeLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{ev.location}</span>
                            <span aria-hidden="true">·</span>
                            {vis === 'community_only' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                <Lock className="w-3 h-3" />
                                <span>仅本社区可见</span>
                              </span>
                            ) : vis === 'public_preview_members_only' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                                <KeyRound className="w-3 h-3" />
                                <span>公开展示 · 仅成员可报名</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-700">
                                <Globe className="w-3 h-3" />
                                <span>全网公开</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-slate-950">{ev.title}</div>
                          <p className="text-xs text-slate-600 line-clamp-2">{ev.summary}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isManager && onUpdateOpportunityVisibility && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOpportunityVisibility(
                                  'event',
                                  ev.id,
                                  vis === 'public' ? 'community_only' : 'public',
                                )
                              }
                              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                            >
                              {vis === 'public' ? '设为仅本社区' : '转为全网公开'}
                            </button>
                          )}
                          {onToggleRegisterEvent && (
                            <button
                              type="button"
                              onClick={() => onToggleRegisterEvent(ev.id)}
                              className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                ev.registeredByMe
                                  ? 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
                              }`}
                            >
                              {ev.registeredByMe ? '已报名' : '报名参加'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 5: 成员与 Agents (Principal gets inline approvals, role changes, kick & agent toggle) */}
        {activeTab === 'members' && (
          <div className="space-y-6 pb-8">
            {/* Pending Join Applications (Principal Only) */}
            {isManager && pendingApps.length > 0 && onResolveSpaceApplication && (
              <section className="space-y-2.5">
                <div className="text-xs font-bold text-slate-900">
                  待审批入群申请 ({pendingApps.length})
                </div>
                <div className="divide-y divide-slate-100 rounded-xl border border-amber-200/80 bg-amber-50/40">
                  {pendingApps.map((app) => (
                    <div
                      key={app.id}
                      className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-950">
                          {app.applicantName} ·{' '}
                          <span className="font-normal text-slate-600">{app.applicantTitle}</span>
                        </div>
                        <p className="text-[11.5px] text-slate-600 mt-0.5">{app.note}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onResolveSpaceApplication(app.id, 'approved', 'member')}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>通过</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveSpaceApplication(app.id, 'rejected')}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-xs font-medium text-slate-600 cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>拒绝</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Community Agents */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Bot className="w-3.5 h-3.5 text-slate-500" />
                <span>社区 Agents ({zoneAgents.length})</span>
              </div>
              {zoneAgents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                  暂无社区 Agents
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {zoneAgents.map((agent) => {
                    const isSuspended = suspendedAgents.has(agent.id);
                    return (
                      <div
                        key={agent.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-950 truncate">
                            {agent.handle} · {agent.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {agent.runtimeAgent} · {isSuspended ? '已暂停接单' : '在线服务'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isManager && onToggleSpaceAgentOnline && (
                            <button
                              type="button"
                              onClick={() => onToggleSpaceAgentOnline(zone.id, agent.id)}
                              className="text-[11px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                            >
                              {isSuspended ? '恢复' : '暂停'}
                            </button>
                          )}
                          {onStartNegotiation && (
                            <button
                              type="button"
                              onClick={() => onStartNegotiation(agent.id)}
                              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                            >
                              咨询
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Community Members */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>社区成员 ({members.length})</span>
              </div>
              {members.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                  成员列表在社群中可见
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {members.map((m) => {
                    const linkedExpert = m.humanExpertId
                      ? expertMap.get(m.humanExpertId)
                      : undefined;
                    const isOwnerRow = m.role === 'owner';
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-950 truncate">
                            {m.name} ·{' '}
                            <span className="font-medium text-slate-500">
                              {ROLE_LABELS[m.role]}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{m.title}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isManager && !isOwnerRow && onUpdateSpaceMemberRole && (
                            <select
                              value={m.role}
                              onChange={(e) =>
                                onUpdateSpaceMemberRole(
                                  zone.id,
                                  m.id,
                                  e.target.value as SpaceMemberRole,
                                )
                              }
                              aria-label="调整成员角色"
                              className="h-7 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] text-slate-700"
                            >
                              <option value="core">核心成员</option>
                              <option value="member">普通成员</option>
                            </select>
                          )}
                          {isManager && !isOwnerRow && onKickSpaceMember && (
                            <button
                              type="button"
                              onClick={() => onKickSpaceMember(zone.id, m.id)}
                              title="移出社区"
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {linkedExpert && !linkedExpert.isCurrentUser && onOpenHumanDm && (
                            <button
                              type="button"
                              onClick={() => onOpenHumanDm(linkedExpert.id)}
                              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                            >
                              私聊
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 6: 社区内嵌 Site（内嵌 Web 页面 + 实时产品/服务橱窗 + 在线编辑） */}
        {activeTab === 'site' && (
          <div className="pb-8">
            <EmbeddedSiteWorkspace
              seed={{
                entityKind: 'community',
                entityId: zone.id,
                title: zone.name,
                tagline: zone.tagline,
                summary: zone.recruitment?.recruitmentPitch || zone.tagline,
                ownerName: zone.principalName,
                defaultSlug:
                  entitySites?.[buildEntitySiteKey('community', zone.id)]?.slug ||
                  sanitizeSiteSlug(zone.shortCode || zone.id, zone.id),
                highlights: zone.focusDomains,
              }}
              site={entitySites?.[buildEntitySiteKey('community', zone.id)]}
              canEdit={isManager}
              onSave={onSaveEntitySite}
              onRestoreVersion={onRestoreEntitySiteVersion}
              storefront={{
                catalog: {
                  products: communityProducts,
                  projects: zoneProjects,
                  events: communityEvents,
                  offers: marketOffers,
                  agents: allAgents,
                  humanExperts,
                  zones,
                },
                handlers: {
                  onClaimOffer,
                  onToggleRegisterEvent: onToggleRegisterEvent
                    ? (eventId) => onToggleRegisterEvent(eventId)
                    : undefined,
                  onToggleUpvoteProduct,
                  onOpenHumanDm: onOpenHumanDm
                    ? (expert) => onOpenHumanDm(expert.id)
                    : undefined,
                  onStartNegotiation: onStartNegotiation
                    ? (agent) => onStartNegotiation(agent.id)
                    : undefined,
                  onInspectProduct: (prod) => setInspectingProductId(prod.id),
                  onCreateProduct: isManager ? onPublishProduct : undefined,
                  onCreateService: isManager ? onPublishExpertService : undefined,
                  onCreateOffer: isManager ? onPublishOffer : undefined,
                  onCreateEvent: isManager ? onPublishEvent : undefined,
                  onCreateRecruit: isManager ? onPublishZoneProject : undefined,
                  onApproveToMarket: isManager ? onApproveAssetToMarket : undefined,
                  onDeriveProject: (prod) => setInspectingProductId(prod.id),
                  onJumpToMarket: onOpenMarket ? () => onOpenMarket() : undefined,
                },
                onToggleMount: isManager ? onToggleEntitySiteMount : undefined,
              }}
            />
          </div>
        )}
      </div>

      {/* Dedicated Static Product Asset Showcase & 1:N Project Derivation Modal */}
      <ProductAssetModal
        product={inspectingProduct}
        zones={zones}
        offers={marketOffers}
        workspaces={workspaces}
        zoneProjects={zoneProjects}
        onClose={() => setInspectingProductId(null)}
        onToggleUpvote={onToggleUpvoteProduct}
        onClaimOffer={onClaimOffer}
        onDeriveProject={onDeriveProjectFromProduct}
        onOpenProjectChat={onEnterProjectChat}
        onJumpToKanban={onJumpToKanban}
        onJumpToMarketSection={onOpenMarket ? () => onOpenMarket() : undefined}
      />
    </div>
  );
}
