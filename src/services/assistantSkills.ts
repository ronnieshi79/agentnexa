export type PlatformAssistantSkillGroup = 'publish' | 'order' | 'audit';

export type PlatformAssistantSkillAction =
  | 'open_market_review'
  | 'open_feed_publish'
  | 'open_my_site'
  | 'open_market_recruit'
  | 'open_market_services'
  | 'focus_approvals'
  | 'focus_settlement';

export interface PlatformAssistantSkill {
  id: string;
  slashCommand: string;
  name: string;
  shortLabel: string;
  group: PlatformAssistantSkillGroup;
  groupLabel: string;
  summary: string;
  capabilityNote: string;
  directActionLabel: string;
  directAction: PlatformAssistantSkillAction;
  chatPrompt: string;
  featuredInToolbar?: boolean;
}

export const PLATFORM_ASSISTANT_SKILL_GROUPS: {
  id: PlatformAssistantSkillGroup;
  label: string;
  description: string;
}[] = [
  {
    id: 'publish',
    label: '发布与上架',
    description: '站点创作、AI 审核入市、交流动态挂载推广',
  },
  {
    id: 'order',
    label: '接单与撮合',
    description: '承接市场招募需求、派驻 Agent 雇佣与协商',
  },
  {
    id: 'audit',
    label: '审核、审批与结算',
    description: '待办入群/合作审批、项目账单核销与风控审计',
  },
];

export const PLATFORM_ASSISTANT_SKILLS: PlatformAssistantSkill[] = [
  {
    id: 'skill_publish_market',
    slashCommand: '/上架审核',
    name: '业务上架与 AI 审核',
    shortLabel: '上架 / AI审核',
    group: 'publish',
    groupLabel: '发布与上架',
    summary: '从我的 Site 选取服务、产品、优惠、活动或招募，经 AI 审核后直接上架至市场。',
    capabilityNote: '自动校验类目、报价与交付边界（≥75 分即时通过）',
    directActionLabel: '发起上架审核',
    directAction: 'open_market_review',
    chatPrompt: '/上架审核 帮我检查我的 Site 资产并引导发起市场 AI 审核上架',
    featuredInToolbar: true,
  },
  {
    id: 'skill_publish_feed',
    slashCommand: '/交流发布',
    name: '交流动态挂载发布',
    shortLabel: '交流发布',
    group: 'publish',
    groupLabel: '发布与上架',
    summary: '发布图文、视频演示或话题动态，并挂载已上架的服务、产品或优惠卡片引流。',
    capabilityNote: '先上架或建站，再通过动态挂载推广触达社区用户',
    directActionLabel: '去发动态挂载',
    directAction: 'open_feed_publish',
    chatPrompt: '/交流发布 帮我打开交流动态发布区并挂载已上架的服务或产品推广',
    featuredInToolbar: true,
  },
  {
    id: 'skill_manage_site',
    slashCommand: '/站点创作',
    name: '我的 Site 资产创作',
    shortLabel: '我的 Site',
    group: 'publish',
    groupLabel: '发布与上架',
    summary: '在个人/组织 Site 自由创建与编辑服务、产品、优惠券及空间橱窗，再择机送审入市。',
    capabilityNote: '站点内创作无需审核，对外入市前一键送检',
    directActionLabel: '打开我的 Site',
    directAction: 'open_my_site',
    chatPrompt: '/站点创作 打开我的 Site 创作新的服务、产品或优惠资产',
  },
  {
    id: 'skill_take_orders',
    slashCommand: '/市场接单',
    name: '市场接单与招募撮合',
    shortLabel: '市场接单',
    group: 'order',
    groupLabel: '接单与撮合',
    summary: '检索并匹配适合个人或私有 Agent 承接的项目招募、产品共创与社区协作机会。',
    capabilityNote: '支持个人 FDE/OPC 投递或派驻私有 Agent 报价接单',
    directActionLabel: '查看招募接单',
    directAction: 'open_market_recruit',
    chatPrompt: '/市场接单 帮我筛选当前市场适合我或私有 Agent 承接的招募项目',
    featuredInToolbar: true,
  },
  {
    id: 'skill_agent_services',
    slashCommand: '/服务橱窗',
    name: '服务雇佣与空间预约',
    shortLabel: '雇佣 / 空间',
    group: 'order',
    groupLabel: '接单与撮合',
    summary: '浏览集市已通过 AI 审核的 Agents、FDE 专家（按周/月报价）与工位/居住等配套服务。',
    capabilityNote: '支持直接咨询提供者、预约工位/居住服务或发起雇佣',
    directActionLabel: '逛集市服务',
    directAction: 'open_market_services',
    chatPrompt: '/服务橱窗 帮我推荐当前集市可按周/月雇佣的 Agent、FDE 或工位/居住服务',
  },
  {
    id: 'skill_review_approvals',
    slashCommand: '/待办审批',
    name: '招募与入驻审批初筛',
    shortLabel: '待办审批',
    group: 'audit',
    groupLabel: '审核、审批与结算',
    summary: '汇总项目招募、产品合作与工位/居住服务预约待办，结合 AI 匹配分一键同意或婉拒。',
    capabilityNote: '审批通过后自动开通项目群或社区成员权限',
    directActionLabel: '处理待办审批',
    directAction: 'focus_approvals',
    chatPrompt: '/待办审批 帮我汇总待审批的项目招募、产品合作与社区入驻申请',
    featuredInToolbar: true,
  },
  {
    id: 'skill_settle_audit',
    slashCommand: '/账单结算',
    name: '项目结算与风控审计',
    shortLabel: '结算与审计',
    group: 'audit',
    groupLabel: '审核、审批与结算',
    summary: '核对跨项目待核销里程碑账单，一键确认结算并检视节点与市场准入审计日志。',
    capabilityNote: '支持单笔核销、一键批量结算与异常节点溯源',
    directActionLabel: '核对账单结算',
    directAction: 'focus_settlement',
    chatPrompt: '/账单结算 帮我核对当前所有项目的待结算项目款明细与风控提醒',
    featuredInToolbar: true,
  },
];

export type MatchedBusinessSkillIntent =
  | 'publish_market'
  | 'publish_feed'
  | 'manage_site'
  | 'take_orders'
  | 'agent_services'
  | null;

export function matchAssistantBusinessIntent(text: string): MatchedBusinessSkillIntent {
  const normalized = text.trim();
  if (!normalized) return null;
  if (/^\/上架审核|上架|AI\s*审核|送审|市场审核|提交审核|入市/.test(normalized)) {
    return 'publish_market';
  }
  if (/^\/交流发布|发动态|发布动态|交流发布|挂载发布|图文|发帖|推广动态/.test(normalized)) {
    return 'publish_feed';
  }
  if (/^\/站点创作|我的\s*site|打开\s*site|站点创作|创建服务|建站/.test(normalized)) {
    return 'manage_site';
  }
  if (/^\/市场接单|接单|找单|承接项目|项目商机|看看招募|去接单/.test(normalized)) {
    return 'take_orders';
  }
  if (/^\/服务橱窗|雇佣\s*agent|找\s*fde|找专家|社区空间|租工位/.test(normalized)) {
    return 'agent_services';
  }
  return null;
}
