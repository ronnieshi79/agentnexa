import type { MarketListingReviewResult } from '../services/api';
import type {
  CommunityEvent,
  CommunityPost,
  CommunityProduct,
  CommunityRecruitRole,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  ProjectApplicationAiAssessment,
  ProjectApplicationAiVerdict,
  ProjectApplicationKind,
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

export function evaluateCommunityService(
  zone: CommunityZone,
  liveReview?: MarketListingReviewResult,
): AiServiceEvaluation {
  if (liveReview) return buildFromLiveReview(liveReview);
  const res = zone.resourceProfile;
  const rec = zone.recruitment;
  const resourceClarity = Math.min(
    25,
    19 +
      (res?.city ? 2 : 0) +
      (res?.hasOfficeSpace ? 2 : 0) +
      (res?.tokenComputeSupport ? 2 : 0),
  );
  const supportDepth = Math.min(
    25,
    18 +
      (res?.opportunityFeedNote ? 4 : 1) +
      (res?.supportsCompanyRegistration ? 2 : 0) +
      ((zone.resourceGrants?.length || 0) >= 2 ? 1 : 0),
  );
  const governance = Math.min(
    25,
    19 + (zone.allowApplication ? 3 : 1) + (zone.memberCount >= 200 ? 3 : zone.memberCount >= 50 ? 2 : 1),
  );
  const recruitmentScore = Math.min(
    25,
    20 + ((rec?.targetRoles?.length || 0) >= 2 ? 3 : 1) + (rec?.entryRequirement ? 2 : 1),
  );
  const score = Math.min(98, resourceClarity + supportDepth + governance + recruitmentScore);
  const presenceLabel =
    zone.presenceMode === 'offline'
      ? '线下实体社区'
      : zone.presenceMode === 'hybrid'
        ? '线上线下混合社区'
        : '纯线上协作社区';
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `${presenceLabel}（${res?.city || zone.regionCulture || '跨地域'}），${
      res?.hasOfficeSpace ? '提供实体办公点与工位支持，' : ''
    }${res?.tokenComputeSupport ? '具备共享算力/Token 托底，' : ''}招募角色与长期准入治理清晰。`,
    dimensions: [
      {
        label: '空间与资源清晰度',
        score: resourceClarity,
        max: 25,
        note: res?.hasOfficeSpace ? '明确线下工位与地域位置' : '线上协同形态与赛道边界清晰',
      },
      {
        label: '算力与商机托底',
        score: supportDepth,
        max: 25,
        note: res?.opportunityFeedNote || '具备长期项目孵化与基础设施共享能力',
      },
      {
        label: '组织活性与治理',
        score: governance,
        max: 25,
        note: `已有 ${zone.memberCount} 名成员，采用分层权限与准入管理`,
      },
      {
        label: '招募诚意与防灌水',
        score: recruitmentScore,
        max: 25,
        note: `定向招募 ${(rec?.targetRoles || ['FDE', 'OPC']).join(' / ')}`,
      },
    ],
  };
}

export function evaluateMarketOffer(
  offer: MarketOffer,
  liveReview?: MarketListingReviewResult,
): AiServiceEvaluation {
  if (liveReview) return buildFromLiveReview(liveReview);
  const backingScore = offer.backingEntityId && offer.backingEntityName ? 24 : 10;
  const clarity = Math.min(
    25,
    19 + (offer.benefitValue.length >= 2 ? 3 : 0) + (offer.conditionLabel.length >= 6 ? 3 : 1),
  );
  const relevance = 23;
  const traction = Math.min(
    25,
    18 + Math.min(7, Math.round((offer.claimedCount / Math.max(1, offer.totalQuota)) * 10)),
  );
  const score = Math.min(97, backingScore + clarity + relevance + traction);
  const backingTypeLabel =
    offer.backingType === 'product'
      ? '产品'
      : offer.backingType === 'project'
        ? '项目'
        : '服务';
  return {
    score,
    stars: scoreToStars(score),
    tierLabel: getAiTierLabel(score),
    reviewerName: '@市场准入评审官',
    verdict: `已绑定真实${backingTypeLabel}「${offer.backingEntityName}」，权益面值（${offer.benefitValue}）、核销条件与有效期清晰可核验。`,
    dimensions: [
      { label: '实体支撑核验', score: backingScore, max: 25, note: `强绑定${backingTypeLabel}：${offer.backingEntityName}` },
      { label: '面值与条件透明', score: clarity, max: 25, note: `${offer.benefitValue} · ${offer.conditionLabel}` },
      { label: 'AI 生态相关性', score: relevance, max: 25, note: '面向产品试用、项目交付或算力消耗推广' },
      { label: '领取活跃度', score: traction, max: 25, note: `已领取 ${offer.claimedCount}/${offer.totalQuota}` },
    ],
  };
}

export function getSeedUserReviews(
  kind: 'project' | 'agent' | 'product' | 'expert' | 'event' | 'community' | 'offer',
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

  if (kind === 'offer') {
    return [
      {
        id: `rev-off-${entityId}`,
        authorName: '周明远',
        authorRole: 'OPC 创始人',
        rating: 4.9,
        comment: `领取「${entityName}」后直接抵扣生效，核销流程清晰无隐藏门槛。`,
        timestamp: '1 天前',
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

/**
 * Objective AI Matching & Screening evaluation for project applications.
 * Scores capability fit, budget alignment, delivery timeline, and proposal specificity.
 */
export function evaluateProjectApplication(input: {
  project: ZoneProjectOpportunity;
  kind: ProjectApplicationKind;
  agent?: ExpertAgent;
  quoteUsd?: number;
  deliveryDays?: number;
  note: string;
}): ProjectApplicationAiAssessment {
  const { project, kind, agent, quoteUsd, deliveryDays, note } = input;
  const trimmedNote = note.trim();
  const strengths: string[] = [];
  const risks: string[] = [];

  // 1. Capability / Agent / Mode alignment (0..35)
  let capScore = 22;
  if (kind === 'agent_service' && agent) {
    const rep = agent.performance.reputationScore;
    const completed = agent.performance.completedProjects;
    capScore = Math.min(35, 22 + Math.round((rep - 80) * 0.4) + Math.min(6, Math.floor(completed / 3)));
    strengths.push(
      `派驻 ${agent.handle}（信誉 ${rep} · 已交付 ${completed} 单）`,
    );
    if (project.serviceModePref === 'pure-agent') {
      capScore = Math.min(35, capScore + 3);
      strengths.push('符合发起方「纯 Agent 自动化」交付偏好');
    }
  } else if (kind === 'fde_outsourcing') {
    capScore = project.serviceModePref === 'human-agent' ? 30 : 26;
    strengths.push('FDE 人机协同兜底交付，适合复杂边界与现场联调');
  }

  // 2. Budget fit (0..25)
  let budgetScore = 20;
  let budgetFit: ProjectApplicationAiAssessment['budgetFit'] = 'within_budget';
  if (quoteUsd && quoteUsd > 0 && project.budgetUsd > 0) {
    const ratio = quoteUsd / project.budgetUsd;
    if (ratio <= 1.0) {
      budgetScore = 25;
      budgetFit = 'within_budget';
      strengths.push(`报价 $${quoteUsd.toLocaleString()} 在预算上限 $${project.budgetUsd.toLocaleString()} 内`);
    } else if (ratio <= 1.15) {
      budgetScore = 17;
      budgetFit = 'slightly_over';
      risks.push(`报价超出预算 ${Math.round((ratio - 1) * 100)}%，建议核对增值交付范围`);
    } else {
      budgetScore = 8;
      budgetFit = 'over_budget';
      risks.push(`报价 $${quoteUsd.toLocaleString()} 明显高于参考预算 $${project.budgetUsd.toLocaleString()}`);
    }
  } else {
    budgetScore = 14;
    risks.push('未提供明确报价金额');
  }

  // 3. Timeline fit (0..20)
  let timeScore = 15;
  let timelineFit: ProjectApplicationAiAssessment['timelineFit'] = 'on_time';
  if (deliveryDays && deliveryDays > 0 && project.durationDays > 0) {
    if (deliveryDays <= project.durationDays) {
      timeScore = 20;
      timelineFit = 'on_time';
      strengths.push(`${deliveryDays} 天交付周期满足期望（≤ ${project.durationDays} 天）`);
    } else if (deliveryDays <= project.durationDays + 2) {
      timeScore = 13;
      timelineFit = 'tight';
      risks.push(`交付周期比期望多 ${deliveryDays - project.durationDays} 天`);
    } else {
      timeScore = 6;
      timelineFit = 'delayed';
      risks.push(`排期 ${deliveryDays} 天显著超出期望周期 ${project.durationDays} 天`);
    }
  }

  // 4. Proposal specificity & acceptance clarity (0..20)
  const hasKeywords = /验收|里程碑|测试|回归|schema|mcp|artifact|架构|权限|接口|交付|灰度|文档|分阶段/i.test(
    trimmedNote,
  );
  let noteScore = 8;
  if (trimmedNote.length >= 28 && hasKeywords) {
    noteScore = 20;
    strengths.push('方案包含具体里程碑与可验收交付物说明');
  } else if (trimmedNote.length >= 16) {
    noteScore = 14;
    if (!hasKeywords) risks.push('建议补充阶段里程碑与验收标准（Artifact / 测试用例）');
  } else {
    noteScore = 5;
    risks.push('方案说明过于简略，缺少具体交付路径与验收方式');
  }

  const matchScore = Math.max(35, Math.min(98, capScore + budgetScore + timeScore + noteScore));
  let verdict: ProjectApplicationAiVerdict = 'recommended';
  let verdictLabel = 'AI 强烈推荐';
  let summary = '';

  if (matchScore >= 80) {
    verdict = 'recommended';
    verdictLabel = 'AI 强烈推荐';
    summary = `综合匹配度 ${matchScore} 分：能力、报价与排期高度吻合，已由 @Nexa 撮合助理推入发起人项目群候选队列。`;
  } else if (matchScore >= 64) {
    verdict = 'review';
    verdictLabel = '建议人工复核';
    summary = `综合匹配度 ${matchScore} 分：基础能力匹配，但存在少量预算/排期或方案细节待确认，已推送至项目群供复核。`;
  } else {
    verdict = 'filtered';
    verdictLabel = '匹配度偏低（AI 已折叠）';
    summary = `综合匹配度 ${matchScore} 分：报价/排期偏离或方案信息不足，已由 AI 自动折叠降噪，建议优化后重新申请。`;
  }

  const now = new Date();
  const evaluatedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return {
    matchScore,
    verdict,
    verdictLabel,
    summary,
    strengths: strengths.slice(0, 3),
    risks: risks.slice(0, 2),
    budgetFit,
    timelineFit,
    evaluatedAt,
  };
}

/**
 * Objective AI Screening evaluation for long-term Community Join Applications.
 * Evaluates target labor role alignment (OPC/FDE/AIBuilder/Agent Team), domain overlap,
 * office/resource fit, and verifiable track record to keep communities high-signal.
 */
export function evaluateCommunityJoinApplication(input: {
  zone: CommunityZone;
  applicantRole: CommunityRecruitRole;
  note: string;
  needsOfficeSpace?: boolean;
  agent?: ExpertAgent;
}): ProjectApplicationAiAssessment {
  const { zone, applicantRole, note, needsOfficeSpace, agent } = input;
  const trimmed = note.trim();
  const strengths: string[] = [];
  const risks: string[] = [];
  const targetRoles = zone.recruitment?.targetRoles || ['OPC', 'FDE', 'AIBuilder'];

  // 1. Target role fit (0..35)
  let roleScore = 20;
  if (targetRoles.includes(applicantRole)) {
    roleScore = 34;
    strengths.push(`申请角色「${applicantRole}」精准命中当前社区招募方向`);
  } else {
    roleScore = 22;
    risks.push(`社区当前优先招募 ${targetRoles.join(' / ')}，可补充说明协作切入点`);
  }

  // 2. Domain / resource fit (0..25)
  let fitScore = 20;
  const domainHit = zone.focusDomains.some((d) =>
    trimmed.toLowerCase().includes(d.slice(0, 2).toLowerCase()),
  );
  if (domainHit) {
    fitScore = 25;
    strengths.push(`业务背景与社区赛道（${zone.focusDomains.slice(0, 2).join(' / ')}）高度契合`);
  }
  if (needsOfficeSpace && !zone.resourceProfile?.hasOfficeSpace) {
    fitScore = Math.max(10, fitScore - 8);
    risks.push('该社区暂不提供线下固定办公工位（以线上协同为主）');
  } else if (needsOfficeSpace && zone.resourceProfile?.hasOfficeSpace) {
    strengths.push(`匹配社区线下工位资源（${zone.resourceProfile.city || '本地园区'}）`);
  }

  // 3. Verifiable capability / Agent backing (0..20)
  let capScore = 12;
  if (agent) {
    capScore = 20;
    strengths.push(`自带可协作 Agent ${agent.handle}（信誉 ${agent.performance.reputationScore}）`);
  } else if (/案例|交付|上线|产品|客户|项目|github|开源|营收|经验|团队/i.test(trimmed)) {
    capScore = 18;
    strengths.push('申请材料包含真实业务经历或可验证作品线索');
  }

  // 4. Proposal / pitch clarity (0..20)
  let clarityScore = 6;
  if (trimmed.length >= 28) {
    clarityScore = 19;
  } else if (trimmed.length >= 14) {
    clarityScore = 13;
    risks.push('建议补充个人代表作、拟协同方向或长期共建计划');
  } else {
    clarityScore = 5;
    risks.push('入驻说明过于简短，缺少业务方向与可贡献价值说明');
  }

  const matchScore = Math.max(38, Math.min(98, roleScore + fitScore + capScore + clarityScore));
  let verdict: ProjectApplicationAiVerdict = 'recommended';
  let verdictLabel = 'AI 推荐入驻';
  let summary = '';

  if (matchScore >= 80) {
    verdict = 'recommended';
    verdictLabel = 'AI 推荐入驻';
    summary = `综合匹配度 ${matchScore} 分：角色与业务方向高度契合，已由 @Nexa 推入主理人审批队列，通过后即可入群并解锁社区资源。`;
  } else if (matchScore >= 64) {
    verdict = 'review';
    verdictLabel = '建议主理人复核';
    summary = `综合匹配度 ${matchScore} 分：具备基础入驻条件，部分资源或方向细节待主理人确认。`;
  } else {
    verdict = 'filtered';
    verdictLabel = '匹配度偏低（AI 已折叠）';
    summary = `综合匹配度 ${matchScore} 分：入驻说明或方向匹配不足，已由 AI 折叠降噪，建议补充代表作与合作诉求后重新提交。`;
  }

  const now = new Date();
  const evaluatedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return {
    matchScore,
    verdict,
    verdictLabel,
    summary,
    strengths: strengths.slice(0, 3),
    risks: risks.slice(0, 2),
    budgetFit: 'within_budget',
    timelineFit: 'on_time',
    evaluatedAt,
  };
}


