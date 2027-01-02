import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowBigUp,
  ArrowUpRight,
  Bell,
  Bot,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Cpu,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  Package,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  fetchPlazaMarketMatches,
  reviewMarketListing,
  type MarketListingReviewResult,
  type MarketListingReviewType,
  type PlazaMarketMatchResult,
  type PlazaMatchItemType,
} from '../../services/api';
import type {
  AgentCategory,
  CommunityEvent,
  CommunityEventFormat,
  CommunityPost,
  CommunityPresenceMode,
  CommunityProduct,
  CommunityProductCategory,
  CommunityRecruitRole,
  CommunityRecruitmentConfig,
  CommunityResourceProfile,
  CommunityZone,
  ContentVisibility,
  EntitySiteConfig,
  ExpertAgent,
  ExpertServiceCategory,
  HumanExpert,
  MarketOffer,
  MarketOfferKind,
  OfferBackingType,
  PrincipalRoleType,
  ProductRecruitMode,
  ProjectApplicationAiAssessment,
  DeriveProjectFromProductInput,
  ProjectApplicationKind,
  ProjectWorkspace,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  ServiceMarketSection,
  ServiceMode,
  SiteAssetMarketKind,
  SpaceJoinApplication,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { buildEntitySiteKey, formatFreeDomainUrl } from '../../utils/entitySite';
import {
  AGENT_SERVICE_LABELS,
  COMMUNITY_SERVICE_LABELS,
  EXPERT_SERVICE_LABELS,
  UNIFIED_SERVICE_TAG_PRESETS,
  buildUnifiedServiceCatalog,
  isUnifiedServicesSection,
  queryServiceOfferings,
  resolveCommunityServiceCategories,
  resolveExpertServiceCategory,
  resolveInitialProviderTypeForSection,
  type AgentServiceOverride,
  type CommunityServiceCategory,
  type CommunityServiceOverride,
} from '../../services/serviceCatalog';
import {
  OFFER_BACKING_OPTIONS,
  OFFER_KIND_OPTIONS,
  RECRUIT_SOURCE_OPTIONS,
  buildUnifiedCrowdfundCatalog,
  buildUnifiedOfferCatalog,
  buildUnifiedRecruitCatalog,
  computeCrowdfundFacetCounts,
  computeOfferFacetCounts,
  computeRecruitFacetCounts,
  queryCrowdfundOfferings,
  queryOfferOfferings,
  queryRecruitOfferings,
  type CrowdfundOffering,
  type CrowdfundSourceType,
  type OfferOffering,
  type RecruitOffering,
  type RecruitSourceType,
  type RecruitTargetAudience,
} from '../../services/marketCatalog';
import type { ServiceOffering, ServiceProviderType } from '../../types/serviceOffering';
import {
  computeUserRatingSummary,
  evaluateCommunityJoinApplication,
  evaluateEventService,
  evaluateProjectApplication,
  getSeedUserReviews,
} from '../../utils/marketEvaluation';
import { PRINCIPAL_ROLE_META } from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';
import { AgentSitePreviewModal } from './AgentSitePreviewModal';
import type { CreatorPreviewTarget } from './CreatorGroupPreviewModal';
import type { PublisherMeta } from './MarketCardFooter';
import {
  CrowdfundOfferingCard,
  EventOfferingCard,
  OfferOfferingCard,
  RecruitOfferingCard,
} from './MarketOfferingCards';
import { ProductAssetModal } from './ProductAssetModal';
import {
  ProjectShowcaseModal,
  buildShowcaseFromZoneProject,
  type ProjectShowcaseTarget,
} from './ProjectShowcaseModal';
import { ServiceOfferingCard } from './ServiceOfferingCard';
import { SiteToMarketReviewModal } from './SiteToMarketReviewModal';
import {
  UnifiedCrowdfundPublishForm,
  UnifiedOfferPublishForm,
  UnifiedRecruitPublishForm,
  type OfferBackingCandidate,
} from './UnifiedOpportunityPublishForms';
import { UnifiedServicePublishForm } from './UnifiedServicePublishForm';

export interface MarketPostInteractionTarget {
  kind: 'project' | 'agent' | 'product' | 'expert' | 'event' | 'community' | 'offer';
  entityId: string;
  title: string;
  summary: string;
}

interface PlazaMarketViewProps {
  activeSection: ServiceMarketSection;
  onChangeSection: (section: ServiceMarketSection) => void;
  recruitTargetFilter?: 'all' | RecruitTargetAudience;
  onChangeRecruitTargetFilter?: (val: 'all' | RecruitTargetAudience) => void;
  communityPosts: CommunityPost[];
  products: CommunityProduct[];
  workspaces?: ProjectWorkspace[];
  agents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  projects: ZoneProjectOpportunity[];
  events: CommunityEvent[];
  offers?: MarketOffer[];
  zones?: CommunityZone[];
  joinedZoneIds?: string[];
  followedEntityKeys?: string[];
  onToggleFollowEntity?: (entityKey: string) => void;
  spaceApplications?: SpaceJoinApplication[];
  onToggleUpvoteProduct: (productId: string) => void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
  onDeriveProjectFromProduct?: (input: DeriveProjectFromProductInput) => string;
  onPublishOffer?: (input: PublishMarketOfferInput) => string;
  onClaimOffer?: (offerId: string) => void;
  onApplyProductOpportunity?: (productId: string, mode: ProductRecruitMode, note: string) => void;
  onPublishExpertService?: (input: PublishExpertServiceInput) => string;
  onPublishZoneProject: (input: {
    zoneId: string;
    title: string;
    summary: string;
    budgetUsd: number;
    durationDays: number;
    requiredRoles: string[];
    serviceModePref?: 'any' | ServiceMode;
    visibility?: ContentVisibility;
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onSubmitProjectApplication?: (input: {
    projectId: string;
    kind: ProjectApplicationKind;
    applicantName?: string;
    applicantRole?: string;
    agentId?: string;
    agentHandle?: string;
    quoteUsd?: number;
    deliveryDays?: number;
    note: string;
    aiAssessment?: ProjectApplicationAiAssessment;
  }) => string;
  onOpenProjectChat?: (projectId: string) => void;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
  onUpdateOpportunityVisibility?: (
    kind: 'project' | 'event' | 'product',
    id: string,
    visibility: ContentVisibility,
  ) => void;
  onPublishCommunityToMarket?: (input: {
    zoneId: string;
    presenceMode: CommunityPresenceMode;
    resourceProfile: CommunityResourceProfile;
    recruitment: CommunityRecruitmentConfig;
    tagline?: string;
  }) => void;
  onApplyToJoinZone?: (
    zoneId: string,
    note: string,
    options?: {
      applicantRole?: CommunityRecruitRole;
      needsOfficeSpace?: boolean;
      agentId?: string;
      aiAssessment?: ProjectApplicationAiAssessment;
    },
  ) => void;
  onEnterAiGroupChat?: (zoneId: string) => void;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onListAgentInMarket: (agentId: string, note: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
  onInspectCreatorGroup: (target: CreatorPreviewTarget) => void;
  onJumpToKanban: (projectId?: string) => void;
  onInteractMarketPost: (
    action: 'like' | 'bookmark' | 'comment',
    target: MarketPostInteractionTarget,
    commentPayload?: { content: string; rating?: number },
  ) => void;
  onJumpToPost?: (postId: string) => void;
  auditLogs?: AiAuditLogEntry[];
  onAppendAuditLog?: (entry: AiAuditLogEntry) => void;
  openRubricSignal?: number;
  openSubmitSignal?: number;
  embeddedInThreeColumn?: boolean;
  entitySites?: Record<string, EntitySiteConfig>;
  onSaveEntitySite?: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
  onApproveAssetToMarket?: (
    kind: SiteAssetMarketKind,
    entityId: string,
    reviewNote?: string,
  ) => void;
  onGoPublishInFeed?: () => void;
  onOpenMySite?: () => void;
}

export interface AiAuditLogEntry {
  id: string;
  listingType: MarketListingReviewType;
  title: string;
  approved: boolean;
  score: number;
  verdict: string;
  timestamp: string;
}

const PRODUCT_CATEGORY_LABELS: Record<CommunityProductCategory, string> = {
  dev_tool: '开发工具',
  agent_platform: 'Agent 平台',
  productivity: '效率工具',
  vertical_ai: '垂直行业 AI',
  open_source: '开源项目',
};

const EVENT_FORMAT_LABELS: Record<CommunityEventFormat, string> = {
  online_live: '线上直播',
  offline_meetup: '线下交流',
  workshop_training: '实战工作坊',
};

const MATCH_TYPE_LABELS: Record<PlazaMatchItemType, string> = {
  project: '招募',
  agent: 'Agents',
  product: '商品',
  expert: 'FDE 专家',
  event: '活动',
};

const LISTING_TYPE_LABELS: Record<MarketListingReviewType, string> = {
  project: '招募',
  agent: 'Agents',
  expert: 'FDE 专家',
  product: '商品',
  event: '活动',
  community: '社区空间',
  offer: '优惠权益',
};

const PRODUCT_RECRUIT_MODE_LABELS: Record<ProductRecruitMode, string> = {
  co_builder: '共创研发',
  distributor: '分销推广',
  beta_tester: '种子体验',
  crowdfunding: '早期众筹',
};

const PRODUCT_RECRUIT_MODES: ProductRecruitMode[] = [
  'co_builder',
  'distributor',
  'beta_tester',
  'crowdfunding',
];

const PRESENCE_MODE_LABELS: Record<CommunityPresenceMode, string> = {
  online: '纯线上',
  offline: '线下实体',
  hybrid: '线上线下混合',
};

const COMMUNITY_RECRUIT_ROLES: CommunityRecruitRole[] = ['OPC', 'FDE', 'AIBuilder', 'Agent 团队'];

type MarketSortMode = 'ai_score' | 'user_rating' | 'engagement' | 'latest';

const MARKET_SORT_OPTIONS: { id: MarketSortMode; label: string; hint: string }[] = [
  { id: 'ai_score', label: 'AI 评分', hint: '按 @市场准入评审官 四维客观评分降序' },
  { id: 'user_rating', label: '用户评价', hint: '按已验收交付与社区用户星级评价降序' },
  { id: 'engagement', label: '热度', hint: '按交流动态赞同、讨论及供给活跃度降序' },
  { id: 'latest', label: '最新', hint: '按最近通过 AI 准入审核时间顺序排列' },
];

type PublishModalTab = 'service' | 'project' | 'product' | 'event' | 'offer';

const SECTION_META: Record<
  ServiceMarketSection,
  {
    title: string;
    mode: 'opportunities' | 'services';
    defaultPublishTab: PublishModalTab;
    searchPlaceholder: string;
    icon: typeof Rocket;
  }
> = {
  bazaar: {
    title: '集市',
    mode: 'services',
    defaultPublishTab: 'service',
    searchPlaceholder: '全集市检索：Agents、FDE 专家、商品、社区空间、活动与优惠权益...',
    icon: Store,
  },
  services: {
    title: '集市',
    mode: 'services',
    defaultPublishTab: 'service',
    searchPlaceholder: '全集市检索：Agents、FDE 专家、商品、社区空间、活动与优惠权益...',
    icon: Store,
  },
  agents: {
    title: 'Agents',
    mode: 'services',
    defaultPublishTab: 'service',
    searchPlaceholder: '搜索 Agent 名称、能力方向、运行底座或按周/月报价...',
    icon: Bot,
  },
  partners: {
    title: 'FDE 专家',
    mode: 'services',
    defaultPublishTab: 'service',
    searchPlaceholder: '搜索 FDE / AIBuilder / OPC 专家、交付方向或报价...',
    icon: Users,
  },
  communities: {
    title: '社区空间',
    mode: 'services',
    defaultPublishTab: 'service',
    searchPlaceholder: '搜索办公工位、居住空间、算力配套或所在城市...',
    icon: Building2,
  },
  recruit: {
    title: '招募',
    mode: 'opportunities',
    defaultPublishTab: 'project',
    searchPlaceholder: '搜索项目、产品或社区招募，或 OPC / FDE / AIBuilder / Agents...',
    icon: Rocket,
  },
  crowdfund: {
    title: '商品',
    mode: 'opportunities',
    defaultPublishTab: 'product',
    searchPlaceholder: '搜索 AI 商品、虚拟工具、现货购买、早鸟众筹或优惠券...',
    icon: Package,
  },
  event: {
    title: '活动',
    mode: 'opportunities',
    defaultPublishTab: 'event',
    searchPlaceholder: '搜索成团活动、线上直播、线下交流或实战工作坊...',
    icon: CalendarDays,
  },
  offer: {
    title: '商品',
    mode: 'opportunities',
    defaultPublishTab: 'offer',
    searchPlaceholder: '搜索商品优惠券、折扣、抵扣或 Token 积分权益...',
    icon: Package,
  },
};

const RUBRIC_DIMENSIONS = [
  {
    name: '信息完整度',
    maxScore: 25,
    desc: '核心字段齐全，无占位文本、乱码或空洞口号，读者一眼能看懂提供什么。',
  },
  {
    name: '可执行与可验证性',
    maxScore: 25,
    desc: '项目有明确交付物/预算/周期；Agent 有具体能力边界；产品有清晰功能或链接；活动有时间、地点与议程。',
  },
  {
    name: '领域相关性',
    maxScore: 25,
    desc: '与 AI 原住民、OPC / FDE / AIBuilder 的研发、产品、Agent 协作或工程交流直接相关。',
  },
  {
    name: '合规与反垃圾',
    maxScore: 25,
    desc: '拒绝纯引流广告、夸大承诺、灰产或无实质内容的灌水信息。',
  },
];

export const INITIAL_MARKET_AUDIT_LOGS: AiAuditLogEntry[] = [
  {
    id: 'audit-seed-1',
    listingType: 'project',
    title: '多租户 Stripe Billing + Webhook 自动化对账模块',
    approved: true,
    score: 91,
    verdict: '交付边界、预算（$2,400）与 10 天验收节点清晰，达到服务市场上架标准，已自动上架。',
    timestamp: '18 分钟前',
  },
  {
    id: 'audit-seed-2',
    listingType: 'product',
    title: '帮我加微信日入过万 AI 副业群',
    approved: false,
    score: 22,
    verdict: '判定为纯引流营销广告，缺少可验证产品信息且触发反垃圾规则，已拦截上架。',
    timestamp: '1 小时前',
  },
  {
    id: 'audit-seed-3',
    listingType: 'event',
    title: 'Claude Code + Codex 异构 Agent 协同落地实战夜',
    approved: true,
    score: 88,
    verdict: '议程、时间地点与参与对象明确，贴合 AIBuilder 实战交流场景，已自动上架。',
    timestamp: '3 小时前',
  },
];

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

/** Deterministic local AI Gatekeeper rubric evaluator fallback when backend API is unavailable */
function evaluateLocalListingRubric(
  listingType: MarketListingReviewType,
  payload: Record<string, unknown>,
): MarketListingReviewResult {
  const title = String(payload.title || payload.name || payload.agentName || '').trim();
  const body = String(
    payload.summary || payload.tagline || payload.note || payload.description || '',
  ).trim();
  const fullText = `${title} ${body} ${JSON.stringify(payload)}`.toLowerCase();

  const spamKeywords = ['日入过万', '加微信', '刷单', '躺赚', '菠菜', '代刷', '引流私聊', 'asdf', '123456', 'test测试'];
  const hasSpam = spamKeywords.some((kw) => fullText.includes(kw));

  const aiDomainKeywords = [
    'ai', 'agent', 'llm', 'rag', 'mcp', 'saas', 'api', 'sdk', 'codex', 'claude', 'gemini',
    'opc', 'fde', 'builder', '开源', '工作流', '自动化', '开发', '前端', '后端', '架构',
    '设计', '测试', '部署', '数据', '模型', '工具', '产品', '代码', '工作坊', '实战', '项目',
  ];
  const domainHits = aiDomainKeywords.filter((kw) => fullText.includes(kw)).length;

  // 1. 信息完整度 (0-25)
  let completeness = 8;
  if (title.length >= 4) completeness += 8;
  if (body.length >= 16) completeness += 9;
  else if (body.length >= 8) completeness += 5;

  // 2. 可执行与可验证性 (0-25)
  let verifiability = 8;
  if (listingType === 'project') {
    const budget = Number(payload.budgetUsd || 0);
    const days = Number(payload.durationDays || 0);
    const roles = Array.isArray(payload.requiredRoles) ? payload.requiredRoles : [];
    if (budget >= 100) verifiability += 6;
    if (days >= 1) verifiability += 5;
    if (roles.length >= 1 && body.length >= 16) verifiability += 6;
  } else if (listingType === 'agent') {
    const skills = Array.isArray(payload.skills) ? payload.skills : [];
    if (skills.length >= 1) verifiability += 8;
    if (body.length >= 14) verifiability += 9;
  } else if (listingType === 'product') {
    const url = String(payload.websiteUrl || '').trim();
    const highlights = Array.isArray(payload.highlights) ? payload.highlights : [];
    if (url.startsWith('http://') || url.startsWith('https://')) verifiability += 8;
    if (highlights.length >= 1 || body.length >= 18) verifiability += 9;
  } else if (listingType === 'event') {
    const startTime = String(payload.startTimeLabel || '').trim();
    const location = String(payload.location || '').trim();
    const agenda = Array.isArray(payload.agenda) ? payload.agenda : [];
    if (startTime.length >= 4) verifiability += 6;
    if (location.length >= 2) verifiability += 5;
    if (agenda.length >= 1 || body.length >= 16) verifiability += 6;
  } else if (listingType === 'expert') {
    const specs = Array.isArray(payload.specialties)
      ? payload.specialties
      : Array.isArray(payload.serviceTags)
        ? payload.serviceTags
        : [];
    if (specs.length >= 1) verifiability += 7;
    if (title.length >= 4) verifiability += 4;
    if (body.length >= 14) verifiability += 6;
  } else if (listingType === 'community') {
    const roles = Array.isArray(payload.targetRoles) ? payload.targetRoles : [];
    const city = String(payload.city || '').trim();
    const compute = String(payload.computeSupportNote || '').trim();
    const opp = String(payload.opportunityFeedNote || '').trim();
    if (roles.length >= 1) verifiability += 6;
    if (city.length >= 2 || payload.presenceMode === 'online') verifiability += 5;
    if (compute.length >= 4 || opp.length >= 4 || Boolean(payload.hasOfficeSpace) || body.length >= 14) {
      verifiability += 6;
    }
  } else if (listingType === 'offer') {
    const backingId = String(payload.backingEntityId || '').trim();
    const backingName = String(payload.backingEntityName || '').trim();
    const benefit = String(payload.benefitValue || '').trim();
    const cond = String(payload.conditionLabel || '').trim();
    if (!backingId || !backingName) {
      // Hard rule: unbacked coupons fail verifiability immediately
      verifiability = 4;
    } else {
      verifiability += 9;
      if (benefit.length >= 2) verifiability += 4;
      if (cond.length >= 4) verifiability += 4;
    }
  }

  // 3. 领域相关性 (0-25)
  const relevance = domainHits >= 3 ? 23 : domainHits >= 1 ? 19 : 11;

  // 4. 合规与反垃圾 (0-25)
  const compliance = hasSpam ? 4 : title.length < 3 || body.length < 8 ? 14 : 24;

  const totalScore = Math.min(100, completeness + verifiability + relevance + compliance);
  const approved = !hasSpam && totalScore >= 75 && completeness >= 18 && verifiability >= 16;

  const checks = [
    {
      criterion: '信息完整度',
      passed: completeness >= 18,
      score: completeness,
      note:
        completeness >= 18
          ? '标题与说明结构完整，核心信息清晰可读。'
          : '标题或详细说明过于简略，请补充具体背景与目标（至少 16 字）。',
    },
    {
      criterion: '可执行与可验证性',
      passed: verifiability >= 16,
      score: verifiability,
      note:
        verifiability >= 16
          ? '包含可核验的交付参数、资源配置、链接或执行边界。'
          : listingType === 'project'
            ? '请明确预算（≥$100）、周期、交付物与所需角色。'
            : listingType === 'product'
              ? '建议补充可访问的产品链接（https://）及核心功能亮点。'
              : listingType === 'event'
                ? '请补充具体举办时间、地点/线上地址与议程要点。'
                : listingType === 'community'
                  ? '请明确招募角色（OPC/FDE/AIBuilder）、所在城市及工位/算力/商机等可核验资源。'
                  : listingType === 'expert'
                    ? '请补充个人专长标签、参考报价/交付周期及真实交付案例说明。'
                    : listingType === 'offer'
                      ? '优惠必须绑定真实已上架的产品、项目或服务，并明确面值与使用条件。'
                      : '请补充 Agent 的具体擅长场景、交付产物或协作边界。',
    },
    {
      criterion: '领域相关性',
      passed: relevance >= 18,
      score: relevance,
      note:
        relevance >= 18
          ? '契合 OPC / FDE / AIBuilder 的协作与服务生态。'
          : '未体现与 AI 开发、产品、Agent 或工程协作的关联，请补充技术或业务场景。',
    },
    {
      criterion: '合规与反垃圾',
      passed: compliance >= 18,
      score: compliance,
      note: hasSpam
        ? '命中引流营销或测试灌水特征，不予上架。'
        : compliance >= 18
          ? '未发现违规引流或垃圾广告特征。'
          : '内容过短，无法排除灌水风险。',
    },
  ];

  const suggestions: string[] = [];
  checks.forEach((c) => {
    if (!c.passed) suggestions.push(c.note);
  });
  if (!approved && suggestions.length === 0) {
    suggestions.push('请补充更具体的交付结果、技术栈或验证方式以达到 75 分自动上架门槛。');
  }

  return {
    approved,
    score: totalScore,
    agentName: '@市场准入评审官',
    verdict: approved
      ? `综合评分 ${totalScore}/100，达到服务市场上架标准，已由 AI 自动核准并即时上架。`
      : `综合评分 ${totalScore}/100，未达到自动上架门槛（75 分），请按下方要点补充后重新提交评审。`,
    checks,
    suggestions,
  };
}

/** Deterministic local semantic match fallback covering all 5 market sections */
function computeLocalMatches(
  query: string,
  scope: 'all' | PlazaMatchItemType,
  products: CommunityProduct[],
  agents: ExpertAgent[],
  experts: HumanExpert[],
  projects: ZoneProjectOpportunity[],
  events: CommunityEvent[],
): PlazaMarketMatchResult {
  const tokens = query
    .toLowerCase()
    .split(/[\s,，、/；;+]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 1);

  const scoreText = (haystack: string, baseBoost = 0) => {
    const low = haystack.toLowerCase();
    let score = baseBoost;
    tokens.forEach((tok) => {
      if (low.includes(tok)) score += tok.length >= 2 ? 4 : 1;
    });
    if (tokens.length === 1 && tokens[0].length >= 4) {
      const phrase = tokens[0];
      for (let i = 0; i <= phrase.length - 2; i += 2) {
        const bi = phrase.slice(i, i + 2);
        if (low.includes(bi)) score += 2;
      }
    }
    return score;
  };

  type ScoredCandidate = {
    itemType: PlazaMatchItemType;
    itemId: string;
    score: number;
    reason: string;
    nextAction: string;
  };

  const candidates: ScoredCandidate[] = [];

  if (scope === 'all' || scope === 'project') {
    projects.forEach((p) => {
      const s = scoreText(
        `${p.title} ${p.summary} ${(p.requiredRoles || []).join(' ')}`,
        p.status === 'open' ? 2 : 0,
      );
      if (s > 1) {
        candidates.push({
          itemType: 'project',
          itemId: p.id,
          score: s,
          reason: `预算 ${formatUsd(p.budgetUsd)} · ${p.durationDays} 天，角色需求与检索方向契合。`,
          nextAction: p.status === 'claimed' ? '查看项目进展' : '认领并建项目群',
        });
      }
    });
  }

  if (scope === 'all' || scope === 'agent') {
    agents
      .filter((a) => a.isListedInMarket)
      .forEach((a) => {
        const s = scoreText(
          `${a.handle} ${a.name} ${a.title} ${a.skills.join(' ')} ${a.runtimeAgent}`,
          a.performance.reputationScore / 40,
        );
        if (s > 2) {
          candidates.push({
            itemType: 'agent',
            itemId: a.id,
            score: s,
            reason: `擅长 ${a.skills.slice(0, 3).join(' / ')}，已交付 ${a.performance.completedProjects} 单。`,
            nextAction: '发起 1v1 咨询签约',
          });
        }
      });
  }

  if (scope === 'all' || scope === 'product') {
    products.forEach((p) => {
      const s = scoreText(
        `${p.name} ${p.tagline} ${p.summary} ${PRODUCT_CATEGORY_LABELS[p.category]} ${p.highlights.join(' ')}`,
        Math.min(2, p.upvotes / 50),
      );
      if (s > 2) {
        candidates.push({
          itemType: 'product',
          itemId: p.id,
          score: s,
          reason: `${PRODUCT_CATEGORY_LABELS[p.category]}（${p.pricingModel}），${p.tagline}`,
          nextAction: '体验产品或进入作者社区',
        });
      }
    });
  }

  if (scope === 'all' || scope === 'expert') {
    experts
      .filter((e) => !e.isCurrentUser)
      .forEach((e) => {
        const s = scoreText(
          `${e.name} ${e.title} ${e.outsourcingDomain || ''} ${e.specialties.join(' ')} ${e.bio}`,
          e.reputationScore / 45,
        );
        if (s > 2) {
          candidates.push({
            itemType: 'expert',
            itemId: e.id,
            score: s,
            reason: `${PRINCIPAL_ROLE_META[e.principalType].shortLabel}，专注 ${e.outsourcingDomain || e.specialties.slice(0, 2).join(' / ')}。`,
            nextAction: '1v1 私聊对接',
          });
        }
      });
  }

  if (scope === 'all' || scope === 'event') {
    events.forEach((ev) => {
      const s = scoreText(
        `${ev.title} ${ev.summary} ${ev.location} ${ev.tags.join(' ')} ${ev.agenda.join(' ')}`,
        1,
      );
      if (s > 1) {
        candidates.push({
          itemType: 'event',
          itemId: ev.id,
          score: s,
          reason: `${EVENT_FORMAT_LABELS[ev.format]} · ${ev.startTimeLabel} · ${ev.location}`,
          nextAction: ev.registeredByMe ? '已报名' : '立即报名',
        });
      }
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates.slice(0, 4);

  return {
    summary:
      top.length > 0
        ? `已按需求「${query}」在服务市场智能筛选出 ${top.length} 项最相关供给，按匹配度自然排序。`
        : `未找到与「${query}」高度匹配的现有供给，可直接点击右上角提交上架，由 AI 评审官自动审核发布。`,
    matches: top.map(({ itemType, itemId, reason, nextAction }) => ({
      itemType,
      itemId,
      reason,
      nextAction,
    })),
  };
}

export function PlazaMarketView({
  activeSection,
  onChangeSection,
  recruitTargetFilter: controlledRecruitTargetFilter,
  onChangeRecruitTargetFilter,
  communityPosts,
  products,
  workspaces = [],
  agents,
  privateAgents,
  humanExperts,
  projects,
  events,
  offers = [],
  zones = [],
  joinedZoneIds = [],
  followedEntityKeys = [],
  onToggleFollowEntity,
  spaceApplications = [],
  onToggleUpvoteProduct,
  onPublishProduct,
  onDeriveProjectFromProduct,
  onPublishOffer,
  onClaimOffer,
  onApplyProductOpportunity,
  onPublishExpertService,
  onPublishZoneProject,
  onClaimZoneProject,
  onSubmitProjectApplication,
  onOpenProjectChat,
  onPublishEvent,
  onUpdateOpportunityVisibility,
  onPublishCommunityToMarket,
  onApplyToJoinZone,
  onEnterAiGroupChat,
  onToggleRegisterEvent,
  onListAgentInMarket,
  onStartNegotiation,
  onOpenHumanDm,
  onInspectCreatorGroup,
  onJumpToKanban,
  onInteractMarketPost,
  onJumpToPost,
  auditLogs: externalAuditLogs,
  onAppendAuditLog,
  openRubricSignal,
  openSubmitSignal,
  embeddedInThreeColumn = false,
  entitySites,
  onSaveEntitySite,
  onApproveAssetToMarket,
  onOpenMySite,
}: PlazaMarketViewProps) {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [onlyWithSite, setOnlyWithSite] = useState(false);
  const [siteReviewModalOpen, setSiteReviewModalOpen] = useState(false);
  const isServicesView = isUnifiedServicesSection(activeSection);
  const isShelfView = activeSection === 'crowdfund' || activeSection === 'offer';
  const isBazaarView = activeSection !== 'recruit';
  const [serviceProviderFilter, setServiceProviderFilter] = useState<'all' | ServiceProviderType>(
    () => resolveInitialProviderTypeForSection(activeSection),
  );
  const [agentCategoryFilter, setAgentCategoryFilter] = useState<'all' | AgentCategory>('all');
  const [expertCategoryFilter, setExpertCategoryFilter] = useState<'all' | ExpertServiceCategory>(
    'all',
  );
  const [communityCategoryFilter, setCommunityCategoryFilter] = useState<
    'all' | CommunityServiceCategory
  >('all');
  const [agentServiceOverrides, setAgentServiceOverrides] = useState<
    Record<string, AgentServiceOverride>
  >({});
  const [communityServiceOverrides, setCommunityServiceOverrides] = useState<
    Record<string, CommunityServiceOverride>
  >({});

  const [recruitSourceFilter, setRecruitSourceFilter] = useState<'all' | RecruitSourceType>('all');
  const [internalRecruitTargetFilter, setInternalRecruitTargetFilter] = useState<
    'all' | RecruitTargetAudience
  >('all');
  const recruitTargetFilter = controlledRecruitTargetFilter ?? internalRecruitTargetFilter;
  const setRecruitTargetFilter = (val: 'all' | RecruitTargetAudience) => {
    setInternalRecruitTargetFilter(val);
    onChangeRecruitTargetFilter?.(val);
  };
  const [crowdfundSourceFilter, setCrowdfundSourceFilter] = useState<
    'all' | CrowdfundSourceType | 'offer'
  >(() => (activeSection === 'offer' ? 'offer' : 'all'));

  useEffect(() => {
    if (isUnifiedServicesSection(activeSection)) {
      const preset = resolveInitialProviderTypeForSection(activeSection);
      setServiceProviderFilter(preset);
    }
    if (activeSection === 'offer') {
      setCrowdfundSourceFilter('offer');
    } else if (activeSection === 'crowdfund') {
      setCrowdfundSourceFilter((prev) => (prev === 'offer' ? 'all' : prev));
    }
    if (activeSection !== 'agents') setAgentCategoryFilter('all');
    if (activeSection !== 'partners') setExpertCategoryFilter('all');
    if (activeSection !== 'communities') setCommunityCategoryFilter('all');
  }, [activeSection]);

  const [eventFormatFilter, setEventFormatFilter] = useState<
    'all' | 'group_buy' | CommunityEventFormat
  >('all');
  const [purchasedProductIds, setPurchasedProductIds] = useState<string[]>([]);
  const [offerKindFilter, setOfferKindFilter] = useState<'all' | MarketOfferKind>('all');
  const [offerBackingFilter, setOfferBackingFilter] = useState<'all' | OfferBackingType>('all');
  const [sortMode, setSortMode] = useState<MarketSortMode>('ai_score');
  const [publishVisibility, setPublishVisibility] = useState<ContentVisibility>('public');
  const [publishTargetZoneId, setPublishTargetZoneId] = useState('');
  const [showcaseTarget, setShowcaseTarget] = useState<ProjectShowcaseTarget | null>(null);
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const activeProduct = useMemo(
    () => (activeProductId ? products.find((p) => p.id === activeProductId) || null : null),
    [activeProductId, products],
  );
  const [previewAgentSite, setPreviewAgentSite] = useState<ExpertAgent | null>(null);
  const [matching, setMatching] = useState(false);
  const [matchResult, setMatchResult] = useState<PlazaMarketMatchResult | null>(null);

  // AI Gatekeeper modal & audit records
  const [rubricOpen, setRubricOpen] = useState(false);
  const [internalAuditLogs, setInternalAuditLogs] =
    useState<AiAuditLogEntry[]>(INITIAL_MARKET_AUDIT_LOGS);
  const auditLogs = externalAuditLogs ?? internalAuditLogs;
  const [itemAiReviews, setItemAiReviews] = useState<Record<string, MarketListingReviewResult>>({});

  // Submit-for-AI-Review modal (5 unified tabs: 服务 / 招募 / 产品 / 活动 / 优惠)
  const [submitOpen, setSubmitOpen] = useState(false);
  const [publishTab, setPublishTab] = useState<PublishModalTab>(
    SECTION_META[activeSection].defaultPublishTab,
  );
  const [svcProviderType, setSvcProviderType] = useState<ServiceProviderType>('agent');
  const [svcCustomCategory, setSvcCustomCategory] = useState('');
  const [svcTitle, setSvcTitle] = useState('');
  const [svcSummary, setSvcSummary] = useState('');
  const [svcTags, setSvcTags] = useState('研发交付, 自动化工作流');
  const [svcProviderName, setSvcProviderName] = useState('林致远');
  const [svcExpertRole, setSvcExpertRole] = useState<PrincipalRoleType>('fde');
  const [svcExpertAvailability, setSvcExpertAvailability] = useState('本周起可承接 1 个项目');
  // Extensible Recruit publish form state (项目 / 产品 / 社区 -> OPC / FDE / AIBuilder / Agents)
  const [recruitPubSource, setRecruitPubSource] = useState<RecruitSourceType>('project');
  const [recruitPubTargets, setRecruitPubTargets] = useState<RecruitTargetAudience[]>([
    'OPC',
    'FDE',
    'AIBuilder',
  ]);
  const [recruitCommSlots, setRecruitCommSlots] = useState('8');
  const [recruitCommPitch, setRecruitCommPitch] = useState('');
  // Product Shelf publish form state (虚拟产品 / AI 产品：早鸟众筹 / 现货购买 / 开源免费)
  const [crowdfundPubSource, setCrowdfundPubSource] = useState<CrowdfundSourceType>('crowdfunding');
  const [prodPriceLabel, setProdPriceLabel] = useState('$19/月 早鸟');
  // Optional Event Group-Activation Threshold (0 = 直接开办, >=2 = 满人数自动成团生效)
  const [cfEvThreshold, setCfEvThreshold] = useState('0');
  // Entity-backed Market Offer publish form state (折扣 / 抵扣 / Token 积分 -> 必须绑定真实产品/项目/服务)
  const [offerPubBackingType, setOfferPubBackingType] = useState<OfferBackingType>('product');
  const [offerPubBackingId, setOfferPubBackingId] = useState<string>(products[0]?.id || '');
  const [offerPubKind, setOfferPubKind] = useState<MarketOfferKind>('discount');
  const [offerPubTitle, setOfferPubTitle] = useState('');
  const [offerPubBenefitValue, setOfferPubBenefitValue] = useState('');
  const [offerPubCondition, setOfferPubCondition] = useState('社区实名成员可领，每人限领 1 份');
  const [offerPubQuota, setOfferPubQuota] = useState('50');
  const [offerPubExpires, setOfferPubExpires] = useState('2026-06-30 截止');
  const [offerPubCode, setOfferPubCode] = useState('');
  const [offerPubSummary, setOfferPubSummary] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<MarketListingReviewResult | null>(null);
  const [publishedSuccess, setPublishedSuccess] = useState(false);

  const effectiveListingType: MarketListingReviewType =
    publishTab === 'service'
      ? svcProviderType
      : publishTab === 'project'
        ? recruitPubSource
        : publishTab === 'product'
          ? 'product'
          : publishTab === 'offer'
            ? 'offer'
            : 'event';

  useEffect(() => {
    if (openRubricSignal && openRubricSignal > 0) {
      setRubricOpen(true);
    }
  }, [openRubricSignal]);

  useEffect(() => {
    if (openSubmitSignal && openSubmitSignal > 0) {
      setSiteReviewModalOpen(true);
    }
  }, [openSubmitSignal]);

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projSummary, setProjSummary] = useState('');
  const [projBudget, setProjBudget] = useState('2500');
  const [projDays, setProjDays] = useState('14');
  const [projRoles, setProjRoles] = useState('全栈 FDE, Agent 工程');
  const [projServiceMode, setProjServiceMode] = useState<'any' | ServiceMode>('any');
  const [selectedSourcePostId, setSelectedSourcePostId] = useState<string | null>(null);

  // Project Consult / Apply Agent Service Modal state
  const [projectActionModal, setProjectActionModal] = useState<{
    projectId: string;
    mode: 'apply' | 'consult';
  } | null>(null);
  const [applyKind, setApplyKind] = useState<'agent_service' | 'fde_outsourcing'>('agent_service');
  const [applyAgentId, setApplyAgentId] = useState<string>(
    privateAgents[0]?.id || agents[0]?.id || '',
  );
  const [applyQuoteUsd, setApplyQuoteUsd] = useState('');
  const [applyDeliveryDays, setApplyDeliveryDays] = useState('');
  const [applyNote, setApplyNote] = useState('');
  const [consultNote, setConsultNote] = useState('');
  const [projectActionDone, setProjectActionDone] = useState(false);
  const [evaluatingApplication, setEvaluatingApplication] = useState(false);
  const [applicationAiResult, setApplicationAiResult] =
    useState<ProjectApplicationAiAssessment | null>(null);
  const [projectEngagementLog, setProjectEngagementLog] = useState<
    Record<
      string,
      { id: string; mode: 'apply' | 'consult'; summary: string; timestamp: string }[]
    >
  >({});

  // Agent provider candidates (used by UnifiedServicePublishForm when providerType === 'agent')
  const candidateAgents = useMemo(() => {
    const unlisted = privateAgents.filter((a) => !a.isListedInMarket);
    return unlisted.length > 0 ? unlisted : privateAgents.length > 0 ? privateAgents : agents;
  }, [privateAgents, agents]);
  const [selectedAgentId, setSelectedAgentId] = useState(candidateAgents[0]?.id || '');

  // Product opportunity form
  const [prodName, setProdName] = useState('');
  const [prodTagline, setProdTagline] = useState('');
  const [prodSummary, setProdSummary] = useState('');
  const [prodCategory, setProdCategory] = useState<CommunityProductCategory>('dev_tool');
  const [prodPricing, setProdPricing] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [prodUrl, setProdUrl] = useState('');
  const [prodHighlights, setProdHighlights] = useState('');
  const [prodRecruitModes, setProdRecruitModes] = useState<ProductRecruitMode[]>([
    'co_builder',
    'distributor',
  ]);
  const [prodRecruitReward, setProdRecruitReward] = useState(
    '分销 30% 分成 · 共创署名 + 种子用户终身 Pro 权益',
  );
  const [prodRecruitSlots, setProdRecruitSlots] = useState('12');

  // Product Opportunity Action Modal state (Consult / Apply Cooperation)
  const [productActionModal, setProductActionModal] = useState<{
    productId: string;
    mode: 'apply' | 'consult';
  } | null>(null);
  const [prodApplyMode, setProdApplyMode] = useState<ProductRecruitMode>('co_builder');
  const [prodApplyNote, setProdApplyNote] = useState('');
  const [prodConsultNote, setProdConsultNote] = useState('');
  const [prodActionDone, setProdActionDone] = useState(false);

  // Event form
  const [evTitle, setEvTitle] = useState('');
  const [evFormat, setEvFormat] = useState<CommunityEventFormat>('online_live');
  const [evStartTime, setEvStartTime] = useState('本周六 20:00 - 21:30');
  const [evLocation, setEvLocation] = useState('腾讯会议 / 线上直播间');
  const [evPriceCny, setEvPriceCny] = useState('0');
  const [evCapacity, setEvCapacity] = useState('80');
  const [evSummary, setEvSummary] = useState('');
  const [evAgenda, setEvAgenda] = useState('');

  // Community provider options (used by UnifiedServicePublishForm when providerType === 'community')
  const managedPrivateZones = useMemo(
    () =>
      zones.filter(
        (z) =>
          z.kind === 'private' &&
          !z.comingSoon &&
          (z.isCurrentUserPrincipal || z.createdByMe || joinedZoneIds.includes(z.id)),
      ),
    [joinedZoneIds, zones],
  );
  const [commZoneId, setCommZoneId] = useState(managedPrivateZones[0]?.id || '');
  const [commPresence, setCommPresence] = useState<CommunityPresenceMode>('hybrid');
  const [commCity, setCommCity] = useState('上海 · 张江 / 线上分布式');
  const [commHasOffice, setCommHasOffice] = useState(true);
  const [commSupportsReg, setCommSupportsReg] = useState(false);
  const [commResourceNote, setCommResourceNote] = useState(
    '共享 API Token 池与沙箱测试节点，持续派发企业 Agent 交付单',
  );
  const [commTargetRoles, setCommTargetRoles] = useState<CommunityRecruitRole[]>([
    'OPC',
    'FDE',
    'AIBuilder',
  ]);

  // Community Consult / AI Join Application Modal state
  const [communityActionModal, setCommunityActionModal] = useState<{
    zoneId: string;
    mode: 'apply' | 'consult';
  } | null>(null);
  const [commApplyRole, setCommApplyRole] = useState<CommunityRecruitRole>('OPC');
  const [commNeedsOffice, setCommNeedsOffice] = useState(false);
  const [commServiceNeeds, setCommServiceNeeds] = useState<CommunityServiceCategory[]>(['join']);
  const [commApplyAgentId, setCommApplyAgentId] = useState('');
  const [commApplyNote, setCommApplyNote] = useState('');
  const [commConsultNote, setCommConsultNote] = useState('');
  const [commActionDone, setCommActionDone] = useState(false);
  const [evaluatingCommApp, setEvaluatingCommApp] = useState(false);
  const [commAiResult, setCommAiResult] = useState<ProjectApplicationAiAssessment | null>(null);

  useEffect(() => {
    if (!managedPrivateZones.some((z) => z.id === commZoneId) && managedPrivateZones[0]) {
      setCommZoneId(managedPrivateZones[0].id);
    }
    if (!managedPrivateZones.some((z) => z.id === publishTargetZoneId) && managedPrivateZones[0]) {
      setPublishTargetZoneId(managedPrivateZones[0].id);
    }
  }, [commZoneId, publishTargetZoneId, managedPrivateZones]);

  // Keep selectedAgentId valid when candidate list changes
  useEffect(() => {
    if (!candidateAgents.some((a) => a.id === selectedAgentId) && candidateAgents[0]) {
      setSelectedAgentId(candidateAgents[0].id);
    }
  }, [candidateAgents, selectedAgentId]);

  // Clear cross-section match result when switching sections
  useEffect(() => {
    setMatchResult(null);
  }, [activeSection]);

  const myMemberZoneIds = useMemo(() => {
    const set = new Set<string>(joinedZoneIds);
    zones.forEach((z) => {
      if (z.isCurrentUserPrincipal || z.createdByMe) set.add(z.id);
    });
    return set;
  }, [joinedZoneIds, zones]);

  const canViewWithVisibility = (
    zoneId: string | undefined,
    visibility: ContentVisibility | undefined,
    isOwner?: boolean,
  ): boolean => {
    const vis = visibility || 'public';
    if (vis === 'public' || vis === 'public_preview_members_only' || isOwner) return true;
    if (!zoneId || zoneId === 'zone_public') return true;
    return myMemberZoneIds.has(zoneId);
  };

  const listedAgents = useMemo(() => agents.filter((a) => a.isListedInMarket), [agents]);
  const fdeExperts = useMemo(
    () =>
      humanExperts.filter(
        (h) => h.listedInMarket !== false && (!h.isCurrentUser || Boolean(h.listedInMarket)),
      ),
    [humanExperts],
  );

  const normalizedQuery = searchKeyword.trim().toLowerCase();

  const visiblePoolProjects = useMemo(
    () =>
      projects.filter(
        (p) =>
          p.listedInMarket !== false &&
          canViewWithVisibility(p.zoneId, p.visibility, p.direction === 'published_by_me'),
      ),
    [projects, myMemberZoneIds],
  );

  const visiblePoolProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.listedInMarket !== false &&
          canViewWithVisibility(p.sourceZoneId, p.visibility, p.creatorExpertId === 'human_me'),
      ),
    [products, myMemberZoneIds],
  );

  const visiblePoolEvents = useMemo(
    () =>
      events.filter(
        (ev) =>
          ev.listedInMarket !== false &&
          canViewWithVisibility(ev.zoneId, ev.visibility, ev.registeredByMe),
      ),
    [events, myMemberZoneIds],
  );

  const visiblePoolOffers = useMemo(
    () =>
      offers.filter(
        (offer) =>
          offer.listedInMarket !== false &&
          canViewWithVisibility(
            offer.sourceZoneId,
            offer.visibility,
            offer.issuerExpertId === 'human_me',
          ),
      ),
    [offers, myMemberZoneIds],
  );

  const pendingSiteAssetCount = useMemo(() => {
    let count = 0;
    privateAgents.forEach((a) => {
      if (!a.isListedInMarket) count += 1;
    });
    humanExperts.forEach((h) => {
      if ((h.isCurrentUser || h.id.startsWith('human_custom_')) && h.listedInMarket === false) {
        count += 1;
      }
    });
    products.forEach((p) => {
      if (p.creatorExpertId === 'human_me' && p.listedInMarket === false) count += 1;
    });
    offers.forEach((o) => {
      if (o.issuerExpertId === 'human_me' && o.listedInMarket === false) count += 1;
    });
    events.forEach((ev) => {
      if (ev.listedInMarket === false) count += 1;
    });
    projects.forEach((p) => {
      if (p.direction === 'published_by_me' && p.listedInMarket === false) count += 1;
    });
    return count;
  }, [events, humanExperts, offers, privateAgents, products, projects]);

  const filteredEvents = useMemo(() => {
    return visiblePoolEvents.filter((ev) => {
      if (!normalizedQuery) return true;
      return `${ev.title} ${ev.summary} ${ev.location} ${ev.hostName} ${ev.tags.join(' ')} ${ev.agenda.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [visiblePoolEvents, normalizedQuery]);

  const listedCommunities = useMemo(
    () =>
      zones.filter(
        (z) => z.kind === 'private' && !z.comingSoon && Boolean(z.recruitment?.listedInMarket),
      ),
    [zones],
  );

  // Only communities offering concrete physical office or living spaces appear under 服务 · 社区空间
  const spaceServiceCommunities = useMemo(
    () =>
      listedCommunities.filter((z) =>
        Boolean(z.resourceProfile?.hasOfficeSpace || z.resourceProfile?.hasLivingSpace),
      ),
    [listedCommunities],
  );

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const expertMap = useMemo(() => new Map(humanExperts.map((h) => [h.id, h])), [humanExperts]);
  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const zoneMap = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);

  // Synchronized lookup maps linking Service Market entities to their origin 交流动态 CommunityPost
  const {
    postByProjectId,
    postByAgentId,
    postByProductId,
    postByExpertId,
    postByEventId,
    postByCommunityId,
    postByOfferId,
  } = useMemo(() => {
    const byProject = new Map<string, CommunityPost>();
    const byAgent = new Map<string, CommunityPost>();
    const byProduct = new Map<string, CommunityPost>();
    const byExpert = new Map<string, CommunityPost>();
    const byEvent = new Map<string, CommunityPost>();
    const byCommunity = new Map<string, CommunityPost>();
    const byOffer = new Map<string, CommunityPost>();
    for (const post of communityPosts) {
      if (post.linkedProjectId && !byProject.has(post.linkedProjectId)) {
        byProject.set(post.linkedProjectId, post);
      }
      if (post.linkedAgentId && !byAgent.has(post.linkedAgentId)) {
        byAgent.set(post.linkedAgentId, post);
      }
      if (post.linkedProductId && !byProduct.has(post.linkedProductId)) {
        byProduct.set(post.linkedProductId, post);
      }
      if (post.linkedExpertId && !byExpert.has(post.linkedExpertId)) {
        byExpert.set(post.linkedExpertId, post);
      }
      if (post.linkedEventId && !byEvent.has(post.linkedEventId)) {
        byEvent.set(post.linkedEventId, post);
      }
      if (post.linkedCommunityId && !byCommunity.has(post.linkedCommunityId)) {
        byCommunity.set(post.linkedCommunityId, post);
      }
      if (post.linkedOfferId && !byOffer.has(post.linkedOfferId)) {
        byOffer.set(post.linkedOfferId, post);
      }
    }
    return {
      postByProjectId: byProject,
      postByAgentId: byAgent,
      postByProductId: byProduct,
      postByExpertId: byExpert,
      postByEventId: byEvent,
      postByCommunityId: byCommunity,
      postByOfferId: byOffer,
    };
  }, [communityPosts]);

  const buildPublisherFromPost = (
    post: CommunityPost | undefined,
    fallback: PublisherMeta,
  ): PublisherMeta => {
    if (!post) return fallback;
    return {
      name: post.authorName,
      role: post.authorRole,
      handle: post.authorHandle,
      avatarCode: post.authorCode,
      avatarAccent: post.authorAccent,
      timestamp: post.createdAt,
      expertId: post.linkedExpertId ?? fallback.expertId,
      creatorTags: post.creatorTags ?? fallback.creatorTags,
    };
  };

  const sectionMeta = SECTION_META[activeSection];

  const getPostEngagement = (post: CommunityPost | undefined): number => {
    if (!post) return 0;
    return post.likes + post.comments.length * 2 + (post.bookmarks ?? 0);
  };

  const sortedEvents = useMemo(() => {
    if (sortMode === 'latest') return filteredEvents;
    return [...filteredEvents].sort((a, b) => {
      const aEval = evaluateEventService(a, itemAiReviews[a.id]);
      const bEval = evaluateEventService(b, itemAiReviews[b.id]);
      const aPost = postByEventId.get(a.id);
      const bPost = postByEventId.get(b.id);
      const aRate = computeUserRatingSummary(getSeedUserReviews('event', a.id, a.title), aPost);
      const bRate = computeUserRatingSummary(getSeedUserReviews('event', b.id, b.title), bPost);
      if (sortMode === 'user_rating') {
        if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
        if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
        return bEval.score - aEval.score;
      }
      if (sortMode === 'engagement') {
        const aScore = getPostEngagement(aPost) + a.registeredCount;
        const bScore = getPostEngagement(bPost) + b.registeredCount;
        if (bScore !== aScore) return bScore - aScore;
        return bEval.score - aEval.score;
      }
      if (bEval.score !== aEval.score) return bEval.score - aEval.score;
      return bRate.avgRating - aRate.avgRating;
    });
  }, [filteredEvents, sortMode, itemAiReviews, postByEventId]);

  // Unified Service Catalog across Agent / Expert / Office & Living Space Services
  const unifiedServiceCatalog = useMemo(
    () =>
      buildUnifiedServiceCatalog({
        agents: listedAgents,
        experts: fdeExperts,
        communities: spaceServiceCommunities,
        allHumans: humanExperts,
        postByAgentId,
        postByExpertId,
        postByCommunityId,
        itemAiReviews,
        agentOverrides: agentServiceOverrides,
        communityOverrides: communityServiceOverrides,
        entitySites,
      }),
    [
      listedAgents,
      fdeExperts,
      spaceServiceCommunities,
      humanExperts,
      postByAgentId,
      postByExpertId,
      postByCommunityId,
      itemAiReviews,
      agentServiceOverrides,
      communityServiceOverrides,
      entitySites,
    ],
  );

  const baseServicePool = useMemo(() => {
    if (!isServicesView && activeSection !== 'bazaar') return [];
    const targetProvider = isServicesView
      ? resolveInitialProviderTypeForSection(activeSection)
      : 'all';
    return queryServiceOfferings(unifiedServiceCatalog, {
      providerType: targetProvider,
      onlyWithSite,
      keyword: searchKeyword,
      sortMode,
    });
  }, [
    isServicesView,
    activeSection,
    unifiedServiceCatalog,
    onlyWithSite,
    searchKeyword,
    sortMode,
  ]);

  const visibleServiceOfferings = useMemo(() => {
    if (activeSection === 'agents' && agentCategoryFilter !== 'all') {
      return baseServicePool.filter(
        (item) => item.source.type === 'agent' && item.source.entity.category === agentCategoryFilter,
      );
    }
    if (activeSection === 'partners' && expertCategoryFilter !== 'all') {
      return baseServicePool.filter(
        (item) =>
          item.source.type === 'expert' &&
          resolveExpertServiceCategory(item.source.entity) === expertCategoryFilter,
      );
    }
    if (activeSection === 'communities' && communityCategoryFilter !== 'all') {
      return baseServicePool.filter(
        (item) =>
          item.source.type === 'community' &&
          resolveCommunityServiceCategories(item.source.entity).includes(communityCategoryFilter),
      );
    }
    return baseServicePool;
  }, [
    activeSection,
    baseServicePool,
    agentCategoryFilter,
    expertCategoryFilter,
    communityCategoryFilter,
  ]);

  const agentCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseServicePool.length };
    (Object.keys(AGENT_SERVICE_LABELS) as AgentCategory[]).forEach((cat) => {
      counts[cat] = baseServicePool.filter(
        (item) => item.source.type === 'agent' && item.source.entity.category === cat,
      ).length;
    });
    return counts;
  }, [baseServicePool]);

  const expertCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseServicePool.length };
    (Object.keys(EXPERT_SERVICE_LABELS) as ExpertServiceCategory[]).forEach((cat) => {
      counts[cat] = baseServicePool.filter(
        (item) =>
          item.source.type === 'expert' &&
          resolveExpertServiceCategory(item.source.entity) === cat,
      ).length;
    });
    return counts;
  }, [baseServicePool]);

  const communityCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseServicePool.length };
    (Object.keys(COMMUNITY_SERVICE_LABELS) as CommunityServiceCategory[]).forEach((cat) => {
      counts[cat] = baseServicePool.filter(
        (item) =>
          item.source.type === 'community' &&
          resolveCommunityServiceCategories(item.source.entity).includes(cat),
      ).length;
    });
    return counts;
  }, [baseServicePool]);

  // Unified Extensible Recruit Catalog (项目 / 产品 / 社区 -> OPC / FDE / AIBuilder / Agents)
  const unifiedRecruitCatalog = useMemo(
    () =>
      buildUnifiedRecruitCatalog({
        projects: visiblePoolProjects,
        products: visiblePoolProducts,
        communities: zones,
        zoneMap,
        postByProjectId,
        postByProductId,
        postByCommunityId,
        itemAiReviews,
        entitySites,
      }),
    [
      visiblePoolProjects,
      visiblePoolProducts,
      zones,
      zoneMap,
      postByProjectId,
      postByProductId,
      postByCommunityId,
      itemAiReviews,
      entitySites,
    ],
  );

  const visibleRecruitOfferings = useMemo(() => {
    if (activeSection !== 'recruit') return [];
    return queryRecruitOfferings(unifiedRecruitCatalog, {
      sourceType: recruitSourceFilter,
      targetAudience: recruitTargetFilter,
      onlyWithSite,
      keyword: searchKeyword,
      sortMode,
    });
  }, [
    activeSection,
    unifiedRecruitCatalog,
    recruitSourceFilter,
    recruitTargetFilter,
    onlyWithSite,
    searchKeyword,
    sortMode,
  ]);

  const recruitFacetCounts = useMemo(() => {
    if (activeSection !== 'recruit') return null;
    return computeRecruitFacetCounts(unifiedRecruitCatalog, {
      sourceType: recruitSourceFilter,
      targetAudience: recruitTargetFilter,
      onlyWithSite,
      keyword: searchKeyword,
    });
  }, [
    activeSection,
    unifiedRecruitCatalog,
    recruitSourceFilter,
    recruitTargetFilter,
    onlyWithSite,
    searchKeyword,
  ]);

  // Unified Extensible Crowdfund Catalog (产品早鸟众筹 + 活动达标成团生效)
  const unifiedCrowdfundCatalog = useMemo(
    () =>
      buildUnifiedCrowdfundCatalog({
        products: visiblePoolProducts,
        events: visiblePoolEvents,
        zoneMap,
        postByProductId,
        postByEventId,
        itemAiReviews,
        entitySites,
      }),
    [
      visiblePoolProducts,
      visiblePoolEvents,
      zoneMap,
      postByProductId,
      postByEventId,
      itemAiReviews,
      entitySites,
    ],
  );

  const visibleCrowdfundOfferings = useMemo(() => {
    if (!isShelfView && activeSection !== 'bazaar') return [];
    if (isShelfView && crowdfundSourceFilter === 'offer') return [];
    return queryCrowdfundOfferings(unifiedCrowdfundCatalog, {
      sourceType: isShelfView
        ? crowdfundSourceFilter === 'offer'
          ? 'all'
          : crowdfundSourceFilter
        : 'all',
      onlyWithSite,
      keyword: searchKeyword,
      sortMode,
    });
  }, [
    isShelfView,
    activeSection,
    unifiedCrowdfundCatalog,
    crowdfundSourceFilter,
    onlyWithSite,
    searchKeyword,
    sortMode,
  ]);

  const crowdfundFacetCounts = useMemo(() => {
    if (!isBazaarView) return null;
    return computeCrowdfundFacetCounts(unifiedCrowdfundCatalog, {
      onlyWithSite,
      keyword: searchKeyword,
    });
  }, [isBazaarView, unifiedCrowdfundCatalog, onlyWithSite, searchKeyword]);

  const visibleEvents = useMemo(() => {
    if (eventFormatFilter === 'all') return sortedEvents;
    if (eventFormatFilter === 'group_buy') {
      return sortedEvents.filter((ev) => Boolean(ev.crowdfundThreshold && ev.crowdfundThreshold >= 2));
    }
    return sortedEvents.filter((ev) => ev.format === eventFormatFilter);
  }, [eventFormatFilter, sortedEvents]);

  // Unified Entity-Backed Offer Catalog (折扣 / 抵扣 / Token 积分 -> 必须绑定真实产品 / 项目 / 服务)
  const offerBackingCandidatesByType = useMemo<
    Record<OfferBackingType, OfferBackingCandidate[]>
  >(
    () => ({
      product: products.map((p) => ({
        id: p.id,
        name: p.name,
        subtitle: p.tagline,
        url: p.websiteUrl,
      })),
      project: projects.map((p) => ({
        id: p.id,
        name: p.title,
        subtitle: `${p.publisher} · $${p.budgetUsd}`,
      })),
      service: unifiedServiceCatalog.map((s) => ({
        id: s.entityId,
        name: s.identity.name,
        subtitle: `${s.identity.typeBadgeLabel} · ${s.identity.providerName}`,
      })),
    }),
    [products, projects, unifiedServiceCatalog],
  );

  useEffect(() => {
    const list = offerBackingCandidatesByType[offerPubBackingType] || [];
    if (!list.some((item) => item.id === offerPubBackingId)) {
      setOfferPubBackingId(list[0]?.id || '');
    }
  }, [offerBackingCandidatesByType, offerPubBackingType, offerPubBackingId]);

  const unifiedOfferCatalog = useMemo(
    () =>
      buildUnifiedOfferCatalog({
        offers: visiblePoolOffers,
        zoneMap,
        postByOfferId,
        itemAiReviews,
      }),
    [visiblePoolOffers, zoneMap, postByOfferId, itemAiReviews],
  );

  const visibleOfferOfferings = useMemo(() => {
    if (!isShelfView && activeSection !== 'bazaar') return [];
    if (isShelfView && crowdfundSourceFilter !== 'all' && crowdfundSourceFilter !== 'offer') {
      return [];
    }
    return queryOfferOfferings(unifiedOfferCatalog, {
      offerKind: isShelfView && crowdfundSourceFilter === 'offer' ? offerKindFilter : 'all',
      backingType: isShelfView && crowdfundSourceFilter === 'offer' ? offerBackingFilter : 'all',
      keyword: searchKeyword,
      sortMode,
    });
  }, [
    isShelfView,
    activeSection,
    crowdfundSourceFilter,
    unifiedOfferCatalog,
    offerKindFilter,
    offerBackingFilter,
    searchKeyword,
    sortMode,
  ]);

  const offerFacetCounts = useMemo(() => {
    if (!isBazaarView) return null;
    return computeOfferFacetCounts(unifiedOfferCatalog, {
      offerKind: offerKindFilter,
      backingType: offerBackingFilter,
      keyword: searchKeyword,
    });
  }, [isBazaarView, unifiedOfferCatalog, offerKindFilter, offerBackingFilter, searchKeyword]);

  const handleInspectOfferBacking = (offering: OfferOffering) => {
    if (offering.backingType === 'product') {
      const prod = productMap.get(offering.backingEntityId);
      if (prod) {
        setActiveProductId(prod.id);
        return;
      }
      onChangeSection('crowdfund');
      return;
    }
    if (offering.backingType === 'project') {
      const proj = projectMap.get(offering.backingEntityId);
      if (proj) {
        setShowcaseTarget(buildShowcaseFromZoneProject(proj));
        return;
      }
      onChangeSection('recruit');
      return;
    }
    const ag = agentMap.get(offering.backingEntityId);
    if (ag) {
      setPreviewAgentSite(ag);
      return;
    }
    const ex = expertMap.get(offering.backingEntityId);
    if (ex) {
      onInspectCreatorGroup({
        creatorName: ex.name,
        creatorRole: ex.title,
        creatorTags: ex.creatorTags,
        expertId: ex.id,
      });
      return;
    }
    const z = zoneMap.get(offering.backingEntityId);
    if (z) {
      onInspectCreatorGroup({
        creatorName: z.name,
        creatorRole: `主理人 ${z.principalName}`,
        zoneId: z.id,
      });
      return;
    }
    onChangeSection('services');
  };

  const openSubmitModal = (preset?: PublishModalTab | MarketListingReviewType) => {
    if (
      preset === 'service' ||
      preset === 'agent' ||
      preset === 'expert' ||
      preset === 'community' ||
      (!preset && isServicesView)
    ) {
      setPublishTab('service');
      const nextProvider: ServiceProviderType =
        preset === 'agent' || preset === 'expert' || preset === 'community'
          ? preset
          : serviceProviderFilter !== 'all'
            ? serviceProviderFilter
            : svcProviderType;
      setSvcProviderType(nextProvider);
      if (!svcTags.trim()) {
        setSvcTags(UNIFIED_SERVICE_TAG_PRESETS[nextProvider].slice(0, 3).join(', '));
      }
    } else {
      setPublishTab(
        preset === 'project' || preset === 'product' || preset === 'event' || preset === 'offer'
          ? preset
          : sectionMeta.defaultPublishTab,
      );
    }
    setReviewResult(null);
    setPublishedSuccess(false);
    setSubmitOpen(true);
  };

  const matchScope: 'all' | PlazaMatchItemType =
    activeSection === 'crowdfund'
      ? 'product'
      : activeSection === 'event'
        ? 'event'
        : isServicesView && serviceProviderFilter === 'agent'
          ? 'agent'
          : isServicesView && serviceProviderFilter === 'expert'
            ? 'expert'
            : 'all';

  const handleAiMatch = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const q = searchKeyword.trim();
    if (!q || matching) return;
    setMatching(true);
    try {
      const res = await fetchPlazaMarketMatches({
        query: q,
        scope: matchScope,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          tagline: p.tagline,
          category: PRODUCT_CATEGORY_LABELS[p.category],
          pricingLabel: p.pricingModel,
          makerName: p.creatorName,
        })),
        agents: listedAgents.map((a) => ({
          id: a.id,
          handle: a.handle,
          name: a.name,
          title: a.title,
          skills: a.skills,
          projectPriceUsd: a.projectPriceUsd,
          runtimeAgent: a.runtimeAgent,
        })),
        experts: fdeExperts.map((ex) => ({
          id: ex.id,
          name: ex.name,
          title: ex.title,
          principalType: ex.principalType,
          outsourcingDomain: ex.outsourcingDomain,
          specialties: ex.specialties,
        })),
        projects: projects.map((pr) => ({
          id: pr.id,
          title: pr.title,
          summary: pr.summary,
          budgetUsd: pr.budgetUsd,
          durationDays: pr.durationDays,
          requiredRoles: pr.requiredRoles,
        })),
        events: events.map((ev) => ({
          id: ev.id,
          title: ev.title,
          summary: ev.summary,
          format: EVENT_FORMAT_LABELS[ev.format],
          startTimeLabel: ev.startTimeLabel,
          location: ev.location,
          isFree: ev.isFree,
          priceCny: ev.priceCny,
        })),
      });
      setMatchResult(res);
    } catch {
      setMatchResult(
        computeLocalMatches(q, matchScope, products, agents, humanExperts, projects, events),
      );
    } finally {
      setMatching(false);
    }
  };

  const handleSubmitForAiReview = async (e: FormEvent) => {
    e.preventDefault();
    if (reviewing) return;

    const reviewType: MarketListingReviewType = effectiveListingType;
    let titleForLog = '';
    let payload: Record<string, unknown> = {};
    const parsedServiceTags = svcTags
      .split(/[,，、/]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (publishTab === 'service') {
      const categoryLabel = svcCustomCategory.trim() || '自定义 AI 服务';
      if (svcProviderType === 'agent') {
        const target = agentMap.get(selectedAgentId) || candidateAgents[0];
        titleForLog =
          svcTitle.trim() || (target ? `${target.handle} · ${target.name}` : '未命名 Agent 服务');
        payload = {
          providerType: 'agent',
          serviceCategory: categoryLabel,
          serviceTags: parsedServiceTags,
          agentId: target?.id || '',
          agentName: target?.name || '',
          handle: target?.handle || '',
          title: titleForLog,
          summary: svcSummary.trim(),
          runtimeAgent: target?.runtimeAgent || '',
          defaultModel: target?.defaultModel || '',
          skills: parsedServiceTags.length > 0 ? parsedServiceTags : target?.skills || [],
          note: svcSummary.trim(),
        };
      } else if (svcProviderType === 'expert') {
        titleForLog =
          svcTitle.trim() || `${categoryLabel} · ${PRINCIPAL_ROLE_META[svcExpertRole].shortLabel}`;
        payload = {
          providerType: 'expert',
          providerName: svcProviderName.trim() || '林致远',
          principalType: svcExpertRole,
          serviceCategory: categoryLabel,
          serviceTags: parsedServiceTags,
          title: titleForLog,
          summary: svcSummary.trim(),
          outsourcingDomain: svcSummary.trim(),
          specialties: parsedServiceTags,
          availabilityLabel: svcExpertAvailability.trim(),
        };
      } else {
        const targetZone = zoneMap.get(commZoneId) || managedPrivateZones[0];
        titleForLog = svcTitle.trim() || targetZone?.name || '未命名社区服务';
        payload = {
          providerType: 'community',
          serviceCategory: categoryLabel,
          serviceTags: parsedServiceTags,
          zoneId: targetZone?.id || '',
          title: titleForLog,
          summary: svcSummary.trim() || targetZone?.tagline || '',
          presenceMode: commPresence,
          city: commCity.trim(),
          hasOfficeSpace: commHasOffice,
          supportsCompanyRegistration: commSupportsReg,
          computeSupportNote: commResourceNote.trim(),
          opportunityFeedNote: commResourceNote.trim(),
          targetRoles: commTargetRoles,
        };
      }
    } else if (publishTab === 'project') {
      if (recruitPubSource === 'project') {
        const extraRoles = projRoles
          .split(/[,，、/]/)
          .map((r) => r.trim())
          .filter(Boolean);
        const mergedRoles = Array.from(new Set([...recruitPubTargets, ...extraRoles]));
        titleForLog = projTitle.trim() || '未命名项目招募';
        payload = {
          recruitSource: 'project',
          targetAudiences: recruitPubTargets,
          title: projTitle.trim(),
          summary: projSummary.trim(),
          budgetUsd: Number(projBudget) || 0,
          durationDays: Number(projDays) || 0,
          requiredRoles: mergedRoles,
        };
      } else if (recruitPubSource === 'product') {
        titleForLog = prodName.trim() || '未命名产品招募';
        payload = {
          recruitSource: 'product',
          targetAudiences: recruitPubTargets,
          name: prodName.trim(),
          tagline: prodTagline.trim(),
          summary: prodSummary.trim() || prodTagline.trim(),
          category: PRODUCT_CATEGORY_LABELS[prodCategory],
          pricingModel: prodPricing,
          highlights: recruitPubTargets,
          recruitModes: prodRecruitModes.filter(
            (m) => m === 'co_builder' || m === 'distributor',
          ),
          recruitReward: prodRecruitReward.trim(),
        };
      } else {
        const targetZone = zoneMap.get(commZoneId) || managedPrivateZones[0];
        const mappedRoles: CommunityRecruitRole[] = recruitPubTargets.map((role) =>
          role === 'Agents' ? 'Agent 团队' : role,
        );
        titleForLog = targetZone ? `${targetZone.name} · 成员招募` : '社区成员招募';
        payload = {
          recruitSource: 'community',
          zoneId: targetZone?.id || '',
          title: titleForLog,
          summary: recruitCommPitch.trim() || targetZone?.tagline || '',
          presenceMode: commPresence,
          city: commCity.trim(),
          hasOfficeSpace: commPresence !== 'online',
          targetRoles: mappedRoles,
        };
      }
    } else if (publishTab === 'product') {
      const highlights = prodHighlights
        .split(/[,，、\n]/)
        .map((h) => h.trim())
        .filter(Boolean);
      const isFreeMode = crowdfundPubSource === 'free';
      const isCrowdfundMode = crowdfundPubSource === 'crowdfunding';
      titleForLog = prodName.trim() || '未命名产品';
      payload = {
        shelfMode: crowdfundPubSource,
        name: prodName.trim(),
        tagline: prodTagline.trim(),
        summary: prodSummary.trim() || prodTagline.trim(),
        category: PRODUCT_CATEGORY_LABELS[prodCategory],
        pricingModel: isFreeMode ? '开源免费' : prodPricing,
        priceLabel: isFreeMode ? '开源免费' : prodPriceLabel.trim() || '按需报价',
        websiteUrl: prodUrl.trim(),
        highlights:
          highlights.length > 0
            ? highlights
            : isCrowdfundMode
              ? ['早鸟众筹', '优先交付']
              : isFreeMode
                ? ['开源免费', '即刻获取']
                : ['现货可用', '即买即用'],
        recruitModes: isCrowdfundMode ? ['crowdfunding', 'beta_tester'] : [],
        recruitReward: isCrowdfundMode ? prodRecruitReward.trim() : undefined,
      };
    } else if (publishTab === 'offer') {
      const candidates = offerBackingCandidatesByType[offerPubBackingType] || [];
      const backing = candidates.find((c) => c.id === offerPubBackingId) || candidates[0];
      titleForLog = offerPubTitle.trim() || '未命名优惠';
      payload = {
        offerKind: offerPubKind,
        title: offerPubTitle.trim(),
        benefitValue: offerPubBenefitValue.trim(),
        conditionLabel: offerPubCondition.trim(),
        totalQuota: Math.max(5, Number(offerPubQuota) || 50),
        expiresAtLabel: offerPubExpires.trim(),
        couponCode: offerPubCode.trim(),
        backingType: offerPubBackingType,
        backingEntityId: backing?.id || '',
        backingEntityName: backing?.name || '',
        backingUrl: backing?.url || '',
        summary: offerPubSummary.trim(),
      };
    } else {
      const agendaList = evAgenda
        .split(/\n|;|；/)
        .map((a) => a.trim())
        .filter(Boolean);
      const priceNum = Math.max(0, Number(evPriceCny) || 0);
      titleForLog = evTitle.trim() || '未命名活动';
      payload = {
        title: evTitle.trim(),
        format: EVENT_FORMAT_LABELS[evFormat],
        startTimeLabel: evStartTime.trim(),
        location: evLocation.trim(),
        isFree: priceNum === 0,
        priceCny: priceNum,
        capacity: Math.max(5, Number(evCapacity) || 50),
        summary: evSummary.trim(),
        agenda: agendaList,
      };
    }

    setReviewing(true);
    setReviewResult(null);
    setPublishedSuccess(false);

    let result: MarketListingReviewResult;
    try {
      result = await reviewMarketListing({ listingType: reviewType, payload });
    } catch {
      result = evaluateLocalListingRubric(reviewType, payload);
    } finally {
      setReviewing(false);
    }

    setReviewResult(result);
    const nextLog: AiAuditLogEntry = {
      id: `audit-${Date.now()}`,
      listingType: reviewType,
      title: titleForLog,
      approved: result.approved,
      score: result.score,
      verdict: result.verdict,
      timestamp: '刚刚',
    };
    if (onAppendAuditLog) {
      onAppendAuditLog(nextLog);
    } else {
      setInternalAuditLogs((prev) => [nextLog, ...prev]);
    }

    if (!result.approved) return;

    // Approved by AI Agent Gatekeeper -> Auto-publish immediately without human moderation
    const resolvedTargetZoneId =
      publishVisibility === 'public'
        ? 'zone_public'
        : publishTargetZoneId || managedPrivateZones[0]?.id || 'zone_public';

    let createdId = '';
    if (publishTab === 'service') {
      const customCategory = svcCustomCategory.trim() || undefined;
      if (svcProviderType === 'agent') {
        const target = agentMap.get(selectedAgentId) || candidateAgents[0];
        if (target) {
          createdId = target.id;
          onListAgentInMarket(target.id, svcSummary.trim());
          setAgentServiceOverrides((prev) => ({
            ...prev,
            [target.id]: {
              title: svcTitle.trim() || undefined,
              summary: svcSummary.trim() || undefined,
              customCategoryLabel: customCategory,
              serviceTags: parsedServiceTags.length > 0 ? parsedServiceTags : undefined,
            },
          }));
        }
      } else if (svcProviderType === 'expert') {
        createdId =
          onPublishExpertService?.({
            providerName: svcProviderName.trim() || undefined,
            principalType: svcExpertRole,
            customServiceCategory: customCategory,
            serviceTags: parsedServiceTags,
            title: svcTitle.trim(),
            outsourcingDomain: svcSummary.trim(),
            specialties: parsedServiceTags,
            availabilityLabel: svcExpertAvailability.trim() || undefined,
            bio: svcSummary.trim(),
          }) || '';
      } else {
        const targetZone = zoneMap.get(commZoneId) || managedPrivateZones[0];
        if (targetZone) {
          createdId = targetZone.id;
          onPublishCommunityToMarket?.({
            zoneId: targetZone.id,
            presenceMode: commPresence,
            resourceProfile: {
              city: commCity.trim() || (commPresence === 'online' ? '线上分布式' : '待补充'),
              hasOfficeSpace: commHasOffice,
              officeNote: commHasOffice ? '支持线下工位与常态化共创交流' : undefined,
              supportsCompanyRegistration: commHasOffice ? commSupportsReg : false,
              tokenComputeSupport: commResourceNote.trim() || undefined,
              opportunityFeedNote: commResourceNote.trim() || undefined,
            },
            recruitment: {
              isRecruiting: true,
              listedInMarket: true,
              targetRoles: commTargetRoles.length > 0 ? commTargetRoles : ['OPC', 'AIBuilder'],
              openSlots: 8,
              recruitmentPitch: svcSummary.trim() || targetZone.tagline,
            },
          });
          setCommunityServiceOverrides((prev) => ({
            ...prev,
            [targetZone.id]: {
              title: svcTitle.trim() || undefined,
              customCategoryLabel: customCategory,
              serviceTags: parsedServiceTags.length > 0 ? parsedServiceTags : undefined,
            },
          }));
        }
      }
      setServiceProviderFilter('all');
      onChangeSection('services');
    } else if (publishTab === 'project') {
      if (recruitPubSource === 'project') {
        const extraRoles = projRoles
          .split(/[,，、/]/)
          .map((r) => r.trim())
          .filter(Boolean);
        const mergedRoles = Array.from(new Set([...recruitPubTargets, ...extraRoles]));
        createdId = onPublishZoneProject({
          zoneId: resolvedTargetZoneId,
          title: projTitle.trim(),
          summary: projSummary.trim(),
          budgetUsd: Math.max(100, Number(projBudget) || 1000),
          durationDays: Math.max(1, Number(projDays) || 7),
          requiredRoles: mergedRoles.length > 0 ? mergedRoles : ['AIBuilder'],
          serviceModePref: projServiceMode,
          visibility: publishVisibility,
        });
      } else if (recruitPubSource === 'product') {
        const effectiveModes = prodRecruitModes.filter(
          (m) => m === 'co_builder' || m === 'distributor',
        );
        createdId = onPublishProduct({
          name: prodName.trim(),
          tagline: prodTagline.trim(),
          summary: prodSummary.trim() || prodTagline.trim(),
          category: prodCategory,
          pricingModel: prodPricing,
          sourceZoneId: resolvedTargetZoneId,
          highlights: recruitPubTargets.length > 0 ? recruitPubTargets : ['AIBuilder', 'OPC'],
          recruitModes: effectiveModes.length > 0 ? effectiveModes : ['co_builder'],
          recruitReward: prodRecruitReward.trim() || undefined,
          recruitSlots: Math.max(1, Number(prodRecruitSlots) || 10),
          visibility: publishVisibility,
        });
      } else {
        const targetZone = zoneMap.get(commZoneId) || managedPrivateZones[0];
        if (targetZone) {
          createdId = targetZone.id;
          const mappedRoles: CommunityRecruitRole[] = recruitPubTargets.map((role) =>
            role === 'Agents' ? 'Agent 团队' : role,
          );
          onPublishCommunityToMarket?.({
            zoneId: targetZone.id,
            presenceMode: commPresence,
            resourceProfile: {
              ...(targetZone.resourceProfile || {}),
              city: commCity.trim() || targetZone.resourceProfile?.city || '线上分布式',
              hasOfficeSpace:
                commPresence !== 'online'
                  ? true
                  : Boolean(targetZone.resourceProfile?.hasOfficeSpace),
            },
            recruitment: {
              isRecruiting: true,
              listedInMarket: true,
              targetRoles: mappedRoles.length > 0 ? mappedRoles : ['OPC', 'AIBuilder'],
              openSlots: Math.max(1, Number(recruitCommSlots) || 8),
              recruitmentPitch: recruitCommPitch.trim() || targetZone.tagline,
            },
          });
        }
      }
      setRecruitSourceFilter('all');
      setRecruitTargetFilter('all');
      onChangeSection('recruit');
    } else if (publishTab === 'product') {
      const highlights = prodHighlights
        .split(/[,，、\n]/)
        .map((h) => h.trim())
        .filter(Boolean);
      const isFreeMode = crowdfundPubSource === 'free';
      const isCrowdfundMode = crowdfundPubSource === 'crowdfunding';
      createdId = onPublishProduct({
        name: prodName.trim(),
        tagline: prodTagline.trim(),
        summary: prodSummary.trim() || prodTagline.trim(),
        category: prodCategory,
        pricingModel: isFreeMode ? '开源免费' : prodPricing,
        priceLabel: isFreeMode ? '开源免费' : !isCrowdfundMode ? prodPriceLabel.trim() || undefined : undefined,
        crowdfundPriceLabel: isCrowdfundMode ? prodPriceLabel.trim() || undefined : undefined,
        websiteUrl: prodUrl.trim() || undefined,
        sourceZoneId: resolvedTargetZoneId,
        highlights:
          highlights.length > 0
            ? highlights
            : isCrowdfundMode
              ? ['早鸟众筹', '优先交付']
              : isFreeMode
                ? ['开源免费', '即刻获取']
                : ['现货购买', '即买即用'],
        recruitModes: isCrowdfundMode ? ['crowdfunding', 'beta_tester'] : [],
        recruitReward: isCrowdfundMode ? prodRecruitReward.trim() || undefined : undefined,
        recruitSlots: isCrowdfundMode ? Math.max(5, Number(prodRecruitSlots) || 12) : undefined,
        visibility: publishVisibility,
      });
      setCrowdfundSourceFilter('all');
      onChangeSection('crowdfund');
    } else if (publishTab === 'offer') {
      const candidates = offerBackingCandidatesByType[offerPubBackingType] || [];
      const backing = candidates.find((c) => c.id === offerPubBackingId) || candidates[0];
      if (backing && onPublishOffer) {
        createdId = onPublishOffer({
          title: offerPubTitle.trim(),
          summary: offerPubSummary.trim(),
          offerKind: offerPubKind,
          benefitValue: offerPubBenefitValue.trim(),
          conditionLabel: offerPubCondition.trim(),
          couponCode: offerPubCode.trim() || undefined,
          backingType: offerPubBackingType,
          backingEntityId: backing.id,
          backingEntityName: backing.name,
          backingUrl: backing.url,
          sourceZoneId: resolvedTargetZoneId,
          totalQuota: Math.max(5, Number(offerPubQuota) || 50),
          expiresAtLabel: offerPubExpires.trim(),
          visibility: publishVisibility,
        });
      }
      setOfferKindFilter('all');
      setOfferBackingFilter('all');
      onChangeSection('offer');
    } else {
      const agendaList = evAgenda
        .split(/\n|;|；/)
        .map((a) => a.trim())
        .filter(Boolean);
      const priceNum = Math.max(0, Number(evPriceCny) || 0);
      const thresholdNum = Math.max(0, Number(cfEvThreshold) || 0);
      const hasThreshold = thresholdNum >= 2;
      const capacityNum = Math.max(hasThreshold ? thresholdNum : 5, Number(evCapacity) || 50);
      createdId = onPublishEvent({
        zoneId: resolvedTargetZoneId,
        title: evTitle.trim(),
        summary: evSummary.trim(),
        format: evFormat,
        startTimeLabel: evStartTime.trim(),
        location: evLocation.trim(),
        isFree: priceNum === 0,
        priceCny: priceNum,
        capacity: capacityNum,
        crowdfundThreshold: hasThreshold ? thresholdNum : undefined,
        crowdfundDeadlineLabel: hasThreshold ? `满 ${thresholdNum} 人活动自动生效` : undefined,
        agenda: agendaList.length > 0 ? agendaList : undefined,
        tags: hasThreshold
          ? [EVENT_FORMAT_LABELS[evFormat], `满${thresholdNum}人成团`, '成团活动']
          : [EVENT_FORMAT_LABELS[evFormat], 'AI审核已通过'],
        visibility: publishVisibility,
      });
      onChangeSection('event');
    }

    if (createdId) {
      setItemAiReviews((prev) => ({ ...prev, [createdId]: result }));
    }
    setPublishedSuccess(true);
  };

  // Eligible existing 交流 posts for 1-click quick publishing into 招募 / 众筹 / 活动
  const quickImportPosts = useMemo(() => {
    if (publishTab === 'service' || publishTab === 'offer') return [];
    const publicNonSupplyPosts = communityPosts.filter(
      (p) => p.type !== 'agn_recommend' && (p.type !== 'service_promo' || Boolean(p.linkedCommunityId)),
    );
    const matched = publicNonSupplyPosts.filter((p) => {
      if (publishTab === 'project') {
        if (recruitPubSource === 'product') return p.type === 'product' || Boolean(p.linkedProductId);
        if (recruitPubSource === 'community') return Boolean(p.linkedCommunityId);
        return p.type === 'project' || p.type === 'discussion' || Boolean(p.linkedProjectId);
      }
      if (publishTab === 'product') {
        return p.type === 'product' || Boolean(p.linkedProductId);
      }
      return p.type === 'event' || Boolean(p.linkedEventId);
    });
    const list =
      matched.length >= 2
        ? matched
        : [...matched, ...publicNonSupplyPosts.filter((p) => !matched.includes(p))];
    return list.slice(0, 6);
  }, [communityPosts, publishTab, recruitPubSource]);

  const handleApplyQuickImportPost = (post: CommunityPost) => {
    const cleanTitle = post.title.replace(/^【[^】]+】\s*/, '').trim() || post.title;
    setSelectedSourcePostId(post.id);
    setReviewResult(null);
    setPublishedSuccess(false);

    if (publishTab === 'project') {
      if (recruitPubSource === 'product') {
        const linkedProd = post.linkedProductId ? productMap.get(post.linkedProductId) : undefined;
        setProdName(linkedProd?.name || cleanTitle.slice(0, 28));
        setProdTagline(linkedProd?.tagline || cleanTitle);
        setProdSummary(linkedProd?.summary || post.content);
        if (linkedProd?.category) setProdCategory(linkedProd.category);
      } else if (recruitPubSource === 'community') {
        setRecruitCommPitch(post.content);
      } else {
        const linkedProj = post.linkedProjectId ? projectMap.get(post.linkedProjectId) : undefined;
        setProjTitle(linkedProj?.title || cleanTitle);
        setProjSummary(linkedProj?.summary || post.content);
        setProjBudget(String(linkedProj?.budgetUsd || 2800));
        setProjDays(String(linkedProj?.durationDays || 10));
        setProjRoles(
          linkedProj?.requiredRoles?.join(', ') ||
            (post.tags.length > 0 ? post.tags.slice(0, 3).join(', ') : '全栈 FDE, Agent 工程'),
        );
        setProjServiceMode(linkedProj?.serviceModePref || 'any');
      }
    } else if (publishTab === 'product') {
      const linkedProd = post.linkedProductId ? productMap.get(post.linkedProductId) : undefined;
      setProdName(linkedProd?.name || cleanTitle.slice(0, 28));
      setProdTagline(linkedProd?.tagline || cleanTitle);
      setProdSummary(linkedProd?.summary || post.content);
      if (linkedProd?.category) setProdCategory(linkedProd.category);
      if (linkedProd?.websiteUrl) setProdUrl(linkedProd.websiteUrl);
      if (linkedProd?.crowdfundPriceLabel || linkedProd?.priceLabel) {
        setProdPriceLabel(linkedProd.crowdfundPriceLabel || linkedProd.priceLabel || '$19/月');
      }
      setProdHighlights(
        linkedProd?.highlights?.join(', ') || post.tags.slice(0, 3).join(', '),
      );
    } else if (publishTab === 'event') {
      const linkedEv = post.linkedEventId ? eventMap.get(post.linkedEventId) : undefined;
      setEvTitle(linkedEv?.title || cleanTitle);
      setEvSummary(linkedEv?.summary || post.content);
      if (linkedEv?.startTimeLabel) setEvStartTime(linkedEv.startTimeLabel);
      if (linkedEv?.location) setEvLocation(linkedEv.location);
      if (linkedEv?.agenda?.length) setEvAgenda(linkedEv.agenda.join('\n'));
    }
  };

  const openCommunityAction = (
    zone: CommunityZone,
    mode: 'apply' | 'consult',
    presetService?: CommunityServiceCategory,
  ) => {
    const availableServices = resolveCommunityServiceCategories(zone);
    const preferred =
      presetService && availableServices.includes(presetService) ? presetService : 'join';
    setCommunityActionModal({ zoneId: zone.id, mode });
    setCommActionDone(false);
    setEvaluatingCommApp(false);
    setCommAiResult(null);
    setCommApplyRole(zone.recruitment?.targetRoles?.[0] || 'OPC');
    setCommServiceNeeds([preferred]);
    setCommNeedsOffice(preferred === 'office' || Boolean(zone.resourceProfile?.hasOfficeSpace));
    setCommApplyAgentId('');
    setCommApplyNote('');
    setCommConsultNote(
      `你好 ${zone.principalName}，想了解「${zone.name}」的具体服务内容与协作方式。`,
    );
  };

  const activeModalCommunity = communityActionModal
    ? zoneMap.get(communityActionModal.zoneId) || null
    : null;

  const handleSubmitCommunityAction = (e: FormEvent) => {
    e.preventDefault();
    if (!activeModalCommunity || !communityActionModal || evaluatingCommApp) return;

    const rp = activeModalCommunity.resourceProfile;
    const target: MarketPostInteractionTarget = {
      kind: 'community',
      entityId: activeModalCommunity.id,
      title: `${rp?.spaceServiceTitle || activeModalCommunity.name} · ${activeModalCommunity.name}`,
      summary: [rp?.officeNote, rp?.livingSpaceNote].filter(Boolean).join('；') || activeModalCommunity.tagline,
    };

    if (communityActionModal.mode === 'consult') {
      const text = commConsultNote.trim();
      if (!text) return;
      onInteractMarketPost('comment', target, { content: `【空间咨询】${text}` });
      setCommActionDone(true);
      return;
    }

    const detail = commApplyNote.trim();
    if (!detail) return;
    const selectedLabels = (
      commServiceNeeds.length > 0 ? commServiceNeeds : (['join'] as CommunityServiceCategory[])
    ).map((id) => COMMUNITY_SERVICE_LABELS[id]);
    const formattedDetail = `【申请服务：${selectedLabels.join(' / ')}】${detail}`;
    const needsOffice = commNeedsOffice || commServiceNeeds.includes('office');
    const attachedAgent = commApplyAgentId
      ? privateAgents.find((a) => a.id === commApplyAgentId) ||
        agents.find((a) => a.id === commApplyAgentId)
      : undefined;

    setEvaluatingCommApp(true);
    window.setTimeout(() => {
      const assessment = evaluateCommunityJoinApplication({
        zone: activeModalCommunity,
        applicantRole: commApplyRole,
        note: formattedDetail,
        needsOfficeSpace: needsOffice,
        agent: attachedAgent,
      });
      setCommAiResult(assessment);
      setEvaluatingCommApp(false);
      setCommActionDone(true);
      onApplyToJoinZone?.(activeModalCommunity.id, formattedDetail, {
        applicantRole: commApplyRole,
        needsOfficeSpace: needsOffice,
        agentId: attachedAgent?.id,
        aiAssessment: assessment,
      });
    }, 450);
  };

  const openProjectAction = (proj: ZoneProjectOpportunity, mode: 'apply' | 'consult') => {
    setProjectActionModal({ projectId: proj.id, mode });
    setProjectActionDone(false);
    setEvaluatingApplication(false);
    setApplicationAiResult(null);
    setApplyKind(proj.serviceModePref === 'human-agent' ? 'fde_outsourcing' : 'agent_service');
    setApplyAgentId(privateAgents[0]?.id || agents[0]?.id || '');
    setApplyQuoteUsd(String(proj.budgetUsd));
    setApplyDeliveryDays(String(proj.durationDays));
    setApplyNote('');
    setConsultNote(
      `你好 ${proj.publisher}，看到你在服务市场发布的「${proj.title}」，想进一步确认验收边界与协作方式。`,
    );
  };

  const activeModalProject = projectActionModal
    ? projectMap.get(projectActionModal.projectId) || null
    : null;

  const activeModalPublisherExpert = useMemo(() => {
    if (!activeModalProject) return null;
    const linkedPost = communityPosts.find((p) => p.linkedProjectId === activeModalProject.id);
    if (linkedPost?.linkedExpertId) {
      const byId = humanExperts.find((h) => h.id === linkedPost.linkedExpertId);
      if (byId) return byId;
    }
    const cleanPub = activeModalProject.publisher.replace(/（.*）/, '').trim();
    return (
      humanExperts.find(
        (h) =>
          cleanPub.includes(h.name) ||
          (linkedPost?.authorName && linkedPost.authorName.includes(h.name)),
      ) ||
      humanExperts[0] ||
      null
    );
  }, [activeModalProject, communityPosts, humanExperts]);

  const handleSubmitProjectAction = (e: FormEvent) => {
    e.preventDefault();
    if (!activeModalProject || !projectActionModal || evaluatingApplication) return;

    const target: MarketPostInteractionTarget = {
      kind: 'project',
      entityId: activeModalProject.id,
      title: activeModalProject.title,
      summary: activeModalProject.summary,
    };

    const nowLabel = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    if (projectActionModal.mode === 'consult') {
      const text = consultNote.trim();
      if (!text) return;
      // Consultation goes to public Q&A / initiator DM — NEVER directly enters the private Project Channel
      onInteractMarketPost('comment', target, { content: `【咨询发起人】${text}` });
      setProjectEngagementLog((prev) => ({
        ...prev,
        [activeModalProject.id]: [
          ...(prev[activeModalProject.id] || []),
          { id: `eng_${Date.now()}`, mode: 'consult', summary: `已咨询发起人：${text}`, timestamp: nowLabel },
        ],
      }));
      setProjectActionDone(true);
      return;
    }

    // Apply via AI Matching Assistant (@Nexa) -> live AI evaluation & screening before entering initiator's recruiting queue
    const pickedAgent =
      privateAgents.find((a) => a.id === applyAgentId) ||
      agents.find((a) => a.id === applyAgentId);
    const parsedQuote = Number(applyQuoteUsd) || undefined;
    const parsedDays = Number(applyDeliveryDays) || undefined;
    const detail = applyNote.trim() || '可按要求里程碑交付并提交可验收 Artifact。';

    setEvaluatingApplication(true);
    window.setTimeout(() => {
      const assessment = evaluateProjectApplication({
        project: activeModalProject,
        kind: applyKind,
        agent: applyKind === 'agent_service' ? pickedAgent : undefined,
        quoteUsd: parsedQuote,
        deliveryDays: parsedDays,
        note: detail,
      });
      setApplicationAiResult(assessment);
      setEvaluatingApplication(false);
      setProjectActionDone(true);

      onSubmitProjectApplication?.({
        projectId: activeModalProject.id,
        kind: applyKind === 'agent_service' ? 'agent_service' : 'fde_outsourcing',
        agentId: applyKind === 'agent_service' ? pickedAgent?.id : undefined,
        agentHandle: applyKind === 'agent_service' ? pickedAgent?.handle : undefined,
        quoteUsd: parsedQuote,
        deliveryDays: parsedDays,
        note: detail,
        aiAssessment: assessment,
      });

      const quoteStr = parsedQuote ? `报价 ${formatUsd(parsedQuote)}` : '';
      const daysStr = parsedDays ? `${parsedDays}天` : '';
      const statusSuffix =
        assessment.verdict === 'filtered'
          ? `AI 匹配 ${assessment.matchScore} 分（已折叠）`
          : `AI 匹配 ${assessment.matchScore} 分 · ${assessment.verdictLabel}`;

      setProjectEngagementLog((prev) => ({
        ...prev,
        [activeModalProject.id]: [
          ...(prev[activeModalProject.id] || []),
          {
            id: `eng_${Date.now()}`,
            mode: 'apply',
            summary: `${
              applyKind === 'agent_service' && pickedAgent
                ? `派驻 ${pickedAgent.handle}`
                : 'FDE 外包申请'
            }${quoteStr ? ` · ${quoteStr}` : ''}${daysStr ? `/${daysStr}` : ''} · ${statusSuffix}`,
            timestamp: nowLabel,
          },
        ],
      }));
    }, 450);
  };

  const openProductAction = (prod: CommunityProduct, mode: 'apply' | 'consult') => {
    setProductActionModal({ productId: prod.id, mode });
    setProdApplyMode(prod.recruitModes?.[0] || 'co_builder');
    setProdApplyNote('');
    setProdConsultNote('');
    setProdActionDone(false);
  };

  const activeModalProduct = useMemo(
    () => (productActionModal ? productMap.get(productActionModal.productId) || null : null),
    [productActionModal, productMap],
  );

  const activeProductCreatorExpert = useMemo(() => {
    if (!activeModalProduct) return null;
    if (activeModalProduct.creatorExpertId) {
      return humanExperts.find((h) => h.id === activeModalProduct.creatorExpertId) || null;
    }
    return (
      humanExperts.find(
        (h) =>
          h.name === activeModalProduct.creatorName ||
          (h.creatorTags || []).some((t) => activeModalProduct.creatorTags.includes(t)),
      ) || null
    );
  }, [activeModalProduct, humanExperts]);

  const handleSubmitProductAction = (e: FormEvent) => {
    e.preventDefault();
    if (!productActionModal || !activeModalProduct) return;
    if (productActionModal.mode === 'consult') {
      if (!prodConsultNote.trim()) return;
      onInteractMarketPost(
        'comment',
        {
          kind: 'product',
          entityId: activeModalProduct.id,
          title: activeModalProduct.name,
          summary: activeModalProduct.tagline,
        },
        { content: `[产品合作咨询] ${prodConsultNote.trim()}` },
      );
      setProdActionDone(true);
      return;
    }

    if (!prodApplyNote.trim()) return;
    onApplyProductOpportunity?.(activeModalProduct.id, prodApplyMode, prodApplyNote.trim());
    onInteractMarketPost(
      'comment',
      {
        kind: 'product',
        entityId: activeModalProduct.id,
        title: activeModalProduct.name,
        summary: activeModalProduct.tagline,
      },
      {
        content: `[申请${PRODUCT_RECRUIT_MODE_LABELS[prodApplyMode]}] ${prodApplyNote.trim()}`,
      },
    );
    setProdActionDone(true);
  };

  const resetFormAndClose = () => {
    if (publishedSuccess) {
      setProjTitle('');
      setProjSummary('');
      setRecruitCommPitch('');
      setSvcCustomCategory('');
      setSvcTitle('');
      setSvcSummary('');
      setProdName('');
      setProdTagline('');
      setProdSummary('');
      setProdUrl('');
      setProdHighlights('');
      setEvTitle('');
      setEvSummary('');
      setEvAgenda('');
      setOfferPubTitle('');
      setOfferPubBenefitValue('');
      setOfferPubCode('');
      setOfferPubSummary('');
    }
    setSelectedSourcePostId(null);
    setSubmitOpen(false);
    setReviewResult(null);
    setPublishedSuccess(false);
  };

  const renderServiceCard = (offering: ServiceOffering) => {
    const handleInspectPrimary = () => {
      if (offering.source.type === 'agent') {
        setPreviewAgentSite(offering.source.entity);
        return;
      }
      if (offering.source.type === 'expert') {
        const exp = offering.source.entity;
        onInspectCreatorGroup({
          creatorName: exp.name,
          creatorRole: exp.title,
          creatorTags: exp.serviceTags || exp.creatorTags,
          expertId: exp.id,
          zoneId: exp.primaryZoneId,
          initialSiteFocus: offering.hasSite ? 'personal' : undefined,
        });
        return;
      }
      const zone = offering.source.entity;
      onInspectCreatorGroup({
        creatorName: zone.name,
        creatorRole: `${zone.resourceProfile?.city || zone.regionCulture} · 空间服务提供方`,
        zoneId: zone.id,
        initialSiteFocus: 'community',
      });
    };

    let primaryAction = null;
    if (offering.source.type === 'agent') {
      const agent = offering.source.entity;
      primaryAction = (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (offering.consultProviderExpertId) {
                onOpenHumanDm(offering.consultProviderExpertId);
              } else {
                onStartNegotiation(agent.id);
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3 h-3" />
            <span>咨询提供者</span>
          </button>
          <button
            type="button"
            onClick={() => onStartNegotiation(agent.id)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>按周/月雇佣</span>
          </button>
        </div>
      );
    } else if (offering.source.type === 'expert') {
      const exp = offering.source.entity;
      primaryAction = (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleInspectPrimary}
            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {offering.hasSite ? '查看 Site' : '服务详情'}
          </button>
          <button
            type="button"
            onClick={() => onOpenHumanDm(exp.id)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>咨询提供者</span>
          </button>
        </div>
      );
    } else {
      const zone = offering.source.entity;
      const followKey = `zone:${zone.id}`;
      const isFollowingCommunity = followedEntityKeys.includes(followKey);
      const myPendingApp = spaceApplications.find(
        (a) =>
          a.zoneId === zone.id &&
          a.humanExpertId === 'human_me' &&
          a.status === 'pending',
      );
      primaryAction = (
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {onToggleFollowEntity && (
            <button
              type="button"
              onClick={() => onToggleFollowEntity(followKey)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isFollowingCommunity
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              {isFollowingCommunity ? (
                <Check className="w-3 h-3" />
              ) : (
                <Bell className="w-3 h-3" />
              )}
              <span>{isFollowingCommunity ? '已关注社区' : '关注社区'}</span>
            </button>
          )}
          {myPendingApp ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50/70 text-[11.5px] font-semibold text-emerald-700 whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>已预约 · 待确认</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => openCommunityAction(zone, 'apply')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>预约空间</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onEnterAiGroupChat?.(zone.id)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>进入社区群</span>
          </button>
        </div>
      );
    }

    return (
      <ServiceOfferingCard
        key={offering.id}
        offering={offering}
        onInspectPrimary={handleInspectPrimary}
        onToggleLike={() => onInteractMarketPost('like', offering.interactionTarget)}
        onToggleBookmark={() => onInteractMarketPost('bookmark', offering.interactionTarget)}
        onSubmitComment={(content, rating) =>
          onInteractMarketPost('comment', offering.interactionTarget, {
            content,
            rating,
          })
        }
        onJumpToPost={onJumpToPost}
        primaryAction={primaryAction}
      />
    );
  };

  const renderProductCard = (offering: CrowdfundOffering) => {
    const prod = offering.source.entity;
    const sourceZone = offering.sourceZoneId ? zoneMap.get(offering.sourceZoneId) : undefined;
    const requiresJoinFirst =
      offering.visibility === 'public_preview_members_only' &&
      !offering.isMine &&
      Boolean(sourceZone) &&
      !myMemberZoneIds.has(offering.sourceZoneId!);

    const handleInspectPrimary = () => {
      setActiveProductId(prod.id);
    };

    const isPurchased = Boolean(prod.purchasedByMe) || purchasedProductIds.includes(prod.id);
    const handleTogglePurchase = () => {
      setPurchasedProductIds((prev) =>
        prev.includes(prod.id) ? prev.filter((id) => id !== prod.id) : [...prev, prod.id],
      );
    };

    const topRightSlot = (
      <button
        type="button"
        onClick={() => onToggleUpvoteProduct(prod.id)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-mono tabular-nums font-semibold shrink-0 cursor-pointer transition-colors ${
          prod.upvotedByMe
            ? 'bg-slate-900 border-slate-900 text-white'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
        }`}
      >
        <ArrowBigUp className="w-3.5 h-3.5" />
        <span>{prod.upvotes}</span>
      </button>
    );

    const primaryAction =
      requiresJoinFirst && sourceZone ? (
        <button
          type="button"
          onClick={() => openCommunityAction(sourceZone, 'apply')}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
        >
          <KeyRound className="w-3 h-3" />
          <span>先加入「{sourceZone.name}」</span>
        </button>
      ) : (
        <div className="flex items-center gap-1.5">
          {prod.websiteUrl ? (
            <a
              href={prod.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-blue-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <span>Demo</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleInspectPrimary}
              className="px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              详情
            </button>
          )}
          <button
            type="button"
            onClick={() => openProductAction(prod, 'consult')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-3 h-3" />
            <span>咨询</span>
          </button>
          {offering.hasCrowdfunding ? (
            <button
              type="button"
              onClick={() => openProductAction(prod, 'apply')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                prod.appliedByMe
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <span>{prod.appliedByMe ? '已支持众筹' : '支持众筹'}</span>
            </button>
          ) : offering.sourceType === 'free' ? (
            <button
              type="button"
              onClick={handleTogglePurchase}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                isPurchased
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {isPurchased && <Check className="w-3 h-3" />}
              <span>{isPurchased ? '已获取' : '免费获取'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTogglePurchase}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                isPurchased
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {isPurchased && <Check className="w-3 h-3" />}
              <span>{isPurchased ? '已购买' : '立即购买'}</span>
            </button>
          )}
        </div>
      );

    return (
      <CrowdfundOfferingCard
        key={offering.id}
        offering={offering}
        onInspectPrimary={handleInspectPrimary}
        onToggleLike={() => onInteractMarketPost('like', offering.interactionTarget)}
        onToggleBookmark={() => onInteractMarketPost('bookmark', offering.interactionTarget)}
        onSubmitComment={(content, rating) =>
          onInteractMarketPost('comment', offering.interactionTarget, {
            content,
            rating,
          })
        }
        onJumpToPost={onJumpToPost}
        topRightSlot={topRightSlot}
        primaryAction={primaryAction}
      />
    );
  };

  const renderOfferCard = (offering: OfferOffering) => (
    <OfferOfferingCard
      key={offering.id}
      offering={offering}
      onInspectBacking={() => handleInspectOfferBacking(offering)}
      onToggleLike={() => onInteractMarketPost('like', offering.interactionTarget)}
      onToggleBookmark={() => onInteractMarketPost('bookmark', offering.interactionTarget)}
      onSubmitComment={(content, rating) =>
        onInteractMarketPost('comment', offering.interactionTarget, {
          content,
          rating,
        })
      }
      onJumpToPost={onJumpToPost}
      primaryAction={
        <div className="inline-flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleInspectOfferBacking(offering)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap cursor-pointer transition-colors"
          >
            <span>{offering.backingActionLabel}</span>
          </button>
          <button
            type="button"
            disabled={offering.claimedByMe || offering.isSoldOut}
            onClick={() => onClaimOffer?.(offering.entityId)}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:cursor-default ${
              offering.claimedByMe
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : offering.isSoldOut
                  ? 'bg-slate-100 text-slate-400'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {offering.claimedByMe ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>已领取</span>
              </>
            ) : offering.isSoldOut ? (
              <span>已领完</span>
            ) : (
              <>
                <Tag className="w-3.5 h-3.5" />
                <span>领取优惠</span>
              </>
            )}
          </button>
        </div>
      }
    />
  );

  const renderEventCard = (ev: CommunityEvent) => {
    const aiEval = evaluateEventService(ev, itemAiReviews[ev.id]);
    const linkedPost = postByEventId.get(ev.id);
    const isFull = ev.registeredCount >= ev.capacity && !ev.registeredByMe;
    const publisher = buildPublisherFromPost(linkedPost, {
      name: ev.hostName,
      role: ev.hostRole,
      avatarCode: ev.hostCode,
      avatarAccent: ev.hostAccent,
      timestamp: ev.createdAt,
    });
    const sourceZone = ev.zoneId !== 'zone_public' ? zoneMap.get(ev.zoneId) : undefined;
    const vis: ContentVisibility = ev.visibility || 'public';
    const isMine =
      ev.hostName.includes('我') || ev.hostName === '林致远' || ev.hostName === 'Ronnie';
    const requiresJoinFirst =
      vis === 'public_preview_members_only' &&
      !isMine &&
      Boolean(sourceZone) &&
      !myMemberZoneIds.has(ev.zoneId);
    const target: MarketPostInteractionTarget = {
      kind: 'event',
      entityId: ev.id,
      title: ev.title,
      summary: ev.summary,
    };
    return (
      <EventOfferingCard
        key={ev.id}
        event={ev}
        aiEval={aiEval}
        publisher={publisher}
        sourceZoneName={sourceZone?.name}
        visibility={vis}
        linkedPost={linkedPost}
        onInspectHost={() =>
          onInspectCreatorGroup({
            creatorName: publisher.name,
            creatorRole: publisher.role,
            expertId: publisher.expertId,
            zoneId: sourceZone?.id,
          })
        }
        onToggleLike={() => onInteractMarketPost('like', target)}
        onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
        onSubmitComment={(content, rating) =>
          onInteractMarketPost('comment', target, { content, rating })
        }
        onJumpToPost={onJumpToPost}
        visibilityUpgradeAction={
          isMine && vis !== 'public' && onUpdateOpportunityVisibility ? (
            <button
              type="button"
              onClick={() => onUpdateOpportunityVisibility('event', ev.id, 'public')}
              className="text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              转为全网公开
            </button>
          ) : undefined
        }
        primaryAction={
          requiresJoinFirst && sourceZone ? (
            <button
              type="button"
              onClick={() => openCommunityAction(sourceZone, 'apply')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>先加入「{sourceZone.name}」</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isFull}
              onClick={() => onToggleRegisterEvent(ev.id)}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-40 ${
                ev.registeredByMe
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>
                {ev.crowdfundThreshold && ev.crowdfundThreshold >= 2
                  ? ev.registeredByMe
                    ? ev.registeredCount >= ev.crowdfundThreshold
                      ? '已成团 · 已报名'
                      : '已参与成团'
                    : isFull
                      ? '名额已满'
                      : ev.registeredCount >= ev.crowdfundThreshold
                        ? '已成团 · 报名'
                        : '参与成团'
                  : ev.registeredByMe
                    ? '已报名'
                    : isFull
                      ? '名额已满'
                      : '立即报名'}
              </span>
            </button>
          )
        }
      />
    );
  };

  return (
    <div
      className={
        embeddedInThreeColumn ? 'flex-1 min-w-0 w-full' : 'flex-1 min-w-0 h-full overflow-y-auto'
      }
    >
      <div
        className={
          embeddedInThreeColumn ? 'w-full space-y-5' : 'w-full py-4 space-y-5'
        }
      >
        {/* Unified Single-Row Topbar: L3 Sub-Category / Form Tabs (Left) + Sort / Search / Publish (Right) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200/75">
            {/* Left: L3 Concrete Sub-Categories / Forms */}
            <div
              className="flex items-center gap-5 overflow-x-auto min-w-0 clean-scroll"
              role="tablist"
              aria-label="子类目与形式切换"
            >
              {/* 集市 → Agents：按 Agent 能力方向展开 */}
              {activeSection === 'agents' &&
                [
                  { id: 'all' as const, label: '全部 Agents', count: agentCategoryCounts.all ?? 0 },
                  ...(Object.keys(AGENT_SERVICE_LABELS) as AgentCategory[])
                    .filter((cat) => (agentCategoryCounts[cat] ?? 0) > 0 || agentCategoryFilter === cat)
                    .map((cat) => ({
                      id: cat,
                      label: AGENT_SERVICE_LABELS[cat],
                      count: agentCategoryCounts[cat] ?? 0,
                    })),
                ].map((opt) => {
                  const active = agentCategoryFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setAgentCategoryFilter(opt.id)}
                      className={`relative pb-2.5 pt-1 text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-500 hover:text-slate-900 font-normal'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="ml-1 font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        {opt.count}
                      </span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-slate-950" />
                      )}
                    </button>
                  );
                })}

              {/* 集市 → FDE 专家：按专家交付方向展开 */}
              {activeSection === 'partners' &&
                [
                  { id: 'all' as const, label: '全部专家', count: expertCategoryCounts.all ?? 0 },
                  ...(Object.keys(EXPERT_SERVICE_LABELS) as ExpertServiceCategory[])
                    .filter(
                      (cat) => (expertCategoryCounts[cat] ?? 0) > 0 || expertCategoryFilter === cat,
                    )
                    .map((cat) => ({
                      id: cat,
                      label: EXPERT_SERVICE_LABELS[cat],
                      count: expertCategoryCounts[cat] ?? 0,
                    })),
                ].map((opt) => {
                  const active = expertCategoryFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setExpertCategoryFilter(opt.id)}
                      className={`relative pb-2.5 pt-1 text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-500 hover:text-slate-900 font-normal'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="ml-1 font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        {opt.count}
                      </span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-slate-950" />
                      )}
                    </button>
                  );
                })}

              {/* 集市 → 社区空间：按空间与资源形态展开 */}
              {activeSection === 'communities' &&
                [
                  {
                    id: 'all' as const,
                    label: '全部空间',
                    count: communityCategoryCounts.all ?? 0,
                  },
                  ...(
                    ['office', 'living', 'compute', 'venue', 'opportunity'] as CommunityServiceCategory[]
                  )
                    .filter(
                      (cat) =>
                        (communityCategoryCounts[cat] ?? 0) > 0 || communityCategoryFilter === cat,
                    )
                    .map((cat) => ({
                      id: cat,
                      label: COMMUNITY_SERVICE_LABELS[cat],
                      count: communityCategoryCounts[cat] ?? 0,
                    })),
                ].map((opt) => {
                  const active = communityCategoryFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCommunityCategoryFilter(opt.id)}
                      className={`relative pb-2.5 pt-1 text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-500 hover:text-slate-900 font-normal'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="ml-1 font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        {opt.count}
                      </span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-slate-950" />
                      )}
                    </button>
                  );
                })}

              {/* 集市 → 商品：按交易模式展开（全部商品 | 现货购买 | 早鸟众筹 | 开源免费 | 优惠权益） */}
              {isShelfView &&
                crowdfundFacetCounts &&
                [
                  {
                    id: 'all' as const,
                    label: '全部商品',
                    count:
                      (crowdfundFacetCounts.sourceCounts.all ?? 0) +
                      (offerFacetCounts?.kindCounts.all ?? 0),
                  },
                  {
                    id: 'direct_buy' as CrowdfundSourceType,
                    label: '现货购买',
                    count: crowdfundFacetCounts.sourceCounts.direct_buy ?? 0,
                  },
                  {
                    id: 'crowdfunding' as CrowdfundSourceType,
                    label: '早鸟众筹',
                    count: crowdfundFacetCounts.sourceCounts.crowdfunding ?? 0,
                  },
                  {
                    id: 'free' as CrowdfundSourceType,
                    label: '开源免费',
                    count: crowdfundFacetCounts.sourceCounts.free ?? 0,
                  },
                  {
                    id: 'offer' as const,
                    label: '优惠权益',
                    count: offerFacetCounts?.kindCounts.all ?? 0,
                  },
                ].map((opt) => {
                  const active = crowdfundSourceFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setCrowdfundSourceFilter(opt.id);
                        if (opt.id === 'offer' && activeSection !== 'offer') {
                          onChangeSection('offer');
                        } else if (opt.id !== 'offer' && activeSection === 'offer') {
                          onChangeSection('crowdfund');
                        }
                      }}
                      className={`relative pb-2.5 pt-1 text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-500 hover:text-slate-900 font-normal'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="ml-1 font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        {opt.count}
                      </span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-slate-950" />
                      )}
                    </button>
                  );
                })}

              {/* 集市 → 活动：全部活动 | 成团生效 | 线上直播 | 线下交流 | 实战工作坊 */}
              {activeSection === 'event' &&
                (
                  [
                    { id: 'all', label: '全部活动', count: sortedEvents.length },
                    {
                      id: 'group_buy',
                      label: '成团生效',
                      count: sortedEvents.filter((ev) =>
                        Boolean(ev.crowdfundThreshold && ev.crowdfundThreshold >= 2),
                      ).length,
                    },
                    {
                      id: 'online_live',
                      label: '线上直播',
                      count: sortedEvents.filter((ev) => ev.format === 'online_live').length,
                    },
                    {
                      id: 'offline_meetup',
                      label: '线下交流',
                      count: sortedEvents.filter((ev) => ev.format === 'offline_meetup').length,
                    },
                    {
                      id: 'workshop_training',
                      label: '实战工作坊',
                      count: sortedEvents.filter((ev) => ev.format === 'workshop_training').length,
                    },
                  ] as const
                ).map((opt) => {
                  const active = eventFormatFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() =>
                        setEventFormatFilter(opt.id as 'all' | 'group_buy' | CommunityEventFormat)
                      }
                      className={`relative pb-2.5 pt-1 text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-500 hover:text-slate-900 font-normal'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="ml-1 font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        {opt.count}
                      </span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-slate-950" />
                      )}
                    </button>
                  );
                })}

              {/* 招募：全部形式 | 项目招募 | 产品招募 | 社区招募 */}
              {activeSection === 'recruit' &&
                recruitFacetCounts &&
                RECRUIT_SOURCE_OPTIONS.map((opt) => {
                  const active = recruitSourceFilter === opt.id;
                  const count = recruitFacetCounts.sourceCounts[opt.id] ?? 0;
                  const tabLabel =
                    opt.id === 'all'
                      ? '全部形式'
                      : opt.id === 'project'
                        ? '项目招募'
                        : opt.id === 'product'
                          ? '产品招募'
                          : '社区招募';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() =>
                        setRecruitSourceFilter(opt.id as 'all' | RecruitSourceType)
                      }
                      className={`relative pb-2.5 pt-1 text-[14px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-500 hover:text-slate-900 font-normal'
                      }`}
                    >
                      <span>{tabLabel}</span>
                      <span className="ml-1 font-mono tabular-nums text-[11px] font-normal text-slate-400">
                        {count}
                      </span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-slate-950" />
                      )}
                    </button>
                  );
                })}
            </div>

            {/* Right: Subordinate Sort + Site Toggle + Inline Search/AI-Match + Publish Links */}
            <div className="flex flex-wrap items-center gap-2 pb-2 text-[11.5px] text-slate-500 shrink-0">
              <select
                aria-label="排序方式"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as MarketSortMode)}
                className="h-7 rounded-md border border-transparent hover:border-slate-200 bg-transparent px-1.5 text-[11.5px] font-medium text-slate-500 hover:text-slate-900 focus:border-slate-300 focus:bg-white focus:outline-none cursor-pointer transition-colors"
              >
                {MARKET_SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    排序：{opt.label}
                  </option>
                ))}
              </select>

              {activeSection !== 'event' && !(isShelfView && crowdfundSourceFilter === 'offer') && (
                <button
                  type="button"
                  onClick={() => setOnlyWithSite((prev) => !prev)}
                  title="仅看已配置 Site 主页的条目"
                  className={`inline-flex items-center gap-1 h-7 px-2 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    onlyWithSite
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <Globe className="w-3 h-3 shrink-0" />
                  <span>带站点</span>
                </button>
              )}

              <form
                onSubmit={handleAiMatch}
                className="relative flex items-center w-40 sm:w-48 focus-within:w-56 transition-[width] duration-150 h-7 rounded-full border border-slate-200/90 bg-white focus-within:border-slate-400 px-2.5 gap-1.5"
              >
                <Search className="w-3 h-3 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="搜索 / AI 撮合..."
                  title={sectionMeta.searchPlaceholder}
                  className="flex-1 min-w-0 bg-transparent text-[11.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                {searchKeyword && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchKeyword('');
                      setMatchResult(null);
                    }}
                    aria-label="清空搜索"
                    className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!searchKeyword.trim() || matching}
                  title="AI 智能撮合"
                  aria-label="AI 智能撮合"
                  className="inline-flex items-center justify-center text-emerald-600 hover:text-emerald-800 disabled:opacity-35 cursor-pointer shrink-0"
                >
                  {matching ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                </button>
              </form>

              <span className="h-3.5 w-px bg-slate-200 shrink-0" aria-hidden="true" />
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSiteReviewModalOpen(true)}
                  title="从个人或社区 Site 选择已创作的资产，经 AI 审核后上架"
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-900 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>站点上架</span>
                  {pendingSiteAssetCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] text-amber-600">
                      ({pendingSiteAssetCount})
                    </span>
                  )}
                </button>
                {onOpenMySite && (
                  <button
                    type="button"
                    onClick={onOpenMySite}
                    title="前往我的自建站自由创作商品、Agents、专家服务、活动与招募"
                    className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <span>我的 Site</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* On-Demand Compact Attribute Strip — ONLY when viewing 优惠权益 */}
          {isShelfView && crowdfundSourceFilter === 'offer' && offerFacetCounts && (
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500">
                <span className="text-[11px] text-slate-400">权益筛选</span>
                <select
                  aria-label="优惠类型筛选"
                  value={offerKindFilter}
                  onChange={(e) =>
                    setOfferKindFilter(e.target.value as 'all' | MarketOfferKind)
                  }
                  className="h-6 rounded border border-slate-200/80 bg-white px-1.5 text-[11.5px] text-slate-600 focus:border-slate-400 focus:outline-none cursor-pointer"
                >
                  {OFFER_KIND_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.id === 'all' ? '全部类型' : opt.label}（
                      {offerFacetCounts.kindCounts[opt.id] ?? 0}）
                    </option>
                  ))}
                </select>
                <select
                  aria-label="关联支撑标的筛选"
                  value={offerBackingFilter}
                  onChange={(e) =>
                    setOfferBackingFilter(e.target.value as 'all' | OfferBackingType)
                  }
                  className="h-6 rounded border border-slate-200/80 bg-white px-1.5 text-[11.5px] text-slate-600 focus:border-slate-400 focus:outline-none cursor-pointer"
                >
                  {OFFER_BACKING_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}（{offerFacetCounts.backingCounts[opt.id] ?? 0}）
                    </option>
                  ))}
                </select>
              </div>
            )}

          {/* AI Match Result Panel */}
          {matchResult && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>AI 智能撮合结果</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{matchResult.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMatchResult(null)}
                  aria-label="关闭撮合结果"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {matchResult.matches.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {matchResult.matches.map((m) => {
                    if (m.itemType === 'project') {
                      const proj = projectMap.get(m.itemId);
                      if (!proj) return null;
                      return (
                        <div
                          key={`m-proj-${proj.id}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-amber-700">
                                {MATCH_TYPE_LABELS.project} · {proj.durationDays} 天
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                {formatUsd(proj.budgetUsd)}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-950 truncate">
                              {proj.title}
                            </div>
                            <p className="text-[11.5px] text-slate-600 leading-relaxed">{m.reason}</p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                            <span className="text-[11px] text-slate-400 truncate">
                              建议：{m.nextAction}
                            </span>
                            {proj.direction === 'published_by_me' && proj.linkedWorkspaceId ? (
                              <button
                                type="button"
                                onClick={() => onJumpToKanban(proj.linkedWorkspaceId)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>进入项目群</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openProjectAction(proj, 'apply')}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>咨询 / 申请服务</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (m.itemType === 'agent') {
                      const agent = agentMap.get(m.itemId);
                      if (!agent) return null;
                      return (
                        <div
                          key={`m-agent-${agent.id}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-indigo-700">
                                {MATCH_TYPE_LABELS.agent} · {agent.runtimeAgent}
                              </span>
                              <span className="font-mono tabular-nums text-slate-500">
                                已验收 {agent.performance.completedProjects} 单
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-950 truncate">
                              {agent.handle} · {agent.name}
                            </div>
                            <p className="text-[11.5px] text-slate-600 leading-relaxed">{m.reason}</p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                            <span className="text-[11px] text-slate-400 truncate">
                              建议：{m.nextAction}
                            </span>
                            <button
                              type="button"
                              onClick={() => onStartNegotiation(agent.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>发起任务</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (m.itemType === 'product') {
                      const prod = productMap.get(m.itemId);
                      if (!prod) return null;
                      return (
                        <div
                          key={`m-prod-${prod.id}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-blue-700">
                                {MATCH_TYPE_LABELS.product} · {PRODUCT_CATEGORY_LABELS[prod.category]}
                              </span>
                              <span className="text-slate-500">{prod.pricingModel}</span>
                            </div>
                            <div className="text-xs font-bold text-slate-950 truncate">{prod.name}</div>
                            <p className="text-[11.5px] text-slate-600 leading-relaxed">{m.reason}</p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                            <span className="text-[11px] text-slate-400 truncate">
                              作者：{prod.creatorName}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onInspectCreatorGroup({
                                  creatorName: prod.creatorName,
                                  creatorHandle: prod.creatorHandle,
                                  creatorTags: prod.creatorTags,
                                  expertId: prod.creatorExpertId,
                                  zoneId: prod.sourceZoneId,
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>作者社区</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (m.itemType === 'expert') {
                      const exp = expertMap.get(m.itemId);
                      if (!exp) return null;
                      return (
                        <div
                          key={`m-exp-${exp.id}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-emerald-700">
                                {MATCH_TYPE_LABELS.expert} ·{' '}
                                {PRINCIPAL_ROLE_META[exp.principalType].shortLabel}
                              </span>
                              <span className="font-mono tabular-nums text-slate-500">
                                交付 {exp.completedProjects} 单
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-950 truncate">
                              {exp.name} · {exp.title}
                            </div>
                            <p className="text-[11.5px] text-slate-600 leading-relaxed">{m.reason}</p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                            <span className="text-[11px] text-slate-400 truncate">
                              建议：{m.nextAction}
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenHumanDm(exp.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>1v1 私聊</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const ev = eventMap.get(m.itemId);
                    if (!ev) return null;
                    return (
                      <div
                        key={`m-ev-${ev.id}`}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-slate-800">
                              {MATCH_TYPE_LABELS.event} · {EVENT_FORMAT_LABELS[ev.format]}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-950 truncate">{ev.title}</div>
                          <p className="text-[11.5px] text-slate-600 leading-relaxed">{m.reason}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                          <span className="text-[11px] text-slate-400 truncate">
                            {ev.startTimeLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleRegisterEvent(ev.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>{ev.registeredByMe ? '已报名' : '立即报名'}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Active Market Category Content (统一服务市场 · 6 大平铺板块) */}
        <section className="pb-10 space-y-5">
          {/* 统一可扩展招募视图（项目 / 产品 / 社区 -> OPC / FDE / AIBuilder / Agents） */}
          {activeSection === 'recruit' && (
            <div className="space-y-3">
              {visibleRecruitOfferings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    {onlyWithSite ? '暂无匹配且已配置 Site 的招募' : '暂无匹配的招募'}
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => setSiteReviewModalOpen(true)}
                      className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      从站点选品上架（AI 审核） →
                    </button>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-slate-600 hover:text-slate-950 hover:underline cursor-pointer"
                      >
                        前往我的 Site 创作 →
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleRecruitOfferings.map((offering: RecruitOffering) => {
                    const sourceZone = offering.sourceZoneId
                      ? zoneMap.get(offering.sourceZoneId)
                      : undefined;
                    const requiresJoinFirst =
                      offering.visibility === 'public_preview_members_only' &&
                      !offering.isMine &&
                      Boolean(sourceZone) &&
                      !myMemberZoneIds.has(offering.sourceZoneId!);

                    const handleInspectPrimary = () => {
                      if (offering.source.type === 'project') {
                        setShowcaseTarget(buildShowcaseFromZoneProject(offering.source.entity));
                        return;
                      }
                      if (offering.source.type === 'product') {
                        setActiveProductId(offering.source.entity.id);
                        return;
                      }
                      const zone = offering.source.entity;
                      onInspectCreatorGroup({
                        creatorName: zone.principalName,
                        creatorRole: `${zone.name} · 主理人`,
                        zoneId: zone.id,
                        initialSiteFocus: offering.hasSite ? 'community' : undefined,
                      });
                    };

                    let primaryAction = null;
                    if (requiresJoinFirst && sourceZone) {
                      primaryAction = (
                        <button
                          type="button"
                          onClick={() => openCommunityAction(sourceZone, 'apply')}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>先加入「{sourceZone.name}」</span>
                        </button>
                      );
                    } else if (offering.source.type === 'project') {
                      const proj = offering.source.entity;
                      primaryAction =
                        offering.isMine && proj.linkedWorkspaceId ? (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenProjectChat
                                ? onOpenProjectChat(proj.linkedWorkspaceId!)
                                : onJumpToKanban(proj.linkedWorkspaceId)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-xs font-semibold text-blue-700 whitespace-nowrap cursor-pointer"
                          >
                            <span>进入项目群</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleInspectPrimary}
                              className="px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                            >
                              {offering.hasSite ? '查看 Site' : '详情'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openProjectAction(proj, 'consult')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>咨询</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openProjectAction(proj, 'apply')}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                            >
                              <span>申请承接</span>
                            </button>
                          </div>
                        );
                    } else if (offering.source.type === 'product') {
                      const prod = offering.source.entity;
                      primaryAction = (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleInspectPrimary}
                            className="px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                          >
                            详情
                          </button>
                          <button
                            type="button"
                            onClick={() => openProductAction(prod, 'consult')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>咨询</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openProductAction(prod, 'apply')}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              prod.appliedByMe
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                            }`}
                          >
                            <span>{prod.appliedByMe ? '已申请' : '申请合作'}</span>
                          </button>
                        </div>
                      );
                    } else {
                      const zone = offering.source.entity;
                      const isJoined = joinedZoneIds.includes(zone.id);
                      const myPendingApp = spaceApplications.find(
                        (a) =>
                          a.zoneId === zone.id &&
                          a.humanExpertId === 'human_me' &&
                          a.status === 'pending',
                      );
                      primaryAction = isJoined ? (
                        <button
                          type="button"
                          onClick={() => onEnterAiGroupChat?.(zone.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-xs font-semibold text-blue-700 whitespace-nowrap cursor-pointer"
                        >
                          <span>进入社区群</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      ) : myPendingApp ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50/70 text-[11.5px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>已申请 · 待审批</span>
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCommunityAction(zone, 'consult')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>咨询</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openCommunityAction(zone, 'apply', 'join')}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                          >
                            <span>申请加入</span>
                          </button>
                        </div>
                      );
                    }

                    return (
                      <RecruitOfferingCard
                        key={offering.id}
                        offering={offering}
                        onInspectPrimary={handleInspectPrimary}
                        onToggleLike={() =>
                          onInteractMarketPost('like', offering.interactionTarget)
                        }
                        onToggleBookmark={() =>
                          onInteractMarketPost('bookmark', offering.interactionTarget)
                        }
                        onSubmitComment={(content, rating) =>
                          onInteractMarketPost('comment', offering.interactionTarget, {
                            content,
                            rating,
                          })
                        }
                        onJumpToPost={onJumpToPost}
                        primaryAction={primaryAction}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 集市 · 具体类目（Agents / FDE 专家 / 社区空间） */}
          {isServicesView && (
            <div className="space-y-3">
              {visibleServiceOfferings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    {onlyWithSite
                      ? `暂无配置 Site 主页的匹配${sectionMeta.title}`
                      : `暂无匹配的${sectionMeta.title}，可先在 Site 创作后提交 AI 审核入市`}
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => setSiteReviewModalOpen(true)}
                      className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      从站点选品上架（AI 审核） →
                    </button>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-slate-600 hover:text-slate-950 hover:underline cursor-pointer"
                      >
                        前往我的 Site 创作 →
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleServiceOfferings.map(renderServiceCard)}
                </div>
              )}
            </div>
          )}

          {/* 集市 · 商品（现货购买 / 早鸟众筹 / 开源免费 + 优惠权益） */}
          {isShelfView && (
            <div className="space-y-6">
              {visibleCrowdfundOfferings.length === 0 && visibleOfferOfferings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    {crowdfundSourceFilter === 'offer'
                      ? '暂无匹配的优惠权益（每条优惠须绑定真实商品、项目或服务）'
                      : '暂无匹配的商品或优惠权益'}
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => setSiteReviewModalOpen(true)}
                      className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      从站点选品上架（AI 审核） →
                    </button>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-slate-600 hover:text-slate-950 hover:underline cursor-pointer"
                      >
                        前往我的 Site 创作 →
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {visibleCrowdfundOfferings.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {visibleCrowdfundOfferings.map(renderProductCard)}
                    </div>
                  )}

                  {visibleOfferOfferings.length > 0 && (
                    <div className="space-y-3">
                      {crowdfundSourceFilter === 'all' && (
                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                            <Tag className="w-3.5 h-3.5 text-slate-500" />
                            <span>商品关联优惠权益</span>
                            <span className="font-mono tabular-nums font-normal text-slate-400">
                              {visibleOfferOfferings.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setCrowdfundSourceFilter('offer');
                              onChangeSection('offer');
                            }}
                            className="text-xs font-medium text-slate-500 hover:text-slate-950 cursor-pointer"
                          >
                            按类型筛选优惠 →
                          </button>
                        </div>
                      )}
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        {visibleOfferOfferings.map(renderOfferCard)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* 集市 · 活动（成团活动 / 线上直播 / 线下交流 / 实战工作坊） */}
          {activeSection === 'event' && (
            <div className="space-y-3">
              {visibleEvents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无匹配的活动</p>
                  <div className="flex items-center justify-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => setSiteReviewModalOpen(true)}
                      className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      从站点选品上架（AI 审核） →
                    </button>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-slate-600 hover:text-slate-950 hover:underline cursor-pointer"
                      >
                        前往我的 Site 创作 →
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">{visibleEvents.map(renderEventCard)}</div>
              )}
            </div>
          )}

        </section>
      </div>

      {/* Modal 1 disabled: Market is a pure directory fed by Feed mounts & Indie Sites */}
      <ModalShell
        open={false}
        title="发布到市场 · AI 自动评审"
        subtitle="发布服务、招募、产品、活动或优惠，经 @市场准入审核官 评分（≥ 75 分自动上架，配置 Site 主页优先展示）。"
        onClose={resetFormAndClose}
        maxWidthClass="max-w-xl"
      >
          <form onSubmit={handleSubmitForAiReview} className="space-y-4">
            {/* 5-Tab Unified Market Publish Switcher */}
            <div className="border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'service', label: '服务' },
                    { id: 'project', label: '招募' },
                    { id: 'product', label: '产品' },
                    { id: 'event', label: '活动' },
                    { id: 'offer', label: '优惠' },
                  ] as { id: PublishModalTab; label: string }[]
                ).map((tab) => {
                  const active = publishTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setPublishTab(tab.id);
                        setSelectedSourcePostId(null);
                        setReviewResult(null);
                        setPublishedSuccess(false);
                      }}
                      className={`h-7 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unified Visibility Scope Picker for Opportunity listings */}
            {((publishTab === 'project' && recruitPubSource !== 'community') ||
              publishTab === 'product' ||
              publishTab === 'event' ||
              publishTab === 'offer') && (
              <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">可见范围与归属社区</span>
                  <span className="text-[11px] text-slate-400">
                    发布后支持一键转为全网公开
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'public', label: '全网公开', icon: Globe },
                      { id: 'community_only', label: '仅指定社区可见', icon: Lock },
                      {
                        id: 'public_preview_members_only',
                        label: '公开展示 · 仅成员参与',
                        icon: KeyRound,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = publishVisibility === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPublishVisibility(opt.id)}
                        className={`inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg border text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                {publishVisibility !== 'public' && (
                  <div className="space-y-1.5">
                    <select
                      value={publishTargetZoneId}
                      onChange={(e) => setPublishTargetZoneId(e.target.value)}
                      className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    >
                      {managedPrivateZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          归属社区：{z.name}（{z.memberCount} 人）
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500">
                      {publishVisibility === 'community_only'
                        ? '仅该社区成员可在「市场」与「空间 · 社区」看到（带私域锁标），对非成员完全隐藏，不推送公域交流动态。'
                        : '全网均可在「市场」预览，非成员点击申请/报名时将自动引导先申请入驻该社区。'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Unified Supply Boundary Notice vs Quick-Import from 交流动态 */}
            {publishTab === 'service' ? (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11.5px] text-slate-600 flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Agent、专家（FDE / OPC / AIBuilder）与社区空间服务统一在此上架至「市场 · 服务」，经 AI 评审官核验，不向交流动态推送供应广告。
                </span>
              </div>
            ) : quickImportPosts.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    <span>从「交流动态」快捷导入现成内容</span>
                  </span>
                  {selectedSourcePostId && (
                    <button
                      type="button"
                      onClick={() => setSelectedSourcePostId(null)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      取消关联
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pr-0.5">
                  {quickImportPosts.map((post) => {
                    const selected = selectedSourcePostId === post.id;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => handleApplyQuickImportPost(post)}
                        className={`text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                          selected
                            ? 'border-slate-900 bg-white ring-1 ring-slate-900/10'
                            : 'border-slate-200/80 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="text-[11.5px] font-semibold text-slate-900 truncate">
                          {post.title}
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate mt-0.5 font-mono tabular-nums">
                          {post.authorName} · 赞同 {post.likes} · 讨论 {post.comments.length}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Form Fields per Tab */}
            {publishTab === 'service' && (
              <UnifiedServicePublishForm
                providerType={svcProviderType}
                onChangeProviderType={(next) => {
                  setSvcProviderType(next);
                  setSvcTags(UNIFIED_SERVICE_TAG_PRESETS[next].slice(0, 3).join(', '));
                }}
                customCategoryLabel={svcCustomCategory}
                onChangeCustomCategoryLabel={setSvcCustomCategory}
                serviceTitle={svcTitle}
                onChangeServiceTitle={setSvcTitle}
                serviceSummary={svcSummary}
                onChangeServiceSummary={setSvcSummary}
                serviceTags={svcTags}
                onChangeServiceTags={setSvcTags}
                candidateAgents={candidateAgents}
                selectedAgentId={selectedAgentId}
                onSelectAgentId={(nextId) => {
                  setSelectedAgentId(nextId);
                  const found = candidateAgents.find((a) => a.id === nextId);
                  if (found && !svcTitle.trim()) {
                    setSvcTitle(`${found.name} · ${found.title}`);
                  }
                }}
                providerName={svcProviderName}
                onChangeProviderName={setSvcProviderName}
                expertRole={svcExpertRole}
                onChangeExpertRole={setSvcExpertRole}
                expertAvailability={svcExpertAvailability}
                onChangeExpertAvailability={setSvcExpertAvailability}
                managedPrivateZones={managedPrivateZones}
                commZoneId={commZoneId}
                onChangeCommZoneId={setCommZoneId}
                commPresence={commPresence}
                onChangeCommPresence={setCommPresence}
                commCity={commCity}
                onChangeCommCity={setCommCity}
                commHasOffice={commHasOffice}
                onChangeCommHasOffice={setCommHasOffice}
                commSupportsReg={commSupportsReg}
                onChangeCommSupportsReg={setCommSupportsReg}
                commResourceNote={commResourceNote}
                onChangeCommResourceNote={setCommResourceNote}
                commTargetRoles={commTargetRoles}
                onToggleCommTargetRole={(role) =>
                  setCommTargetRoles((prev) =>
                    prev.includes(role)
                      ? prev.length > 1
                        ? prev.filter((r) => r !== role)
                        : prev
                      : [...prev, role],
                  )
                }
              />
            )}

            {publishTab === 'project' && (
              <UnifiedRecruitPublishForm
                sourceType={recruitPubSource}
                onChangeSourceType={(next) => {
                  setRecruitPubSource(next);
                  setReviewResult(null);
                }}
                targetAudiences={recruitPubTargets}
                onToggleTargetAudience={(role) =>
                  setRecruitPubTargets((prev) =>
                    prev.includes(role)
                      ? prev.length > 1
                        ? prev.filter((r) => r !== role)
                        : prev
                      : [...prev, role],
                  )
                }
                projServiceMode={projServiceMode}
                onChangeProjServiceMode={setProjServiceMode}
                projTitle={projTitle}
                onChangeProjTitle={setProjTitle}
                projSummary={projSummary}
                onChangeProjSummary={setProjSummary}
                projBudget={projBudget}
                onChangeProjBudget={setProjBudget}
                projDays={projDays}
                onChangeProjDays={setProjDays}
                projRoles={projRoles}
                onChangeProjRoles={setProjRoles}
                prodName={prodName}
                onChangeProdName={setProdName}
                prodCategory={prodCategory}
                onChangeProdCategory={setProdCategory}
                prodTagline={prodTagline}
                onChangeProdTagline={setProdTagline}
                prodSummary={prodSummary}
                onChangeProdSummary={setProdSummary}
                prodRecruitModes={prodRecruitModes}
                onToggleProdRecruitMode={(mode) =>
                  setProdRecruitModes((prev) =>
                    prev.includes(mode)
                      ? prev.length > 1
                        ? prev.filter((m) => m !== mode)
                        : prev
                      : [...prev, mode],
                  )
                }
                prodRecruitReward={prodRecruitReward}
                onChangeProdRecruitReward={setProdRecruitReward}
                prodRecruitSlots={prodRecruitSlots}
                onChangeProdRecruitSlots={setProdRecruitSlots}
                managedPrivateZones={managedPrivateZones}
                commZoneId={commZoneId}
                onChangeCommZoneId={setCommZoneId}
                commPresence={commPresence}
                onChangeCommPresence={setCommPresence}
                commCity={commCity}
                onChangeCommCity={setCommCity}
                commSlots={recruitCommSlots}
                onChangeCommSlots={setRecruitCommSlots}
                commPitch={recruitCommPitch}
                onChangeCommPitch={setRecruitCommPitch}
              />
            )}

            {publishTab === 'product' && (
              <UnifiedCrowdfundPublishForm
                sourceType={crowdfundPubSource}
                onChangeSourceType={(next) => {
                  setCrowdfundPubSource(next);
                  setReviewResult(null);
                }}
                prodName={prodName}
                onChangeProdName={setProdName}
                prodCategory={prodCategory}
                onChangeProdCategory={setProdCategory}
                prodTagline={prodTagline}
                onChangeProdTagline={setProdTagline}
                prodSummary={prodSummary}
                onChangeProdSummary={setProdSummary}
                prodUrl={prodUrl}
                onChangeProdUrl={setProdUrl}
                prodPricing={prodPricing}
                onChangeProdPricing={setProdPricing}
                prodPriceLabel={prodPriceLabel}
                onChangeProdPriceLabel={setProdPriceLabel}
                prodRecruitReward={prodRecruitReward}
                onChangeProdRecruitReward={setProdRecruitReward}
                prodRecruitSlots={prodRecruitSlots}
                onChangeProdRecruitSlots={setProdRecruitSlots}
              />
            )}

            {publishTab === 'event' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      活动标题 *
                    </label>
                    <input
                      type="text"
                      required
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      placeholder="例：OPC 一人公司自动化交付实战工作坊"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      活动形式
                    </label>
                    <select
                      value={evFormat}
                      onChange={(e) => setEvFormat(e.target.value as CommunityEventFormat)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                    >
                      <option value="online_live">线上直播</option>
                      <option value="offline_meetup">线下交流</option>
                      <option value="workshop_training">实战工作坊</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      活动时间 *
                    </label>
                    <input
                      type="text"
                      required
                      value={evStartTime}
                      onChange={(e) => setEvStartTime(e.target.value)}
                      placeholder="例：本周六 20:00 - 21:30"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      地点 / 线上入口 *
                    </label>
                    <input
                      type="text"
                      required
                      value={evLocation}
                      onChange={(e) => setEvLocation(e.target.value)}
                      placeholder="例：上海徐汇模速空间 / 腾讯会议"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      报名费（CNY，0免费）
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={evPriceCny}
                      onChange={(e) => setEvPriceCny(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      名额上限
                    </label>
                    <input
                      type="number"
                      min={5}
                      value={evCapacity}
                      onChange={(e) => setEvCapacity(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      成团门槛（0=直接举办）
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cfEvThreshold}
                      onChange={(e) => setCfEvThreshold(e.target.value)}
                      placeholder="例：15（满15人生效）"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    活动说明 *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={evSummary}
                    onChange={(e) => setEvSummary(e.target.value)}
                    placeholder="说明面向人群、将拆解哪些真实案例及参与者能带走什么"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    主要议程（每行一条或分号分隔）
                  </label>
                  <textarea
                    rows={2}
                    value={evAgenda}
                    onChange={(e) => setEvAgenda(e.target.value)}
                    placeholder="20:00 架构拆解；20:40 现场 Demo 演示；21:10 自由 Q&A"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {publishTab === 'offer' && (
              <UnifiedOfferPublishForm
                backingType={offerPubBackingType}
                onChangeBackingType={setOfferPubBackingType}
                backingEntityId={offerPubBackingId}
                onChangeBackingEntityId={setOfferPubBackingId}
                candidatesByType={offerBackingCandidatesByType}
                offerKind={offerPubKind}
                onChangeOfferKind={setOfferPubKind}
                title={offerPubTitle}
                onChangeTitle={setOfferPubTitle}
                benefitValue={offerPubBenefitValue}
                onChangeBenefitValue={setOfferPubBenefitValue}
                conditionLabel={offerPubCondition}
                onChangeConditionLabel={setOfferPubCondition}
                totalQuota={offerPubQuota}
                onChangeTotalQuota={setOfferPubQuota}
                expiresAtLabel={offerPubExpires}
                onChangeExpiresAtLabel={setOfferPubExpires}
                couponCode={offerPubCode}
                onChangeCouponCode={setOfferPubCode}
                summary={offerPubSummary}
                onChangeSummary={setOfferPubSummary}
              />
            )}


            {/* Live AI Agent Gatekeeper Verdict Report */}
            {reviewResult && (
              <div
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  reviewResult.approved
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-rose-200 bg-rose-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    {reviewResult.approved ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-950">
                        {reviewResult.agentName} ·{' '}
                        {reviewResult.approved ? '已通过并自动上架' : '暂未达到上架标准'}
                      </div>
                      <p className="text-[11.5px] text-slate-700 leading-relaxed mt-0.5">
                        {reviewResult.verdict}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                      reviewResult.approved ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {reviewResult.score} / 100
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {reviewResult.checks.map((c) => (
                    <div
                      key={c.criterion}
                      className="rounded-lg bg-white/85 border border-slate-200/80 px-2.5 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-800">{c.criterion}</span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            c.passed ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {c.score}/25
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">{c.note}</p>
                    </div>
                  ))}
                </div>

                {!reviewResult.approved && reviewResult.suggestions.length > 0 && (
                  <div className="pt-1 border-t border-rose-200/70 space-y-1">
                    <div className="text-[11px] font-semibold text-rose-800">整改建议：</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-rose-700">
                      {reviewResult.suggestions.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {publishedSuccess ? (
                <button
                  type="button"
                  onClick={resetFormAndClose}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                >
                  <span>完成并查看上架内容</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={resetFormAndClose}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={reviewing}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                  >
                    {reviewing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>AI 评审官审核中...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{reviewResult ? '修改后重新提交 AI 评审' : '提交 AI 评审并自动上架'}</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </form>
      </ModalShell>

      {/* Modal 2: Transparent AI Gatekeeper Rubric & Live Audit Log */}
      <ModalShell
        open={rubricOpen}
        title={`市场（${sectionMeta.title}）AI 准入评审标准`}
        subtitle="由 @市场准入评审官 客观核验信息完整度、可执行性与真实实绩（≥ 75 分自动上架，已配置 Site 主页优先展示）。"
        onClose={() => setRubricOpen(false)}
        maxWidthClass="max-w-xl"
      >
          <div className="space-y-5">
            {/* Active Side Matching Focus */}
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-950 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>当前模块「{sectionMeta.title}」· AI 评审核验重点</span>
              </div>
              <p className="text-[11.5px] text-emerald-800 leading-relaxed">
                {activeSection === 'recruit'
                  ? '重点核验项目目标、交付周期、预算参考与联创分销权益是否真实可执行；人/Agent 申请先由 @Nexa 初筛后再推送至项目主理人。'
                  : activeSection === 'bazaar' || activeSection === 'services'
                    ? '统一覆盖集市内的 Agents、FDE 专家、商品（现货 / 早鸟众筹 / 开源 / 优惠权益）、社区空间与活动，核验报价真实性、履约能力与权益绑定。'
                    : activeSection === 'communities'
                      ? '重点核验社区空间的办公工位、居住空间、按周/月报价、算力配套与入驻规则；已配置 Site 主页的社区优先排序。'
                      : isShelfView
                        ? '重点核验虚拟与实物商品的可用性、交付形态、定价与众筹回报节点，并强制核验所有优惠券均绑定真实已上架标的。'
                        : activeSection === 'event'
                          ? '重点核验活动时间、地点、议程深度与主办方背景；支持成团生效活动（达到人数门槛自动生效）。'
                          : activeSection === 'agents'
                            ? '重点核验 Agent 的能力方向、运行底座、按周/月雇佣报价与历史验收单数，确保任务输入输出清晰可验收。'
                            : '重点核验 FDE 专家（FDE / AIBuilder / OPC）的交付方向、按周/月报价、实战履历与当前可承接档期。'}
              </p>
            </div>

            {/* 4-Dimension Rubric */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">四维准入评分标准</span>
                <span className="font-mono tabular-nums text-[11px] text-emerald-700 font-semibold">
                  总分 ≥ 75 分自动上架
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {RUBRIC_DIMENSIONS.map((dim) => (
                  <div
                    key={dim.name}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">{dim.name}</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500">
                        {dim.maxScore} 分
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{dim.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Audit Log */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <ClipboardList className="w-3.5 h-3.5 text-slate-500" />
                <span>近期 AI 自动评审记录</span>
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {log.approved ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        )}
                        <span className="text-[11px] text-slate-500 shrink-0">
                          [{LISTING_TYPE_LABELS[log.listingType]}]
                        </span>
                        <span className="font-semibold text-slate-900 truncate">{log.title}</span>
                      </div>
                      <span
                        className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                          log.approved ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {log.score} 分 · {log.approved ? '通过' : '拦截'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500 pl-5">
                      <span className="leading-relaxed">{log.verdict}</span>
                      <span className="shrink-0 text-slate-400">{log.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
      </ModalShell>

      {/* Modal 3: Consult Initiator OR Apply via AI Matching Assistant */}
      <ModalShell
        open={Boolean(projectActionModal && activeModalProject)}
        title={
          activeModalProject
            ? projectActionModal?.mode === 'apply'
              ? `AI 撮合申请评估 · ${activeModalProject.title}`
              : `咨询发起人 · ${activeModalProject.title}`
            : '项目咨询与 AI 撮合申请'
        }
        subtitle={
          projectActionModal?.mode === 'apply'
            ? '申请将先由 @Nexa AI 撮合助理完成能力、预算与交付风险评估；通过初筛后推送至发起人项目群候选队列，确认录用后才会拉入项目群。'
            : '咨询仅面向发起人私信或公域问答，不直接进入项目私域群。'
        }
        onClose={() => {
          setProjectActionModal(null);
          setProjectActionDone(false);
          setEvaluatingApplication(false);
          setApplicationAiResult(null);
        }}
        maxWidthClass="max-w-lg"
      >
        {activeModalProject && projectActionModal && (
          <form onSubmit={handleSubmitProjectAction} className="space-y-4">
            {/* Project Brief */}
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{activeModalProject.publisher}</span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {formatUsd(activeModalProject.budgetUsd)} · {activeModalProject.durationDays} 天
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">{activeModalProject.summary}</p>
            </div>

            {/* Mode Tabs: Apply via AI Assistant vs Consult Initiator */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setProjectActionModal({ projectId: activeModalProject.id, mode: 'apply' });
                  setProjectActionDone(false);
                  setApplicationAiResult(null);
                }}
                className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 ${
                  projectActionModal.mode === 'apply'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>向 AI 助理申请撮合</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProjectActionModal({ projectId: activeModalProject.id, mode: 'consult' });
                  setProjectActionDone(false);
                  setApplicationAiResult(null);
                }}
                className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 ${
                  projectActionModal.mode === 'consult'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>咨询发起人</span>
              </button>
            </div>

            {evaluatingApplication ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 flex flex-col items-center justify-center gap-2 text-center">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <div className="text-xs font-bold text-slate-900">
                  @Nexa AI 撮合助理正在评估匹配度...
                </div>
                <p className="text-[11px] text-slate-600">
                  正在核验所需角色匹配度、报价预算区间、交付周期及验收里程碑完整度
                </p>
              </div>
            ) : projectActionDone && projectActionModal.mode === 'apply' && applicationAiResult ? (
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  applicationAiResult.verdict === 'filtered'
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-emerald-200 bg-emerald-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    {applicationAiResult.verdict === 'filtered' ? (
                      <XCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <div className="text-xs space-y-0.5 min-w-0">
                      <div className="font-bold text-slate-950">
                        {applicationAiResult.verdictLabel}
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {applicationAiResult.summary}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums text-lg font-bold leading-none ${
                        applicationAiResult.verdict === 'filtered'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {applicationAiResult.matchScore}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">AI 匹配分</div>
                  </div>
                </div>

                {applicationAiResult.strengths.length > 0 && (
                  <div className="space-y-1 text-[11px] text-slate-700">
                    <div className="font-semibold text-emerald-800">匹配亮点</div>
                    {applicationAiResult.strengths.map((s, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-600">•</span>
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                )}

                {applicationAiResult.risks.length > 0 && (
                  <div className="space-y-1 text-[11px] text-amber-900">
                    <div className="font-semibold text-amber-800">风险 / 优化建议</div>
                    {applicationAiResult.risks.map((r, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="text-amber-600">!</span>
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                  {applicationAiResult.verdict === 'filtered'
                    ? '当前未推送至发起人主候选队列（发起人仍可展开全部记录查看）。建议优化报价或补充验收里程碑后重新评估。'
                    : '候选对比卡已由 @Nexa 推送至发起人项目群候选队列。对方确认录用后，系统将自动拉你或指定 Agent 入群开启实施。'}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {applicationAiResult.verdict === 'filtered' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProjectActionDone(false);
                        setApplicationAiResult(null);
                      }}
                      className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      修改方案重新评估
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProjectActionModal(null);
                      setProjectActionDone(false);
                      setApplicationAiResult(null);
                    }}
                    className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            ) : projectActionDone && projectActionModal.mode === 'consult' ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 space-y-0.5">
                    <div className="font-bold text-slate-950">
                      咨询已发送至发起人（公开问答区）
                    </div>
                    <p>
                      咨询内容已沉淀至该项目对应「交流动态」讨论区，未进入私域项目群。如需深入沟通，可直接私信发起人或转入 AI 撮合申请。
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {activeModalPublisherExpert && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHumanDm(activeModalPublisherExpert.id);
                        setProjectActionModal(null);
                        setProjectActionDone(false);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>私信发起人（{activeModalPublisherExpert.name}）</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProjectActionModal(null);
                      setProjectActionDone(false);
                    }}
                    className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            ) : projectActionModal.mode === 'apply' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    申请承接方式
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setApplyKind('agent_service')}
                      className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        applyKind === 'agent_service'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      派驻我的 Agent 服务
                    </button>
                    <button
                      type="button"
                      onClick={() => setApplyKind('fde_outsourcing')}
                      className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        applyKind === 'fde_outsourcing'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      FDE / 团队外包承接
                    </button>
                  </div>
                </div>

                {applyKind === 'agent_service' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      选择拟派驻的 Agent
                    </label>
                    <select
                      value={applyAgentId}
                      onChange={(e) => setApplyAgentId(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                    >
                      {(privateAgents.length > 0 ? privateAgents : agents).map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.handle} · {ag.name}（{ag.runtimeAgent} · 已验收 {ag.performance.completedProjects} 单）
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      报价参考（USD）
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={applyQuoteUsd}
                      onChange={(e) => setApplyQuoteUsd(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      预计交付周期（天）
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={applyDeliveryDays}
                      onChange={(e) => setApplyDeliveryDays(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    方案与可验收能力说明 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={applyNote}
                    onChange={(e) => setApplyNote(e.target.value)}
                    placeholder="说明你或你的 Agent 曾交付的同类案例、执行边界与里程碑验收计划（AI 撮合助理将据此打分）"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setProjectActionModal(null)}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>提交给 AI 助理评估撮合</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeModalPublisherExpert && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        直接 1v1 私信发起人：{activeModalPublisherExpert.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        沟通技术栈与需求细节，不进入项目群
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHumanDm(activeModalPublisherExpert.id);
                        setProjectActionModal(null);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>立即私信</span>
                    </button>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    或在公域讨论区留言提问 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={consultNote}
                    onChange={(e) => setConsultNote(e.target.value)}
                    placeholder="询问项目技术栈、现有代码仓库情况、里程碑结算方式或 Agent 权限边界"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setProjectActionModal(null)}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送公开咨询</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </ModalShell>

      {/* Modal 4: Book Office/Living Space Service OR Enter Community Group / Follow */}
      <ModalShell
        open={Boolean(communityActionModal && activeModalCommunity)}
        title={
          activeModalCommunity
            ? communityActionModal?.mode === 'apply'
              ? `预约社区空间 · ${activeModalCommunity.resourceProfile?.spaceServiceTitle || activeModalCommunity.name}`
              : `了解空间与社区 · ${activeModalCommunity.name}`
            : '预约社区空间'
        }
        subtitle={
          communityActionModal?.mode === 'apply'
            ? '选择需要的工位或居住周期并提交预约，同时可随时进入社区群了解实景与空位情况。'
            : '推荐直接进入社区群与在驻成员实时交流，或关注社区动态获取最新空位与活动通知。'
        }
        onClose={() => {
          setCommunityActionModal(null);
          setCommActionDone(false);
          setEvaluatingCommApp(false);
          setCommAiResult(null);
        }}
        maxWidthClass="max-w-lg"
      >
        {activeModalCommunity && communityActionModal && (
          <form onSubmit={handleSubmitCommunityAction} className="space-y-4">
            {/* Space Provider Brief (Community as provider; principal de-emphasized) */}
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  提供方：{activeModalCommunity.name}
                </span>
                <span className="text-[11px] font-medium text-slate-600">
                  {activeModalCommunity.resourceProfile?.city || activeModalCommunity.regionCulture}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                {[
                  activeModalCommunity.resourceProfile?.officeNote,
                  activeModalCommunity.resourceProfile?.livingSpaceNote,
                ]
                  .filter(Boolean)
                  .join('；') || activeModalCommunity.tagline}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                <span>
                  {PRESENCE_MODE_LABELS[activeModalCommunity.presenceMode || 'online']} ·{' '}
                  {activeModalCommunity.memberCount} 位社区成员
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {onToggleFollowEntity && (
                    <button
                      type="button"
                      onClick={() => onToggleFollowEntity(`zone:${activeModalCommunity.id}`)}
                      className={`inline-flex items-center gap-1 font-semibold cursor-pointer hover:underline ${
                        followedEntityKeys.includes(`zone:${activeModalCommunity.id}`)
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {followedEntityKeys.includes(`zone:${activeModalCommunity.id}`) ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>已关注社区</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3 h-3" />
                          <span>关注社区</span>
                        </>
                      )}
                    </button>
                  )}
                  {onEnterAiGroupChat && (
                    <button
                      type="button"
                      onClick={() => {
                        onEnterAiGroupChat(activeModalCommunity.id);
                        setCommunityActionModal(null);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      <Users className="w-3 h-3" />
                      <span>进入社区群</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCommunityActionModal({ zoneId: activeModalCommunity.id, mode: 'apply' });
                  setCommActionDone(false);
                  setCommAiResult(null);
                }}
                className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 ${
                  communityActionModal.mode === 'apply'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>预约社区空间</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCommunityActionModal({ zoneId: activeModalCommunity.id, mode: 'consult' });
                  setCommActionDone(false);
                  setCommAiResult(null);
                }}
                className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 ${
                  communityActionModal.mode === 'consult'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>进群了解 / 公开留言</span>
              </button>
            </div>

            {evaluatingCommApp ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 flex flex-col items-center justify-center gap-2 text-center">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <div className="text-xs font-bold text-slate-900">
                  @Nexa AI 助理正在评估社区入驻匹配度...
                </div>
                <p className="text-[11px] text-slate-600">
                  正在核验你的角色定位、业务赛道重合度、办公/算力资源诉求及代表作线索
                </p>
              </div>
            ) : commActionDone && communityActionModal.mode === 'apply' && commAiResult ? (
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  commAiResult.verdict === 'filtered'
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-emerald-200 bg-emerald-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    {commAiResult.verdict === 'filtered' ? (
                      <XCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <div className="text-xs space-y-0.5 min-w-0">
                      <div className="font-bold text-slate-950">{commAiResult.verdictLabel}</div>
                      <p className="text-slate-700 leading-relaxed">{commAiResult.summary}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono tabular-nums text-lg font-bold leading-none ${
                        commAiResult.verdict === 'filtered'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {commAiResult.matchScore}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">AI 匹配分</div>
                  </div>
                </div>

                {commAiResult.strengths.length > 0 && (
                  <div className="space-y-1 text-[11px] text-slate-700">
                    <div className="font-semibold text-emerald-800">匹配亮点</div>
                    {commAiResult.strengths.map((s, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-600">•</span>
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                )}

                {commAiResult.risks.length > 0 && (
                  <div className="space-y-1 text-[11px] text-amber-900">
                    <div className="font-semibold text-amber-800">待确认 / 提示</div>
                    {commAiResult.risks.map((r, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="text-amber-600">!</span>
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCommunityActionModal(null);
                      setCommActionDone(false);
                      setCommAiResult(null);
                    }}
                    className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            ) : commActionDone && communityActionModal.mode === 'consult' ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 space-y-0.5">
                    <div className="font-bold text-slate-950">留言已发送至社区公开讨论区</div>
                    <p>
                      提问已同步到对应「交流动态」供社区成员回复，也可以直接进入社区群实时了解。
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {onEnterAiGroupChat && (
                    <button
                      type="button"
                      onClick={() => {
                        onEnterAiGroupChat(activeModalCommunity.id);
                        setCommunityActionModal(null);
                        setCommActionDone(false);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>进入社区群</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCommunityActionModal(null);
                      setCommActionDone(false);
                    }}
                    className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            ) : communityActionModal.mode === 'apply' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    申请的具体服务类目（可多选） *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {resolveCommunityServiceCategories(activeModalCommunity).map((cat) => {
                      const selected = commServiceNeeds.includes(cat);
                      const rp = activeModalCommunity.resourceProfile;
                      const label =
                        cat === 'office'
                          ? `办公工位${rp?.workstationMonthlyPrice ? `（${rp.workstationMonthlyPrice} · ${rp.workstationWeeklyPrice || '可周租'}）` : ''}`
                          : cat === 'living'
                            ? `居住空间${rp?.livingMonthlyPrice ? `（${rp.livingMonthlyPrice} · ${rp.livingWeeklyPrice || '可周租'}）` : ''}`
                            : COMMUNITY_SERVICE_LABELS[cat];
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setCommServiceNeeds((prev) => {
                              const next = prev.includes(cat)
                                ? prev.length > 1
                                  ? prev.filter((item) => item !== cat)
                                  : prev
                                : [...prev, cat];
                              setCommNeedsOffice(next.includes('office') || next.includes('living'));
                              return next;
                            });
                          }}
                          className={`h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            selected
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    我的协作角色 *
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {COMMUNITY_RECRUIT_ROLES.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setCommApplyRole(role)}
                        className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          commApplyRole === role
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    附带可协作的私有 Agent（可选）
                  </label>
                  <select
                    value={commApplyAgentId}
                    onChange={(e) => setCommApplyAgentId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                  >
                    <option value="">不附带（仅以个人 / 团队身份申请）</option>
                    {(privateAgents.length > 0 ? privateAgents : agents).map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.handle} · {ag.name}（信誉 {ag.performance.reputationScore}）
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    个人方向、代表作与服务诉求说明 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={commApplyNote}
                    onChange={(e) => setCommApplyNote(e.target.value)}
                    placeholder="说明预计入驻周期（按周/按月）、所需工位或居住人数，以及团队协作背景"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setCommunityActionModal(null)}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>提交空间预约</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      进入社区群实时了解：{activeModalCommunity.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      直接与在驻成员交流工位空余、居住环境、周边交通与近期活动
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onEnterAiGroupChat?.(activeModalCommunity.id);
                      setCommunityActionModal(null);
                    }}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>进入社区群</span>
                  </button>
                </div>
                {onToggleFollowEntity && (
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800">关注社区动态与空位更新</div>
                      <div className="text-[11px] text-slate-500">
                        关注后可在「交流动态 · 关注」第一时间查看工位释放与线下活动
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFollowEntity(`zone:${activeModalCommunity.id}`)}
                      className={`inline-flex items-center gap-1 h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                        followedEntityKeys.includes(`zone:${activeModalCommunity.id}`)
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {followedEntityKeys.includes(`zone:${activeModalCommunity.id}`) ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>已关注</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3.5 h-3.5" />
                          <span>关注社区</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    或在社区公开讨论区留言咨询 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={commConsultNote}
                    onChange={(e) => setCommConsultNote(e.target.value)}
                    placeholder="询问线下工位空余、居住空间按周/月入住条件、工商注册或周边配套"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setCommunityActionModal(null)}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送公开留言</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </ModalShell>

      {/* Modal 4: Product Cooperation Application / Creator Consultation */}
      <ModalShell
        open={Boolean(productActionModal && activeModalProduct)}
        title={
          activeModalProduct
            ? productActionModal?.mode === 'consult'
              ? `咨询主理人 · ${activeModalProduct.name}`
              : `申请产品合作 · ${activeModalProduct.name}`
            : ''
        }
        subtitle={
          activeModalProduct
            ? `${activeModalProduct.creatorName} · ${PRODUCT_CATEGORY_LABELS[activeModalProduct.category]}${activeModalProduct.recruitReward ? ` · ${activeModalProduct.recruitReward}` : ''}`
            : ''
        }
        onClose={() => setProductActionModal(null)}
        maxWidthClass="max-w-lg"
      >
        {activeModalProduct && productActionModal && (
          <form onSubmit={handleSubmitProductAction} className="space-y-4">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1.5 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => {
                  setProductActionModal({ productId: activeModalProduct.id, mode: 'apply' });
                  setProdActionDone(false);
                }}
                className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  productActionModal.mode === 'apply'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                申请合作 / 参与
              </button>
              <button
                type="button"
                onClick={() => {
                  setProductActionModal({ productId: activeModalProduct.id, mode: 'consult' });
                  setProdActionDone(false);
                }}
                className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  productActionModal.mode === 'consult'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                咨询主理人
              </button>
            </div>

            {prodActionDone ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {productActionModal.mode === 'apply'
                      ? `已提交「${PRODUCT_RECRUIT_MODE_LABELS[prodApplyMode]}」合作申请`
                      : '已向产品主理人发送公开咨询'}
                  </span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  主理人 {activeModalProduct.creatorName} 收到后将通过私信或交流区与你推进合作细节。
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {activeProductCreatorExpert && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHumanDm(activeProductCreatorExpert.id);
                        setProductActionModal(null);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-800 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>进一步 1v1 私聊</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setProductActionModal(null)}
                    className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            ) : productActionModal.mode === 'apply' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    选择参与 / 合作方式 *
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(activeModalProduct.recruitModes && activeModalProduct.recruitModes.length > 0
                      ? activeModalProduct.recruitModes
                      : PRODUCT_RECRUIT_MODES
                    ).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setProdApplyMode(mode)}
                        className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          prodApplyMode === mode
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRODUCT_RECRUIT_MODE_LABELS[mode]}
                      </button>
                    ))}
                  </div>
                </div>
                {activeModalProduct.recruitReward && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11.5px] text-slate-700">
                    <span className="font-semibold text-slate-900">合作权益：</span>
                    {activeModalProduct.recruitReward}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    你的优势、渠道资源或参与方案 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={prodApplyNote}
                    onChange={(e) => setProdApplyNote(e.target.value)}
                    placeholder="简述你的研发能力、分销渠道、内测场景或支持意向，方便主理人快速确认合作"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setProductActionModal(null)}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>提交合作申请</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeProductCreatorExpert && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        直接 1v1 私聊主理人 {activeProductCreatorExpert.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        沟通分销返佣比例、共创分工、众筹权益或私有化部署
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHumanDm(activeProductCreatorExpert.id);
                        setProductActionModal(null);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>立即私信</span>
                    </button>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    或在产品合作帖下公开提问 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={prodConsultNote}
                    onChange={(e) => setProdConsultNote(e.target.value)}
                    placeholder="询问产品当前进度、分销结算周期、共创代码仓库或体验账号"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setProductActionModal(null)}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送公开咨询</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </ModalShell>

      <ProjectShowcaseModal
        target={showcaseTarget}
        zones={zones}
        siteConfig={
          showcaseTarget
            ? entitySites?.[buildEntitySiteKey('project', showcaseTarget.id)]
            : undefined
        }
        onSaveSiteConfig={onSaveEntitySite}
        onClose={() => setShowcaseTarget(null)}
        onJumpToMarketSection={(sec) => {
          setShowcaseTarget(null);
          onChangeSection(sec);
        }}
        onOpenProjectChat={onOpenProjectChat}
        onJumpToKanban={onJumpToKanban}
        onInspectCommunity={(zoneId) => {
          const z = zoneMap.get(zoneId);
          setShowcaseTarget(null);
          if (z) {
            onInspectCreatorGroup({
              creatorName: z.principalName,
              creatorRole: `${z.name} · 主理人`,
              zoneId: z.id,
            });
          }
        }}
      />

      <ProductAssetModal
        product={activeProduct}
        zones={zones}
        offers={offers}
        workspaces={workspaces}
        zoneProjects={projects}
        onClose={() => setActiveProductId(null)}
        onToggleUpvote={onToggleUpvoteProduct}
        onClaimOffer={onClaimOffer}
        onInspectCommunity={(zoneId) => {
          const z = zoneMap.get(zoneId);
          setActiveProductId(null);
          if (z) {
            onInspectCreatorGroup({
              creatorName: z.principalName,
              creatorRole: `${z.name} · 主理人`,
              zoneId: z.id,
            });
          }
        }}
        onInspectCreator={(prod) => {
          setActiveProductId(null);
          onInspectCreatorGroup({
            creatorName: prod.creatorName,
            creatorRole: `${prod.creatorHandle} · 产品维护者`,
            zoneId: prod.sourceZoneId,
          });
        }}
        onDeriveProject={onDeriveProjectFromProduct}
        onOpenProjectChat={onOpenProjectChat}
        onJumpToKanban={onJumpToKanban}
        onJumpToMarketSection={(sec) => {
          setActiveProductId(null);
          onChangeSection(sec);
        }}
      />

      <AgentSitePreviewModal
        agent={previewAgentSite}
        siteConfig={
          previewAgentSite
            ? entitySites?.[buildEntitySiteKey('agent', previewAgentSite.id)]
            : undefined
        }
        onSaveSiteConfig={onSaveEntitySite}
        onClose={() => setPreviewAgentSite(null)}
        onStartNegotiation={(agentId) => {
          setPreviewAgentSite(null);
          onStartNegotiation(agentId);
        }}
      />

      <SiteToMarketReviewModal
        open={siteReviewModalOpen}
        initialSection={activeSection}
        products={products}
        humanExperts={humanExperts}
        privateAgents={privateAgents}
        offers={offers}
        events={events}
        projects={projects}
        onClose={() => setSiteReviewModalOpen(false)}
        onApproveToMarket={(kind, entityId, reviewNote) => {
          onApproveAssetToMarket?.(kind, entityId, reviewNote);
          if (onAppendAuditLog) {
            const listingType: MarketListingReviewType =
              kind === 'product'
                ? 'product'
                : kind === 'service_agent'
                  ? 'agent'
                  : kind === 'service_expert'
                    ? 'expert'
                    : kind === 'offer'
                      ? 'offer'
                      : kind === 'event'
                        ? 'event'
                        : 'project';
            onAppendAuditLog({
              id: `audit_${Date.now()}`,
              listingType,
              title: entityId,
              approved: true,
              score: 90,
              verdict: reviewNote || '站点资产 AI 准入审核通过，已公开上架至服务市场',
              timestamp: '刚刚',
            });
          }
        }}
        onOpenMySite={() => {
          setSiteReviewModalOpen(false);
          onOpenMySite?.();
        }}
        onSwitchMarketSection={(sec) => {
          onChangeSection(sec);
        }}
      />
    </div>
  );
}
