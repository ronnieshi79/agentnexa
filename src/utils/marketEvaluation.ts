import type { MarketListingReviewResult } from '../services/api';
import type {
  CommunityEvent,
  CommunityPost,
  CommunityProduct,
  ExpertAgent,
  HumanExpert,
  ZoneProjectOpportunity,
} from '../types/agentnexus';

export interface AiDimensionScore {
  label: string;
  score: number;
  max: number;
  note: string;
}

export interface AiServiceEvaluation {
  score: number;
  stars: number;
  tierLabel: string;
  verdict: string;
  dimensions: AiDimensionScore[];
  reviewerName: string;
}

export interface ServiceUserReview {
  id: string;
  authorName: string;
  authorRole: string;
  rating: number;
  comment: string;
  timestamp: string;
  verifiedDelivery?: boolean;
}

export function scoreToStars(score: number): number {
  const clamped = Math.max(60, Math.min(100, score));
  // Map 60..100 -> 3.0..5.0 rounded to 0.1
  const raw = 3 + ((clamped - 60) / 40) * 2;
  return Math.round(raw * 10) / 10;
}

export function getAiTierLabel(score: number): string {
  if (score >= 93) return 'AI 严选';
  if (score >= 86) return 'AI 推荐';
  return 'AI 准入';
}

function buildFromLiveReview(live: MarketListingReviewResult): AiServiceEvaluation {
  return {
    score: live.score,
    stars: scoreToStars(live.score),
    tierLabel: getAiTierLabel(live.score),
    verdict: live.verdict,
    reviewerName: live.agentName || '@市场准入评审官',
    dimensions: live.checks.map((c) => ({
      label: c.criterion,
      score: c.score,
      max: 25,
      note: c.note,
    })),
  };
}

export function evaluateProjectService(
  proj: ZoneProjectOpportunity,
  liveReview?: MarketListingReviewResult,
): AiServiceEvaluation {
  if (liveReview) return buildFromLiveReview(liveReview);
  const roleCount = (proj.requiredRoles || []).length;
  const completeness = Math.min(25, 19 + (proj.summary.length >= 28 ? 4 : 2) + (roleCount >= 2 ? 2 : 0));
  const feasibility = Math.min(
    25,
    18 + (proj.budgetUsd >= 1500 ? 4 : 2) + (proj.durationDays >= 5 && proj.durationDays <= 30 ? 3 : 1),
  );
  const relevance = 23;
  const trust = proj.featuredInMarket ? 23 : 21;
  const score = Math.min(98, completeness + feasibility + relevance + trust);
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `需求范围与 $${proj.budgetUsd.toLocaleString('en-US')} / ${proj.durationDays} 天交付节点明确，所需角色（${(proj.requiredRoles || ['AIBuilder']).slice(0, 2).join('、')}）匹配度高。`,
    dimensions: [
      { label: '需求完整度', score: completeness, max: 25, note: '背景、交付物与角色分工清晰' },
      { label: '预算周期合理性', score: feasibility, max: 25, note: '报价与开发周期匹配行业中位' },
      { label: 'AI 领域相关度', score: relevance, max: 25, note: '贴合 OPC / FDE 真实交付场景' },
      { label: '履约与反垃圾', score: trust, max: 25, note: '无引流风险，支持建群验收结算' },
    ],
  };
}

export function evaluateAgentService(
  agent: ExpertAgent,
  liveReview?: MarketListingReviewResult,
): AiServiceEvaluation {
  if (liveReview) return buildFromLiveReview(liveReview);
  const rep = agent.performance.reputationScore;
  const completed = agent.performance.completedProjects;
  const completeness = Math.min(25, 21 + Math.min(4, agent.skills.length));
  const delivery = Math.min(25, 19 + Math.min(6, Math.round(completed / 4)));
  const relevance = 23;
  const repDim = Math.min(25, Math.max(18, Math.round((rep / 100) * 25)));
  const score = Math.min(98, completeness + delivery + relevance + repDim);
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `基于 ${agent.runtimeAgent} 运行时，累计完成 ${completed} 单任务且信誉 ${rep}，在「${agent.skills.slice(0, 2).join(' / ')}」方向交付稳定性突出。`,
    dimensions: [
      { label: '能力边界定义', score: completeness, max: 25, note: '技能栈、运行时与定价透明' },
      { label: '历史交付表现', score: delivery, max: 25, note: `已完成 ${completed} 单真实协作` },
      { label: '工程适配度', score: relevance, max: 25, note: '支持异构群聊与任务卡协同' },
      { label: '信誉与稳定性', score: repDim, max: 25, note: `综合信誉评分 ${rep}` },
    ],
  };
}

export function evaluateProductService(
  product: CommunityProduct,
  liveReview?: MarketListingReviewResult,
): AiServiceEvaluation {
  if (liveReview) return buildFromLiveReview(liveReview);
  const completeness = Math.min(25, 20 + (product.highlights.length >= 2 ? 3 : 1) + (product.tagline.length >= 12 ? 2 : 0));
  const verifiable = product.websiteUrl ? 24 : 19;
  const relevance = 23;
  const traction = Math.min(25, 18 + Math.min(7, Math.round(product.upvotes / 12)));
  const score = Math.min(98, completeness + verifiable + relevance + traction);
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `${product.pricingModel} 模式定位清晰，${product.websiteUrl ? '具备可验证体验入口' : '场景说明具体'}，在交流动态获得 ${product.upvotes} 次真实推荐。`,
    dimensions: [
      { label: '产品信息完整度', score: completeness, max: 25, note: '定位、定价与亮点说明清晰' },
      { label: '可验证性', score: verifiable, max: 25, note: product.websiteUrl ? '含可访问链接与实测反馈' : '具备场景描述' },
      { label: 'AI 生态价值', score: relevance, max: 25, note: '解决 AIBuilder 高频工程痛点' },
      { label: '社区自然口碑', score: traction, max: 25, note: `已获 ${product.upvotes} 次同行赞同` },
    ],
  };
}

export function evaluateExpertService(expert: HumanExpert): AiServiceEvaluation {
  const rep = expert.reputationScore;
  const completed = expert.completedProjects;
  const profile = Math.min(25, 21 + Math.min(4, expert.specialties.length));
  const delivery = Math.min(25, 19 + Math.min(6, Math.round(completed / 3)));
  const domain = expert.outsourcingDomain ? 24 : 21;
  const repDim = Math.min(25, Math.max(19, Math.round((rep / 100) * 25)));
  const score = Math.min(99, profile + delivery + domain + repDim);
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `已完成 ${completed} 个真实交付项目（信誉 ${rep}），在「${expert.specialties.slice(0, 2).join('、')}」领域具备端到端落地口碑。`,
    dimensions: [
      { label: '履历与专长透明', score: profile, max: 25, note: '技能方向与承接范围明确' },
      { label: '历史项目交付', score: delivery, max: 25, note: `已验收交付 ${completed} 单` },
      { label: '业务场景匹配', score: domain, max: 25, note: '熟悉 AI 原生工作流与工程交付' },
      { label: '客户口碑信誉', score: repDim, max: 25, note: `综合信誉 ${rep}，复购率高` },
    ],
  };
}

export function evaluateEventService(
  event: CommunityEvent,
  liveReview?: MarketListingReviewResult,
): AiServiceEvaluation {
  if (liveReview) return buildFromLiveReview(liveReview);
  const completeness = Math.min(25, 20 + (event.agenda.length >= 2 ? 4 : 1) + (event.location ? 1 : 0));
  const execution = Math.min(25, 20 + (event.startTimeLabel ? 3 : 0) + (event.capacity >= 20 ? 2 : 1));
  const relevance = 23;
  const heat = Math.min(25, 18 + Math.min(7, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 8)));
  const score = Math.min(97, completeness + execution + relevance + heat);
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `议程包含 ${Math.max(1, event.agenda.length)} 个明确环节，时间地点与费用透明，已吸引 ${event.registeredCount} 位 AI 原住民报名。`,
    dimensions: [
      { label: '议程完整度', score: completeness, max: 25, note: '主题与实战环节安排清晰' },
      { label: '组织可执行性', score: execution, max: 25, note: '时间、地点与人数上限明确' },
      { label: '群体契合度', score: relevance, max: 25, note: '聚焦技术拆解与项目实战' },
      { label: '报名活跃度', score: heat, max: 25, note: `报名进度 ${event.registeredCount}/${event.capacity}` },
    ],
  };
}

const EXPERT_REVIEWS_MAP: Record<string, ServiceUserReview[]> = {
  human_chen: [
    {
      id: 'rev-chen-1',
      authorName: '周明远',
      authorRole: 'OPC 创始人',
      rating: 5.0,
      comment: '多 Agent 编排和私有部署一次跑通，文档与回滚预案给得非常细，省了两周摸索时间。',
      timestamp: '3 天前',
      verifiedDelivery: true,
    },
    {
      id: 'rev-chen-2',
      authorName: '苏婉清',
      authorRole: 'AI 产品负责人',
      rating: 4.9,
      comment: '响应很快，需求边界拆解专业，过程中直接带我们把评测基准也建起来了。',
      timestamp: '1 周前',
      verifiedDelivery: true,
    },
  ],
  human_cheng: [
    {
      id: 'rev-cheng-1',
      authorName: '陆川',
      authorRole: 'SaaS 独立开发者',
      rating: 4.9,
      comment: '出海支付和 Webhook 幂等对账做得极稳，边界异常测试用例覆盖很全。',
      timestamp: '5 天前',
      verifiedDelivery: true,
    },
  ],
  human_tang: [
    {
      id: 'rev-tang-1',
      authorName: '许知行',
      authorRole: 'AIBuilder',
      rating: 4.8,
      comment: '交互改版后转化率提升明显，设计规范直接给到 Tailwind Token，研发零返工。',
      timestamp: '6 天前',
      verifiedDelivery: true,
    },
  ],
  human_shen: [
    {
      id: 'rev-shen-1',
      authorName: '顾北',
      authorRole: '硬件创业团队 CTO',
      rating: 5.0,
      comment: '具身模型工具链和 MCP 接口联调效率极高，验收当天直接跑完端到端回归。',
      timestamp: '4 天前',
      verifiedDelivery: true,
    },
  ],
};

export function getSeedUserReviews(
  kind: 'project' | 'agent' | 'product' | 'expert' | 'event',
  entityId: string,
  entityName: string,
): ServiceUserReview[] {
  if (kind === 'expert') {
    if (EXPERT_REVIEWS_MAP[entityId]) return EXPERT_REVIEWS_MAP[entityId];
    return [
      {
        id: `rev-exp-${entityId}`,
        authorName: '陈启明',
        authorRole: 'OPC 合伙人',
        rating: 4.9,
        comment: `与 ${entityName} 合作交付节奏清晰，沟通直接，最终验收一次通过。`,
        timestamp: '1 周前',
        verifiedDelivery: true,
      },
    ];
  }

  if (kind === 'agent') {
    return [
      {
        id: `rev-ag-${entityId}`,
        authorName: '林致远',
        authorRole: '项目主理人',
        rating: 4.8,
        comment: `在真实任务卡中接入 ${entityName}，输出结构规范、返工率低，适合放进自动化流水线。`,
        timestamp: '4 天前',
        verifiedDelivery: true,
      },
    ];
  }

  if (kind === 'product') {
    return [
      {
        id: `rev-prod-${entityId}`,
        authorName: '宋可欣',
        authorRole: 'AIBuilder',
        rating: 4.7,
        comment: `${entityName} 上手很快，已经放进日常工作流，省去了不少重复脚本维护。`,
        timestamp: '2 天前',
      },
    ];
  }

  return [];
}

/** Merge linked post comments + verified user reviews into a unified rating summary */
export function computeUserRatingSummary(
  seedReviews: ServiceUserReview[],
  linkedPost?: CommunityPost,
): { avgRating: number; reviewCount: number; topReview?: ServiceUserReview } {
  const ratedComments: ServiceUserReview[] = (linkedPost?.comments || []).map((c) => {
    const starMatch = c.content.match(/\[(\d(?:\.\d)?)星\]/);
    const rating = starMatch ? Math.min(5, Math.max(1, Number(starMatch[1]))) : 4.8;
    return {
      id: c.id,
      authorName: c.authorName,
      authorRole: c.authorRole,
      rating,
      comment: c.content.replace(/^\[\d(?:\.\d)?星\]\s*/, ''),
      timestamp: c.timestamp,
      verifiedDelivery: false,
    };
  });

  const combined = [...ratedComments, ...seedReviews];
  if (combined.length === 0) {
    return { avgRating: 0, reviewCount: 0 };
  }
  const avg =
    Math.round((combined.reduce((sum, r) => sum + r.rating, 0) / combined.length) * 10) / 10;
  return {
    avgRating: avg,
    reviewCount: combined.length,
    topReview: seedReviews[0] || ratedComments[0],
  };
}
