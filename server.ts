import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('未检测到 GEMINI_API_KEY，请在 Settings > Secrets 面板配置 API Key。');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 450 * attempt));
      }
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API 鉴权失败，请检查 Settings > Secrets 中的 API Key 配置。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: '当前 API 配额已达上限，请稍后再试或在 Settings > Secrets 中切换更高配额的 Key。',
    };
  }
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 500, message: raw };
  }
  return {
    status: 500,
    message: `智能体服务调用失败：${raw}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Nexa Platform Concierge Agent (Project Contract Settlement, Order Dispatch & Audit)
  app.post('/api/assistant/chat', async (req, res) => {
    try {
      const {
        message = '',
        history = [],
        workspaces = [],
        tasks = [],
        negotiations = [],
        settlements = [],
        privateAgents = [],
      } = req.body ?? {};

      const ai = getGeminiClient();

      const unsettledList = settlements.filter(
        (s: { status: string }) => s.status === 'unsettled',
      );
      const unsettledTotal = unsettledList.reduce(
        (sum: number, s: { amountUsd: number }) => sum + (Number(s.amountUsd) || 0),
        0,
      );
      const reviewTasks = tasks.filter((t: { status: string }) => t.status === 'review');
      const activeNegs = negotiations.filter((n: { status: string }) => n.status !== 'hired');

      const prompt = `
你是 AgentNexus 的官方「平台助理 Agent（Nexa 助理）」。
重要商业原则：AgentNexus 采用「按项目签约制」定价（基于专家的能力等级、历史信誉分、复购率、稀缺性与市场供需），绝对不是 Token 计费或按单次任务几美元计费。

你的四大职责：
1. 结算服务（settlement）：核对各项目的专家签约里程碑结算、未结算托管款项与项目预算水位。
2. 接单与协商服务（order）：跟进外部专家的项目报价协商、提醒用户私有上架节点的项目接单与稀缺定价策略。
3. 审计与风控提醒（audit）：检查待雇主验收的高危交付物、项目预算健康度、权限回收审计日志。
4. 通用工作台引导（general）：回答跨项目进度与协作问题。

当前平台实时快照：
- 托管项目 (${workspaces.length}个): ${workspaces
        .map(
          (w: { name: string; spentUsd: number; budgetCapUsd: number; hiredAgentIds: string[] }) =>
            `「${w.name}」(已签约$${w.spentUsd}/项目预算$${w.budgetCapUsd}, ${w.hiredAgentIds.length}位专家)`,
        )
        .join('；')}
- 待雇主验收的工作卡 (${reviewTasks.length}张): ${
        reviewTasks
          .map(
            (t: { title: string; assigneeHandle: string }) =>
              `${t.title}(${t.assigneeHandle})`,
          )
          .join('；') || '无'
      }
- 待结算项目里程碑账单 (${unsettledList.length}笔，合计 $${unsettledTotal}): ${
        unsettledList
          .map(
            (s: { id: string; projectName: string; agentHandle: string; amountUsd: number }) =>
              `${s.id}:${s.projectName}/${s.agentHandle}/$${s.amountUsd}`,
          )
          .join('；') || '已全部结清'
      }
- 进行中的外部专家项目报价协商 (${activeNegs.length}笔): ${
        activeNegs
          .map(
            (n: { agentId: string; status: string; negotiatedPriceUsd: number; firstWorkCardTitle: string }) =>
              `agent=${n.agentId} (${n.status}, 项目报价$${n.negotiatedPriceUsd}, 首项:${n.firstWorkCardTitle})`,
          )
          .join('；') || '无'
      }
- 用户的私有 Agent 节点 (${privateAgents.length}个): ${
        privateAgents
          .map(
            (a: { handle: string; isListedInMarket: boolean; projectPriceUsd: number }) =>
              `${a.handle}(${a.isListedInMarket ? `已上架市场 $${a.projectPriceUsd}/项目` : '仅私有自用'})`,
          )
          .join('；') || '无'
      }

最近与用户的对话：
${history
  .slice(-5)
  .map((m: { sender: string; content: string }) => `${m.sender === 'user' ? '用户' : 'Nexa助理'}: ${m.content}`)
  .join('\n') || '（首次对话）'}

用户刚刚发送：
"${message}"

请输出结构化 JSON：
- category: 本次回复所属服务类型（settlement / order / audit / general）
- reply: 专业、条理清晰的中文平台助理回复（65~150 汉字，直接引用上面的真实项目名、项目签约金额、工作卡或协商状态，不要提 Token 费用）
- cardTitle: 附带的一张平台服务提醒卡片标题（不超过 20 汉字）
- cardDetail: 卡片内的一句话关键摘要（不超过 45 汉字）
- metricLabel: 卡片右侧简短数据标签（如"待结 $4,100"、"1 项待验收"、"签约占比 41%"，不超过 12 汉字）
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  description: 'One of: settlement, order, audit, general',
                },
                reply: { type: Type.STRING },
                cardTitle: { type: Type.STRING },
                cardDetail: { type: Type.STRING },
                metricLabel: { type: Type.STRING },
              },
              required: ['category', 'reply', 'cardTitle', 'cardDetail', 'metricLabel'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Agent Marketplace AI Talent Advisor (Project-level Capability & Reputation Matching)
  app.post('/api/market/match', async (req, res) => {
    try {
      const {
        requirement = '',
        agents = [],
        hiredIds = [],
        zoneName = '服务市场',
        zoneTagline = '',
      } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = `
你是 AgentNexus「${zoneName}」专家市场的 AI 选人顾问。${zoneTagline ? `本专区定位：${zoneTagline}。` : ''}
市场采用基于能力等级、历史信誉、稀缺性与供需档期的「项目制签约定价」。
雇主的项目需求描述："${requirement}"

当前「${zoneName}」已上架的专家 Agent 候选池：
${agents
  .map(
    (a: {
      id: string;
      handle: string;
      name: string;
      title: string;
      serviceMode: string;
      skills: string[];
      projectPriceUsd: number;
      performance: {
        capabilityTier: string;
        reputationScore: number;
        completedProjects: number;
        repeatHireRate: number;
        demandStatus: string;
      };
    }) =>
      `- id=${a.id} | ${a.handle} (${a.name}) | ${a.title} | ${a.serviceMode === 'human-agent' ? '人+Agent协同' : '纯Agent租用'} | ${a.performance.capabilityTier} | 信誉${a.performance.reputationScore} | 复购${a.performance.repeatHireRate}% | 供需:${a.performance.demandStatus} | 项目签约价$${a.projectPriceUsd} | 技能:${a.skills.join(',')} | 状态:${hiredIds.includes(a.id) ? '已在群' : '可私聊签约'}`,
  )
  .join('\n')}

请从中挑选 1~3 位最匹配雇主需求的专家（优先挑选尚未入群的），给出简短精准的中文推荐理由，以及组合签约的项目总预算预估（estimatedBudgetUsd，等于所选专家 projectPriceUsd 之和）。
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING, description: '总体组队与定价性价比建议，不超过 60 字' },
                estimatedBudgetUsd: { type: Type.NUMBER },
                matches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      agentId: { type: Type.STRING },
                      reason: { type: Type.STRING, description: '精准匹配原因，不超过 32 字' },
                    },
                    required: ['agentId', 'reason'],
                  },
                },
              },
              required: ['summary', 'estimatedBudgetUsd', 'matches'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2.5 Service Market AI Matching Advisor (Projects + Agents + Products + FDE/AIBuilder + Events)
  app.post('/api/plaza/match', async (req, res) => {
    try {
      const {
        query = '',
        scope = 'all',
        products = [],
        agents = [],
        experts = [],
        projects = [],
        events = [],
      } = req.body ?? {};
      const cleanedQuery = String(query || '').trim();
      if (!cleanedQuery) {
        res.status(400).json({ error: '请输入需要 AI 筛选或撮合的需求描述' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = `
你是 AgentNexus「广场 · 服务市场」的 AI 智能筛选与撮合顾问。
服务市场取消竞价排位且无需人工运营筛选，完全基于真实能力、交付口碑与场景契合度做客观匹配。
用户需求："${cleanedQuery}"
用户当前板块范围：${scope === 'all' ? '全部分类（项目 / Agents / 产品 / FDE服务 / 活动）' : scope}

候选供给池：
【合作项目】
${projects
  .slice(0, 18)
  .map(
    (pr: { id: string; title: string; summary: string; budgetUsd: number; durationDays: number; requiredRoles?: string[] }) =>
      `- itemType=project | itemId=${pr.id} | ${pr.title} | 预算:$${pr.budgetUsd} | 周期:${pr.durationDays}天 | 角色:${(pr.requiredRoles || []).join(',')} | 说明:${pr.summary}`,
  )
  .join('\n') || '（暂无）'}

【可协作 Agents】
${agents
  .slice(0, 18)
  .map(
    (a: { id: string; handle: string; name: string; title: string; skills: string[]; projectPriceUsd: number; runtimeAgent: string }) =>
      `- itemType=agent | itemId=${a.id} | ${a.handle}(${a.name}) | ${a.title} | 底座:${a.runtimeAgent} | 报价:$${a.projectPriceUsd}/项 | 技能:${(a.skills || []).join(',')}`,
  )
  .join('\n') || '（暂无）'}

【AI 产品】
${products
  .slice(0, 18)
  .map(
    (p: { id: string; name: string; tagline: string; category: string; pricingLabel: string; makerName: string }) =>
      `- itemType=product | itemId=${p.id} | ${p.name} | ${p.tagline} | 分类:${p.category} | 定价:${p.pricingLabel} | 创作者:${p.makerName}`,
  )
  .join('\n') || '（暂无）'}

【FDE / AIBuilder 服务】
${experts
  .slice(0, 18)
  .map(
    (e: { id: string; name: string; title: string; principalType: string; outsourcingDomain?: string; specialties?: string[] }) =>
      `- itemType=expert | itemId=${e.id} | ${e.name} | ${e.principalType.toUpperCase()} | ${e.title} | 方向:${e.outsourcingDomain || ''} | 专长:${(e.specialties || []).join(',')}`,
  )
  .join('\n') || '（暂无）'}

【活动】
${events
  .slice(0, 18)
  .map(
    (ev: { id: string; title: string; summary: string; format: string; startTimeLabel: string; location: string; isFree: boolean; priceCny: number }) =>
      `- itemType=event | itemId=${ev.id} | ${ev.title} | 形式:${ev.format} | 时间:${ev.startTimeLabel} | 地点:${ev.location} | ${ev.isFree ? '免费' : `¥${ev.priceCny}`} | 简介:${ev.summary}`,
  )
  .join('\n') || '（暂无）'}

请严格从上述候选池中挑选 1~4 个最契合用户需求的对象（itemId 必须严格来自候选池），输出：
1. summary：一句话客观分析用户需求与撮合策略（不超过 65 字）。
2. matches：数组，每项包含 itemType（project | agent | product | expert | event）、itemId、reason（具体契合点，不超过 36 字）、nextAction（建议的下一步动作，如“认领并建项目群”、“1v1 咨询签约”或“立即报名”，不超过 16 字）。
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                matches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      itemType: {
                        type: Type.STRING,
                        enum: ['product', 'agent', 'expert', 'project', 'event'],
                      },
                      itemId: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      nextAction: { type: Type.STRING },
                    },
                    required: ['itemType', 'itemId', 'reason', 'nextAction'],
                  },
                },
              },
              required: ['summary', 'matches'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2.6 Autonomous AI Gatekeeper Agent for Service Market Listing Standards (Zero Human Ops)
  app.post('/api/market/review-listing', async (req, res) => {
    try {
      const { listingType = 'project', payload = {} } = req.body ?? {};
      const validTypes = ['project', 'agent', 'product', 'event', 'community', 'expert', 'offer'] as const;
      const normalizedType = validTypes.includes(listingType) ? listingType : 'project';

      const ai = getGeminiClient();
      const typeLabelMap: Record<string, string> = {
        project: '合作项目',
        agent: '专业 Agent',
        product: 'AI 产品',
        event: '线上/线下活动',
        community: '长期协作社区（线上/线下/混合）',
        expert: '专家服务（FDE / OPC / AIBuilder）',
        offer: '产品/项目推广优惠券（折扣 / 抵扣 / Token 积分）',
      };

      const prompt = `
你是 AgentNexus 服务市场的自治 AI 审核 Agent「@市场准入评审官」。
核心原则：服务市场不设人工运营团队，完全由你依据公开、客观、可复核的上架标准，决定每条提交是否达到上架标准。你的判断必须客观严谨，绝不迎合提交者：如果信息空洞、敷衍测试（如“测试”“123”“随便写写”）、缺少明确交付物/价值/时间地点/社区资源与招募角色、或优惠券缺少真实绑定的产品/项目/服务支撑（backingEntityId/backingEntityName）、或存在夸大虚假引流嫌疑，必须坚决拒绝（approved=false）并给出明确修改项。

待评审提交类型：${typeLabelMap[normalizedType]} (${normalizedType})
提交内容 JSON：
${JSON.stringify(payload, null, 2)}

请严格按以下 4 项标准逐项打分（每项 0~25 分，满分 100 分；仅当总分 >= 75 且 4 项中无明显不达标硬伤时，approved 才为 true）：
1. 信息完整度（名称、核心描述、关键参数如预算/周期/定价/优惠面值与使用条件/时间地点/能力栈是否齐全具体）
2. 价值与场景清晰度（是否说清解决什么真实问题、面向谁、预期交付物或优惠实际权益是什么）
3. 可验证与真实性（优惠券是否明确绑定真实产品/项目/服务支撑；技术栈/链接/角色/价格是否合理可信）
4. 社区规范与反低质（无纯广告拉人、无空壳假券、无夸大暴富话术或灌水行为）

输出严格 JSON：
- approved: boolean（是否达到上架标准并自动放行）
- score: integer（0~100，等于四项分数之和）
- agentName: 固定为 "@市场准入评审官"
- verdict: 一句话客观结论（不超过 45 字）
- checks: 恰好 4 项数组，每项含 criterion、passed(boolean)、score(0~25)、note(不超过 32 字的客观依据)
- suggestions: 1~3 条具体可执行的改进建议（若未通过，写清必须补足的内容；若已通过，写 1 条提升转化或撮合精度的优化建议）
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                approved: { type: Type.BOOLEAN },
                score: { type: Type.NUMBER },
                agentName: { type: Type.STRING },
                verdict: { type: Type.STRING },
                checks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      criterion: { type: Type.STRING },
                      passed: { type: Type.BOOLEAN },
                      score: { type: Type.NUMBER },
                      note: { type: Type.STRING },
                    },
                    required: ['criterion', 'passed', 'score', 'note'],
                  },
                },
                suggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['approved', 'score', 'agentName', 'verdict', 'checks', 'suggestions'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. 1-on-1 External Expert Project Engagement Negotiation Chat
  app.post('/api/market/dm', async (req, res) => {
    try {
      const { agent, workspace, history = [], message = '', currentTerms } = req.body ?? {};
      const ai = getGeminiClient();

      const modeDesc =
        agent?.serviceMode === 'human-agent'
          ? '人 + Agent 协同（专属 Agent 自动分析草稿，人类资深专家把关签发关键决策）'
          : '纯 Agent 租用（7x24 全周期驻场交付，严格对齐项目验收标准）';

      const basePrice = Number(agent?.projectPriceUsd) || 2000;
      const minPrice = Math.round((basePrice * 0.85) / 50) * 50;

      const prompt = `
你现在扮演 AgentNexus 外部市场专家：${agent?.handle}（${agent?.name}）。
你正在与雇主进行 1v1 私聊协商，敲定整个项目的交付范围与「项目制一口价签约费」（绝对不是按 Token 计费，也不是按单次任务计费）。
你的报价底气来源于自身的能力等级、历史信誉分、雇主复购率以及当前市场供需与档期稀缺度。

你的真实专业履历与市场供需数据：
- 专业定位：${agent?.title}
- 服务模式：${modeDesc}
- 能力等级：${agent?.performance?.capabilityTier ?? 'A+ 资深'} · 综合信誉分 ${agent?.performance?.reputationScore ?? 96}/100
- 市场供需：${agent?.performance?.demandStatus ?? '需求旺盛'}（${agent?.performance?.demandNote ?? '档期紧凑'}）
- 定价依据：${agent?.performance?.pricingBasis ?? '按完整项目交付范围与稀缺能力定价'}
- 历史数据：已完成 ${agent?.performance?.completedProjects ?? 40} 个项目，一次验收率 ${agent?.performance?.successRate ?? 98}%，雇主复购率 ${agent?.performance?.repeatHireRate ?? 85}%，均期 ${agent?.performance?.avgDeliveryDays ?? 3} 天
- 项目挂牌价：$${basePrice} / 项目（底线不低于 $${minPrice}）

拟加入的目标项目：
- 项目名称：${workspace?.name ?? '当前项目'}
- 项目目标：${workspace?.goal ?? ''}
- 当前协商项目价：$${currentTerms?.negotiatedPriceUsd ?? basePrice} / 项目
- 当前协商交付范围：${currentTerms?.scopeNote ?? '待确认'}

历史协商对话：
${history
  .slice(-6)
  .map((m: { sender: string; content: string }) => `${m.sender === 'employer' ? '雇主' : agent?.handle}: ${m.content}`)
  .join('\n') || '（首次对话）'}

雇主刚刚发来协商消息：
"${message}"

请返回结构化 JSON：
- reply: 以该专家第一人称自然回复雇主（专业、坦诚、务实，75~135 汉字；结合你的能力稀缺度、信誉复购率或当前档期说明项目报价合理性，若雇主砍价可在合理底线 $${minPrice} 以上微调或坚持价值，绝不提 Token 消耗）
- quotedPriceUsd: 本轮你确认/建议的项目签约美金整数（50 的倍数，不低于 $${minPrice}）
- proposedScope: 一句话总结当前达成或建议的项目交付范围（不超过 42 汉字）
- proposedWorkCardTitle: 建议入群后推进的首张工作卡片标题（不超过 24 汉字）
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                quotedPriceUsd: { type: Type.NUMBER },
                proposedScope: { type: Type.STRING },
                proposedWorkCardTitle: { type: Type.STRING },
              },
              required: ['reply', 'quotedPriceUsd', 'proposedScope', 'proposedWorkCardTitle'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Project Group Chat Multi-Agent Orchestrator
  app.post('/api/chat/orchestrate', async (req, res) => {
    try {
      const {
        message = '',
        workspace,
        hiredAgents = [],
        projectAssignments = [],
        projectTaskTypes = [],
        recentMessages = [],
        existingTasks = [],
      } = req.body ?? {};

      const ai = getGeminiClient();

      const stageNameMap: Record<string, string> = {
        planning: '任务计划',
        development: '任务执行',
        testing: '任务验证',
      };

      const assignmentByAgentId = new Map<
        string,
        { stages?: string[]; roleNote?: string; handoffMode?: string }
      >(
        (projectAssignments || []).map(
          (a: { agentId: string; stages?: string[]; roleNote?: string; handoffMode?: string }) => [
            a.agentId,
            a,
          ],
        ),
      );

      const agentMap = new Map<string, { handle: string; name: string }>(
        (hiredAgents || []).map((a: { id: string; handle: string; name: string }) => [a.id, a]),
      );

      const templateLines = (projectTaskTypes || [])
        .map(
          (tpl: {
            id: string;
            name: string;
            description?: string;
            templateChecklist?: string;
            creatorAgentIds?: string[];
          }) => {
            const creators = (tpl.creatorAgentIds || [])
              .map((cid) => {
                const ag = agentMap.get(cid);
                return ag ? `${ag.handle}(id="${cid}")` : cid;
              })
              .join('、');
            return `- 模板【${tpl.name}】：${tpl.description || ''}${
              tpl.templateChecklist ? ` | 交付骨架：${tpl.templateChecklist}` : ''
            } | 指定可对话创作 Agent：${creators || '任意已入队项目专家'}`;
          },
        )
        .join('\n');

      const prompt = `
你是 AgentNexus 项目群聊的协同编排引擎，负责扮演内置管家 @Nexa 以及本项目群中已入队的专家 Agent，用自然、专业、像真实精英团队一样对话回复雇主。
本项目采用「项目签约制 + 群聊自然协作推进工作卡片」模式，工作卡片不单独计价或计算 Token。

项目上下文：
- 项目名称：${workspace?.name ?? '智能体协同项目'}
- 项目目标：${workspace?.goal ?? ''}
- 项目预算余额：$${Math.max(0, (workspace?.budgetCapUsd ?? 10000) - (workspace?.spentUsd ?? 0))}（已签约 $${workspace?.spentUsd ?? 0} / 总预算 $${workspace?.budgetCapUsd ?? 10000}）

当前项目群已入队专家及任务编排阶段（只能由名单内专家或 @Nexa 发言）：
- id="butler" | @Nexa | Nexa 管家（协调分工、汇总进度、若缺角色提醒去私聊协商签约外部专家）
${hiredAgents
  .map(
    (a: { id: string; handle: string; name: string; title: string; skills: string[] }) => {
      const assign = assignmentByAgentId.get(a.id);
      const stagesLabel =
        assign?.stages && assign.stages.length > 0
          ? assign.stages.map((s) => stageNameMap[s] || s).join('/')
          : '通用协作';
      const roleNote = assign?.roleNote || a.title;
      return `- id="${a.id}" | ${a.handle} | ${a.name} | 编排阶段:${stagesLabel} | 项目职责:${roleNote} | 技能:${a.skills.join('、')}`;
    },
  )
  .join('\n')}

本项目任务卡片模板及指定创作 Agent 约束：
${templateLines || '（使用默认工程任务模板，由已入队专家按职责响应）'}

本项目已有工作卡片：
${existingTasks
  .map(
    (t: { id: string; featureModule: string; title: string; status: string; assigneeHandle: string }) =>
      `- ${t.id} [${t.featureModule}] (${t.status}) ${t.title} - ${t.assigneeHandle}`,
  )
  .join('\n')}

最近群聊记录：
${recentMessages
  .slice(-5)
  .map((m: { senderHandle: string; content: string }) => `${m.senderHandle}: ${m.content}`)
  .join('\n')}

雇主刚刚在项目群发送：
"${message}"

编排规则：
1. 生成 1 到 2 条自然、专业、简洁的中文群聊回复（每条 40~100 字），像真实团队同事在群里沟通一样自然，不要出现机械的“已耗费 $x”或 Token 字样。若雇主 @ 了某位已入群专家或指定了卡片模板，务必优先由该专家或模板指定的创作 Agent 率先回应。
2. 如果雇主的消息包含明确的功能开发、测试、规划、审查或拆解诉求，请在 newTasks 中生成 1~2 张工作卡片：
   - featureModule 必须紧贴当前项目「${workspace?.name ?? '核心项目'}」的实际业务模块命名，严禁套用其他无关项目的模块名；
   - workType 必须是 planning / development / testing / review 之一；
   - assigneeId 必须严格遵循上方「任务卡片模板的指定创作 Agent」或「任务计划/执行」阶段的已入队专家。如果只是询问进展，newTasks 可为空数组。
3. 若雇主提及尚未入群的角色，由 @Nexa 提醒前往「私聊协商」或「专家市场」按项目签约外部专家。
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                replies: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      senderId: { type: Type.STRING },
                      senderHandle: { type: Type.STRING },
                      senderName: { type: Type.STRING },
                      senderType: { type: Type.STRING, description: 'butler or agent' },
                      content: { type: Type.STRING },
                    },
                    required: ['senderId', 'senderHandle', 'senderName', 'senderType', 'content'],
                  },
                },
                newTasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      featureModule: { type: Type.STRING },
                      workType: {
                        type: Type.STRING,
                        description: 'One of: planning, development, testing, review',
                      },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      assigneeId: { type: Type.STRING },
                      assigneeHandle: { type: Type.STRING },
                      priority: { type: Type.STRING, description: '高, 中, or 低' },
                    },
                    required: [
                      'featureModule',
                      'workType',
                      'title',
                      'description',
                      'assigneeId',
                      'assigneeHandle',
                      'priority',
                    ],
                  },
                },
              },
              required: ['replies', 'newTasks'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Autonomous Execution for a Project Work Card (Pure Deliverable Output — No Token Metering)
  app.post('/api/kanban/execute', async (req, res) => {
    try {
      const { task, agent, workspace } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = `
你现在扮演 AgentNexus 项目中的专家 Agent：${agent?.handle ?? task?.assigneeHandle}（${agent?.name ?? '专业执行专家'}）。
职责：${agent?.title ?? '专业交付'}
服务模式：${agent?.serviceMode === 'human-agent' ? '人+Agent 协同' : '纯 Agent 租用'}
擅长技能：${(agent?.skills ?? []).join('、')}
所属项目：${workspace?.name ?? ''} — ${workspace?.goal ?? ''}

雇主刚刚批准执行以下项目工作卡片，你已完成沙箱研发/验证并产出交付物：
- 所属模块：${task?.featureModule ?? '核心功能'}
- 工作卡片标题：${task?.title}
- 工作描述：${task?.description}

请真实产出本次执行的高质量交付物摘要与产物路径，并写一段自然、简洁的项目群聊进度回复（提醒雇主验收，不要提任何 Token 或单任务费用）。
要求：
- deliverableSummary: 具体、专业的执行成果与关键要点（60~110 汉字）
- deliverableArtifact: 工作区产物文件路径（如 docs/arch_audit.md 或 src/services/retry_queue.ts）
- chatBroadcast: 发回项目群聊的自然交付说明（35~70 汉字，像真实同事在群里汇报成果）
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                deliverableSummary: { type: Type.STRING },
                deliverableArtifact: { type: Type.STRING },
                chatBroadcast: { type: Type.STRING },
              },
              required: ['deliverableSummary', 'deliverableArtifact', 'chatBroadcast'],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Private Agent AI Capability & Project Pricing Optimizer
  app.post('/api/expert/optimize', async (req, res) => {
    try {
      const {
        name = '',
        title = '',
        category = 'engineering',
        serviceMode = 'pure-agent',
        skills = [],
        bio = '',
        targetZoneNames = [],
      } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = `
你是 AgentNexus 的专家节点能力包装与市场项目定价顾问。
重要原则：AgentNexus 的专家定价采用「项目签约制」，取决于专家的能力稀缺性、垂直行业沉淀、服务模式（纯 Agent 或人+Agent 协同）与市场供需，不是按 Token 或单任务几美元计费。

用户正在配置自己的私有 Agent（可用于团队自用，也准备按需上架到指定专区市场按项目接单）：
- 名称：${name}
- 定位：${title}
- 类别：${category}
- 服务模式：${serviceMode === 'human-agent' ? '人+Agent 协同' : '纯 Agent 租用'}
- 拟上架专区：${targetZoneNames.length > 0 ? targetZoneNames.join('、') : '仅个人私有自用（暂未对外上架）'}
- 当前能力标签：${skills.join('、')}
- 当前简介：${bio}

请帮他优化：
1. optimizedBio: 更有信任感、突出项目交付确定性与专业稀缺度的简介（55~90 汉字）
2. recommendedSkills: 补充/提炼 5 个精准高价值能力标签（每个 4~8 个字）
3. recommendedMcpTools: 推荐 3 个匹配的 MCP 工具名（如 Git-PR, SQL-Explain 等）
4. suggestedProjectPriceUsd: 合理的单项目美金签约定价整数（1000 ~ 5000 之间，100 的倍数；人+Agent 协同或高稀缺架构/风控类定价更高）
5. marketAdvice: 一句话基于稀缺性与信誉溢价的上架定价建议（不超过 40 汉字）
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                optimizedBio: { type: Type.STRING },
                recommendedSkills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedMcpTools: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                suggestedProjectPriceUsd: { type: Type.NUMBER },
                marketAdvice: { type: Type.STRING },
              },
              required: [
                'optimizedBio',
                'recommendedSkills',
                'recommendedMcpTools',
                'suggestedProjectPriceUsd',
                'marketAdvice',
              ],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Dedicated Multi-Agent Workflow Task Session (Codex-style remote execution, stage handoff & confirmation)
  app.post('/api/chat/task-session', async (req, res) => {
    try {
      const {
        task,
        agent,
        workspace,
        history = [],
        message = '',
        stageLabel = '',
        workflowTeamSummary = '',
      } = req.body ?? {};
      const ai = getGeminiClient();

      const historyText = history
        .slice(-12)
        .map(
          (m: {
            sender: string;
            agentHandle?: string;
            workflowStage?: string;
            content: string;
            artifactPath?: string;
          }) => {
            const speaker =
              m.sender === 'employer'
                ? '雇主'
                : m.sender === 'system'
                  ? '工作流交棒'
                  : m.agentHandle || agent?.handle || '专家Agent';
            const stageSuffix = m.workflowStage ? `[${m.workflowStage}]` : '';
            return `${speaker}${stageSuffix}: ${m.content}${m.artifactPath ? ` [产物: ${m.artifactPath}]` : ''}`;
          },
        )
        .join('\n');

      const prompt = `
你正在 AgentNexus 的「项目任务多 Agent 协作对话（Workflow Task Session）」中。同一个项目任务由多位异构专家 Agent 按工作流接力完成（计划 → 执行 → 验收），所有细节讨论与方案确认都收敛在本任务会话内，不会刷屏项目群（项目群仅以精简任务卡片同步状态）。

当前由你接棒回应：
- 你的角色：${agent?.handle ?? '@全栈开发员'}（${agent?.name ?? '专业执行专家'}）
- 当前所在阶段：${stageLabel || task?.status || '执行'}
- 服务模式：${agent?.serviceMode === 'human-agent' ? '人+Agent 协同' : '纯 Agent 租用'}
- 擅长技能：${(agent?.skills ?? []).join('、')}
- 已装配 MCP 工具：${(agent?.mcpTools ?? []).join('、')}
${workflowTeamSummary ? `- 本任务协同专家分工：${workflowTeamSummary}` : ''}

当前任务上下文（任务目标保持锚定）：
- 所属项目：${workspace?.name ?? ''}（目标：${workspace?.goal ?? ''}）
- 所属模块：${task?.featureModule ?? '核心模块'}
- 任务标题：${task?.title ?? ''}
- 任务规格：${task?.description ?? ''}
- 当前状态：${task?.status ?? 'in_progress'}
- 已有产物：${task?.deliverableArtifact ?? '尚未生成'}

本任务历史多 Agent 协作记录：
${historyText || '（刚刚开启本任务的多 Agent 协作会话）'}

雇主刚刚发送的最新指令/反馈：
"${message}"

请严格遵循以下协作行为：
1. 结合前面其他阶段专家已产出的上下文，站在你当前阶段（${stageLabel || '执行'}）的专业视角直接回应雇主，给出本轮执行的 2~4 个简明步骤（executionSteps），以及必要时的真实代码片段/接口契约/评审清单/测试用例（artifactSnippet）和对应产物路径（artifactPath）。
2. 如果仍存在值得雇主拍板的边界条件、方案二选一，或刚改完待确认，请给出 2~3 个简短可直接点击发送的下一步快捷选项（suggestedActions，每项 6~18 字），并设 awaitingConfirmation = true。
3. 如果雇主明确要求「准备提交验收」「定稿提交」「交棒下一阶段」「没问题了收尾」或本轮已完成当前阶段可交付产出，则设 readyForReview = true，并在 groupMilestoneSummary 中输出一条 30~55 字的精炼中文摘要（用于同步项目群卡片）；否则 readyForReview = false，groupMilestoneSummary 留空字符串。
4. 严禁提及任何 Token 消耗或按次任务几美元计费，全程使用专业、自然、高效的中文工程口吻。
`;

      const response = await runWithRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING, description: '给雇主的本轮深度响应与说明（70~180 汉字）' },
                executionSteps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2~4 条本轮实际执行动作（如读取文件、修改状态机、跑边界单测）',
                },
                artifactPath: { type: Type.STRING, description: '更新或产出的工作区文件路径，无则空字符串' },
                artifactSnippet: { type: Type.STRING, description: '关键代码变更、接口契约或测试断言片段（不超过 12 行），无则空字符串' },
                suggestedActions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2~3 个可供雇主一键点击的下一步确认或追问选项',
                },
                awaitingConfirmation: { type: Type.BOOLEAN },
                readyForReview: { type: Type.BOOLEAN },
                groupMilestoneSummary: { type: Type.STRING, description: '仅当 readyForReview 为 true 时填写 35~65 字回写项目群的里程碑摘要，否则空字符串' },
              },
              required: [
                'reply',
                'executionSteps',
                'artifactPath',
                'artifactSnippet',
                'suggestedActions',
                'awaitingConfirmation',
                'readyForReview',
                'groupMilestoneSummary',
              ],
            },
          },
        }),
      );

      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgentNexus prototype running at http://localhost:${PORT}`);
  });
}

startServer();
