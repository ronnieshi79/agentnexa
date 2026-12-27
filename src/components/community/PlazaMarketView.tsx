import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowBigUp,
  ArrowDownWideNarrow,
  ArrowUpRight,
  Bot,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Cpu,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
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
  ExpertAgent,
  HumanExpert,
  PrincipalRoleType,
  ProductRecruitMode,
  ProjectApplicationAiAssessment,
  ProjectApplicationKind,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  ServiceMarketSection,
  ServiceMode,
  SpaceJoinApplication,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  computeUserRatingSummary,
  evaluateAgentService,
  evaluateCommunityJoinApplication,
  evaluateCommunityService,
  evaluateEventService,
  evaluateExpertService,
  evaluateProductService,
  evaluateProjectApplication,
  evaluateProjectService,
  getSeedUserReviews,
} from '../../utils/marketEvaluation';
import { PRINCIPAL_ROLE_META } from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';
import type { CreatorPreviewTarget } from './CreatorGroupPreviewModal';
import {
  MarketCardByline,
  MarketCardSocialFooter,
  StarRatingRow,
  type PublisherMeta,
} from './MarketCardFooter';

export interface MarketPostInteractionTarget {
  kind: 'project' | 'agent' | 'product' | 'expert' | 'event' | 'community';
  entityId: string;
  title: string;
  summary: string;
}

interface PlazaMarketViewProps {
  activeSection: ServiceMarketSection;
  onChangeSection: (section: ServiceMarketSection) => void;
  communityPosts: CommunityPost[];
  products: CommunityProduct[];
  agents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  projects: ZoneProjectOpportunity[];
  events: CommunityEvent[];
  zones?: CommunityZone[];
  joinedZoneIds?: string[];
  spaceApplications?: SpaceJoinApplication[];
  onToggleUpvoteProduct: (productId: string) => void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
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
  project: '项目',
  agent: 'Agent',
  product: '产品',
  expert: 'FDE',
  event: '活动',
};

const LISTING_TYPE_LABELS: Record<MarketListingReviewType, string> = {
  project: '项目招募',
  agent: '专业 Agent',
  expert: '个人服务（AIBuilder / OPC / FDE）',
  product: '产品合作招募',
  event: '活动招募',
  community: '社区入驻招募',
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

function getProjectIntentMeta(pref: 'any' | ServiceMode): {
  label: string;
  applyBtnLabel: string;
  accentCls: string;
} {
  if (pref === 'pure-agent') {
    return {
      label: 'Agent 招募',
      applyBtnLabel: '向 AI 助理申请派驻',
      accentCls: 'text-indigo-700',
    };
  }
  if (pref === 'human-agent') {
    return {
      label: '项目外包',
      applyBtnLabel: '向 AI 助理申请承接',
      accentCls: 'text-emerald-700',
    };
  }
  return {
    label: '项目外包 / Agent 招募',
    applyBtnLabel: '向 AI 助理申请撮合',
    accentCls: 'text-blue-700',
  };
}

type MarketSortMode = 'ai_score' | 'user_rating' | 'engagement' | 'latest';

const MARKET_SORT_OPTIONS: { id: MarketSortMode; label: string; hint: string }[] = [
  { id: 'ai_score', label: 'AI 评分优先', hint: '按 @市场准入评审官 四维客观评分降序' },
  { id: 'user_rating', label: '用户评价优先', hint: '按已验收交付与社区用户星级评价降序' },
  { id: 'engagement', label: '互动热度优先', hint: '按交流动态赞同、讨论及供给活跃度降序' },
  { id: 'latest', label: '最新通过评审', hint: '按最近通过 AI 准入审核时间顺序排列' },
];

const SECTION_META: Record<
  ServiceMarketSection,
  {
    title: string;
    mode: 'opportunities' | 'services';
    defaultListingType: MarketListingReviewType;
    searchPlaceholder: string;
    icon: typeof Rocket;
  }
> = {
  project: {
    title: '项目',
    mode: 'opportunities',
    defaultListingType: 'project',
    searchPlaceholder: '输入你的擅长方向或自有 Agent，让 AI 经纪人筛选最匹配的外包与招募项目...',
    icon: Rocket,
  },
  community: {
    title: '社区',
    mode: 'opportunities',
    defaultListingType: 'community',
    searchPlaceholder: '搜索城市、工位/注册支持或招募角色，让 AI 经纪人匹配适合入驻的长期社区...',
    icon: Building2,
  },
  product: {
    title: '产品',
    mode: 'opportunities',
    defaultListingType: 'product',
    searchPlaceholder: '搜索产品共创、分销分成、种子体验或早鸟众筹合作机会...',
    icon: Package,
  },
  event: {
    title: '活动',
    mode: 'opportunities',
    defaultListingType: 'event',
    searchPlaceholder: '搜索实战工作坊、技术拆解、嘉宾招募或同城线下交流活动...',
    icon: CalendarDays,
  },
  agents: {
    title: 'Agents',
    mode: 'services',
    defaultListingType: 'agent',
    searchPlaceholder: '输入任务目标与预算（如 PR 审计、接口联调、前端重构），让 AI 选型匹配的 Agent...',
    icon: Bot,
  },
  aibuilder: {
    title: 'AIBuilder',
    mode: 'services',
    defaultListingType: 'expert',
    searchPlaceholder: '输入产品原型或 MVP 交付目标，让 AI 架构师匹配合适的 AIBuilder...',
    icon: Cpu,
  },
  opc: {
    title: 'OPC',
    mode: 'services',
    defaultListingType: 'expert',
    searchPlaceholder: '输入出海增长、全栈独立交付或一人公司协作目标，让 AI 撮合合适的 OPC...',
    icon: Sparkles,
  },
  fde: {
    title: 'FDE',
    mode: 'services',
    defaultListingType: 'expert',
    searchPlaceholder: '输入企业落地、私有部署或复杂 Agent 架构需求，让 AI 撮合实战型 FDE...',
    icon: Briefcase,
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
    const specs = Array.isArray(payload.specialties) ? payload.specialties : [];
    const rate = String(payload.referenceRateLabel || '').trim();
    if (specs.length >= 1) verifiability += 6;
    if (rate.length >= 2) verifiability += 5;
    if (body.length >= 16) verifiability += 6;
  } else if (listingType === 'community') {
    const roles = Array.isArray(payload.targetRoles) ? payload.targetRoles : [];
    const city = String(payload.city || '').trim();
    const compute = String(payload.computeSupportNote || '').trim();
    const opp = String(payload.opportunityFeedNote || '').trim();
    if (roles.length >= 1) verifiability += 6;
    if (city.length >= 2 || payload.presenceMode === 'online') verifiability += 5;
    if (compute.length >= 4 || opp.length >= 4 || Boolean(payload.hasOfficeSpace)) verifiability += 6;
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
  communityPosts,
  products,
  agents,
  privateAgents,
  humanExperts,
  projects,
  events,
  zones = [],
  joinedZoneIds = [],
  spaceApplications = [],
  onToggleUpvoteProduct,
  onPublishProduct,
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
}: PlazaMarketViewProps) {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [sortMode, setSortMode] = useState<MarketSortMode>('ai_score');
  const [presenceFilter, setPresenceFilter] = useState<'all' | CommunityPresenceMode>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'public' | 'community_only'>(
    'all',
  );
  const [publishVisibility, setPublishVisibility] = useState<ContentVisibility>('public');
  const [publishTargetZoneId, setPublishTargetZoneId] = useState('');
  const [matching, setMatching] = useState(false);
  const [matchResult, setMatchResult] = useState<PlazaMarketMatchResult | null>(null);

  // AI Gatekeeper modal & audit records
  const [rubricOpen, setRubricOpen] = useState(false);
  const [internalAuditLogs, setInternalAuditLogs] =
    useState<AiAuditLogEntry[]>(INITIAL_MARKET_AUDIT_LOGS);
  const auditLogs = externalAuditLogs ?? internalAuditLogs;
  const [itemAiReviews, setItemAiReviews] = useState<Record<string, MarketListingReviewResult>>({});

  // Submit-for-AI-Review modal
  const [submitOpen, setSubmitOpen] = useState(false);
  const [listingType, setListingType] = useState<MarketListingReviewType>(
    SECTION_META[activeSection].defaultListingType,
  );
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<MarketListingReviewResult | null>(null);
  const [publishedSuccess, setPublishedSuccess] = useState(false);

  useEffect(() => {
    if (openRubricSignal && openRubricSignal > 0) {
      setRubricOpen(true);
    }
  }, [openRubricSignal]);

  useEffect(() => {
    if (openSubmitSignal && openSubmitSignal > 0) {
      setListingType(SECTION_META[activeSection].defaultListingType);
      setReviewResult(null);
      setPublishedSuccess(false);
      setSubmitOpen(true);
    }
    // Only open when signal counter increments
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Agent form
  const candidateAgents = useMemo(() => {
    const unlisted = privateAgents.filter((a) => !a.isListedInMarket);
    return unlisted.length > 0 ? unlisted : privateAgents.length > 0 ? privateAgents : agents;
  }, [privateAgents, agents]);
  const [selectedAgentId, setSelectedAgentId] = useState(candidateAgents[0]?.id || '');
  const [agentPitchNote, setAgentPitchNote] = useState('');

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

  // Personal Expert Service form (市场 · 服务 → AIBuilder / OPC / FDE)
  const [expRole, setExpRole] = useState<PrincipalRoleType>('fde');
  const [expTitle, setExpTitle] = useState('');
  const [expDomain, setExpDomain] = useState('');
  const [expSpecialties, setExpSpecialties] = useState('多 Agent 编排, 全栈交付, 企业私域部署');
  const [expRate, setExpRate] = useState('$1,800 - $4,500 / 项目');
  const [expAvailability, setExpAvailability] = useState('本周起可承接 1 个项目');
  const [expBio, setExpBio] = useState('');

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

  // Community listing form (for Submit-for-AI-Review Modal)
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
  const [commOfficeNote, setCommOfficeNote] = useState('提供共享工位、路演空间与每周实战共创日');
  const [commSupportsReg, setCommSupportsReg] = useState(false);
  const [commComputeNote, setCommComputeNote] = useState('成员共享 API Token 池与沙箱测试节点');
  const [commOpportunityNote, setCommOpportunityNote] = useState('持续派发企业 Agent 外包与出海产品合作单');
  const [commTargetRoles, setCommTargetRoles] = useState<CommunityRecruitRole[]>(['OPC', 'FDE', 'AIBuilder']);
  const [commOpenSlots, setCommOpenSlots] = useState('8');
  const [commPitch, setCommPitch] = useState('');

  // Community Consult / AI Join Application Modal state
  const [communityActionModal, setCommunityActionModal] = useState<{
    zoneId: string;
    mode: 'apply' | 'consult';
  } | null>(null);
  const [commApplyRole, setCommApplyRole] = useState<CommunityRecruitRole>('OPC');
  const [commNeedsOffice, setCommNeedsOffice] = useState(false);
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

  const matchesVisibilityFilter = (visibility: ContentVisibility | undefined): boolean => {
    const vis = visibility || 'public';
    if (visibilityFilter === 'all') return true;
    if (visibilityFilter === 'public') return vis === 'public';
    return vis === 'community_only' || vis === 'public_preview_members_only';
  };

  const listedAgents = useMemo(() => agents.filter((a) => a.isListedInMarket), [agents]);
  const fdeExperts = useMemo(
    () => humanExperts.filter((h) => !h.isCurrentUser || Boolean(h.listedInMarket)),
    [humanExperts],
  );

  const normalizedQuery = searchKeyword.trim().toLowerCase();

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (!canViewWithVisibility(p.zoneId, p.visibility, p.direction === 'published_by_me')) {
        return false;
      }
      if (!matchesVisibilityFilter(p.visibility)) return false;
      if (!normalizedQuery) return true;
      return `${p.title} ${p.summary} ${(p.requiredRoles || []).join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [projects, normalizedQuery, visibilityFilter, myMemberZoneIds]);

  const filteredAgents = useMemo(() => {
    if (!normalizedQuery) return listedAgents;
    return listedAgents.filter((a) =>
      `${a.handle} ${a.name} ${a.title} ${a.runtimeAgent} ${a.skills.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [listedAgents, normalizedQuery]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!canViewWithVisibility(p.sourceZoneId, p.visibility, p.creatorExpertId === 'human_me')) {
        return false;
      }
      if (!matchesVisibilityFilter(p.visibility)) return false;
      if (!normalizedQuery) return true;
      return `${p.name} ${p.tagline} ${p.summary} ${PRODUCT_CATEGORY_LABELS[p.category]} ${p.highlights.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [products, normalizedQuery, visibilityFilter, myMemberZoneIds]);

  const filteredExperts = useMemo(() => {
    if (!normalizedQuery) return fdeExperts;
    return fdeExperts.filter((e) =>
      `${e.name} ${e.title} ${e.outsourcingDomain || ''} ${e.specialties.join(' ')} ${e.bio}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [fdeExperts, normalizedQuery]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (!canViewWithVisibility(ev.zoneId, ev.visibility, ev.registeredByMe)) {
        return false;
      }
      if (!matchesVisibilityFilter(ev.visibility)) return false;
      if (!normalizedQuery) return true;
      return `${ev.title} ${ev.summary} ${ev.location} ${ev.hostName} ${ev.tags.join(' ')} ${ev.agenda.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [events, normalizedQuery, visibilityFilter, myMemberZoneIds]);

  const listedCommunities = useMemo(
    () =>
      zones.filter(
        (z) => z.kind === 'private' && !z.comingSoon && Boolean(z.recruitment?.listedInMarket),
      ),
    [zones],
  );

  const filteredCommunities = useMemo(() => {
    return listedCommunities.filter((z) => {
      const mode: CommunityPresenceMode = z.presenceMode || 'online';
      if (presenceFilter !== 'all' && mode !== presenceFilter) return false;
      if (!normalizedQuery) return true;
      const haystack = `${z.name} ${z.tagline} ${z.regionCulture} ${z.focusDomains.join(' ')} ${
        z.resourceProfile?.city || ''
      } ${z.resourceProfile?.officeNote || ''} ${z.resourceProfile?.tokenComputeSupport || ''} ${
        z.resourceProfile?.opportunityFeedNote || ''
      } ${(z.recruitment?.targetRoles || []).join(' ')} ${z.recruitment?.recruitmentPitch || ''}`;
      return haystack.toLowerCase().includes(normalizedQuery);
    });
  }, [listedCommunities, normalizedQuery, presenceFilter]);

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
  } = useMemo(() => {
    const byProject = new Map<string, CommunityPost>();
    const byAgent = new Map<string, CommunityPost>();
    const byProduct = new Map<string, CommunityPost>();
    const byExpert = new Map<string, CommunityPost>();
    const byEvent = new Map<string, CommunityPost>();
    const byCommunity = new Map<string, CommunityPost>();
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
    }
    return {
      postByProjectId: byProject,
      postByAgentId: byAgent,
      postByProductId: byProduct,
      postByExpertId: byExpert,
      postByEventId: byEvent,
      postByCommunityId: byCommunity,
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

  const sortedProjects = useMemo(() => {
    if (sortMode === 'latest') return filteredProjects;
    return [...filteredProjects].sort((a, b) => {
      const aEval = evaluateProjectService(a, itemAiReviews[a.id]);
      const bEval = evaluateProjectService(b, itemAiReviews[b.id]);
      const aPost = postByProjectId.get(a.id);
      const bPost = postByProjectId.get(b.id);
      const aRate = computeUserRatingSummary(getSeedUserReviews('project', a.id, a.title), aPost);
      const bRate = computeUserRatingSummary(getSeedUserReviews('project', b.id, b.title), bPost);
      if (sortMode === 'user_rating') {
        if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
        if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
        return bEval.score - aEval.score;
      }
      if (sortMode === 'engagement') {
        const aScore = getPostEngagement(aPost) + (a.status === 'open' ? 8 : 0);
        const bScore = getPostEngagement(bPost) + (b.status === 'open' ? 8 : 0);
        if (bScore !== aScore) return bScore - aScore;
        return bEval.score - aEval.score;
      }
      if (bEval.score !== aEval.score) return bEval.score - aEval.score;
      return bRate.avgRating - aRate.avgRating;
    });
  }, [filteredProjects, sortMode, itemAiReviews, postByProjectId]);

  const sortedAgents = useMemo(() => {
    if (sortMode === 'latest') return filteredAgents;
    return [...filteredAgents].sort((a, b) => {
      const aEval = evaluateAgentService(a, itemAiReviews[a.id]);
      const bEval = evaluateAgentService(b, itemAiReviews[b.id]);
      const aPost = postByAgentId.get(a.id);
      const bPost = postByAgentId.get(b.id);
      const aRate = computeUserRatingSummary(getSeedUserReviews('agent', a.id, a.name), aPost);
      const bRate = computeUserRatingSummary(getSeedUserReviews('agent', b.id, b.name), bPost);
      if (sortMode === 'user_rating') {
        if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
        if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
        return bEval.score - aEval.score;
      }
      if (sortMode === 'engagement') {
        const aScore = getPostEngagement(aPost) + a.performance.completedProjects;
        const bScore = getPostEngagement(bPost) + b.performance.completedProjects;
        if (bScore !== aScore) return bScore - aScore;
        return bEval.score - aEval.score;
      }
      if (bEval.score !== aEval.score) return bEval.score - aEval.score;
      return bRate.avgRating - aRate.avgRating;
    });
  }, [filteredAgents, sortMode, itemAiReviews, postByAgentId]);

  const sortedProducts = useMemo(() => {
    if (sortMode === 'latest') return filteredProducts;
    return [...filteredProducts].sort((a, b) => {
      const aEval = evaluateProductService(a, itemAiReviews[a.id]);
      const bEval = evaluateProductService(b, itemAiReviews[b.id]);
      const aPost = postByProductId.get(a.id);
      const bPost = postByProductId.get(b.id);
      const aRate = computeUserRatingSummary(getSeedUserReviews('product', a.id, a.name), aPost);
      const bRate = computeUserRatingSummary(getSeedUserReviews('product', b.id, b.name), bPost);
      if (sortMode === 'user_rating') {
        if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
        if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
        return bEval.score - aEval.score;
      }
      if (sortMode === 'engagement') {
        const aScore = getPostEngagement(aPost) + a.upvotes;
        const bScore = getPostEngagement(bPost) + b.upvotes;
        if (bScore !== aScore) return bScore - aScore;
        return bEval.score - aEval.score;
      }
      if (bEval.score !== aEval.score) return bEval.score - aEval.score;
      return bRate.avgRating - aRate.avgRating;
    });
  }, [filteredProducts, sortMode, itemAiReviews, postByProductId]);

  const sortedExperts = useMemo(() => {
    if (sortMode === 'latest') return filteredExperts;
    return [...filteredExperts].sort((a, b) => {
      const aEval = evaluateExpertService(a);
      const bEval = evaluateExpertService(b);
      const aPost = postByExpertId.get(a.id);
      const bPost = postByExpertId.get(b.id);
      const aRate = computeUserRatingSummary(getSeedUserReviews('expert', a.id, a.name), aPost);
      const bRate = computeUserRatingSummary(getSeedUserReviews('expert', b.id, b.name), bPost);
      if (sortMode === 'user_rating') {
        if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
        if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
        return bEval.score - aEval.score;
      }
      if (sortMode === 'engagement') {
        const aScore = getPostEngagement(aPost) + a.completedProjects * 2;
        const bScore = getPostEngagement(bPost) + b.completedProjects * 2;
        if (bScore !== aScore) return bScore - aScore;
        return bEval.score - aEval.score;
      }
      if (bEval.score !== aEval.score) return bEval.score - aEval.score;
      return bRate.avgRating - aRate.avgRating;
    });
  }, [filteredExperts, sortMode, postByExpertId]);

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

  const sortedCommunities = useMemo(() => {
    if (sortMode === 'latest') return filteredCommunities;
    return [...filteredCommunities].sort((a, b) => {
      const aEval = evaluateCommunityService(a, itemAiReviews[a.id]);
      const bEval = evaluateCommunityService(b, itemAiReviews[b.id]);
      const aPost = postByCommunityId.get(a.id);
      const bPost = postByCommunityId.get(b.id);
      const aRate = computeUserRatingSummary(getSeedUserReviews('community', a.id, a.name), aPost);
      const bRate = computeUserRatingSummary(getSeedUserReviews('community', b.id, b.name), bPost);
      if (sortMode === 'user_rating') {
        if (bRate.avgRating !== aRate.avgRating) return bRate.avgRating - aRate.avgRating;
        if (bRate.reviewCount !== aRate.reviewCount) return bRate.reviewCount - aRate.reviewCount;
        return bEval.score - aEval.score;
      }
      if (sortMode === 'engagement') {
        const aScore = getPostEngagement(aPost) + a.memberCount;
        const bScore = getPostEngagement(bPost) + b.memberCount;
        if (bScore !== aScore) return bScore - aScore;
        return bEval.score - aEval.score;
      }
      if (bEval.score !== aEval.score) return bEval.score - aEval.score;
      return bRate.avgRating - aRate.avgRating;
    });
  }, [filteredCommunities, itemAiReviews, postByCommunityId, sortMode]);

  const aibuilderExperts = useMemo(
    () => sortedExperts.filter((e) => e.principalType === 'aibuilder'),
    [sortedExperts],
  );
  const opcExperts = useMemo(
    () => sortedExperts.filter((e) => e.principalType === 'opc'),
    [sortedExperts],
  );
  const fdeOnlyExperts = useMemo(
    () => sortedExperts.filter((e) => e.principalType === 'fde'),
    [sortedExperts],
  );

  const visibleExperts = useMemo(() => {
    if (activeSection === 'aibuilder') return aibuilderExperts;
    if (activeSection === 'opc') return opcExperts;
    if (activeSection === 'fde') return fdeOnlyExperts;
    return sortedExperts;
  }, [activeSection, aibuilderExperts, fdeOnlyExperts, opcExperts, sortedExperts]);

  const isServiceMode = sectionMeta.mode === 'services';

  const activeSectionCount =
    activeSection === 'project'
      ? sortedProjects.length
      : activeSection === 'community'
        ? sortedCommunities.length
        : activeSection === 'product'
          ? sortedProducts.length
          : activeSection === 'event'
            ? sortedEvents.length
            : activeSection === 'agents'
              ? sortedAgents.length
              : visibleExperts.length;

  const openSubmitModal = (preset?: MarketListingReviewType) => {
    const nextType = preset || sectionMeta.defaultListingType;
    setListingType(nextType);
    if (activeSection === 'aibuilder' || activeSection === 'opc' || activeSection === 'fde') {
      setExpRole(activeSection);
    }
    setReviewResult(null);
    setPublishedSuccess(false);
    setSubmitOpen(true);
  };

  const matchScope: 'all' | PlazaMatchItemType =
    activeSection === 'project'
      ? 'project'
      : activeSection === 'product'
        ? 'product'
        : activeSection === 'event'
          ? 'event'
          : activeSection === 'agents'
            ? 'agent'
            : activeSection === 'aibuilder' || activeSection === 'opc' || activeSection === 'fde'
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

    let titleForLog = '';
    let payload: Record<string, unknown> = {};

    if (listingType === 'project') {
      const roles = projRoles
        .split(/[,，、/]/)
        .map((r) => r.trim())
        .filter(Boolean);
      titleForLog = projTitle.trim() || '未命名项目';
      payload = {
        title: projTitle.trim(),
        summary: projSummary.trim(),
        budgetUsd: Number(projBudget) || 0,
        durationDays: Number(projDays) || 0,
        requiredRoles: roles,
      };
    } else if (listingType === 'agent') {
      const target = agentMap.get(selectedAgentId) || candidateAgents[0];
      titleForLog = target ? `${target.handle} · ${target.name}` : '未选择 Agent';
      payload = {
        agentId: target?.id || '',
        agentName: target?.name || '',
        handle: target?.handle || '',
        title: target?.title || '',
        runtimeAgent: target?.runtimeAgent || '',
        defaultModel: target?.defaultModel || '',
        skills: target?.skills || [],
        projectPriceUsd: target?.projectPriceUsd || 0,
        note: agentPitchNote.trim(),
      };
    } else if (listingType === 'expert') {
      const specs = expSpecialties
        .split(/[,，、/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      titleForLog = expTitle.trim() || `${PRINCIPAL_ROLE_META[expRole].shortLabel} 服务`;
      payload = {
        principalType: expRole,
        title: expTitle.trim(),
        summary: expBio.trim() || expDomain.trim(),
        outsourcingDomain: expDomain.trim(),
        specialties: specs,
        referenceRateLabel: expRate.trim(),
        availabilityLabel: expAvailability.trim(),
      };
    } else if (listingType === 'product') {
      const highlights = prodHighlights
        .split(/[,，、\n]/)
        .map((h) => h.trim())
        .filter(Boolean);
      titleForLog = prodName.trim() || '未命名产品';
      payload = {
        name: prodName.trim(),
        tagline: prodTagline.trim(),
        summary: prodSummary.trim() || prodTagline.trim(),
        category: PRODUCT_CATEGORY_LABELS[prodCategory],
        pricingModel: prodPricing,
        websiteUrl: prodUrl.trim(),
        highlights,
        recruitModes: prodRecruitModes,
        recruitReward: prodRecruitReward.trim(),
      };
    } else if (listingType === 'community') {
      const targetZone = zoneMap.get(commZoneId) || managedPrivateZones[0];
      titleForLog = targetZone ? targetZone.name : '未选择社区';
      payload = {
        zoneId: targetZone?.id || '',
        title: targetZone?.name || '',
        summary: commPitch.trim() || targetZone?.tagline || '',
        presenceMode: commPresence,
        city: commCity.trim(),
        hasOfficeSpace: commHasOffice,
        officeNote: commOfficeNote.trim(),
        supportsCompanyRegistration: commSupportsReg,
        computeSupportNote: commComputeNote.trim(),
        opportunityFeedNote: commOpportunityNote.trim(),
        targetRoles: commTargetRoles,
        openSlots: Math.max(1, Number(commOpenSlots) || 5),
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
      result = await reviewMarketListing({ listingType, payload });
    } catch {
      result = evaluateLocalListingRubric(listingType, payload);
    } finally {
      setReviewing(false);
    }

    setReviewResult(result);
    const nextLog: AiAuditLogEntry = {
      id: `audit-${Date.now()}`,
      listingType,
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
    if (listingType === 'project') {
      const roles = projRoles
        .split(/[,，、/]/)
        .map((r) => r.trim())
        .filter(Boolean);
      createdId = onPublishZoneProject({
        zoneId: resolvedTargetZoneId,
        title: projTitle.trim(),
        summary: projSummary.trim(),
        budgetUsd: Math.max(100, Number(projBudget) || 1000),
        durationDays: Math.max(1, Number(projDays) || 7),
        requiredRoles: roles.length > 0 ? roles : ['AIBuilder'],
        serviceModePref: projServiceMode,
        visibility: publishVisibility,
      });
      onChangeSection('project');
    } else if (listingType === 'agent') {
      const target = agentMap.get(selectedAgentId) || candidateAgents[0];
      if (target) {
        createdId = target.id;
        onListAgentInMarket(target.id, agentPitchNote.trim());
      }
      onChangeSection('agents');
    } else if (listingType === 'expert') {
      const specs = expSpecialties
        .split(/[,，、/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      createdId =
        onPublishExpertService?.({
          principalType: expRole,
          title: expTitle.trim(),
          outsourcingDomain: expDomain.trim() || expBio.trim(),
          specialties: specs,
          referenceRateLabel: expRate.trim() || undefined,
          availabilityLabel: expAvailability.trim() || undefined,
          bio: expBio.trim() || expDomain.trim(),
        }) || '';
      onChangeSection(expRole);
    } else if (listingType === 'product') {
      const highlights = prodHighlights
        .split(/[,，、\n]/)
        .map((h) => h.trim())
        .filter(Boolean);
      createdId = onPublishProduct({
        name: prodName.trim(),
        tagline: prodTagline.trim(),
        summary: prodSummary.trim() || prodTagline.trim(),
        category: prodCategory,
        pricingModel: prodPricing,
        websiteUrl: prodUrl.trim() || undefined,
        sourceZoneId: resolvedTargetZoneId,
        highlights: highlights.length > 0 ? highlights : undefined,
        recruitModes: prodRecruitModes.length > 0 ? prodRecruitModes : ['co_builder'],
        recruitReward: prodRecruitReward.trim() || undefined,
        recruitSlots: Math.max(1, Number(prodRecruitSlots) || 10),
        visibility: publishVisibility,
      });
      onChangeSection('product');
    } else if (listingType === 'community') {
      const targetZone = zoneMap.get(commZoneId) || managedPrivateZones[0];
      if (targetZone) {
        createdId = targetZone.id;
        onPublishCommunityToMarket?.({
          zoneId: targetZone.id,
          presenceMode: commPresence,
          resourceProfile: {
            city: commCity.trim() || (commPresence === 'online' ? '线上分布式' : '待补充'),
            hasOfficeSpace: commHasOffice,
            officeNote: commHasOffice ? commOfficeNote.trim() || undefined : undefined,
            supportsCompanyRegistration: commHasOffice ? commSupportsReg : false,
            tokenComputeSupport: commComputeNote.trim() || undefined,
            opportunityFeedNote: commOpportunityNote.trim() || undefined,
          },
          recruitment: {
            isRecruiting: true,
            listedInMarket: true,
            targetRoles: commTargetRoles.length > 0 ? commTargetRoles : ['OPC', 'AIBuilder'],
            openSlots: Math.max(1, Number(commOpenSlots) || 5),
            recruitmentPitch: commPitch.trim() || targetZone.tagline,
          },
        });
      }
      onChangeSection('community');
    } else {
      const agendaList = evAgenda
        .split(/\n|;|；/)
        .map((a) => a.trim())
        .filter(Boolean);
      const priceNum = Math.max(0, Number(evPriceCny) || 0);
      createdId = onPublishEvent({
        zoneId: resolvedTargetZoneId,
        title: evTitle.trim(),
        summary: evSummary.trim(),
        format: evFormat,
        startTimeLabel: evStartTime.trim(),
        location: evLocation.trim(),
        isFree: priceNum === 0,
        priceCny: priceNum,
        capacity: Math.max(5, Number(evCapacity) || 50),
        agenda: agendaList.length > 0 ? agendaList : undefined,
        tags: [EVENT_FORMAT_LABELS[evFormat], 'AI准入已通过'],
        visibility: publishVisibility,
      });
      onChangeSection('event');
    }

    if (createdId) {
      setItemAiReviews((prev) => ({ ...prev, [createdId]: result }));
    }
    setPublishedSuccess(true);
  };

  // Eligible existing 交流 posts for 1-click quick publishing into 市场 · 机会
  // (Agents & personal services in 市场 · 服务 are NEVER sourced from 交流)
  const quickImportPosts = useMemo(() => {
    if (listingType === 'agent' || listingType === 'expert') return [];
    const publicNonSupplyPosts = communityPosts.filter(
      (p) => p.type !== 'agn_recommend' && (p.type !== 'service_promo' || Boolean(p.linkedCommunityId)),
    );
    const matched = publicNonSupplyPosts.filter((p) => {
      if (listingType === 'project') {
        return p.type === 'project' || p.type === 'discussion' || Boolean(p.linkedProjectId);
      }
      if (listingType === 'product') {
        return p.type === 'product' || Boolean(p.linkedProductId);
      }
      if (listingType === 'community') {
        return Boolean(p.linkedCommunityId) || p.type === 'discussion';
      }
      return p.type === 'event' || Boolean(p.linkedEventId);
    });
    const list =
      matched.length >= 2
        ? matched
        : [...matched, ...publicNonSupplyPosts.filter((p) => !matched.includes(p))];
    return list.slice(0, 6);
  }, [communityPosts, listingType]);

  const handleApplyQuickImportPost = (post: CommunityPost) => {
    const cleanTitle = post.title.replace(/^【[^】]+】\s*/, '').trim() || post.title;
    setSelectedSourcePostId(post.id);
    setReviewResult(null);
    setPublishedSuccess(false);

    if (listingType === 'project') {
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
    } else if (listingType === 'agent') {
      if (post.linkedAgentId && candidateAgents.some((a) => a.id === post.linkedAgentId)) {
        setSelectedAgentId(post.linkedAgentId);
      }
      setAgentPitchNote(`${cleanTitle}：${post.content}`);
    } else if (listingType === 'product') {
      const linkedProd = post.linkedProductId ? productMap.get(post.linkedProductId) : undefined;
      setProdName(linkedProd?.name || cleanTitle.slice(0, 28));
      setProdTagline(linkedProd?.tagline || cleanTitle);
      setProdSummary(linkedProd?.summary || post.content);
      if (linkedProd?.category) setProdCategory(linkedProd.category);
      if (linkedProd?.websiteUrl) setProdUrl(linkedProd.websiteUrl);
      setProdHighlights(
        linkedProd?.highlights?.join(', ') || post.tags.slice(0, 3).join(', '),
      );
    } else if (listingType === 'community') {
      if (post.linkedCommunityId && managedPrivateZones.some((z) => z.id === post.linkedCommunityId)) {
        setCommZoneId(post.linkedCommunityId);
      }
      setCommPitch(`${cleanTitle}：${post.content}`);
    } else {
      const linkedEv = post.linkedEventId ? eventMap.get(post.linkedEventId) : undefined;
      setEvTitle(linkedEv?.title || cleanTitle);
      setEvSummary(linkedEv?.summary || post.content);
      if (linkedEv?.startTimeLabel) setEvStartTime(linkedEv.startTimeLabel);
      if (linkedEv?.location) setEvLocation(linkedEv.location);
      if (linkedEv?.agenda?.length) setEvAgenda(linkedEv.agenda.join('\n'));
    }
  };

  const openCommunityAction = (zone: CommunityZone, mode: 'apply' | 'consult') => {
    setCommunityActionModal({ zoneId: zone.id, mode });
    setCommActionDone(false);
    setEvaluatingCommApp(false);
    setCommAiResult(null);
    setCommApplyRole(zone.recruitment?.targetRoles?.[0] || 'OPC');
    setCommNeedsOffice(Boolean(zone.resourceProfile?.hasOfficeSpace));
    setCommApplyAgentId('');
    setCommApplyNote('');
    setCommConsultNote(
      `你好 ${zone.principalName}，看到「${zone.name}」开放招募，想先了解一下日常协作节奏和资源支持情况。`,
    );
  };

  const activeModalCommunity = communityActionModal
    ? zoneMap.get(communityActionModal.zoneId) || null
    : null;

  const activeCommunityPrincipalExpert = useMemo(() => {
    if (!activeModalCommunity) return null;
    const cleanName = activeModalCommunity.principalName.replace(/（.*）/, '').trim();
    return (
      humanExperts.find(
        (h) => !h.isCurrentUser && (cleanName.includes(h.name) || h.primaryZoneId === activeModalCommunity.id),
      ) || null
    );
  }, [activeModalCommunity, humanExperts]);

  const handleSubmitCommunityAction = (e: FormEvent) => {
    e.preventDefault();
    if (!activeModalCommunity || !communityActionModal || evaluatingCommApp) return;

    const target: MarketPostInteractionTarget = {
      kind: 'community',
      entityId: activeModalCommunity.id,
      title: `${activeModalCommunity.name} · 社区招募`,
      summary: activeModalCommunity.recruitment?.recruitmentPitch || activeModalCommunity.tagline,
    };

    if (communityActionModal.mode === 'consult') {
      const text = commConsultNote.trim();
      if (!text) return;
      onInteractMarketPost('comment', target, { content: `【咨询主理人】${text}` });
      setCommActionDone(true);
      return;
    }

    const detail = commApplyNote.trim();
    if (!detail) return;
    const attachedAgent = commApplyAgentId
      ? privateAgents.find((a) => a.id === commApplyAgentId) ||
        agents.find((a) => a.id === commApplyAgentId)
      : undefined;

    setEvaluatingCommApp(true);
    window.setTimeout(() => {
      const assessment = evaluateCommunityJoinApplication({
        zone: activeModalCommunity,
        applicantRole: commApplyRole,
        note: detail,
        needsOfficeSpace: commNeedsOffice,
        agent: attachedAgent,
      });
      setCommAiResult(assessment);
      setEvaluatingCommApp(false);
      setCommActionDone(true);
      onApplyToJoinZone?.(activeModalCommunity.id, detail, {
        applicantRole: commApplyRole,
        needsOfficeSpace: commNeedsOffice,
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
      setAgentPitchNote('');
      setProdName('');
      setProdTagline('');
      setProdSummary('');
      setProdUrl('');
      setProdHighlights('');
      setExpTitle('');
      setExpDomain('');
      setExpBio('');
      setEvTitle('');
      setEvSummary('');
      setEvAgenda('');
    }
    setSelectedSourcePostId(null);
    setSubmitOpen(false);
    setReviewResult(null);
    setPublishedSuccess(false);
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
        {/* Search + AI Semantic Matching Bar */}
        <section className="space-y-3">
          <form onSubmit={handleAiMatch} className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder={sectionMeta.searchPlaceholder}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
              {searchKeyword && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchKeyword('');
                    setMatchResult(null);
                  }}
                  aria-label="清空搜索"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!searchKeyword.trim() || matching}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {matching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              )}
              <span>{isServiceMode ? 'AI 选型撮合' : 'AI 经纪人撮合'}</span>
            </button>
          </form>

          {/* Objective AI & User-Rating Sort Bar + Visibility Scope Filter (Plan A) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/75 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
                <ArrowDownWideNarrow className="w-3.5 h-3.5" />
                <span>排序</span>
              </span>
              {MARKET_SORT_OPTIONS.map((opt) => {
                const active = sortMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortMode(opt.id)}
                    title={opt.hint}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {(activeSection === 'project' ||
                activeSection === 'product' ||
                activeSection === 'event') && (
                <>
                  <span className="text-slate-200 mx-1" aria-hidden="true">
                    |
                  </span>
                  {(
                    [
                      { id: 'all', label: '全部可见' },
                      { id: 'public', label: '全网公开' },
                      { id: 'community_only', label: '社区专属' },
                    ] as const
                  ).map((scope) => {
                    const active = visibilityFilter === scope.id;
                    return (
                      <button
                        key={scope.id}
                        type="button"
                        onClick={() => setVisibilityFilter(scope.id)}
                        className={`px-2 py-1 rounded-md text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-slate-100 text-slate-950 font-semibold'
                            : 'text-slate-500 hover:text-slate-900 font-medium'
                        }`}
                      >
                        {scope.label}
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <button
                type="button"
                onClick={() => setRubricOpen(true)}
                className="inline-flex items-center gap-1 hover:text-emerald-700 whitespace-nowrap cursor-pointer transition-colors"
                title="查看 AI 准入标准与评审记录"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>AI 准入标准</span>
              </button>
            </div>
          </div>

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
                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                {formatUsd(agent.projectPriceUsd)}/项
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
                              <span>咨询签约</span>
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

        {/* Active Market Category Content (市场·机会 / 市场·服务) */}
        <section className="pb-10 space-y-6">
          {/* 1. 市场 · 机会 → 项目 */}
          {activeSection === 'project' && (
            <div className="space-y-3">
              {sortedProjects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无匹配的开放合作项目</p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('project')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    提交合作项目（AI 评审自动上架） →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedProjects.map((proj) => {
                    const aiEval = evaluateProjectService(proj, itemAiReviews[proj.id]);
                    const linkedPost = postByProjectId.get(proj.id);
                    const intentMeta = getProjectIntentMeta(proj.serviceModePref);
                    const isMine = proj.direction === 'published_by_me';
                    const myLogs = projectEngagementLog[proj.id] || [];
                    const sourceZone = proj.zoneId !== 'zone_public' ? zoneMap.get(proj.zoneId) : undefined;
                    const vis: ContentVisibility = proj.visibility || 'public';
                    const requiresJoinFirst =
                      vis === 'public_preview_members_only' &&
                      !isMine &&
                      Boolean(sourceZone) &&
                      !myMemberZoneIds.has(proj.zoneId);
                    const publisher = buildPublisherFromPost(linkedPost, {
                      name: proj.publisher,
                      role: '项目发起方',
                      avatarCode: proj.publisher.slice(0, 2),
                      avatarAccent: '#0f172a',
                      timestamp: proj.postedAt,
                    });
                    const target: MarketPostInteractionTarget = {
                      kind: 'project',
                      entityId: proj.id,
                      title: proj.title,
                      summary: proj.summary,
                    };
                    return (
                      <article
                        key={proj.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        {/* Entity-First Deal Header: Project Title & Budget Lead */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className={`font-semibold ${intentMeta.accentCls}`}>
                                {intentMeta.label}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                周期 {proj.durationDays} 天
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                招募：{(proj.requiredRoles || []).join(' / ') || '全栈 AIBuilder'}
                              </span>
                              {vis === 'community_only' && sourceZone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>仅「{sourceZone.name}」内部可见</span>
                                  </span>
                                </>
                              )}
                              {vis === 'public_preview_members_only' && sourceZone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                                    <KeyRound className="w-3 h-3 shrink-0" />
                                    <span>公开展示 · 仅「{sourceZone.name}」成员可申请</span>
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-[15px] font-bold text-slate-950 leading-snug">
                              {proj.title}
                            </h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-base font-bold text-slate-950 leading-tight">
                              {formatUsd(proj.budgetUsd)}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">预算参考</div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{proj.summary}</p>

                        {/* Secondary Publisher Attribution Strip (项目优先 · 发布人居次) */}
                        <MarketCardByline
                          label="发布方"
                          publisher={publisher}
                          communityName={sourceZone?.name}
                          linkedPost={linkedPost}
                          onInspectPublisher={() =>
                            onInspectCreatorGroup({
                              creatorName: publisher.name,
                              creatorHandle: publisher.handle,
                              creatorRole: publisher.role,
                              expertId: publisher.expertId,
                              zoneId: sourceZone?.id,
                            })
                          }
                          onJumpToPost={onJumpToPost}
                          extraSlot={
                            isMine && vis !== 'public' && onUpdateOpportunityVisibility ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOpportunityVisibility('project', proj.id, 'public')
                                }
                                className="text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                              >
                                转为全网公开
                              </button>
                            ) : undefined
                          }
                        />

                        {myLogs.length > 0 && (
                          <div className="rounded-lg bg-blue-50/70 border border-blue-200/70 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] text-blue-800">
                            <span className="truncate">
                              已提交 {myLogs.length} 条记录 · {myLogs[myLogs.length - 1].summary}
                            </span>
                            <span className="font-mono tabular-nums text-blue-600 shrink-0">
                              {myLogs[myLogs.length - 1].timestamp}
                            </span>
                          </div>
                        )}

                        <MarketCardSocialFooter
                          aiEval={aiEval}
                          linkedPost={linkedPost}
                          onToggleLike={() => onInteractMarketPost('like', target)}
                          onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
                          onSubmitComment={(content, rating) =>
                            onInteractMarketPost('comment', target, { content, rating })
                          }
                          onJumpToPost={onJumpToPost}
                          primaryAction={
                            isMine && proj.linkedWorkspaceId ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenProjectChat
                                    ? onOpenProjectChat(proj.linkedWorkspaceId!)
                                    : onJumpToKanban(proj.linkedWorkspaceId)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-xs font-semibold text-blue-700 whitespace-nowrap cursor-pointer"
                              >
                                <span>进入招募项目群</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            ) : requiresJoinFirst && sourceZone ? (
                              <button
                                type="button"
                                onClick={() => openCommunityAction(sourceZone, 'apply')}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>先申请入驻「{sourceZone.name}」</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openProjectAction(proj, 'consult')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>咨询发起人</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProjectAction(proj, 'apply')}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>{intentMeta.applyBtnLabel}</span>
                                </button>
                              </div>
                            )
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 2. 市场 · 服务 → Agents */}
          {activeSection === 'agents' && (
            <div className="space-y-3">
              {sortedAgents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无匹配的已上架 Agent</p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('agent')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    将我的 Agent 提交 AI 评审上架 →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedAgents.map((agent) => {
                    const aiEval = evaluateAgentService(agent, itemAiReviews[agent.id]);
                    const linkedPost = postByAgentId.get(agent.id);
                    const ownerExpert = humanExperts.find((h) => h.id === agent.ownerHumanId);
                    const publisher = buildPublisherFromPost(linkedPost, {
                      name: ownerExpert?.name || agent.ownerHumanName || 'AIBuilder 作者',
                      role: ownerExpert?.title || agent.ownerHumanTitle || 'Agent 作者',
                      avatarCode:
                        ownerExpert?.avatarInitials || (agent.ownerHumanName || 'AG').slice(0, 2),
                      avatarAccent: ownerExpert?.avatarAccent || agent.avatarAccent,
                      timestamp: '已通过 AI 评审',
                      expertId: ownerExpert?.id,
                    });
                    const target: MarketPostInteractionTarget = {
                      kind: 'agent',
                      entityId: agent.id,
                      title: `${agent.handle} · ${agent.name}`,
                      summary: `${agent.title} — ${agent.skills.join('、')}`,
                    };
                    const seedReviews = getSeedUserReviews('agent', agent.id, agent.name);
                    return (
                      <article
                        key={agent.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        {/* Entity-First Service Header: Agent Capability & Pricing Lead */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-xs font-bold text-white shrink-0"
                              style={{ backgroundColor: agent.avatarAccent }}
                            >
                              {agent.avatarCode}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[15px] font-bold text-slate-950 truncate leading-snug">
                                {agent.handle} · {agent.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5 font-mono tabular-nums">
                                {agent.runtimeAgent} · {agent.defaultModel} · 信誉{' '}
                                {agent.performance.reputationScore} · 交付{' '}
                                {agent.performance.completedProjects} 单
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-base font-bold text-slate-950 leading-tight">
                              {formatUsd(agent.projectPriceUsd)}
                            </div>
                            <div className="text-[10.5px] text-slate-400 mt-0.5">
                              按项目签约
                              {agent.monthlyLeaseUsd
                                ? ` · 月租 ${formatUsd(agent.monthlyLeaseUsd)}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {agent.title} — {agent.skills.slice(0, 5).join(' · ')}
                        </p>

                        <MarketCardByline
                          label="开发者"
                          publisher={publisher}
                          linkedPost={linkedPost}
                          onInspectPublisher={() =>
                            onInspectCreatorGroup({
                              creatorName: publisher.name,
                              creatorHandle: publisher.handle,
                              creatorRole: publisher.role,
                              expertId: publisher.expertId,
                            })
                          }
                          onJumpToPost={onJumpToPost}
                        />

                        <MarketCardSocialFooter
                          aiEval={aiEval}
                          seedReviews={seedReviews}
                          showUserReviewHighlight
                          linkedPost={linkedPost}
                          onToggleLike={() => onInteractMarketPost('like', target)}
                          onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
                          onSubmitComment={(content, rating) =>
                            onInteractMarketPost('comment', target, { content, rating })
                          }
                          onJumpToPost={onJumpToPost}
                          primaryAction={
                            <button
                              type="button"
                              onClick={() => onStartNegotiation(agent.id)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                            >
                              <span>咨询签约</span>
                            </button>
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. 市场 · 机会 → 产品（招募共创/分销/体验/众筹） */}
          {activeSection === 'product' && (
            <div className="space-y-3">
              {sortedProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无匹配的产品合作招募</p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('product')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    发布产品合作招募（AI 评审上架） →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedProducts.map((prod) => {
                    const aiEval = evaluateProductService(prod, itemAiReviews[prod.id]);
                    const linkedPost = postByProductId.get(prod.id);
                    const publisher = buildPublisherFromPost(linkedPost, {
                      name: prod.creatorName,
                      role: prod.creatorTags.slice(0, 2).join(' · ') || 'AIBuilder',
                      handle: prod.creatorHandle,
                      avatarCode: prod.creatorName.slice(0, 2),
                      avatarAccent: '#2563eb',
                      timestamp: prod.createdAt,
                      expertId: prod.creatorExpertId,
                      creatorTags: prod.creatorTags,
                    });
                    const target: MarketPostInteractionTarget = {
                      kind: 'product',
                      entityId: prod.id,
                      title: prod.name,
                      summary: prod.tagline,
                    };
                    const seedReviews = getSeedUserReviews('product', prod.id, prod.name);
                    const recruitModes =
                      prod.recruitModes && prod.recruitModes.length > 0
                        ? prod.recruitModes
                        : (['co_builder', 'beta_tester'] as ProductRecruitMode[]);
                    const sourceZone =
                      prod.sourceZoneId && prod.sourceZoneId !== 'zone_public'
                        ? zoneMap.get(prod.sourceZoneId)
                        : undefined;
                    const vis: ContentVisibility = prod.visibility || 'public';
                    const isMine = prod.creatorExpertId === 'human_me';
                    const requiresJoinFirst =
                      vis === 'public_preview_members_only' &&
                      !isMine &&
                      Boolean(sourceZone) &&
                      !myMemberZoneIds.has(prod.sourceZoneId!);
                    return (
                      <article
                        key={prod.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        {/* Entity-First Product Opportunity Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-blue-700">
                                {recruitModes.map((m) => PRODUCT_RECRUIT_MODE_LABELS[m]).join(' / ')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {PRODUCT_CATEGORY_LABELS[prod.category]} · {prod.pricingModel}
                              </span>
                              {typeof prod.recruitSlots === 'number' && prod.recruitSlots > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums text-slate-600">
                                    开放 {prod.recruitSlots} 席
                                  </span>
                                </>
                              )}
                              {vis === 'community_only' && sourceZone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>仅「{sourceZone.name}」内部可见</span>
                                  </span>
                                </>
                              )}
                              {vis === 'public_preview_members_only' && sourceZone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                                    <KeyRound className="w-3 h-3 shrink-0" />
                                    <span>公开展示 · 仅「{sourceZone.name}」成员可合作</span>
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-[15px] font-bold text-slate-950 truncate leading-snug">
                              {prod.name}
                            </h3>
                          </div>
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
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{prod.tagline}</p>

                        {prod.recruitReward && (
                          <div className="rounded-lg bg-slate-50 border border-slate-200/75 px-3 py-2 text-[11.5px] text-slate-700 flex flex-wrap items-center justify-between gap-2">
                            <span className="min-w-0">
                              <span className="font-semibold text-slate-900">合作回报：</span>
                              {prod.recruitReward}
                            </span>
                            {prod.highlights.length > 0 && (
                              <span className="text-[11px] text-slate-400">
                                {prod.highlights.slice(0, 2).join(' · ')}
                              </span>
                            )}
                          </div>
                        )}

                        <MarketCardByline
                          label="出品方"
                          publisher={publisher}
                          communityName={sourceZone?.name}
                          linkedPost={linkedPost}
                          onInspectPublisher={() =>
                            onInspectCreatorGroup({
                              creatorName: prod.creatorName,
                              creatorHandle: prod.creatorHandle,
                              creatorTags: prod.creatorTags,
                              expertId: prod.creatorExpertId,
                              zoneId: prod.sourceZoneId,
                            })
                          }
                          onJumpToPost={onJumpToPost}
                          extraSlot={
                            isMine && vis !== 'public' && onUpdateOpportunityVisibility ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOpportunityVisibility('product', prod.id, 'public')
                                }
                                className="text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                              >
                                转为全网公开
                              </button>
                            ) : undefined
                          }
                        />

                        <MarketCardSocialFooter
                          aiEval={aiEval}
                          seedReviews={seedReviews}
                          showUserReviewHighlight
                          linkedPost={linkedPost}
                          onToggleLike={() => onInteractMarketPost('like', target)}
                          onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
                          onSubmitComment={(content, rating) =>
                            onInteractMarketPost('comment', target, { content, rating })
                          }
                          onJumpToPost={onJumpToPost}
                          primaryAction={
                            requiresJoinFirst && sourceZone ? (
                              <button
                                type="button"
                                onClick={() => openCommunityAction(sourceZone, 'apply')}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>先申请入驻「{sourceZone.name}」</span>
                              </button>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {prod.websiteUrl && (
                                  <a
                                    href={prod.websiteUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-blue-700 hover:bg-slate-100 whitespace-nowrap"
                                  >
                                    <span>体验</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openProductAction(prod, 'consult')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>咨询主理人</span>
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
                                  <Sparkles className="w-3 h-3" />
                                  <span>{prod.appliedByMe ? '已申请合作' : '申请合作 / 参与'}</span>
                                </button>
                              </div>
                            )
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. 市场 · 服务 → AIBuilder / OPC / FDE */}
          {(activeSection === 'aibuilder' ||
            activeSection === 'opc' ||
            activeSection === 'fde') && (
            <div className="space-y-3">
              {visibleExperts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    暂无匹配的{' '}
                    {activeSection === 'aibuilder'
                      ? 'AIBuilder'
                      : activeSection === 'opc'
                        ? 'OPC'
                        : 'FDE'}
                    {' '}服务提供者
                  </p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('expert')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    上架我的个人服务（AI 评审自动上架） →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleExperts.map((exp) => {
                    const roleMeta = PRINCIPAL_ROLE_META[exp.principalType];
                    const aiEval = evaluateExpertService(exp);
                    const linkedPost = postByExpertId.get(exp.id);
                    const seedReviews = getSeedUserReviews('expert', exp.id, exp.name);
                    const target: MarketPostInteractionTarget = {
                      kind: 'expert',
                      entityId: exp.id,
                      title: `${exp.name} · ${exp.title}`,
                      summary: exp.outsourcingDomain || exp.bio,
                    };
                    return (
                      <article
                        key={exp.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-10 h-10 rounded-full inline-flex items-center justify-center text-xs font-bold text-white shrink-0"
                              style={{ backgroundColor: exp.avatarAccent }}
                            >
                              {exp.avatarInitials}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onInspectCreatorGroup({
                                      creatorName: exp.name,
                                      creatorRole: exp.title,
                                      creatorTags: exp.creatorTags,
                                      expertId: exp.id,
                                      zoneId: exp.primaryZoneId,
                                    })
                                  }
                                  className="text-sm font-bold text-slate-950 hover:text-blue-700 hover:underline truncate cursor-pointer"
                                >
                                  {exp.name}
                                </button>
                                <span
                                  className={`text-[11px] font-semibold shrink-0 ${roleMeta.textCls}`}
                                >
                                  {roleMeta.shortLabel}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="text-[11.5px] text-slate-500 truncate">
                                  {exp.title}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span>信誉 {exp.reputationScore}</span>
                                <span>·</span>
                                <span>已验收交付 {exp.completedProjects} 单</span>
                                {exp.ratingTier && (
                                  <>
                                    <span>·</span>
                                    <span className="font-semibold text-slate-700">
                                      评级 {exp.ratingTier}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <StarRatingRow stars={aiEval.stars} size="sm" />
                            <span className="font-mono tabular-nums text-xs font-bold text-slate-900">
                              {aiEval.stars.toFixed(1)}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {exp.outsourcingDomain || exp.bio}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span>专长：{exp.specialties.slice(0, 5).join(' · ')}</span>
                          {(exp.referenceRateLabel || exp.availabilityLabel) && (
                            <span className="font-mono tabular-nums text-slate-600">
                              {[exp.referenceRateLabel, exp.availabilityLabel]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          )}
                        </div>

                        <MarketCardSocialFooter
                          aiEval={aiEval}
                          seedReviews={seedReviews}
                          showUserReviewHighlight
                          linkedPost={linkedPost}
                          onToggleLike={() => onInteractMarketPost('like', target)}
                          onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
                          onSubmitComment={(content, rating) =>
                            onInteractMarketPost('comment', target, { content, rating })
                          }
                          onJumpToPost={onJumpToPost}
                          primaryAction={
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onInspectCreatorGroup({
                                    creatorName: exp.name,
                                    creatorRole: exp.title,
                                    creatorTags: exp.creatorTags,
                                    expertId: exp.id,
                                    zoneId: exp.primaryZoneId,
                                  })
                                }
                                className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 cursor-pointer"
                              >
                                主页与社区
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenHumanDm(exp.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>1v1 私聊</span>
                              </button>
                            </div>
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. 市场 · 机会 → 活动 */}
          {activeSection === 'event' && (
            <div className="space-y-3">
              {sortedEvents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无匹配的活动</p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('event')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    发起新活动（AI 评审自动上架） →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedEvents.map((ev) => {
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
                    const isMine = ev.hostName.includes('我') || ev.hostName === '林致远' || ev.hostName === 'Ronnie';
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
                      <article
                        key={ev.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        {/* Entity-First Event Header: Event Title & Ticket/Capacity Lead */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-800">
                                {EVENT_FORMAT_LABELS[ev.format]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="w-3 h-3 text-slate-400" />
                                <span>{ev.startTimeLabel}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>{ev.location}</span>
                              </span>
                              {vis === 'community_only' && sourceZone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>仅「{sourceZone.name}」内部可见</span>
                                  </span>
                                </>
                              )}
                              {vis === 'public_preview_members_only' && sourceZone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                                    <KeyRound className="w-3 h-3 shrink-0" />
                                    <span>公开展示 · 仅「{sourceZone.name}」成员可报名</span>
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-[15px] font-bold text-slate-950 leading-snug">
                              {ev.title}
                            </h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-base font-bold text-slate-950 leading-tight">
                              {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-slate-400 mt-0.5">
                              已报 {ev.registeredCount}/{ev.capacity}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{ev.summary}</p>

                        {ev.agenda.length > 0 && (
                          <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                            <span className="font-semibold text-slate-700 mr-1.5">议程：</span>
                            {ev.agenda.slice(0, 3).join(' · ')}
                          </div>
                        )}

                        <MarketCardByline
                          label="主办方"
                          publisher={publisher}
                          communityName={sourceZone?.name}
                          linkedPost={linkedPost}
                          onInspectPublisher={() =>
                            onInspectCreatorGroup({
                              creatorName: publisher.name,
                              creatorRole: publisher.role,
                              expertId: publisher.expertId,
                              zoneId: sourceZone?.id,
                            })
                          }
                          onJumpToPost={onJumpToPost}
                          extraSlot={
                            isMine && vis !== 'public' && onUpdateOpportunityVisibility ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOpportunityVisibility('event', ev.id, 'public')
                                }
                                className="text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                              >
                                转为全网公开
                              </button>
                            ) : undefined
                          }
                        />

                        <MarketCardSocialFooter
                          aiEval={aiEval}
                          linkedPost={linkedPost}
                          onToggleLike={() => onInteractMarketPost('like', target)}
                          onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
                          onSubmitComment={(content, rating) =>
                            onInteractMarketPost('comment', target, { content, rating })
                          }
                          onJumpToPost={onJumpToPost}
                          primaryAction={
                            requiresJoinFirst && sourceZone ? (
                              <button
                                type="button"
                                onClick={() => openCommunityAction(sourceZone, 'apply')}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-indigo-700 hover:bg-indigo-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>先申请入驻「{sourceZone.name}」</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isFull}
                                onClick={() => onToggleRegisterEvent(ev.id)}
                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-40 ${
                                  ev.registeredByMe
                                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                                }`}
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>
                                  {ev.registeredByMe
                                    ? '已报名（取消）'
                                    : isFull
                                      ? '名额已满'
                                      : '立即报名'}
                                </span>
                              </button>
                            )
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. 市场 · 机会 → 社区（长期线上/线下协作组织，面向 OPC / FDE / AIBuilder / Agent 团队招募） */}
          {activeSection === 'community' && (
            <div className="space-y-3">
              {/* Presence Mode Filter Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', label: '全部形态' },
                      { id: 'online', label: '纯线上' },
                      { id: 'offline', label: '线下实体' },
                      { id: 'hybrid', label: '线上线下混合' },
                    ] as { id: 'all' | CommunityPresenceMode; label: string }[]
                  ).map((opt) => {
                    const active = presenceFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPresenceFilter(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11.5px] cursor-pointer transition-colors ${
                          active
                            ? 'bg-slate-900 text-white font-semibold'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-slate-400">
                  社区为长期协作组织，申请入驻先由 @Nexa AI 助理匹配评估
                </span>
              </div>

              {sortedCommunities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无符合筛选条件的开放招募社区</p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('community')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    上架我的社区开放招募（AI 评审自动上架） →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedCommunities.map((zone) => {
                    const aiEval = evaluateCommunityService(zone, itemAiReviews[zone.id]);
                    const linkedPost = postByCommunityId.get(zone.id);
                    const seedReviews = getSeedUserReviews('community', zone.id, zone.name);
                    const mode: CommunityPresenceMode = zone.presenceMode || 'online';
                    const isJoined = joinedZoneIds.includes(zone.id);
                    const myPendingApp = spaceApplications.find(
                      (a) =>
                        a.zoneId === zone.id &&
                        a.humanExpertId === 'human_me' &&
                        a.status === 'pending',
                    );
                    const publisher = buildPublisherFromPost(linkedPost, {
                      name: zone.principalName,
                      role: `${zone.typeLabel} · 主理人`,
                      avatarCode: zone.shortCode,
                      avatarAccent: zone.accentColor,
                      timestamp: '长期招募',
                    });
                    const target: MarketPostInteractionTarget = {
                      kind: 'community',
                      entityId: zone.id,
                      title: `${zone.name} · 社区招募`,
                      summary: zone.recruitment?.recruitmentPitch || zone.tagline,
                    };

                    return (
                      <article
                        key={zone.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        {/* Entity-First Community Header */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  mode === 'offline'
                                    ? 'text-emerald-700'
                                    : mode === 'hybrid'
                                      ? 'text-blue-700'
                                      : 'text-indigo-700'
                                }`}
                              >
                                {mode === 'online' ? (
                                  <Globe className="w-3 h-3" />
                                ) : (
                                  <Building2 className="w-3 h-3" />
                                )}
                                <span>{PRESENCE_MODE_LABELS[mode]}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>{zone.resourceProfile?.city || zone.regionCulture}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{zone.focusDomains.slice(0, 3).join(' / ')}</span>
                            </div>
                            <h3 className="text-[15px] font-bold text-slate-950 leading-snug">
                              {zone.name}
                            </h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold text-slate-900">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              <span>{zone.memberCount} 人</span>
                            </div>
                            {zone.recruitment && (
                              <div className="font-mono tabular-nums text-[11px] text-emerald-700 font-medium">
                                开放 {zone.recruitment.openSlots} 席
                              </div>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {zone.recruitment?.recruitmentPitch || zone.tagline}
                        </p>

                        {/* Structured Long-Term Community Resources */}
                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 space-y-1 text-[11.5px] text-slate-600">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1 text-slate-800 font-medium">
                              <Building2 className="w-3 h-3 text-slate-500 shrink-0" />
                              <span>
                                {zone.resourceProfile?.hasOfficeSpace
                                  ? `线下工位：${zone.resourceProfile.officeNote || '提供固定工位'}`
                                  : '无固定线下工位（纯线上协同）'}
                              </span>
                            </span>
                            {zone.resourceProfile?.supportsCompanyRegistration && (
                              <span className="text-emerald-700 font-semibold">
                                ✓ 支持工位工商注册
                              </span>
                            )}
                          </div>
                          {zone.resourceProfile?.tokenComputeSupport && (
                            <div className="flex items-start gap-1 text-[11px] text-slate-500">
                              <Cpu className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                              <span>算力 / Token：{zone.resourceProfile.tokenComputeSupport}</span>
                            </div>
                          )}
                          {zone.resourceProfile?.opportunityFeedNote && (
                            <div className="text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">长期商机：</span>
                              {zone.resourceProfile.opportunityFeedNote}
                            </div>
                          )}
                        </div>

                        {/* Target Labor Roles */}
                        {zone.recruitment && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                            <div>
                              <span className="font-semibold text-slate-700">招募角色：</span>
                              <span>{zone.recruitment.targetRoles.join(' / ')}</span>
                            </div>
                            {zone.recruitment.entryRequirement && (
                              <span className="text-slate-400 truncate max-w-md">
                                门槛：{zone.recruitment.entryRequirement}
                              </span>
                            )}
                          </div>
                        )}

                        <MarketCardByline
                          label="主理人"
                          publisher={publisher}
                          linkedPost={linkedPost}
                          onInspectPublisher={() =>
                            onInspectCreatorGroup({
                              creatorName: zone.principalName,
                              creatorRole: `${zone.name} · 主理人`,
                              zoneId: zone.id,
                            })
                          }
                          onJumpToPost={onJumpToPost}
                        />

                        <MarketCardSocialFooter
                          aiEval={aiEval}
                          seedReviews={seedReviews}
                          showUserReviewHighlight
                          linkedPost={linkedPost}
                          onToggleLike={() => onInteractMarketPost('like', target)}
                          onToggleBookmark={() => onInteractMarketPost('bookmark', target)}
                          onSubmitComment={(content, rating) =>
                            onInteractMarketPost('comment', target, { content, rating })
                          }
                          onJumpToPost={onJumpToPost}
                          primaryAction={
                            isJoined ? (
                              <button
                                type="button"
                                onClick={() => onEnterAiGroupChat?.(zone.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-xs font-semibold text-blue-700 cursor-pointer"
                              >
                                <span>进入社区群</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            ) : myPendingApp ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50/70 text-[11.5px] font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {myPendingApp.aiAssessment
                                    ? `AI 匹配 ${myPendingApp.aiAssessment.matchScore} 分 · 待主理人审批`
                                    : '已提交申请 · 待主理人审批'}
                                </span>
                              </span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openCommunityAction(zone, 'consult')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>咨询主理人</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openCommunityAction(zone, 'apply')}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>向 AI 助理申请入驻</span>
                                </button>
                              </div>
                            )
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Modal 1: Autonomous AI Gatekeeper Submission & Live Verdict */}
      <ModalShell
        open={submitOpen}
        title={
          listingType === 'agent' || listingType === 'expert'
            ? '上架服务供给 · AI 自动评审'
            : '发布机会招募 · AI 自动评审'
        }
        subtitle={
          listingType === 'agent' || listingType === 'expert'
            ? 'Agents 与个人服务（AIBuilder / OPC / FDE）统一提交 @市场准入评审官 评分（≥ 75 分自动上架「市场 · 服务」，不推送至交流）。'
            : '支持从「交流动态」导入现成内容，或新建项目/社区/产品合作/活动提交 @市场准入评审官 评分（≥ 75 分自动上架「市场 · 机会」）。'
        }
        onClose={resetFormAndClose}
        maxWidthClass="max-w-xl"
      >
          <form onSubmit={handleSubmitForAiReview} className="space-y-4">
            {/* Two-Sided Listing Type Switcher (机会需求侧 vs 服务供给侧) */}
            <div className="space-y-2 border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">发布机会</span>
                {(
                  [
                    { id: 'project', label: '项目' },
                    { id: 'community', label: '社区' },
                    { id: 'product', label: '产品合作' },
                    { id: 'event', label: '活动' },
                  ] as { id: MarketListingReviewType; label: string }[]
                ).map((tab) => {
                  const active = listingType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setListingType(tab.id);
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
                <span className="text-slate-200 mx-1" aria-hidden="true">
                  |
                </span>
                <span className="text-[11px] font-semibold text-slate-400 mr-1">上架服务</span>
                {(
                  [
                    { id: 'agent', label: '专业 Agents' },
                    { id: 'expert', label: '个人服务' },
                  ] as { id: MarketListingReviewType; label: string }[]
                ).map((tab) => {
                  const active = listingType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setListingType(tab.id);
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

            {/* Unified Visibility Scope Picker (Plan A: 公域 / 仅指定社区 / 公开引流·成员专享) */}
            {(listingType === 'project' ||
              listingType === 'product' ||
              listingType === 'event') && (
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
                        ? '仅该社区成员可在「市场 · 机会」与「空间 · 社区」看到（带私域锁标），对非成员完全隐藏，不推送公域交流动态。'
                        : '全网均可在「市场 · 机会」预览，非成员点击申请/报名时将自动引导先申请入驻该社区。'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Supply Boundary Notice for Agents & Personal Services vs Quick-Import from 交流动态 */}
            {listingType === 'agent' || listingType === 'expert' ? (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11.5px] text-slate-600 flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  服务供给（Agents / AIBuilder / OPC / FDE）统一在「市场 · 服务」经 AI 评审官核验上架，不向交流动态推送供应广告。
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

            {/* Form Fields per Type */}
            {listingType === 'project' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    协作目的 *
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'human-agent', label: '项目外包' },
                        { id: 'pure-agent', label: 'Agent 招募' },
                        { id: 'any', label: '外包 / 招募均可' },
                      ] as { id: 'any' | ServiceMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setProjServiceMode(opt.id)}
                        className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          projServiceMode === opt.id
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    项目标题 *
                  </label>
                  <input
                    type="text"
                    required
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="例：SaaS 多租户 Stripe 计费与 Webhook 自动对账模块"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    交付范围与验收标准 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={projSummary}
                    onChange={(e) => setProjSummary(e.target.value)}
                    placeholder="请写明背景、具体交付产物、技术栈与验收方式（越清晰越容易通过 AI 评审）"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      预算（USD）*
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={projBudget}
                      onChange={(e) => setProjBudget(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      预计周期（天）*
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={projDays}
                      onChange={(e) => setProjDays(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    所需角色（逗号分隔）
                  </label>
                  <input
                    type="text"
                    value={projRoles}
                    onChange={(e) => setProjRoles(e.target.value)}
                    placeholder="全栈 FDE, QA Agent"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {listingType === 'agent' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    选择要上架的 Agent *
                  </label>
                  <select
                    value={selectedAgentId}
                    onChange={(e) => setSelectedAgentId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                  >
                    {candidateAgents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.handle} · {a.name}（{a.runtimeAgent} / {formatUsd(a.projectPriceUsd)}）
                        {a.isListedInMarket ? ' [已在架]' : ' [待上架]'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    能力边界与交付说明 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={agentPitchNote}
                    onChange={(e) => setAgentPitchNote(e.target.value)}
                    placeholder="请说明该 Agent 适用的真实任务场景、输入输出规范及验收指标（例：自动完成 TypeScript PR 安全审计并输出修复补丁）"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {listingType === 'expert' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    服务身份分类 *
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'aibuilder', label: 'AIBuilder（产品共创）' },
                        { id: 'opc', label: 'OPC（一人公司）' },
                        { id: 'fde', label: 'FDE（前线交付）' },
                      ] as { id: PrincipalRoleType; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExpRole(opt.id)}
                        className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          expRole === opt.id
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    服务头衔 / 履约定位 *
                  </label>
                  <input
                    type="text"
                    required
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="例：前线交付工程师 · 企业级多 Agent 工作流与私有化落地"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    承接方向与交付承诺 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={expDomain}
                    onChange={(e) => setExpDomain(e.target.value)}
                    placeholder="说明你擅长承接的项目类型、交付形态（如源码+文档+回归评测）、典型交付周期与过往案例"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      参考报价
                    </label>
                    <input
                      type="text"
                      value={expRate}
                      onChange={(e) => setExpRate(e.target.value)}
                      placeholder="$1,800 - $4,500 / 项目"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      当前可接单档期
                    </label>
                    <input
                      type="text"
                      value={expAvailability}
                      onChange={(e) => setExpAvailability(e.target.value)}
                      placeholder="本周起可承接 1 个项目"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    核心技术栈与专长标签（逗号分隔）
                  </label>
                  <input
                    type="text"
                    value={expSpecialties}
                    onChange={(e) => setExpSpecialties(e.target.value)}
                    placeholder="多 Agent 编排, TypeScript 全栈, RAG 评测"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    个人简介 / 履约背书（可选）
                  </label>
                  <input
                    type="text"
                    value={expBio}
                    onChange={(e) => setExpBio(e.target.value)}
                    placeholder="例：已交付 8 个生产级 AI 工作流，支持 7 天快速 MVP 验证"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {listingType === 'product' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      产品名称 *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="例：TraceBench"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      分类
                    </label>
                    <select
                      value={prodCategory}
                      onChange={(e) =>
                        setProdCategory(e.target.value as CommunityProductCategory)
                      }
                      className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                    >
                      {(Object.keys(PRODUCT_CATEGORY_LABELS) as CommunityProductCategory[]).map(
                        (cat) => (
                          <option key={cat} value={cat}>
                            {PRODUCT_CATEGORY_LABELS[cat]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    本次招募方向（可多选）*
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {PRODUCT_RECRUIT_MODES.map((mode) => {
                      const selected = prodRecruitModes.includes(mode);
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            setProdRecruitModes((prev) =>
                              prev.includes(mode)
                                ? prev.length > 1
                                  ? prev.filter((item) => item !== mode)
                                  : prev
                                : [...prev, mode],
                            )
                          }
                          className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            selected
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {PRODUCT_RECRUIT_MODE_LABELS[mode]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      合作回报 / 权益说明 *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodRecruitReward}
                      onChange={(e) => setProdRecruitReward(e.target.value)}
                      placeholder="例：分销 30% 分成 · 共创署名 + 终身 Pro 权益"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      开放席位
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={prodRecruitSlots}
                      onChange={(e) => setProdRecruitSlots(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    一句话定位 *
                  </label>
                  <input
                    type="text"
                    required
                    value={prodTagline}
                    onChange={(e) => setProdTagline(e.target.value)}
                    placeholder="例：面向多 Agent 协作链路的开源回归评测与成本监控面板"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      定价模式
                    </label>
                    <select
                      value={prodPricing}
                      onChange={(e) =>
                        setProdPricing(
                          e.target.value as '开源免费' | 'Freemium' | '商业订阅',
                        )
                      }
                      className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                    >
                      <option value="开源免费">开源免费</option>
                      <option value="Freemium">Freemium</option>
                      <option value="商业订阅">商业订阅</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      产品官网 / GitHub 链接（供体验验证）
                    </label>
                    <input
                      type="url"
                      value={prodUrl}
                      onChange={(e) => setProdUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    核心亮点与合作场景 *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={prodSummary}
                    onChange={(e) => setProdSummary(e.target.value)}
                    placeholder="说明解决了什么具体问题、希望合作者协助推进哪些共创/推广/评测目标"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    特性标签（逗号分隔，可选）
                  </label>
                  <input
                    type="text"
                    value={prodHighlights}
                    onChange={(e) => setProdHighlights(e.target.value)}
                    placeholder="MCP 兼容, 一键 Docker 部署, 实时成本告警"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {listingType === 'event' && (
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
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      报名费（CNY，0 即免费）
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

            {listingType === 'community' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    选择要上架招募的私有社区 *
                  </label>
                  <select
                    value={commZoneId}
                    onChange={(e) => setCommZoneId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                  >
                    {managedPrivateZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}（{z.memberCount} 人{z.recruitment?.listedInMarket ? ' · 已上架可更新' : ' · 未上架'}）
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      社区形态 *
                    </label>
                    <select
                      value={commPresence}
                      onChange={(e) => {
                        const next = e.target.value as CommunityPresenceMode;
                        setCommPresence(next);
                        if (next === 'online') setCommHasOffice(false);
                        else setCommHasOffice(true);
                      }}
                      className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                    >
                      <option value="online">纯线上协作社区</option>
                      <option value="offline">线下实体园区 / 空间</option>
                      <option value="hybrid">线上线下混合社区</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      所在城市 / 位置 *
                    </label>
                    <input
                      type="text"
                      required
                      value={commCity}
                      onChange={(e) => setCommCity(e.target.value)}
                      placeholder="例：上海 · 张江 / 杭州 · 良渚 / 线上分布式"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={commHasOffice}
                      onChange={(e) => setCommHasOffice(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>提供线下办公工位</span>
                  </label>
                  {commHasOffice && (
                    <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={commSupportsReg}
                        onChange={(e) => setCommSupportsReg(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>支持工位工商注册</span>
                    </label>
                  )}
                </div>

                {commHasOffice && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      线下办公点说明
                    </label>
                    <input
                      type="text"
                      value={commOfficeNote}
                      onChange={(e) => setCommOfficeNote(e.target.value)}
                      placeholder="例：张江科学城模力社区 30 席免费工位 + 周四路演厅"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      算力 / Token 资源支持
                    </label>
                    <input
                      type="text"
                      value={commComputeNote}
                      onChange={(e) => setCommComputeNote(e.target.value)}
                      placeholder="例：共享 API Token 池与算力券"
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      拟招募席位
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={commOpenSlots}
                      onChange={(e) => setCommOpenSlots(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    招募角色（多选）*
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMUNITY_RECRUIT_ROLES.map((role) => {
                      const active = commTargetRoles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() =>
                            setCommTargetRoles((prev) =>
                              prev.includes(role)
                                ? prev.length > 1
                                  ? prev.filter((r) => r !== role)
                                  : prev
                                : [...prev, role],
                            )
                          }
                          className={`h-7 px-2.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    社区招募说明与长期协作方向 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={commPitch}
                    onChange={(e) => setCommPitch(e.target.value)}
                    placeholder="请写明社区长期业务方向、可提供的订单/算力/空间资源，以及希望吸纳哪类 OPC/FDE/AIBuilder 共创"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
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
        title={
          isServiceMode
            ? `市场 · 服务（${sectionMeta.title}）AI 准入与选型标准`
            : `市场 · 机会（${sectionMeta.title}）AI 准入与撮合标准`
        }
        subtitle={
          isServiceMode
            ? '供给侧不设人工运营岗位，由 @市场准入评审官 核验能力边界、交付实绩与报价档期（≥ 75 分独立上架市场 · 服务，不向交流区发广告）。'
            : '机会侧不设人工运营岗位，由 @市场准入评审官 核验招募真实性与预算/回报透明度，并由 AI 经纪人负责申请初筛与双向撮合。'
        }
        onClose={() => setRubricOpen(false)}
        maxWidthClass="max-w-xl"
      >
          <div className="space-y-5">
            {/* Active Side Matching Focus */}
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-950 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {isServiceMode
                    ? `当前模块「${sectionMeta.title}」· AI 供给核验与选型逻辑`
                    : `当前模块「${sectionMeta.title}」· AI 机会核验与经纪人撮合逻辑`}
                </span>
              </div>
              <p className="text-[11.5px] text-emerald-800 leading-relaxed">
                {activeSection === 'project'
                  ? '重点核验项目交付范围、预算与周期是否可执行；外包/Agent 申请先由 @Nexa AI 助理做能力与风险初筛，达标后再推送发起人项目群。'
                  : activeSection === 'community'
                    ? '重点核验社区线上/线下资源、办公空间与招募角色是否真实；入驻申请先由 AI 助理评估契合度，减少无效沟通。'
                    : activeSection === 'product'
                      ? '重点核验产品体验链接、共创/分销/体验/众筹回报机制与席位说明；支持按合作方向精准撮合共创与推广伙伴。'
                      : activeSection === 'event'
                        ? '重点核验活动时间、地点、议程深度与主办方背景；按领域兴趣推荐高价值线上直播与线下共创活动。'
                        : activeSection === 'agents'
                          ? '重点核验 Agent 的运行模型、工具边界、历史验收单数与按项目报价；仅在市场 · 服务独立曝光，不推送至交流动态。'
                          : '重点核验个人服务提供者的实战履历、承接方向、参考报价与当前档期；供雇主/发起方通过 AI 选型撮合快速对接。'}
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
                          {ag.handle} · {ag.name}（{ag.runtimeAgent} · {formatUsd(ag.projectPriceUsd)}/项）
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

      {/* Modal 4: Consult Community Principal OR Apply to Join via AI Assistant */}
      <ModalShell
        open={Boolean(communityActionModal && activeModalCommunity)}
        title={
          activeModalCommunity
            ? communityActionModal?.mode === 'apply'
              ? `AI 入驻匹配评估 · ${activeModalCommunity.name}`
              : `咨询社区主理人 · ${activeModalCommunity.name}`
            : '社区咨询与 AI 入驻申请'
        }
        subtitle={
          communityActionModal?.mode === 'apply'
            ? '社区为私密长期协作组织：申请将先由 @Nexa AI 助理评估角色与资源匹配度，推入主理人审批队列，通过后自动入群并解锁社区资源。'
            : '咨询仅面向主理人私信或公域讨论区问答，未审批前不直接进入私有社区群。'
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
            {/* Community Brief */}
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  主理人：{activeModalCommunity.principalName}
                </span>
                <span className="text-[11px] font-medium text-slate-600">
                  {PRESENCE_MODE_LABELS[activeModalCommunity.presenceMode || 'online']} ·{' '}
                  {activeModalCommunity.resourceProfile?.city || activeModalCommunity.regionCulture}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                {activeModalCommunity.recruitment?.recruitmentPitch || activeModalCommunity.tagline}
              </p>
              {activeModalCommunity.recruitment && (
                <div className="text-[11px] text-slate-500">
                  招募方向：{activeModalCommunity.recruitment.targetRoles.join(' / ')} · 开放{' '}
                  {activeModalCommunity.recruitment.openSlots} 席
                </div>
              )}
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
                <span>向 AI 助理申请入驻</span>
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
                <MessageSquare className="w-3.5 h-3.5" />
                <span>咨询主理人</span>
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
                    <div className="font-bold text-slate-950">咨询已发送至社区公开讨论区</div>
                    <p>
                      提问已同步到对应「交流动态」供主理人回复，未直接加入私有社区群。
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {activeCommunityPrincipalExpert && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHumanDm(activeCommunityPrincipalExpert.id);
                        setCommunityActionModal(null);
                        setCommActionDone(false);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>私信主理人（{activeCommunityPrincipalExpert.name}）</span>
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

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={commNeedsOffice}
                    onChange={(e) => setCommNeedsOffice(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>需要申请社区线下办公工位 / 注册支持</span>
                </label>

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
                    个人方向、代表作与长期共建说明 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={commApplyNote}
                    onChange={(e) => setCommApplyNote(e.target.value)}
                    placeholder="请说明你的主攻赛道、过往已上线产品或交付项目案例，以及希望在社区中参与哪类长期协作（AI 助理将据此评估匹配度）"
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
                    <span>提交给 AI 助理评估入驻</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeCommunityPrincipalExpert && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        直接 1v1 私信主理人：{activeCommunityPrincipalExpert.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        了解工位政策、项目分润或入驻门槛，不直接入群
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHumanDm(activeCommunityPrincipalExpert.id);
                        setCommunityActionModal(null);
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
                    或在公域招募帖下留言咨询 *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={commConsultNote}
                    onChange={(e) => setCommConsultNote(e.target.value)}
                    placeholder="询问社区线下工位空余、算力补贴门槛、近期商机池或例会安排"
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
                    <span>发送公开咨询</span>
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
    </div>
  );
}
