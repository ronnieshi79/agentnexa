import type { MarketListingReviewResult } from './api';
import type {
  AgentCategory,
  CommunityPost,
  CommunityPresenceMode,
  CommunityZone,
  EntitySiteConfig,
  ExpertAgent,
  ExpertServiceCategory,
  HumanExpert,
  ServiceMarketSection,
} from '../types/agentnexus';
import type {
  ServiceCatalogQuery,
  ServiceFacetCounts,
  ServiceOffering,
  ServiceProviderDescriptor,
  ServiceProviderType,
  ServicePublisherMeta,
} from '../types/serviceOffering';
import { buildEntitySiteKey, formatFreeDomainUrl } from '../utils/entitySite';
import {
  computeUserRatingSummary,
  evaluateAgentService,
  evaluateCommunityService,
  evaluateExpertService,
  getSeedUserReviews,
} from '../utils/marketEvaluation';

export type CommunityServiceCategory = 'join' | 'office' | 'compute' | 'opportunity' | 'venue';

export const AGENT_SERVICE_LABELS: Record<AgentCategory, string> = {
  engineering: '研发交付',
  product: '产品策划',
  design: '交互设计',
  architecture: '架构评审',
  qa: '测试验收',
  media: '内容运营',
};

export const EXPERT_SERVICE_LABELS: Record<ExpertServiceCategory, string> = {
  enterprise_fde: '企业 FDE',
  aibuilder: 'AIBuilder',
  aigc_creation: 'AIGC 创作',
  finance_ai: '财务 AI',
  creative_marketing: '创意营销',
  hardware_robotics: 'AI 硬件',
};

export const COMMUNITY_SERVICE_LABELS: Record<CommunityServiceCategory, string> = {
  join: '成员入驻',
  office: '线下工位',
  compute: '算力资源',
  opportunity: '项目机会',
  venue: '场地活动',
};

export const UNIFIED_PROVIDER_TYPE_OPTIONS: {
  id: 'all' | ServiceProviderType;
  label: string;
}[] = [
  { id: 'all', label: '全部大类' },
  { id: 'agent', label: 'Agents' },
  { id: 'expert', label: 'FDE' },
  { id: 'community', label: '社区' },
];

export const UNIFIED_SERVICE_TAG_PRESETS: Record<ServiceProviderType, string[]> = {
  agent: ['研发交付', '架构评审', 'PR 安全审计', '交互设计', '测试验收', '自动化工作流'],
  expert: ['企业 FDE', '私有化部署', 'AIBuilder', 'AIGC 创作', '财务 AI', '创意营销'],
  community: ['成员入驻', '线下工位', '算力资源', '项目机会', '场地活动', '工商注册'],
};

const PRESENCE_MODE_LABELS: Record<CommunityPresenceMode, string> = {
  online: '纯线上社区',
  offline: '线下实体社区',
  hybrid: '线上线下混合社区',
};

const EXPERT_ROLE_LABELS: Record<HumanExpert['principalType'], string> = {
  fde: 'FDE',
  opc: 'OPC',
  aibuilder: 'AIBuilder',
};

/**
 * Single source of truth registry for AI-native Service Major Categories.
 * Only high-level AI supply buckets are fixed here (Agents / FDE / 社区);
 * specific business categories are open and defined by publishers.
 */
export const SERVICE_PROVIDER_REGISTRY: Record<ServiceProviderType, ServiceProviderDescriptor> = {
  agent: {
    type: 'agent',
    label: 'Agents',
    badgeClassName: 'text-indigo-700',
    tagLabel: '服务标签',
    categoryPlaceholder: '例：PR 安全审计、全栈研发交付、自动化 QA',
  },
  expert: {
    type: 'expert',
    label: 'FDE',
    badgeClassName: 'text-emerald-700',
    tagLabel: '服务标签',
    categoryPlaceholder: '例：企业财务 AI、RAG 私有化落地、AIGC 商业设计',
  },
  community: {
    type: 'community',
    label: '社区',
    badgeClassName: 'text-blue-700',
    tagLabel: '服务标签',
    categoryPlaceholder: '例：线下工位与工商注册、共享算力池、项目共创空间',
  },
};

export function isUnifiedServicesSection(section: ServiceMarketSection): boolean {
  return (
    section === 'services' ||
    section === 'agents' ||
    section === 'partners' ||
    section === 'communities'
  );
}

export function resolveInitialProviderTypeForSection(
  section: ServiceMarketSection,
): 'all' | ServiceProviderType {
  if (section === 'agents') return 'agent';
  if (section === 'partners') return 'expert';
  if (section === 'communities') return 'community';
  return 'all';
}

export function resolveExpertServiceCategory(expert: HumanExpert): ExpertServiceCategory {
  if (expert.serviceCategory) return expert.serviceCategory;
  if (expert.principalType === 'fde') return 'enterprise_fde';
  if (expert.category === 'media') return 'creative_marketing';
  if (expert.category === 'design') return 'aigc_creation';
  return 'aibuilder';
}

export function resolveExpertServiceTags(expert: HumanExpert): string[] {
  if (expert.serviceTags && expert.serviceTags.length > 0) return expert.serviceTags;
  return expert.specialties;
}

export function resolveCommunityServiceCategories(zone: CommunityZone): CommunityServiceCategory[] {
  const list: CommunityServiceCategory[] = ['join'];
  if (zone.resourceProfile?.hasOfficeSpace) {
    list.push('office');
  }
  if (zone.resourceProfile?.tokenComputeSupport) {
    list.push('compute');
  }
  if (zone.resourceProfile?.opportunityFeedNote) {
    list.push('opportunity');
  }
  const mode = zone.presenceMode || 'online';
  if (
    mode === 'offline' ||
    mode === 'hybrid' ||
    /路演|场地|沙龙|活动|共创日/.test(zone.resourceProfile?.officeNote || '')
  ) {
    list.push('venue');
  }
  return list;
}

interface SiteLookupHelper {
  getSiteRank: (kind: 'agent' | 'personal' | 'community', entityId: string) => number;
  getSiteSearchText: (kind: 'agent' | 'personal' | 'community', entityId: string) => string;
}

function createSiteLookup(entitySites?: Record<string, EntitySiteConfig>): SiteLookupHelper {
  const getSite = (kind: 'agent' | 'personal' | 'community', entityId: string) => {
    const cfg = entitySites?.[buildEntitySiteKey(kind, entityId)];
    return cfg && cfg.published ? cfg : undefined;
  };
  return {
    getSiteRank: (kind, entityId) => {
      const cfg = getSite(kind, entityId);
      if (!cfg) return 0;
      return cfg.mode === 'vibe' && cfg.customHtml?.trim() ? 2 : 1;
    },
    getSiteSearchText: (kind, entityId) => {
      const cfg = getSite(kind, entityId);
      if (!cfg) return '';
      return `${cfg.slug} ${formatFreeDomainUrl(cfg.slug)} ${cfg.vibePrompt || ''} ${
        cfg.mode === 'vibe' ? 'vibe 空间站点' : '空间站点'
      }`;
    },
  };
}

function resolvePublisher(
  label: string,
  post: CommunityPost | undefined,
  fallback: Omit<ServicePublisherMeta, 'label'>,
): ServicePublisherMeta {
  if (!post) return { label, ...fallback };
  return {
    label,
    name: post.authorName,
    role: post.authorRole,
    handle: post.authorHandle,
    avatarCode: post.authorCode,
    avatarAccent: post.authorAccent,
    timestamp: post.createdAt,
    expertId: post.linkedExpertId ?? fallback.expertId,
    creatorTags: post.creatorTags ?? fallback.creatorTags,
  };
}

export interface AgentServiceOverride {
  title?: string;
  summary?: string;
  customCategoryLabel?: string;
  serviceTags?: string[];
}

export interface CommunityServiceOverride {
  title?: string;
  customCategoryLabel?: string;
  serviceTags?: string[];
}

export function adaptAgentToServiceOffering(input: {
  agent: ExpertAgent;
  ownerExpert?: HumanExpert;
  linkedPost?: CommunityPost;
  liveReview?: MarketListingReviewResult;
  override?: AgentServiceOverride;
  siteLookup: SiteLookupHelper;
}): ServiceOffering<{ type: 'agent'; entity: ExpertAgent }> {
  const { agent, ownerExpert, linkedPost, liveReview, override, siteLookup } = input;
  const aiEval = evaluateAgentService(agent, liveReview);
  const descriptor = SERVICE_PROVIDER_REGISTRY.agent;
  const agentCategoryLabel = AGENT_SERVICE_LABELS[agent.category];
  const primaryCategoryLabel = override?.customCategoryLabel?.trim() || agentCategoryLabel;
  const serviceTags =
    override?.serviceTags && override.serviceTags.length > 0
      ? override.serviceTags
      : [agentCategoryLabel, ...agent.skills].slice(0, 4);
  const siteRank = siteLookup.getSiteRank('agent', agent.id);
  const siteText = siteLookup.getSiteSearchText('agent', agent.id);
  const ownerName = ownerExpert?.name || agent.ownerHumanName || 'AIBuilder 作者';

  return {
    id: `srv:agent:${agent.id}`,
    entityId: agent.id,
    providerType: 'agent',
    identity: {
      name: override?.title?.trim() || `${agent.name} · ${agentCategoryLabel}`,
      providerName: `${agent.handle}（${ownerName}）`,
      providerIdentity: `${agent.runtimeAgent} · ${agent.defaultModel}`,
      avatarText: agent.avatarCode,
      avatarAccent: agent.avatarAccent,
      avatarShape: 'rounded',
      typeBadgeLabel: descriptor.label,
      typeBadgeClassName: descriptor.badgeClassName,
    },
    summary: override?.summary?.trim() || agent.title,
    primaryCategoryLabel,
    serviceTags,
    hasSite: siteRank > 0,
    siteRank,
    siteKind: 'agent',
    searchText: `${override?.title || ''} ${override?.summary || ''} agent agents ${agent.handle} ${agent.name} ${ownerName} ${agent.title} ${agentCategoryLabel} ${primaryCategoryLabel} ${agent.runtimeAgent} ${serviceTags.join(' ')} ${agent.skills.join(' ')} ${siteText}`.toLowerCase(),
    baseEngagement: agent.performance.completedProjects * 3,
    metrics: {
      displayStyle: 'rating',
      caption: `已验收 ${agent.performance.completedProjects} 单 · 周期 ${agent.performance.avgDeliveryDays} 天`,
    },
    aiEval,
    seedReviews: getSeedUserReviews('agent', agent.id, agent.name),
    linkedPost,
    interactionTarget: {
      kind: 'agent',
      entityId: agent.id,
      title: `${agent.handle} · ${agent.name}`,
      summary: `${agent.title} — ${agent.skills.join('、')}`,
    },
    publisher: resolvePublisher('作者', linkedPost, {
      name: ownerName,
      role: ownerExpert?.title || agent.ownerHumanTitle || 'Agent 作者',
      avatarCode: ownerExpert?.avatarInitials || ownerName.slice(0, 2),
      avatarAccent: ownerExpert?.avatarAccent || agent.avatarAccent,
      timestamp: '已通过评审',
      expertId: ownerExpert?.id,
    }),
    source: { type: 'agent', entity: agent },
  };
}

export function adaptExpertToServiceOffering(input: {
  expert: HumanExpert;
  linkedPost?: CommunityPost;
  siteLookup: SiteLookupHelper;
}): ServiceOffering<{ type: 'expert'; entity: HumanExpert }> {
  const { expert, linkedPost, siteLookup } = input;
  const aiEval = evaluateExpertService(expert);
  const descriptor = SERVICE_PROVIDER_REGISTRY.expert;
  const expertCat = resolveExpertServiceCategory(expert);
  const primaryCategoryLabel =
    expert.customServiceCategory?.trim() || EXPERT_SERVICE_LABELS[expertCat];
  const serviceTags = resolveExpertServiceTags(expert).slice(0, 4);
  const roleLabel = EXPERT_ROLE_LABELS[expert.principalType];
  const siteRank = siteLookup.getSiteRank('personal', expert.id);
  const siteText = siteLookup.getSiteSearchText('personal', expert.id);

  return {
    id: `srv:expert:${expert.id}`,
    entityId: expert.id,
    providerType: 'expert',
    identity: {
      name: expert.title,
      providerName: expert.name,
      providerIdentity: roleLabel,
      avatarText: expert.avatarInitials,
      avatarAccent: expert.avatarAccent,
      avatarShape: 'circle',
      typeBadgeLabel: descriptor.label,
      typeBadgeClassName: descriptor.badgeClassName,
    },
    summary: expert.outsourcingDomain || expert.bio,
    primaryCategoryLabel,
    serviceTags,
    availabilityLabel: expert.availabilityLabel,
    hasSite: siteRank > 0,
    siteRank,
    siteKind: 'personal',
    searchText: `fde 专家 ${expert.name} ${expert.title} ${expert.principalType} ${roleLabel} ${EXPERT_SERVICE_LABELS[expertCat]} ${primaryCategoryLabel} ${serviceTags.join(' ')} ${expert.outsourcingDomain || ''} ${expert.specialties.join(' ')} ${expert.bio} ${siteText}`.toLowerCase(),
    baseEngagement: expert.completedProjects * 2,
    metrics: {
      displayStyle: 'rating',
      caption: `已验收 ${expert.completedProjects} 单${expert.ratingTier ? ` · ${expert.ratingTier}` : ''}`,
    },
    aiEval,
    seedReviews: getSeedUserReviews('expert', expert.id, expert.name),
    linkedPost,
    interactionTarget: {
      kind: 'expert',
      entityId: expert.id,
      title: `${expert.name} · ${expert.title}`,
      summary: expert.outsourcingDomain || expert.bio,
    },
    source: { type: 'expert', entity: expert },
  };
}

export function adaptCommunityToServiceOffering(input: {
  zone: CommunityZone;
  linkedPost?: CommunityPost;
  liveReview?: MarketListingReviewResult;
  override?: CommunityServiceOverride;
  siteLookup: SiteLookupHelper;
}): ServiceOffering<{ type: 'community'; entity: CommunityZone }> {
  const { zone, linkedPost, liveReview, override, siteLookup } = input;
  const aiEval = evaluateCommunityService(zone, liveReview);
  const descriptor = SERVICE_PROVIDER_REGISTRY.community;
  const mode: CommunityPresenceMode = zone.presenceMode || 'online';
  const modeLabel = PRESENCE_MODE_LABELS[mode];
  const commCats = resolveCommunityServiceCategories(zone);
  const derivedTags = commCats.map((c) => {
    if (c === 'office' && zone.resourceProfile?.supportsCompanyRegistration) {
      return '线下工位（可注册）';
    }
    return COMMUNITY_SERVICE_LABELS[c];
  });
  const serviceTags =
    override?.serviceTags && override.serviceTags.length > 0 ? override.serviceTags : derivedTags;
  const primaryCategoryLabel =
    override?.customCategoryLabel?.trim() ||
    (zone.resourceProfile?.hasOfficeSpace ? '空间入驻与工位' : '线上共创与机会');
  const siteRank = siteLookup.getSiteRank('community', zone.id);
  const siteText = siteLookup.getSiteSearchText('community', zone.id);

  const defaultDetail =
    zone.resourceProfile?.officeNote ||
    zone.resourceProfile?.tokenComputeSupport ||
    zone.resourceProfile?.opportunityFeedNote ||
    undefined;

  const cityLabel = zone.resourceProfile?.city || zone.regionCulture;

  return {
    id: `srv:community:${zone.id}`,
    entityId: zone.id,
    providerType: 'community',
    identity: {
      name: override?.title?.trim() || zone.name,
      providerName: `${zone.principalName}（主理人）`,
      providerIdentity: [modeLabel, cityLabel].filter(Boolean).join(' · '),
      avatarText: zone.shortCode,
      avatarAccent: zone.accentColor,
      avatarShape: 'rounded',
      typeBadgeLabel: descriptor.label,
      typeBadgeClassName: descriptor.badgeClassName,
    },
    summary: zone.recruitment?.recruitmentPitch || zone.tagline,
    primaryCategoryLabel,
    serviceTags,
    detailNote: defaultDetail,
    hasSite: siteRank > 0,
    siteRank,
    siteKind: 'community',
    searchText: `${override?.title || ''} 社区 ${zone.name} ${zone.principalName} ${modeLabel} ${primaryCategoryLabel} ${zone.tagline} ${zone.regionCulture} ${zone.focusDomains.join(' ')} ${
      zone.resourceProfile?.city || ''
    } ${zone.resourceProfile?.officeNote || ''} ${zone.resourceProfile?.tokenComputeSupport || ''} ${
      zone.resourceProfile?.opportunityFeedNote || ''
    } ${(zone.recruitment?.targetRoles || []).join(' ')} ${
      zone.recruitment?.recruitmentPitch || ''
    } ${serviceTags.join(' ')} ${siteText}`.toLowerCase(),
    baseEngagement: zone.memberCount,
    metrics: {
      displayStyle: 'headline',
      headline: zone.recruitment ? `开放 ${zone.recruitment.openSlots} 席` : '常年开放',
      caption: `${zone.memberCount} 位成员`,
    },
    aiEval,
    seedReviews: getSeedUserReviews('community', zone.id, zone.name),
    linkedPost,
    interactionTarget: {
      kind: 'community',
      entityId: zone.id,
      title: `${zone.name} · 社区服务`,
      summary: zone.recruitment?.recruitmentPitch || zone.tagline,
    },
    publisher: resolvePublisher('主理人', linkedPost, {
      name: zone.principalName,
      role: '社区主理人',
      avatarCode: zone.shortCode,
      avatarAccent: zone.accentColor,
      timestamp: '持续开放',
    }),
    source: { type: 'community', entity: zone },
  };
}

/**
 * Builds the unified cross-provider ServiceOffering catalog from raw domain entities.
 */
export function buildUnifiedServiceCatalog(input: {
  agents: ExpertAgent[];
  experts: HumanExpert[];
  communities: CommunityZone[];
  allHumans: HumanExpert[];
  postByAgentId: Map<string, CommunityPost>;
  postByExpertId: Map<string, CommunityPost>;
  postByCommunityId: Map<string, CommunityPost>;
  itemAiReviews: Record<string, MarketListingReviewResult>;
  agentOverrides?: Record<string, AgentServiceOverride>;
  communityOverrides?: Record<string, CommunityServiceOverride>;
  entitySites?: Record<string, EntitySiteConfig>;
}): ServiceOffering[] {
  const siteLookup = createSiteLookup(input.entitySites);
  const humanById = new Map(input.allHumans.map((h) => [h.id, h]));

  const agentOfferings = input.agents.map((agent) =>
    adaptAgentToServiceOffering({
      agent,
      ownerExpert: agent.ownerHumanId ? humanById.get(agent.ownerHumanId) : undefined,
      linkedPost: input.postByAgentId.get(agent.id),
      liveReview: input.itemAiReviews[agent.id],
      override: input.agentOverrides?.[agent.id],
      siteLookup,
    }),
  );

  const expertOfferings = input.experts.map((expert) =>
    adaptExpertToServiceOffering({
      expert,
      linkedPost: input.postByExpertId.get(expert.id),
      siteLookup,
    }),
  );

  const communityOfferings = input.communities.map((zone) =>
    adaptCommunityToServiceOffering({
      zone,
      linkedPost: input.postByCommunityId.get(zone.id),
      liveReview: input.itemAiReviews[zone.id],
      override: input.communityOverrides?.[zone.id],
      siteLookup,
    }),
  );

  return [...agentOfferings, ...expertOfferings, ...communityOfferings];
}

function getPostEngagement(post?: CommunityPost): number {
  if (!post) return 0;
  return post.likes + post.comments.length * 2 + (post.bookmarks ?? 0);
}

/**
 * Single generic filter + Site-prioritized sort engine across ALL ServiceProviderTypes.
 */
export function queryServiceOfferings(
  catalog: ServiceOffering[],
  query: ServiceCatalogQuery,
): ServiceOffering[] {
  const normalizedKeyword = query.keyword.trim().toLowerCase();

  const filtered = catalog.filter((item) => {
    if (query.providerType !== 'all' && item.providerType !== query.providerType) return false;
    if (query.onlyWithSite && !item.hasSite) return false;
    if (normalizedKeyword && !item.searchText.includes(normalizedKeyword)) return false;
    return true;
  });

  if (query.sortMode === 'latest') return filtered;

  return [...filtered].sort((a, b) => {
    if (b.siteRank !== a.siteRank) return b.siteRank - a.siteRank;
    const aRate = computeUserRatingSummary(a.seedReviews, a.linkedPost);
    const bRate = computeUserRatingSummary(b.seedReviews, b.linkedPost);
    if (query.sortMode === 'user_rating') {
      if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
      if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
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

/**
 * Computes facet counts for the fixed AI major category dropdown (全部大类 / Agents / FDE / 社区).
 */
export function computeServiceFacetCounts(
  catalog: ServiceOffering[],
  input: {
    onlyWithSite: boolean;
    keyword: string;
  },
): ServiceFacetCounts {
  const normalizedKeyword = input.keyword.trim().toLowerCase();

  const basePool = catalog.filter((item) => {
    if (input.onlyWithSite && !item.hasSite) return false;
    if (normalizedKeyword && !item.searchText.includes(normalizedKeyword)) return false;
    return true;
  });

  const providerTypeCounts: Record<string, number> = {};
  UNIFIED_PROVIDER_TYPE_OPTIONS.forEach((opt) => {
    providerTypeCounts[opt.id] =
      opt.id === 'all'
        ? basePool.length
        : basePool.filter((item) => item.providerType === opt.id).length;
  });

  return { providerTypeCounts };
}
