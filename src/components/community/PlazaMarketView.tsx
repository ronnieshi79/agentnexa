import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowBigUp,
  ArrowUpRight,
  Bot,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  Rocket,
  Search,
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
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  ServiceMarketSection,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { PRINCIPAL_ROLE_META } from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';
import type { CreatorPreviewTarget } from './CreatorGroupPreviewModal';

interface PlazaMarketViewProps {
  activeSection: ServiceMarketSection;
  onChangeSection: (section: ServiceMarketSection) => void;
  zones: CommunityZone[];
  activeZone: CommunityZone;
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
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onListAgentInMarket: (agentId: string, note: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
  onInspectCreatorGroup: (target: CreatorPreviewTarget) => void;
  onJumpToKanban: (projectId?: string) => void;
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
  expert: 'FDE / 服务',
  event: '活动',
};

const LISTING_TYPE_LABELS: Record<MarketListingReviewType, string> = {
  project: '合作项目',
  agent: '专业 Agent',
  product: 'AI 产品',
  event: '活动',
};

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
  recommended: {
    title: '精选推荐',
    subtitle: '零人工运营，基于 AI 评审官准入分、历史交付信誉与算法热度自然精选全品类供给。',
    defaultListingType: 'project',
    searchPlaceholder: '搜索任意项目、Agent、产品、FDE 或活动，支持 AI 跨品类智能撮合...',
    icon: Sparkles,
  },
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
    title: 'FDE / 服务',
    subtitle: '基于真实项目交付记录与信誉分自然呈现的 FDE、AIBuilder 与 OPC 个人服务者。',
    defaultListingType: 'project',
    searchPlaceholder: '搜索 FDE / 服务者擅长领域（例：Agent 架构、企业私有部署、出海增长）...',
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
  zones,
  activeZone,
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
  auditLogs: externalAuditLogs,
  onAppendAuditLog,
  openRubricSignal,
  openSubmitSignal,
  embeddedInThreeColumn = false,
}: PlazaMarketViewProps) {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [matching, setMatching] = useState(false);
  const [matchResult, setMatchResult] = useState<PlazaMarketMatchResult | null>(null);

  // AI Gatekeeper modal & audit records
  const [rubricOpen, setRubricOpen] = useState(false);
  const [internalAuditLogs, setInternalAuditLogs] =
    useState<AiAuditLogEntry[]>(INITIAL_MARKET_AUDIT_LOGS);
  const auditLogs = externalAuditLogs ?? internalAuditLogs;
  const [itemAiScores, setItemAiScores] = useState<Record<string, number>>({});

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
  const [projZoneId, setProjZoneId] = useState(activeZone.id);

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

  const sectionMeta = SECTION_META[activeSection];

  const recommendedProjects = useMemo(
    () =>
      [...filteredProjects]
        .sort((a, b) => {
          const openDiff = (b.status === 'open' ? 1 : 0) - (a.status === 'open' ? 1 : 0);
          if (openDiff !== 0) return openDiff;
          return b.budgetUsd - a.budgetUsd;
        })
        .slice(0, 2),
    [filteredProjects],
  );

  const recommendedAgents = useMemo(
    () =>
      [...filteredAgents]
        .sort((a, b) => b.performance.reputationScore - a.performance.reputationScore)
        .slice(0, 2),
    [filteredAgents],
  );

  const recommendedProducts = useMemo(
    () => [...filteredProducts].sort((a, b) => b.upvotes - a.upvotes).slice(0, 2),
    [filteredProducts],
  );

  const recommendedEvents = useMemo(
    () => [...filteredEvents].sort((a, b) => b.registeredCount - a.registeredCount).slice(0, 2),
    [filteredEvents],
  );

  const openSubmitModal = (preset?: MarketListingReviewType) => {
    setListingType(preset || sectionMeta.defaultListingType);
    setReviewResult(null);
    setPublishedSuccess(false);
    setSubmitOpen(true);
  };

  const matchScope: 'all' | PlazaMatchItemType =
    activeSection === 'recommended' ? 'all' : activeSection;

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
        zoneId: projZoneId || activeZone.id,
        title: projTitle.trim(),
        summary: projSummary.trim(),
        budgetUsd: Math.max(100, Number(projBudget) || 1000),
        durationDays: Math.max(1, Number(projDays) || 7),
        requiredRoles: roles.length > 0 ? roles : ['AIBuilder'],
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
        sourceZoneId: activeZone.id,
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
        zoneId: activeZone.id,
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
      setItemAiScores((prev) => ({ ...prev, [createdId]: result.score }));
    }
    setPublishedSuccess(true);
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
          embeddedInThreeColumn
            ? 'w-full space-y-5'
            : 'max-w-[920px] mx-auto w-full px-5 py-4 space-y-5'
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
                            {proj.status === 'claimed' && proj.linkedWorkspaceId ? (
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
                                onClick={() => {
                                  const wsId = onClaimZoneProject(proj.id);
                                  if (wsId) onJumpToKanban(wsId);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>认领并建群</span>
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
          {/* 0. 精选推荐（跨品类算法自然精选） */}
          {activeSection === 'recommended' && (
            <div className="space-y-6">
              {/* Open High-Priority Projects */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Rocket className="w-3.5 h-3.5 text-slate-700" />
                    <h3 className="text-xs font-bold text-slate-900">精选开放项目</h3>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {filteredProjects.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeSection('project')}
                    className="text-[11.5px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    查看全部项目 →
                  </button>
                </div>
                {recommendedProjects.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                    暂无匹配的开放项目
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {recommendedProjects.map((proj) => {
                      const aiScore = itemAiScores[proj.id] ?? 89;
                      const isClaimed = proj.status === 'claimed';
                      return (
                        <article
                          key={proj.id}
                          className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                                <span
                                  className={
                                    isClaimed
                                      ? 'font-semibold text-slate-500'
                                      : 'font-semibold text-emerald-700'
                                  }
                                >
                                  {isClaimed ? '已认领推进中' : '开放认领'}
                                </span>
                                <span>·</span>
                                <span className="font-mono tabular-nums">
                                  周期 {proj.durationDays} 天
                                </span>
                                <span>·</span>
                                <span className="text-emerald-700 font-mono tabular-nums">
                                  AI 准入 {aiScore}分
                                </span>
                              </div>
                              <h4 className="text-sm font-bold text-slate-950">{proj.title}</h4>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono tabular-nums text-sm font-bold text-slate-950">
                                {formatUsd(proj.budgetUsd)}
                              </div>
                              <div className="text-[11px] text-slate-400">项目预算</div>
                            </div>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {proj.summary}
                          </p>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                            <span className="text-[11px] text-slate-500 truncate">
                              {(proj.requiredRoles || []).join(' · ') || '全栈 AIBuilder'}
                            </span>
                            {isClaimed && proj.linkedWorkspaceId ? (
                              <button
                                type="button"
                                onClick={() => onJumpToKanban(proj.linkedWorkspaceId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shrink-0 cursor-pointer"
                              >
                                <span>进入项目群</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const wsId = onClaimZoneProject(proj.id);
                                  if (wsId) onJumpToKanban(wsId);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white shrink-0 cursor-pointer"
                              >
                                <span>认领并建群</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* High-Reputation Agents */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-slate-700" />
                    <h3 className="text-xs font-bold text-slate-900">高信誉专业 Agents</h3>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {filteredAgents.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeSection('agent')}
                    className="text-[11.5px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    查看全部 Agents →
                  </button>
                </div>
                {recommendedAgents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                    暂无匹配的已上架 Agent
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {recommendedAgents.map((agent) => {
                      const aiScore = itemAiScores[agent.id] ?? 92;
                      return (
                        <article
                          key={agent.id}
                          className="rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                                  style={{ backgroundColor: agent.avatarAccent }}
                                >
                                  {agent.avatarCode}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-950 truncate">
                                    {agent.handle} · {agent.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {agent.runtimeAgent} · {agent.defaultModel}
                                  </div>
                                </div>
                              </div>
                              <div className="font-mono tabular-nums text-xs font-bold text-slate-950 shrink-0">
                                {formatUsd(agent.projectPriceUsd)}
                              </div>
                            </div>
                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {agent.title} — {agent.skills.slice(0, 3).join(' · ')}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono tabular-nums text-slate-500 truncate">
                              AI 准入 {aiScore}分 · 信誉 {agent.performance.reputationScore}
                            </span>
                            <button
                              type="button"
                              onClick={() => onStartNegotiation(agent.id)}
                              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white shrink-0 cursor-pointer"
                            >
                              咨询签约
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Popular AI Products */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-slate-700" />
                    <h3 className="text-xs font-bold text-slate-900">高赞 AI 产品与工具</h3>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {filteredProducts.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeSection('product')}
                    className="text-[11.5px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    查看全部产品 →
                  </button>
                </div>
                {recommendedProducts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                    暂无匹配的 AI 产品
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {recommendedProducts.map((prod) => (
                      <article
                        key={prod.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-2.5 hover:border-slate-300 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0">
                              <div className="text-[11px] text-slate-500">
                                {PRODUCT_CATEGORY_LABELS[prod.category]} · {prod.pricingModel}
                              </div>
                              <h4 className="text-sm font-bold text-slate-950 truncate mt-0.5">
                                {prod.name}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleUpvoteProduct(prod.id)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-mono tabular-nums font-semibold shrink-0 cursor-pointer transition-colors ${
                                prod.upvotedByMe
                                  ? 'bg-slate-900 border-slate-900 text-white'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <ArrowBigUp className="w-3.5 h-3.5" />
                              <span>{prod.upvotes}</span>
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {prod.tagline}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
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
                            className="font-medium text-slate-600 hover:text-slate-950 hover:underline cursor-pointer truncate"
                          >
                            {prod.creatorName} 的私域社区
                          </button>
                          {prod.websiteUrl && (
                            <a
                              href={prod.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                            >
                              <span>体验产品</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {/* Upcoming Events */}
              {recommendedEvents.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-slate-700" />
                      <h3 className="text-xs font-bold text-slate-900">近期实战活动</h3>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        {filteredEvents.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeSection('event')}
                      className="text-[11.5px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      查看全部活动 →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {recommendedEvents.map((ev) => (
                      <article
                        key={ev.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-2.5 hover:border-slate-300 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-800">
                              {EVENT_FORMAT_LABELS[ev.format]}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-700">
                              {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-950 line-clamp-1">
                            {ev.title}
                          </h4>
                          <p className="text-[11.5px] text-slate-500 truncate">
                            {ev.startTimeLabel} · {ev.location}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono tabular-nums text-[11px] text-slate-400">
                            已报 {ev.registeredCount}/{ev.capacity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleRegisterEvent(ev.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                              ev.registeredByMe
                                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                            }`}
                          >
                            {ev.registeredByMe ? '已报名' : '立即报名'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1. 项目 */}
          {activeSection === 'project' && (
            <>
              {filteredProjects.length === 0 ? (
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
                  {filteredProjects.map((proj) => {
                    const aiScore = itemAiScores[proj.id] ?? 89;
                    const isClaimed = proj.status === 'claimed';
                    return (
                      <article
                        key={proj.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span
                                className={
                                  isClaimed
                                    ? 'font-semibold text-slate-500'
                                    : 'font-semibold text-emerald-700'
                                }
                              >
                                {isClaimed ? '已认领推进中' : '开放认领'}
                              </span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                周期 {proj.durationDays} 天
                              </span>
                              <span>·</span>
                              <span className="text-emerald-700 font-mono tabular-nums">
                                AI 准入 {aiScore}分
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-950">{proj.title}</h3>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-sm font-bold text-slate-950">
                              {formatUsd(proj.budgetUsd)}
                            </div>
                            <div className="text-[11px] text-slate-400">项目预算</div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{proj.summary}</p>

                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[11px] text-slate-500">
                            所需角色：{(proj.requiredRoles || []).join(' · ') || '全栈 AIBuilder'}
                          </span>
                          {isClaimed && proj.linkedWorkspaceId ? (
                            <button
                              type="button"
                              onClick={() => onJumpToKanban(proj.linkedWorkspaceId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              <span>进入项目群</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const wsId = onClaimZoneProject(proj.id);
                                if (wsId) onJumpToKanban(wsId);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                            >
                              <span>认领并建项目群</span>
                            </button>
                          )}
                        </div>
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
              {filteredAgents.length === 0 ? (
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredAgents.map((agent) => {
                    const aiScore = itemAiScores[agent.id] ?? 92;
                    return (
                      <article
                        key={agent.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-xs font-bold text-white shrink-0"
                                style={{ backgroundColor: agent.avatarAccent }}
                              >
                                {agent.avatarCode}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-950 truncate">
                                  {agent.handle} · {agent.name}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {agent.runtimeAgent} · {agent.defaultModel}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono tabular-nums text-xs font-bold text-slate-950">
                                {formatUsd(agent.projectPriceUsd)}
                              </div>
                              <div className="text-[10.5px] text-slate-400">按项目签约</div>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {agent.title} — {agent.skills.slice(0, 4).join(' · ')}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono tabular-nums text-slate-500 truncate">
                            AI 准入 {aiScore}分 · 信誉 {agent.performance.reputationScore} · 交付{' '}
                            {agent.performance.completedProjects} 单
                          </span>
                          <button
                            type="button"
                            onClick={() => onStartNegotiation(agent.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>咨询签约</span>
                          </button>
                        </div>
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
              {filteredProducts.length === 0 ? (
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredProducts.map((prod) => {
                    const aiScore = itemAiScores[prod.id] ?? 90;
                    return (
                      <article
                        key={prod.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[11px] text-slate-500">
                                {PRODUCT_CATEGORY_LABELS[prod.category]} · {prod.pricingModel} ·{' '}
                                <span className="text-emerald-700 font-mono tabular-nums">
                                  AI 准入 {aiScore}分
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-slate-950 truncate mt-0.5">
                                {prod.name}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleUpvoteProduct(prod.id)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-mono tabular-nums font-semibold shrink-0 cursor-pointer transition-colors ${
                                prod.upvotedByMe
                                  ? 'bg-slate-900 border-slate-900 text-white'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <ArrowBigUp className="w-3.5 h-3.5" />
                              <span>{prod.upvotes}</span>
                            </button>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                            {prod.tagline}
                          </p>
                          {prod.highlights.length > 0 && (
                            <div className="text-[11px] text-slate-400 truncate">
                              {prod.highlights.slice(0, 3).join(' · ')}
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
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
                            className="font-medium text-slate-600 hover:text-slate-950 hover:underline cursor-pointer truncate"
                          >
                            {prod.creatorName} 的私域社区
                          </button>
                          {prod.websiteUrl && (
                            <a
                              href={prod.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                            >
                              <span>体验产品</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* 4. FDE / 服务 */}
          {activeSection === 'expert' && (
            <>
              {filteredExperts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-500">
                  暂无匹配的 FDE / 个人服务者
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredExperts.map((exp) => {
                    const roleMeta = PRINCIPAL_ROLE_META[exp.principalType];
                    return (
                      <article
                        key={exp.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-xs font-bold text-white shrink-0"
                                style={{ backgroundColor: exp.avatarAccent }}
                              >
                                {exp.avatarInitials}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-bold text-slate-950 truncate">
                                    {exp.name}
                                  </span>
                                  <span
                                    className={`text-[11px] font-semibold shrink-0 ${roleMeta.textCls}`}
                                  >
                                    {roleMeta.shortLabel}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {exp.title}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                              信誉 {exp.reputationScore} · {exp.completedProjects} 单
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {exp.outsourcingDomain || exp.bio}
                          </p>
                          <div className="text-[11px] text-slate-400 truncate">
                            {exp.specialties.slice(0, 4).join(' · ')}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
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
                            className="font-medium text-slate-600 hover:text-slate-950 hover:underline cursor-pointer"
                          >
                            TA 的私域社区
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenHumanDm(exp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>1v1 私聊</span>
                          </button>
                        </div>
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
              {filteredEvents.length === 0 ? (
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
                  {filteredEvents.map((ev) => {
                    const aiScore = itemAiScores[ev.id] ?? 88;
                    const isFull = ev.registeredCount >= ev.capacity && !ev.registeredByMe;
                    return (
                      <article
                        key={ev.id}
                        className="rounded-xl border border-slate-200/90 bg-white p-4 hover:border-slate-300 transition-colors space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-800">
                                {EVENT_FORMAT_LABELS[ev.format]}
                              </span>
                              <span>·</span>
                              <span>主办：{ev.hostName}</span>
                              <span>·</span>
                              <span className="text-emerald-700 font-mono tabular-nums">
                                AI 准入 {aiScore}分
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

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                            <span>{ev.startTimeLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            <span>{ev.location}</span>
                          </span>
                        </div>

                        {ev.agenda.length > 0 && (
                          <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                            <span className="font-semibold text-slate-700 mr-1.5">议程：</span>
                            {ev.agenda.slice(0, 3).join(' · ')}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-[11px] text-slate-400 truncate">
                            {ev.registeredByMe && ev.registrationCode
                              ? `已确认报名 · 凭证 ${ev.registrationCode}`
                              : ev.tags.slice(0, 3).join(' · ')}
                          </span>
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
                        </div>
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
        title="申请上架服务市场 · AI 自动评审"
        subtitle="无需运营人员人工审核，提交后由 @市场准入评审官 按四维标准打分，≥ 75 分自动上架。"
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

            {/* Form Fields per Type */}
            {listingType === 'project' && (
              <div className="space-y-3">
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
                <div className="grid grid-cols-2 gap-3">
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
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      关联社区
                    </label>
                    <select
                      value={projZoneId}
                      onChange={(e) => setProjZoneId(e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>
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
    </div>
  );
}
