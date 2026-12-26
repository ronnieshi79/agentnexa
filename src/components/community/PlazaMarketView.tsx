import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowBigUp,
  ArrowDownWideNarrow,
  ArrowUpRight,
  Bot,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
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
  CommunityProduct,
  CommunityProductCategory,
  ExpertAgent,
  HumanExpert,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  ServiceMarketSection,
  ServiceMode,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  computeUserRatingSummary,
  evaluateAgentService,
  evaluateEventService,
  evaluateExpertService,
  evaluateProductService,
  evaluateProjectService,
  getSeedUserReviews,
} from '../../utils/marketEvaluation';
import { PRINCIPAL_ROLE_META } from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';
import type { CreatorPreviewTarget } from './CreatorGroupPreviewModal';
import {
  MarketCardPublisherRow,
  MarketCardSocialFooter,
  StarRatingRow,
  type PublisherMeta,
} from './MarketCardFooter';

export interface MarketPostInteractionTarget {
  kind: 'project' | 'agent' | 'product' | 'expert' | 'event';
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
  onToggleUpvoteProduct: (productId: string) => void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
  onPublishZoneProject: (input: {
    zoneId: string;
    title: string;
    summary: string;
    budgetUsd: number;
    durationDays: number;
    requiredRoles: string[];
    serviceModePref?: 'any' | ServiceMode;
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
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
  project: '项目外包 / Agent 招募',
  agent: '专业 Agent',
  product: 'AI 产品',
  event: '活动',
};

function getProjectIntentMeta(pref: 'any' | ServiceMode): {
  label: string;
  applyBtnLabel: string;
  accentCls: string;
} {
  if (pref === 'pure-agent') {
    return {
      label: 'Agent 招募',
      applyBtnLabel: '申请 Agent 服务',
      accentCls: 'text-indigo-700',
    };
  }
  if (pref === 'human-agent') {
    return {
      label: '项目外包',
      applyBtnLabel: '申请承接 / 派驻 Agent',
      accentCls: 'text-emerald-700',
    };
  }
  return {
    label: '项目外包 / Agent 招募',
    applyBtnLabel: '申请承接 / Agent 服务',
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
    subtitle: string;
    defaultListingType: MarketListingReviewType;
    searchPlaceholder: string;
    icon: typeof Rocket;
  }
> = {
  project: {
    title: '项目',
    subtitle: '开放协作与外包需求，需明确交付范围、预算与周期，经 AI 评审官验证后自动上架。',
    defaultListingType: 'project',
    searchPlaceholder: '搜索项目或输入需求让 AI 撮合（例：出海 SaaS 支付与 webhook 对接）...',
    icon: Rocket,
  },
  agent: {
    title: 'Agents',
    subtitle: '可按项目签约交付的异构专业 Agent，由 AI 评审官核验能力边界与交付场景后自动上架。',
    defaultListingType: 'agent',
    searchPlaceholder: '搜索 Agent 或描述任务（例：PR Review、契约测试、前端切图）...',
    icon: Bot,
  },
  product: {
    title: '产品',
    subtitle: 'AI 原住民构建的工具、开源项目与垂直应用，由 AI 评审官校验产品定位与可验证信息后自动上架。',
    defaultListingType: 'product',
    searchPlaceholder: '搜索 AI 产品、工具或输入使用场景...',
    icon: Package,
  },
  expert: {
    title: 'FDE',
    subtitle: '基于真实项目交付记录与信誉分自然呈现的 FDE、AIBuilder 与 OPC 独立专家。',
    defaultListingType: 'project',
    searchPlaceholder: '搜索 FDE 擅长领域（例：Agent 架构、企业私有部署、出海增长）...',
    icon: Briefcase,
  },
  event: {
    title: '活动',
    subtitle: '面向 AI 原住民的技术拆解、实战工作坊与线下交流，需具备清晰议程与时间地点，由 AI 自动审核上架。',
    defaultListingType: 'event',
    searchPlaceholder: '搜索活动主题、城市或工作坊...',
    icon: CalendarDays,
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
          ? '包含可核验的交付参数、链接或执行边界。'
          : listingType === 'project'
            ? '请明确预算（≥$100）、周期、交付物与所需角色。'
            : listingType === 'product'
              ? '建议补充可访问的产品链接（https://）及核心功能亮点。'
              : listingType === 'event'
                ? '请补充具体举办时间、地点/线上地址与议程要点。'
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
  onToggleUpvoteProduct,
  onPublishProduct,
  onPublishZoneProject,
  onClaimZoneProject,
  onPublishEvent,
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

  // Product form
  const [prodName, setProdName] = useState('');
  const [prodTagline, setProdTagline] = useState('');
  const [prodSummary, setProdSummary] = useState('');
  const [prodCategory, setProdCategory] = useState<CommunityProductCategory>('dev_tool');
  const [prodPricing, setProdPricing] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [prodUrl, setProdUrl] = useState('');
  const [prodHighlights, setProdHighlights] = useState('');

  // Event form
  const [evTitle, setEvTitle] = useState('');
  const [evFormat, setEvFormat] = useState<CommunityEventFormat>('online_live');
  const [evStartTime, setEvStartTime] = useState('本周六 20:00 - 21:30');
  const [evLocation, setEvLocation] = useState('腾讯会议 / 线上直播间');
  const [evPriceCny, setEvPriceCny] = useState('0');
  const [evCapacity, setEvCapacity] = useState('80');
  const [evSummary, setEvSummary] = useState('');
  const [evAgenda, setEvAgenda] = useState('');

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

  const listedAgents = useMemo(() => agents.filter((a) => a.isListedInMarket), [agents]);
  const fdeExperts = useMemo(() => humanExperts.filter((h) => !h.isCurrentUser), [humanExperts]);

  const normalizedQuery = searchKeyword.trim().toLowerCase();

  const filteredProjects = useMemo(() => {
    if (!normalizedQuery) return projects;
    return projects.filter((p) =>
      `${p.title} ${p.summary} ${(p.requiredRoles || []).join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [projects, normalizedQuery]);

  const filteredAgents = useMemo(() => {
    if (!normalizedQuery) return listedAgents;
    return listedAgents.filter((a) =>
      `${a.handle} ${a.name} ${a.title} ${a.runtimeAgent} ${a.skills.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [listedAgents, normalizedQuery]);

  const filteredProducts = useMemo(() => {
    if (!normalizedQuery) return products;
    return products.filter((p) =>
      `${p.name} ${p.tagline} ${p.summary} ${PRODUCT_CATEGORY_LABELS[p.category]} ${p.highlights.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [products, normalizedQuery]);

  const filteredExperts = useMemo(() => {
    if (!normalizedQuery) return fdeExperts;
    return fdeExperts.filter((e) =>
      `${e.name} ${e.title} ${e.outsourcingDomain || ''} ${e.specialties.join(' ')} ${e.bio}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [fdeExperts, normalizedQuery]);

  const filteredEvents = useMemo(() => {
    if (!normalizedQuery) return events;
    return events.filter((ev) =>
      `${ev.title} ${ev.summary} ${ev.location} ${ev.hostName} ${ev.tags.join(' ')} ${ev.agenda.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [events, normalizedQuery]);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const expertMap = useMemo(() => new Map(humanExperts.map((h) => [h.id, h])), [humanExperts]);
  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  // Synchronized lookup maps linking Service Market entities to their origin 交流动态 CommunityPost
  const {
    postByProjectId,
    postByAgentId,
    postByProductId,
    postByExpertId,
    postByEventId,
  } = useMemo(() => {
    const byProject = new Map<string, CommunityPost>();
    const byAgent = new Map<string, CommunityPost>();
    const byProduct = new Map<string, CommunityPost>();
    const byExpert = new Map<string, CommunityPost>();
    const byEvent = new Map<string, CommunityPost>();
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
    }
    return {
      postByProjectId: byProject,
      postByAgentId: byAgent,
      postByProductId: byProduct,
      postByExpertId: byExpert,
      postByEventId: byEvent,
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

  const activeSectionCount =
    activeSection === 'project'
      ? sortedProjects.length
      : activeSection === 'agent'
        ? sortedAgents.length
        : activeSection === 'product'
          ? sortedProducts.length
          : activeSection === 'expert'
            ? sortedExperts.length
            : sortedEvents.length;

  const openSubmitModal = (preset?: MarketListingReviewType) => {
    setListingType(preset || sectionMeta.defaultListingType);
    setReviewResult(null);
    setPublishedSuccess(false);
    setSubmitOpen(true);
  };

  const matchScope: PlazaMatchItemType = activeSection;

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
    let createdId = '';
    if (listingType === 'project') {
      const roles = projRoles
        .split(/[,，、/]/)
        .map((r) => r.trim())
        .filter(Boolean);
      createdId = onPublishZoneProject({
        zoneId: 'zone_public',
        title: projTitle.trim(),
        summary: projSummary.trim(),
        budgetUsd: Math.max(100, Number(projBudget) || 1000),
        durationDays: Math.max(1, Number(projDays) || 7),
        requiredRoles: roles.length > 0 ? roles : ['AIBuilder'],
        serviceModePref: projServiceMode,
      });
      onChangeSection('project');
    } else if (listingType === 'agent') {
      const target = agentMap.get(selectedAgentId) || candidateAgents[0];
      if (target) {
        createdId = target.id;
        onListAgentInMarket(target.id, agentPitchNote.trim());
      }
      onChangeSection('agent');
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
        sourceZoneId: 'zone_public',
        highlights: highlights.length > 0 ? highlights : undefined,
      });
      onChangeSection('product');
    } else {
      const agendaList = evAgenda
        .split(/\n|;|；/)
        .map((a) => a.trim())
        .filter(Boolean);
      const priceNum = Math.max(0, Number(evPriceCny) || 0);
      createdId = onPublishEvent({
        zoneId: 'zone_public',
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
      });
      onChangeSection('event');
    }

    if (createdId) {
      setItemAiReviews((prev) => ({ ...prev, [createdId]: result }));
    }
    setPublishedSuccess(true);
  };

  // Eligible existing 交流动态 posts for 1-click quick publishing into Service Market
  const quickImportPosts = useMemo(() => {
    const matched = communityPosts.filter((p) => {
      if (listingType === 'project') {
        return p.type === 'project' || p.type === 'discussion' || Boolean(p.linkedProjectId);
      }
      if (listingType === 'agent') {
        return p.type === 'agn_recommend' || Boolean(p.linkedAgentId);
      }
      if (listingType === 'product') {
        return p.type === 'product' || Boolean(p.linkedProductId);
      }
      return p.type === 'event' || Boolean(p.linkedEventId);
    });
    const list = matched.length >= 2 ? matched : [...matched, ...communityPosts.filter((p) => !matched.includes(p))];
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
    } else {
      const linkedEv = post.linkedEventId ? eventMap.get(post.linkedEventId) : undefined;
      setEvTitle(linkedEv?.title || cleanTitle);
      setEvSummary(linkedEv?.summary || post.content);
      if (linkedEv?.startTimeLabel) setEvStartTime(linkedEv.startTimeLabel);
      if (linkedEv?.location) setEvLocation(linkedEv.location);
      if (linkedEv?.agenda?.length) setEvAgenda(linkedEv.agenda.join('\n'));
    }
  };

  const openProjectAction = (proj: ZoneProjectOpportunity, mode: 'apply' | 'consult') => {
    setProjectActionModal({ projectId: proj.id, mode });
    setProjectActionDone(false);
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

  const handleSubmitProjectAction = (e: FormEvent) => {
    e.preventDefault();
    if (!activeModalProject || !projectActionModal) return;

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
      onInteractMarketPost('comment', target, { content: `【项目咨询】${text}` });
      setProjectEngagementLog((prev) => ({
        ...prev,
        [activeModalProject.id]: [
          ...(prev[activeModalProject.id] || []),
          { id: `eng_${Date.now()}`, mode: 'consult', summary: `咨询：${text}`, timestamp: nowLabel },
        ],
      }));
    } else {
      const pickedAgent =
        privateAgents.find((a) => a.id === applyAgentId) ||
        agents.find((a) => a.id === applyAgentId);
      const quoteStr = applyQuoteUsd ? `报价参考 ${formatUsd(Number(applyQuoteUsd) || 0)}` : '';
      const daysStr = applyDeliveryDays ? `${applyDeliveryDays}天交付` : '';
      const header =
        applyKind === 'agent_service' && pickedAgent
          ? `【申请派驻 Agent：${pickedAgent.handle}】`
          : '【申请项目外包承接】';
      const detail = applyNote.trim() || '可按要求里程碑交付并提交可验收 Artifact。';
      const fullText = `${header}${[quoteStr, daysStr].filter(Boolean).join(' · ')} — ${detail}`;
      onInteractMarketPost('comment', target, { content: fullText });
      setProjectEngagementLog((prev) => ({
        ...prev,
        [activeModalProject.id]: [
          ...(prev[activeModalProject.id] || []),
          {
            id: `eng_${Date.now()}`,
            mode: 'apply',
            summary:
              applyKind === 'agent_service' && pickedAgent
                ? `已申请派驻 ${pickedAgent.handle}`
                : '已提交项目外包承接申请',
            timestamp: nowLabel,
          },
        ],
      }));
    }
    setProjectActionDone(true);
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
              <span>AI 撮合</span>
            </button>
          </form>

          {/* Objective AI & User-Rating Sort Bar (Zero Human Intervention) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/75 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1.5">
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
                    className={`px-2.5 py-1 rounded-md text-[11.5px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <button
                type="button"
                onClick={() => setRubricOpen(true)}
                className="inline-flex items-center gap-1 hover:text-emerald-700 cursor-pointer transition-colors"
                title="查看 AI 准入标准与评审记录"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>AI 评审与用户评价驱动 · 准入标准</span>
              </button>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                共 {activeSectionCount} 项
              </span>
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

        {/* Active Secondary Menu Section Content */}
        <section className="pb-10">
          {/* 1. 项目 */}
          {activeSection === 'project' && (
            <>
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
                        <MarketCardPublisherRow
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

                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className={`font-semibold ${intentMeta.accentCls}`}>
                                {intentMeta.label}
                              </span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                周期 {proj.durationDays} 天
                              </span>
                              <span>·</span>
                              <span>
                                招募角色：{(proj.requiredRoles || []).join(' / ') || '全栈 AIBuilder'}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-950">{proj.title}</h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-sm font-bold text-slate-950">
                              {formatUsd(proj.budgetUsd)}
                            </div>
                            <div className="text-[11px] text-slate-400">预算参考</div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{proj.summary}</p>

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
                                onClick={() => onJumpToKanban(proj.linkedWorkspaceId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                <span>进入项目群</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openProjectAction(proj, 'consult')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>咨询</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProjectAction(proj, 'apply')}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                                >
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
            </>
          )}

          {/* 2. Agents */}
          {activeSection === 'agent' && (
            <>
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
                        <MarketCardPublisherRow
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

                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-xs font-bold text-white shrink-0"
                              style={{ backgroundColor: agent.avatarAccent }}
                            >
                              {agent.avatarCode}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-950 truncate">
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
                            <div className="font-mono tabular-nums text-sm font-bold text-slate-950">
                              {formatUsd(agent.projectPriceUsd)}
                            </div>
                            <div className="text-[10.5px] text-slate-400">按项目签约</div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {agent.title} — {agent.skills.slice(0, 5).join(' · ')}
                        </p>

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
            </>
          )}

          {/* 3. 产品 */}
          {activeSection === 'product' && (
            <>
              {sortedProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center space-y-2">
                  <p className="text-xs text-slate-500">暂无匹配的 AI 产品</p>
                  <button
                    type="button"
                    onClick={() => openSubmitModal('product')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    提交我的 AI 产品（AI 评审上架） →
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
                    return (
                      <article
                        key={prod.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        <MarketCardPublisherRow
                          publisher={publisher}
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
                        />

                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-slate-500">
                              {PRODUCT_CATEGORY_LABELS[prod.category]} · {prod.pricingModel}
                              {prod.highlights.length > 0 && (
                                <span className="text-slate-400">
                                  {' · '}
                                  {prod.highlights.slice(0, 3).join(' · ')}
                                </span>
                              )}
                            </div>
                            <h3 className="text-sm font-bold text-slate-950 truncate mt-0.5">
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
                              {prod.websiteUrl && (
                                <a
                                  href={prod.websiteUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-blue-700 whitespace-nowrap"
                                >
                                  <span>体验产品</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* 4. FDE / 服务（突出用户验收评价 + AI 客观评星 + 动态互动） */}
          {activeSection === 'expert' && (
            <>
              {sortedExperts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-500">
                  暂无匹配的 FDE / 个人服务者
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedExperts.map((exp) => {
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
                        <div className="text-[11px] text-slate-400">
                          专长：{exp.specialties.slice(0, 5).join(' · ')}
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
            </>
          )}

          {/* 5. 活动 */}
          {activeSection === 'event' && (
            <>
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
                        <MarketCardPublisherRow
                          publisher={publisher}
                          linkedPost={linkedPost}
                          onInspectPublisher={() =>
                            onInspectCreatorGroup({
                              creatorName: publisher.name,
                              creatorRole: publisher.role,
                              expertId: publisher.expertId,
                            })
                          }
                          onJumpToPost={onJumpToPost}
                        />

                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-800">
                                {EVENT_FORMAT_LABELS[ev.format]}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="w-3 h-3 text-slate-400" />
                                <span>{ev.startTimeLabel}</span>
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>{ev.location}</span>
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-950">{ev.title}</h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-sm font-bold text-slate-950">
                              {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-slate-400">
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
                                {ev.registeredByMe ? '已报名（取消）' : isFull ? '名额已满' : '立即报名'}
                              </span>
                            </button>
                          }
                        />
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Modal 1: Autonomous AI Gatekeeper Submission & Live Verdict */}
      <ModalShell
        open={submitOpen}
        title="发布服务 · AI 自动评审上架"
        subtitle="支持直接从「交流动态」快捷导入现成内容，或新建服务提交 @市场准入评审官 自动评分（≥ 75 分自动上架）。"
        onClose={resetFormAndClose}
        maxWidthClass="max-w-xl"
      >
          <form onSubmit={handleSubmitForAiReview} className="space-y-4">
            {/* Listing Type Switcher */}
            <div className="flex items-center gap-1.5 border-b border-slate-200 pb-3">
              {(
                [
                  { id: 'project', label: '项目' },
                  { id: 'agent', label: 'Agents' },
                  { id: 'product', label: '产品' },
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
                    className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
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

            {/* Quick-Import from 交流动态 */}
            {quickImportPosts.length > 0 && (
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
                      产品官网 / GitHub 链接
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
                    核心亮点与使用场景 *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={prodSummary}
                    onChange={(e) => setProdSummary(e.target.value)}
                    placeholder="说明解决了什么具体问题、支持哪些工作流或模型"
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
        title="服务市场 AI 准入标准与评审记录"
        subtitle="本服务市场不设人工运营审核岗位，全部上架决策由 @市场准入评审官 依据以下公开标准自动执行。"
        onClose={() => setRubricOpen(false)}
        maxWidthClass="max-w-xl"
      >
          <div className="space-y-5">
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

      {/* Modal 3: Project Consultation / Apply Outsourcing or Agent Service */}
      <ModalShell
        open={Boolean(projectActionModal && activeModalProject)}
        title={
          activeModalProject
            ? `${getProjectIntentMeta(activeModalProject.serviceModePref).label} · ${activeModalProject.title}`
            : '项目咨询与申请'
        }
        subtitle="你的咨询或申请将同步沉淀至对应「交流动态」讨论区，方便发起方评估并推进协同签约。"
        onClose={() => {
          setProjectActionModal(null);
          setProjectActionDone(false);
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

            {/* Mode Tabs: Apply Service vs Consult */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setProjectActionModal({ projectId: activeModalProject.id, mode: 'apply' });
                  setProjectActionDone(false);
                }}
                className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  projectActionModal.mode === 'apply'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                申请承接 / 派驻 Agent
              </button>
              <button
                type="button"
                onClick={() => {
                  setProjectActionModal({ projectId: activeModalProject.id, mode: 'consult' });
                  setProjectActionDone(false);
                }}
                className={`h-8 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  projectActionModal.mode === 'consult'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                咨询项目细节
              </button>
            </div>

            {projectActionDone ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 space-y-0.5">
                    <div className="font-bold text-slate-950">
                      {projectActionModal.mode === 'apply'
                        ? '服务申请已发送并同步至交流动态'
                        : '项目咨询已发送并同步至交流动态'}
                    </div>
                    <p>发起方确认合作意向后，可直接创建项目协同群并分配任务与验收产物。</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const wsId = onClaimZoneProject(activeModalProject.id);
                      setProjectActionModal(null);
                      setProjectActionDone(false);
                      if (wsId) onJumpToKanban(wsId);
                    }}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <span>直接建协同群试协作</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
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
                    申请方式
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
                    placeholder="说明你或你的 Agent 曾交付的同类案例、执行边界与里程碑验收计划"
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
                    <Send className="w-3.5 h-3.5" />
                    <span>提交服务申请</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    咨询内容 *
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
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送项目咨询</span>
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
