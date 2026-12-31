import type { MarketListingReviewResult } from './api';
import type {
  CommunityEvent,
  CommunityEventFormat,
  CommunityPost,
  CommunityPresenceMode,
  CommunityProduct,
  CommunityProductCategory,
  CommunityRecruitRole,
  CommunityZone,
  ContentVisibility,
  EntitySiteConfig,
  ProductRecruitMode,
  ZoneProjectOpportunity,
} from '../types/agentnexus';
import type { ServiceInteractionTarget, ServiceSortMode } from '../types/serviceOffering';
import { buildEntitySiteKey, formatFreeDomainUrl } from '../utils/entitySite';
import {
  computeUserRatingSummary,
  evaluateCommunityService,
  evaluateEventService,
  evaluateProductService,
  evaluateProjectService,
  getSeedUserReviews,
  type AiServiceEvaluation,
  type ServiceUserReview,
} from '../utils/marketEvaluation';

/** Extensible source type for 市场 · 招募 (项目 / 产品 / 社区; extensible to future entities) */
export type RecruitSourceType = 'project' | 'product' | 'community';

/** Standard AI-native recruitment target audiences */
export type RecruitTargetAudience = 'OPC' | 'FDE' | 'AIBuilder' | 'Agents';

/** Extensible source type for 市场 · 众筹 (产品 / 活动; extensible to future entities) */
export type CrowdfundSourceType = 'product' | 'event';

export const RECRUIT_SOURCE_OPTIONS: { id: 'all' | RecruitSourceType; label: string }[] = [
  { id: 'all', label: '全部主体' },
  { id: 'project', label: '项目' },
  { id: 'product', label: '产品' },
  { id: 'community', label: '社区' },
];

export const RECRUIT_TARGET_OPTIONS: { id: 'all' | RecruitTargetAudience; label: string }[] = [
  { id: 'all', label: '全部对象' },
  { id: 'OPC', label: 'OPC' },
  { id: 'FDE', label: 'FDE' },
  { id: 'AIBuilder', label: 'AIBuilder' },
  { id: 'Agents', label: 'Agents' },
];

export const RECRUIT_TARGET_ROLES: RecruitTargetAudience[] = ['OPC', 'FDE', 'AIBuilder', 'Agents'];

export const CROWDFUND_SOURCE_OPTIONS: { id: 'all' | CrowdfundSourceType; label: string }[] = [
  { id: 'all', label: '全部标的' },
  { id: 'product', label: '产品' },
  { id: 'event', label: '活动' },
];

const RECRUIT_SOURCE_META: Record<
  RecruitSourceType,
  { label: string; badgeClassName: string }
> = {
  project: { label: '项目', badgeClassName: 'text-indigo-700' },
  product: { label: '产品', badgeClassName: 'text-emerald-700' },
  community: { label: '社区', badgeClassName: 'text-blue-700' },
};

const CROWDFUND_SOURCE_META: Record<
  CrowdfundSourceType,
  { label: string; badgeClassName: string }
> = {
  product: { label: '产品', badgeClassName: 'text-blue-700' },
  event: { label: '活动', badgeClassName: 'text-emerald-700' },
};

const PRODUCT_CATEGORY_LABELS: Record<CommunityProductCategory, string> = {
  dev_tool: '开发工具',
  agent_platform: 'Agent 平台',
  productivity: '效率工具',
  vertical_ai: '垂直行业 AI',
  open_source: '开源项目',
};

const PRODUCT_RECRUIT_MODE_LABELS: Record<ProductRecruitMode, string> = {
  co_builder: '共创研发',
  distributor: '分销推广',
  beta_tester: '种子体验',
  crowdfunding: '早鸟众筹',
};

const EVENT_FORMAT_LABELS: Record<CommunityEventFormat, string> = {
  online_live: '线上直播',
  offline_meetup: '线下交流',
  workshop_training: '实战工作坊',
};

const PRESENCE_MODE_LABELS: Record<CommunityPresenceMode, string> = {
  online: '纯线上',
  offline: '线下实体',
  hybrid: '线上线下混合',
};

export interface RecruitOffering {
  id: string;
  entityId: string;
  sourceType: RecruitSourceType;
  sourceBadgeLabel: string;
  sourceBadgeClassName: string;
  modeLabel: string;
  title: string;
  summary: string;
  sponsorName: string;
  sponsorIdentity: string;
  /** Standardized target audiences (OPC / FDE / AIBuilder / Agents) */
  targetAudiences: RecruitTargetAudience[];
  /** Optional custom role notes (e.g. 全栈工程师 / 增长操盘) */
  roleNotes: string[];
  detailNote?: string;
  highlightMetric: string;
  highlightCaption: string;
  hasSite: boolean;
  siteRank: number;
  visibility: ContentVisibility;
  sourceZoneId?: string;
  sourceZoneName?: string;
  isMine: boolean;
  searchText: string;
  baseEngagement: number;
  aiEval: AiServiceEvaluation;
  seedReviews: ServiceUserReview[];
  linkedPost?: CommunityPost;
  interactionTarget: ServiceInteractionTarget;
  source:
    | { type: 'project'; entity: ZoneProjectOpportunity }
    | { type: 'product'; entity: CommunityProduct }
    | { type: 'community'; entity: CommunityZone };
}

export interface CrowdfundOffering {
  id: string;
  entityId: string;
  sourceType: CrowdfundSourceType;
  sourceBadgeLabel: string;
  sourceBadgeClassName: string;
  modeLabel: string;
  title: string;
  summary: string;
  sponsorName: string;
  sponsorIdentity: string;
  currentCount: number;
  targetCount: number;
  progressPct: number;
  remainingCount: number;
  isActivated: boolean;
  progressUnit: '席' | '人';
  statusLabel: string;
  ruleNote?: string;
  rightMeta: string;
  hasSite: boolean;
  siteRank: number;
  visibility: ContentVisibility;
  sourceZoneId?: string;
  sourceZoneName?: string;
  isMine: boolean;
  searchText: string;
  baseEngagement: number;
  aiEval: AiServiceEvaluation;
  seedReviews: ServiceUserReview[];
  linkedPost?: CommunityPost;
  interactionTarget: ServiceInteractionTarget;
  source:
    | { type: 'product'; entity: CommunityProduct }
    | { type: 'event'; entity: CommunityEvent };
}

function getPostEngagement(post?: CommunityPost): number {
  if (!post) return 0;
  return post.likes + post.comments.length * 2 + (post.bookmarks ?? 0);
}

function getSiteRank(
  entitySites: Record<string, EntitySiteConfig> | undefined,
  kind: 'community' | 'project',
  entityId: string,
): number {
  const cfg = entitySites?.[buildEntitySiteKey(kind, entityId)];
  if (!cfg || !cfg.published) return 0;
  return cfg.mode === 'vibe' && cfg.customHtml?.trim() ? 2 : 1;
}

function getSiteSearchText(
  entitySites: Record<string, EntitySiteConfig> | undefined,
  kind: 'community' | 'project',
  entityId: string,
): string {
  const cfg = entitySites?.[buildEntitySiteKey(kind, entityId)];
  if (!cfg || !cfg.published) return '';
  return `${cfg.slug} ${formatFreeDomainUrl(cfg.slug)} ${cfg.vibePrompt || ''} 空间站点`;
}

function inferProjectTargets(proj: ZoneProjectOpportunity): RecruitTargetAudience[] {
  const set = new Set<RecruitTargetAudience>();
  const joined = (proj.requiredRoles || []).join(' ').toLowerCase();
  if (proj.serviceModePref === 'pure-agent' || /agent|自动化|qa/.test(joined)) {
    set.add('Agents');
  }
  if (/fde|架构|全栈|企业|私有化|实施|交付/.test(joined) || proj.serviceModePref === 'human-agent') {
    set.add('FDE');
  }
  if (/opc|一人公司|运营|增长|商业|分销/.test(joined)) {
    set.add('OPC');
  }
  if (/aibuilder|builder|产品|设计|前端|后端|工程/.test(joined) || set.size === 0) {
    set.add('AIBuilder');
  }
  return Array.from(set);
}

function inferProductRecruitTargets(prod: CommunityProduct): RecruitTargetAudience[] {
  const set = new Set<RecruitTargetAudience>();
  const modes = prod.recruitModes || [];
  const text = `${prod.name} ${prod.tagline} ${prod.summary} ${prod.highlights.join(' ')}`.toLowerCase();
  if (modes.includes('co_builder') || /开源|开发|sdk|工程/.test(text)) {
    set.add('AIBuilder');
  }
  if (modes.includes('distributor') || /分销|增长|出海|推广/.test(text)) {
    set.add('OPC');
  }
  if (/企业|部署|b2b|fde|集成/.test(text)) {
    set.add('FDE');
  }
  if (/agent|mcp|自动化|评测/.test(text)) {
    set.add('Agents');
  }
  if (set.size === 0) {
    set.add('AIBuilder');
    set.add('OPC');
  }
  return Array.from(set);
}

function mapCommunityRolesToTargets(roles?: CommunityRecruitRole[]): RecruitTargetAudience[] {
  const set = new Set<RecruitTargetAudience>();
  (roles || []).forEach((role) => {
    if (role === 'OPC') set.add('OPC');
    else if (role === 'FDE') set.add('FDE');
    else if (role === 'AIBuilder') set.add('AIBuilder');
    else if (role === 'Agent 团队') set.add('Agents');
  });
  if (set.size === 0) {
    set.add('OPC');
    set.add('AIBuilder');
  }
  return Array.from(set);
}

export function buildUnifiedRecruitCatalog(input: {
  projects: ZoneProjectOpportunity[];
  products: CommunityProduct[];
  communities: CommunityZone[];
  zoneMap: Map<string, CommunityZone>;
  postByProjectId: Map<string, CommunityPost>;
  postByProductId: Map<string, CommunityPost>;
  postByCommunityId: Map<string, CommunityPost>;
  itemAiReviews: Record<string, MarketListingReviewResult>;
  entitySites?: Record<string, EntitySiteConfig>;
}): RecruitOffering[] {
  const {
    projects,
    products,
    communities,
    zoneMap,
    postByProjectId,
    postByProductId,
    postByCommunityId,
    itemAiReviews,
    entitySites,
  } = input;

  const projectItems: RecruitOffering[] = projects.map((proj) => {
    const linkedPost = postByProjectId.get(proj.id);
    const aiEval = evaluateProjectService(proj, itemAiReviews[proj.id]);
    const siteId = proj.linkedWorkspaceId || proj.id;
    const siteRank = getSiteRank(entitySites, 'project', siteId);
    const siteText = getSiteSearchText(entitySites, 'project', siteId);
    const targetAudiences = inferProjectTargets(proj);
    const sourceZone =
      proj.zoneId && proj.zoneId !== 'zone_public' ? zoneMap.get(proj.zoneId) : undefined;
    const modeLabel =
      proj.serviceModePref === 'pure-agent'
        ? 'Agent 专项交付'
        : proj.serviceModePref === 'human-agent'
          ? '外包交付'
          : '外包 / 共创交付';

    return {
      id: `rec:project:${proj.id}`,
      entityId: proj.id,
      sourceType: 'project',
      sourceBadgeLabel: RECRUIT_SOURCE_META.project.label,
      sourceBadgeClassName: RECRUIT_SOURCE_META.project.badgeClassName,
      modeLabel,
      title: proj.title,
      summary: proj.summary,
      sponsorName: proj.publisher,
      sponsorIdentity: sourceZone ? `${sourceZone.name} · ${proj.postedAt}` : `项目发起方 · ${proj.postedAt}`,
      targetAudiences,
      roleNotes: proj.requiredRoles || [],
      highlightMetric: `$${proj.budgetUsd.toLocaleString('en-US')}`,
      highlightCaption: `预计 ${proj.durationDays} 天`,
      hasSite: siteRank > 0,
      siteRank,
      visibility: proj.visibility || 'public',
      sourceZoneId: proj.zoneId,
      sourceZoneName: sourceZone?.name,
      isMine: proj.direction === 'published_by_me',
      searchText: `项目 招募 ${proj.title} ${proj.summary} ${proj.publisher} ${modeLabel} ${targetAudiences.join(' ')} ${(proj.requiredRoles || []).join(' ')} ${siteText}`.toLowerCase(),
      baseEngagement: proj.status === 'open' ? 12 : 4,
      aiEval,
      seedReviews: getSeedUserReviews('project', proj.id, proj.title),
      linkedPost,
      interactionTarget: {
        kind: 'project',
        entityId: proj.id,
        title: proj.title,
        summary: proj.summary,
      },
      source: { type: 'project', entity: proj },
    };
  });

  const recruitProducts = products.filter((p) => {
    const modes = p.recruitModes || [];
    return modes.length === 0 || modes.includes('co_builder') || modes.includes('distributor');
  });

  const productItems: RecruitOffering[] = recruitProducts.map((prod) => {
    const linkedPost = postByProductId.get(prod.id);
    const aiEval = evaluateProductService(prod, itemAiReviews[prod.id]);
    const siteRank = prod.websiteUrl ? 1 : getSiteRank(entitySites, 'project', prod.id);
    const targetAudiences = inferProductRecruitTargets(prod);
    const sourceZone =
      prod.sourceZoneId && prod.sourceZoneId !== 'zone_public'
        ? zoneMap.get(prod.sourceZoneId)
        : undefined;
    const activeModes = (prod.recruitModes || ['co_builder']).filter(
      (m) => m === 'co_builder' || m === 'distributor',
    );
    const modeLabel =
      activeModes.length > 0
        ? activeModes.map((m) => PRODUCT_RECRUIT_MODE_LABELS[m]).join(' / ')
        : '联创合伙';

    return {
      id: `rec:product:${prod.id}`,
      entityId: prod.id,
      sourceType: 'product',
      sourceBadgeLabel: RECRUIT_SOURCE_META.product.label,
      sourceBadgeClassName: RECRUIT_SOURCE_META.product.badgeClassName,
      modeLabel,
      title: prod.name,
      summary: prod.tagline || prod.summary,
      sponsorName: prod.creatorName,
      sponsorIdentity: `${PRODUCT_CATEGORY_LABELS[prod.category]} · ${prod.pricingModel}`,
      targetAudiences,
      roleNotes: prod.highlights.slice(0, 3),
      detailNote: prod.recruitReward ? `合作权益：${prod.recruitReward}` : undefined,
      highlightMetric: `开放 ${prod.recruitSlots || 10} 席`,
      highlightCaption: `${prod.upvotes} 人关注`,
      hasSite: siteRank > 0,
      siteRank,
      visibility: prod.visibility || 'public',
      sourceZoneId: prod.sourceZoneId,
      sourceZoneName: sourceZone?.name,
      isMine: prod.creatorExpertId === 'human_me',
      searchText: `产品 招募 ${prod.name} ${prod.tagline} ${prod.summary} ${prod.creatorName} ${modeLabel} ${targetAudiences.join(' ')} ${prod.highlights.join(' ')} ${prod.recruitReward || ''}`.toLowerCase(),
      baseEngagement: prod.upvotes,
      aiEval,
      seedReviews: getSeedUserReviews('product', prod.id, prod.name),
      linkedPost,
      interactionTarget: {
        kind: 'product',
        entityId: prod.id,
        title: prod.name,
        summary: prod.tagline,
      },
      source: { type: 'product', entity: prod },
    };
  });

  const recruitingCommunities = communities.filter(
    (z) => z.kind === 'private' && !z.comingSoon && Boolean(z.recruitment?.isRecruiting),
  );

  const communityItems: RecruitOffering[] = recruitingCommunities.map((zone) => {
    const linkedPost = postByCommunityId.get(zone.id);
    const aiEval = evaluateCommunityService(zone, itemAiReviews[zone.id]);
    const siteRank = getSiteRank(entitySites, 'community', zone.id);
    const siteText = getSiteSearchText(entitySites, 'community', zone.id);
    const targetAudiences = mapCommunityRolesToTargets(zone.recruitment?.targetRoles);
    const modeLabel = `${PRESENCE_MODE_LABELS[zone.presenceMode || 'online']} · 成员招募`;
    const city = zone.resourceProfile?.city || zone.regionCulture;
    const detailParts = [
      zone.resourceProfile?.hasOfficeSpace ? '提供线下工位' : null,
      zone.resourceProfile?.tokenComputeSupport ? '共享算力/Token' : null,
      zone.resourceProfile?.opportunityFeedNote ? '持续派发合作机会' : null,
    ].filter(Boolean);

    return {
      id: `rec:community:${zone.id}`,
      entityId: zone.id,
      sourceType: 'community',
      sourceBadgeLabel: RECRUIT_SOURCE_META.community.label,
      sourceBadgeClassName: RECRUIT_SOURCE_META.community.badgeClassName,
      modeLabel,
      title: `${zone.name} · 招募共创成员`,
      summary: zone.recruitment?.recruitmentPitch || zone.tagline,
      sponsorName: `${zone.principalName}（主理人）`,
      sponsorIdentity: [city, `${zone.memberCount} 位成员`].filter(Boolean).join(' · '),
      targetAudiences,
      roleNotes: zone.focusDomains.slice(0, 3),
      detailNote: detailParts.length > 0 ? `配套资源：${detailParts.join(' · ')}` : undefined,
      highlightMetric: `招募 ${zone.recruitment?.openSlots || 8} 席`,
      highlightCaption: `${zone.memberCount} 人社区`,
      hasSite: siteRank > 0,
      siteRank,
      visibility: 'public',
      sourceZoneId: zone.id,
      sourceZoneName: zone.name,
      isMine: Boolean(zone.isCurrentUserPrincipal || zone.createdByMe),
      searchText: `社区 招募 ${zone.name} ${zone.principalName} ${zone.tagline} ${zone.recruitment?.recruitmentPitch || ''} ${city} ${targetAudiences.join(' ')} ${zone.focusDomains.join(' ')} ${siteText}`.toLowerCase(),
      baseEngagement: zone.memberCount,
      aiEval,
      seedReviews: getSeedUserReviews('community', zone.id, zone.name),
      linkedPost,
      interactionTarget: {
        kind: 'community',
        entityId: zone.id,
        title: `${zone.name} · 社区招募`,
        summary: zone.recruitment?.recruitmentPitch || zone.tagline,
      },
      source: { type: 'community', entity: zone },
    };
  });

  return [...projectItems, ...productItems, ...communityItems];
}

export function queryRecruitOfferings(
  catalog: RecruitOffering[],
  query: {
    sourceType: 'all' | RecruitSourceType;
    targetAudience: 'all' | RecruitTargetAudience;
    onlyWithSite: boolean;
    keyword: string;
    sortMode: ServiceSortMode;
  },
): RecruitOffering[] {
  const kw = query.keyword.trim().toLowerCase();
  const filtered = catalog.filter((item) => {
    if (query.sourceType !== 'all' && item.sourceType !== query.sourceType) return false;
    if (query.targetAudience !== 'all' && !item.targetAudiences.includes(query.targetAudience)) {
      return false;
    }
    if (query.onlyWithSite && !item.hasSite) return false;
    if (kw && !item.searchText.includes(kw)) return false;
    return true;
  });

  if (query.sortMode === 'latest') return filtered;

  return [...filtered].sort((a, b) => {
    const aRate = computeUserRatingSummary(a.seedReviews, a.linkedPost);
    const bRate = computeUserRatingSummary(b.seedReviews, b.linkedPost);
    if (query.sortMode === 'user_rating') {
      if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
      return b.aiEval.score - a.aiEval.score;
    }
    if (query.sortMode === 'engagement') {
      const aEng = getPostEngagement(a.linkedPost) + a.baseEngagement;
      const bEng = getPostEngagement(b.linkedPost) + b.baseEngagement;
      if (bEng !== aEng) return bEng - aEng;
      return b.aiEval.score - a.aiEval.score;
    }
    if (b.aiEval.score !== a.aiEval.score) return b.aiEval.score - a.aiEval.score;
    return bRate.avgRating - aRate.avgRating;
  });
}

export function computeRecruitFacetCounts(
  catalog: RecruitOffering[],
  input: {
    sourceType: 'all' | RecruitSourceType;
    targetAudience: 'all' | RecruitTargetAudience;
    onlyWithSite: boolean;
    keyword: string;
  },
): { sourceCounts: Record<string, number>; targetCounts: Record<string, number> } {
  const kw = input.keyword.trim().toLowerCase();
  const basePool = catalog.filter((item) => {
    if (input.onlyWithSite && !item.hasSite) return false;
    if (kw && !item.searchText.includes(kw)) return false;
    return true;
  });

  const targetPool =
    input.targetAudience === 'all'
      ? basePool
      : basePool.filter((item) =>
          item.targetAudiences.includes(input.targetAudience as RecruitTargetAudience),
        );

  const sourceCounts: Record<string, number> = {};
  RECRUIT_SOURCE_OPTIONS.forEach((opt) => {
    sourceCounts[opt.id] =
      opt.id === 'all'
        ? targetPool.length
        : targetPool.filter((item) => item.sourceType === opt.id).length;
  });

  const sourcePool =
    input.sourceType === 'all'
      ? basePool
      : basePool.filter((item) => item.sourceType === input.sourceType);

  const targetCounts: Record<string, number> = {};
  RECRUIT_TARGET_OPTIONS.forEach((opt) => {
    targetCounts[opt.id] =
      opt.id === 'all'
        ? sourcePool.length
        : sourcePool.filter((item) =>
            item.targetAudiences.includes(opt.id as RecruitTargetAudience),
          ).length;
  });

  return { sourceCounts, targetCounts };
}

export function buildUnifiedCrowdfundCatalog(input: {
  products: CommunityProduct[];
  events: CommunityEvent[];
  zoneMap: Map<string, CommunityZone>;
  postByProductId: Map<string, CommunityPost>;
  postByEventId: Map<string, CommunityPost>;
  itemAiReviews: Record<string, MarketListingReviewResult>;
  entitySites?: Record<string, EntitySiteConfig>;
}): CrowdfundOffering[] {
  const {
    products,
    events,
    zoneMap,
    postByProductId,
    postByEventId,
    itemAiReviews,
    entitySites,
  } = input;

  const crowdfundProducts = products.filter((p) => {
    const modes = p.recruitModes || [];
    return modes.includes('crowdfunding') || modes.includes('beta_tester');
  });
  const effectiveProducts = crowdfundProducts.length > 0 ? crowdfundProducts : products;

  const productItems: CrowdfundOffering[] = effectiveProducts.map((prod) => {
    const linkedPost = postByProductId.get(prod.id);
    const aiEval = evaluateProductService(prod, itemAiReviews[prod.id]);
    const targetCount = Math.max(24, (prod.recruitSlots || 12) * 3);
    const currentCount = Math.max(6, prod.upvotes + (prod.appliedByMe ? 1 : 0));
    const progressPct = Math.min(100, Math.round((currentCount / targetCount) * 100));
    const remainingCount = Math.max(0, targetCount - currentCount);
    const isActivated = currentCount >= targetCount;
    const siteRank = prod.websiteUrl ? 1 : getSiteRank(entitySites, 'project', prod.id);
    const sourceZone =
      prod.sourceZoneId && prod.sourceZoneId !== 'zone_public'
        ? zoneMap.get(prod.sourceZoneId)
        : undefined;
    const modes = (prod.recruitModes || ['crowdfunding']).filter(
      (m) => m === 'crowdfunding' || m === 'beta_tester',
    );
    const modeLabel =
      modes.length > 0
        ? modes.map((m) => PRODUCT_RECRUIT_MODE_LABELS[m]).join(' / ')
        : '早鸟众筹';

    return {
      id: `cf:product:${prod.id}`,
      entityId: prod.id,
      sourceType: 'product',
      sourceBadgeLabel: CROWDFUND_SOURCE_META.product.label,
      sourceBadgeClassName: CROWDFUND_SOURCE_META.product.badgeClassName,
      modeLabel,
      title: prod.name,
      summary: prod.tagline || prod.summary,
      sponsorName: prod.creatorName,
      sponsorIdentity: `${PRODUCT_CATEGORY_LABELS[prod.category]} · ${prod.pricingModel}`,
      currentCount,
      targetCount,
      progressPct,
      remainingCount,
      isActivated,
      progressUnit: '席',
      statusLabel: isActivated ? '已达目标' : `还差 ${remainingCount} 席`,
      ruleNote: prod.recruitReward ? `早鸟回报：${prod.recruitReward}` : undefined,
      rightMeta: prod.websiteUrl ? '已开放早鸟体验' : '预计 30 天内交付',
      hasSite: siteRank > 0,
      siteRank,
      visibility: prod.visibility || 'public',
      sourceZoneId: prod.sourceZoneId,
      sourceZoneName: sourceZone?.name,
      isMine: prod.creatorExpertId === 'human_me',
      searchText: `产品 众筹 ${prod.name} ${prod.tagline} ${prod.summary} ${prod.creatorName} ${modeLabel} ${PRODUCT_CATEGORY_LABELS[prod.category]} ${prod.highlights.join(' ')}`.toLowerCase(),
      baseEngagement: prod.upvotes,
      aiEval,
      seedReviews: getSeedUserReviews('product', prod.id, prod.name),
      linkedPost,
      interactionTarget: {
        kind: 'product',
        entityId: prod.id,
        title: prod.name,
        summary: prod.tagline,
      },
      source: { type: 'product', entity: prod },
    };
  });

  const crowdfundEvents = events.filter((ev) => Boolean(ev.crowdfundThreshold && ev.crowdfundThreshold >= 2));

  const eventItems: CrowdfundOffering[] = crowdfundEvents.map((ev) => {
    const linkedPost = postByEventId.get(ev.id);
    const aiEval = evaluateEventService(ev, itemAiReviews[ev.id]);
    const targetCount = ev.crowdfundThreshold || 20;
    const currentCount = ev.registeredCount;
    const progressPct = Math.min(100, Math.round((currentCount / targetCount) * 100));
    const remainingCount = Math.max(0, targetCount - currentCount);
    const isActivated = currentCount >= targetCount;
    const sourceZone =
      ev.zoneId && ev.zoneId !== 'zone_public' ? zoneMap.get(ev.zoneId) : undefined;
    const priceLabel = ev.isFree ? '免费成团' : `¥${ev.priceCny}/人`;

    return {
      id: `cf:event:${ev.id}`,
      entityId: ev.id,
      sourceType: 'event',
      sourceBadgeLabel: CROWDFUND_SOURCE_META.event.label,
      sourceBadgeClassName: CROWDFUND_SOURCE_META.event.badgeClassName,
      modeLabel: `${EVENT_FORMAT_LABELS[ev.format]} · 满 ${targetCount} 人生效`,
      title: ev.title,
      summary: ev.summary,
      sponsorName: ev.hostName,
      sponsorIdentity: `${ev.startTimeLabel} · ${ev.location}`,
      currentCount,
      targetCount,
      progressPct,
      remainingCount,
      isActivated,
      progressUnit: '人',
      statusLabel: isActivated ? '已成团生效' : `还差 ${remainingCount} 人成团`,
      ruleNote: isActivated
        ? `已达 ${targetCount} 人成团门槛，活动正式生效（上限 ${ev.capacity} 席 · ${priceLabel}）`
        : `${ev.crowdfundDeadlineLabel || `满 ${targetCount} 人活动自动生效`}（上限 ${ev.capacity} 席 · ${priceLabel}）`,
      rightMeta: priceLabel,
      hasSite: false,
      siteRank: 0,
      visibility: ev.visibility || 'public',
      sourceZoneId: ev.zoneId,
      sourceZoneName: sourceZone?.name,
      isMine: Boolean(ev.registeredByMe),
      searchText: `活动 成团 众筹 ${ev.title} ${ev.summary} ${ev.hostName} ${ev.location} ${ev.startTimeLabel} ${EVENT_FORMAT_LABELS[ev.format]} ${ev.tags.join(' ')}`.toLowerCase(),
      baseEngagement: ev.registeredCount,
      aiEval,
      seedReviews: getSeedUserReviews('event', ev.id, ev.title),
      linkedPost,
      interactionTarget: {
        kind: 'event',
        entityId: ev.id,
        title: ev.title,
        summary: ev.summary,
      },
      source: { type: 'event', entity: ev },
    };
  });

  return [...eventItems, ...productItems];
}

export function queryCrowdfundOfferings(
  catalog: CrowdfundOffering[],
  query: {
    sourceType: 'all' | CrowdfundSourceType;
    onlyWithSite: boolean;
    keyword: string;
    sortMode: ServiceSortMode;
  },
): CrowdfundOffering[] {
  const kw = query.keyword.trim().toLowerCase();
  const filtered = catalog.filter((item) => {
    if (query.sourceType !== 'all' && item.sourceType !== query.sourceType) return false;
    if (query.onlyWithSite && !item.hasSite) return false;
    if (kw && !item.searchText.includes(kw)) return false;
    return true;
  });

  if (query.sortMode === 'latest') return filtered;

  return [...filtered].sort((a, b) => {
    const aRate = computeUserRatingSummary(a.seedReviews, a.linkedPost);
    const bRate = computeUserRatingSummary(b.seedReviews, b.linkedPost);
    if (query.sortMode === 'user_rating') {
      if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
      return b.aiEval.score - a.aiEval.score;
    }
    if (query.sortMode === 'engagement') {
      const aEng = getPostEngagement(a.linkedPost) + a.baseEngagement;
      const bEng = getPostEngagement(b.linkedPost) + b.baseEngagement;
      if (bEng !== aEng) return bEng - aEng;
      return b.aiEval.score - a.aiEval.score;
    }
    if (b.aiEval.score !== a.aiEval.score) return b.aiEval.score - a.aiEval.score;
    return b.progressPct - a.progressPct;
  });
}

export function computeCrowdfundFacetCounts(
  catalog: CrowdfundOffering[],
  input: {
    onlyWithSite: boolean;
    keyword: string;
  },
): { sourceCounts: Record<string, number> } {
  const kw = input.keyword.trim().toLowerCase();
  const basePool = catalog.filter((item) => {
    if (input.onlyWithSite && !item.hasSite) return false;
    if (kw && !item.searchText.includes(kw)) return false;
    return true;
  });

  const sourceCounts: Record<string, number> = {};
  CROWDFUND_SOURCE_OPTIONS.forEach((opt) => {
    sourceCounts[opt.id] =
      opt.id === 'all'
        ? basePool.length
        : basePool.filter((item) => item.sourceType === opt.id).length;
  });

  return { sourceCounts };
}
