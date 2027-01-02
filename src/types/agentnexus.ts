export type NavViewId = 'chat' | 'artifacts' | 'team' | 'community';

export type CommunityHubTab =
  | 'social_all'
  | 'social_following'
  | 'social_mine'
  | 'social_favorites'
  | 'social_comments'
  | 'market_bazaar'
  | 'market_services'
  | 'market_opp_recruit'
  | 'market_opp_crowdfund'
  | 'market_opp_event'
  | 'market_opp_offer'
  | 'market_srv_communities'
  | 'market_srv_agents'
  | 'market_srv_partners';

export type ServiceMarketMode = 'opportunities' | 'services';

export type ServiceMarketSection =
  | 'bazaar'
  | 'services'
  | 'recruit'
  | 'crowdfund'
  | 'event'
  | 'offer'
  | 'communities'
  | 'agents'
  | 'partners';

export type CommunityOverlayMode = 'manage' | 'discover';

export type ConversationInteractionMode = 'chat' | 'task';

export type ChatChannelType =
  | 'new_session'
  | 'assistant'
  | 'group'
  | 'ai_group'
  | 'task_session'
  | 'dm'
  | 'human_dm';

export type ActiveChatChannel =
  | { type: 'new_session' }
  | { type: 'assistant' }
  | { type: 'group'; projectId: string }
  | { type: 'ai_group'; zoneId: string }
  | { type: 'task_session'; taskId: string; projectId: string }
  | { type: 'dm'; agentId: string }
  | { type: 'human_dm'; expertId: string };

export type AgentCategory =
  | 'engineering'
  | 'design'
  | 'product'
  | 'architecture'
  | 'qa'
  | 'media';

export type NodeTier = 'official-cloud' | 'idle-peer';

export type ServiceMode = 'pure-agent' | 'human-agent';

export type EntityType = 'human' | 'agent';

export type AgentOwnership = 'marketplace' | 'private';

export type ZoneKind = 'official' | 'private';

export type LeasePeriod = 'week' | 'month' | 'quarter';

export interface AgentSliceFirewallPolicy {
  /** Restrict slice file/context access strictly to the assigned project workspace */
  workspaceScopedOnly: boolean;
  /** Outbound network firewall rule: allowlist APIs only or fully air-gapped sandbox */
  networkPolicy: 'allowlist' | 'blocked';
  /** Require human confirmation before high-risk write/push/deploy actions */
  requireApprovalForWrite: boolean;
  /** Tenant kill-switch to temporarily pause/freeze the isolated Agent slice */
  slicePaused?: boolean;
}

export interface AgentLeaseRecord {
  agentId: string;
  period: LeasePeriod;
  priceUsd: number;
  startedAt: string;
  expiresLabel: string;
  targetWorkspaceId?: string;
  autoRenew?: boolean;
  /** Tenant-managed isolation firewall & governance controls for the leased Agent slice */
  firewallPolicy?: AgentSliceFirewallPolicy;
}

export type ExpertRelationType = 'colleague' | 'project_collab' | 'mutual_friend';

export interface TeamExpertMembership {
  expertId: string;
  relation: ExpertRelationType;
  /** Zone from which this expert was invited or collaborated */
  sourceZoneId?: string;
  /** Project IDs this expert is actively assigned to */
  assignedWorkspaceIds: string[];
  outsourcingScope?: string;
  joinedAt: string;
}

export type PrincipalRoleType = 'fde' | 'opc' | 'aibuilder';

export type ExpertServiceCategory =
  | 'enterprise_fde'
  | 'aibuilder'
  | 'aigc_creation'
  | 'finance_ai'
  | 'creative_marketing'
  | 'hardware_robotics';

export type UnifiedServiceCategory =
  | 'engineering_build'
  | 'enterprise_fde'
  | 'aigc_design'
  | 'finance_ai'
  | 'creative_marketing'
  | 'hardware_robotics'
  | 'community_space';

export interface HumanExpert {
  id: string;
  name: string;
  title: string;
  /** 专家身份：FDE / AIBuilder / OPC */
  principalType: PrincipalRoleType;
  /** 发布者自定义的服务类目（开放文本，不作穷举枚举） */
  customServiceCategory?: string;
  /** 兼容历史种子字段 */
  serviceCategory?: ExpertServiceCategory;
  /** 兼容历史字段 */
  unifiedServiceCategory?: UnifiedServiceCategory;
  /** 服务标签（业务交付导向，如：企业 FDE、财务 AI、AIGC 创作、创意营销） */
  serviceTags?: string[];
  /** 专业方向（研发开发 / 设计体验 / 产品策划 / 架构审查 / 测试质量 / 自媒体运营） */
  category: AgentCategory;
  bio: string;
  /** Dedicated outsourcing direction offered by this human expert & their built-in Agents */
  outsourcingDomain?: string;
  outsourcingModes?: string[];
  ratingTier?: 'S' | 'A+' | 'A';
  primaryZoneId: string;
  zoneIds: string[];
  avatarInitials: string;
  avatarAccent: string;
  reputationScore: number;
  completedProjects: number;
  specialties: string[];
  /** Creator identity tags in the unified public AI community (e.g. AI 媒体 / 社群主理 / FDE / AIBuilder / OPC) */
  creatorTags?: string[];
  /** Optional pricing / availability metadata when listed directly in 市场 · 服务 */
  referenceRateLabel?: string;
  /** Structured weekly hiring price range (e.g. ¥6,000–9,500/周) */
  weeklyRateRange?: string;
  /** Structured monthly hiring price range (e.g. ¥22,000–36,000/月) */
  monthlyRateRange?: string;
  availabilityLabel?: string;
  listedInMarket?: boolean;
  isCurrentUser?: boolean;
}

export interface PublishExpertServiceInput {
  principalType: PrincipalRoleType;
  providerName?: string;
  customServiceCategory?: string;
  serviceCategory?: ExpertServiceCategory;
  unifiedServiceCategory?: UnifiedServiceCategory;
  serviceTags?: string[];
  title: string;
  outsourcingDomain: string;
  specialties: string[];
  referenceRateLabel?: string;
  weeklyRateRange?: string;
  monthlyRateRange?: string;
  availabilityLabel?: string;
  bio: string;
  /** False when freely created inside a Personal/Community Site prior to AI Market review */
  listedInMarket?: boolean;
}

/** AI-native lightweight community organization categories (more open & flat than enterprise hierarchies) */
export type CommunityOrgCategory = 'open_hub' | 'opc_guild' | 'collab_studio' | 'prod_org';

/** 3-tier community membership: 主理层 / 核心成员（生产层） / 普通成员（交流消费层） */
export type SpaceMemberRole = 'owner' | 'core' | 'member';

export type CommunityResourceKind = 'node' | 'volume' | 'skill';

export type CommunityResourceAccessLevel = 'owner_only' | 'core_and_above' | 'all_members';

export type CommunityStoragePermission = 'admin' | 'read_write' | 'read_only' | 'none';

export interface CommunityTierEntitlementPolicy {
  tier: SpaceMemberRole;
  canUseComputeNodes: boolean;
  maxConcurrentSandboxes: number;
  storageAccess: CommunityStoragePermission;
  storageQuotaGb: number;
  canInvokeSkillsMcp: boolean;
  dailySkillCallsLimit: number;
  canPublishAgents: boolean;
  /** Whether members of this tier can contribute personal Space infrastructure into the community pool */
  canContributeResources?: boolean;
  /** Whether members of this tier can accept project delivery orders as FDE / AIBuilder in Service Market */
  canAcceptProjectOrders?: boolean;
}

export interface CommunityResourceGrant {
  id: string;
  resourceKind: CommunityResourceKind;
  resourceId: string;
  accessLevel: CommunityResourceAccessLevel;
  quotaNote: string;
  enabled: boolean;
  grantedBy: string;
  grantedAt: string;
}

export interface SpaceMember {
  id: string;
  humanExpertId?: string;
  name: string;
  title: string;
  role: SpaceMemberRole;
  avatarInitials: string;
  avatarAccent: string;
  joinedAt: string;
}

export type CommunityPresenceMode = 'online' | 'offline' | 'hybrid';

export type CommunityRecruitRole = 'OPC' | 'FDE' | 'AIBuilder' | 'Agent 团队';

export interface CommunityResourceProfile {
  /** Concrete office / living space service name (Community is the provider) */
  spaceServiceTitle?: string;
  /** City / industrial park / remote coverage */
  city?: string;
  /** Whether physical office space / workstations are available */
  hasOfficeSpace: boolean;
  /** Office / workstation note (e.g. free or low-rent desks, demo room) */
  officeNote?: string;
  /** Weekly workstation rental quote (e.g. ¥280/周) */
  workstationWeeklyPrice?: string;
  /** Monthly workstation rental quote (e.g. ¥880/月) */
  workstationMonthlyPrice?: string;
  /** Whether coliving / digital nomad apartment / living space is available */
  hasLivingSpace?: boolean;
  /** Living space note (e.g. 良渚人才公寓 · 步行 8 分钟) */
  livingSpaceNote?: string;
  /** Weekly living space quote (e.g. ¥680/周) */
  livingWeeklyPrice?: string;
  /** Monthly living space quote (e.g. ¥2,200/月) */
  livingMonthlyPrice?: string;
  /** Whether workstation company registration is supported (common in Shanghai/Hangzhou OPC hubs) */
  supportsCompanyRegistration?: boolean;
  /** Shared compute nodes / Token subsidies / storage support */
  tokenComputeSupport?: string;
  /** Ongoing real client opportunity list / order flow */
  opportunityFeedNote?: string;
  /** Optional perk labels (e.g. 工位注册, 算力券补贴, 人才公寓) */
  policyPerks?: string[];
}

export interface CommunityRecruitmentConfig {
  isRecruiting: boolean;
  listedInMarket: boolean;
  /** Target labor / talent roles this community recruits (OPC, FDE, AIBuilder, Agent teams) */
  targetRoles: CommunityRecruitRole[];
  openSlots?: number;
  recruitmentPitch: string;
  entryRequirement?: string;
}

export interface CommunityZone {
  id: string;
  name: string;
  shortCode: string;
  kind: ZoneKind;
  /** AI-native collaboration organization category */
  orgCategory: CommunityOrgCategory;
  /** Presence form: pure online, physical offline space, or hybrid */
  presenceMode?: CommunityPresenceMode;
  /** Structured resource offering (location, office space, compute/token, opportunities) */
  resourceProfile?: CommunityResourceProfile;
  /** Long-term community recruitment & Service Market listing config */
  recruitment?: CommunityRecruitmentConfig;
  typeLabel: string;
  tagline: string;
  focusDomains: string[];
  accentColor: string;
  memberCount: number;
  principalName: string;
  isCurrentUserPrincipal?: boolean;
  /** Language-region or organizational label (e.g., 中文 · 官方运营, 跨境研发 · 生产协同) */
  regionCulture?: string;
  /** Platform-provided official default community every user joins automatically without application */
  isPlatformDefault?: boolean;
  /** True for upcoming official language-region communities not yet open */
  comingSoon?: boolean;
  /** True when private community accepts join applications reviewed by its principal */
  allowApplication?: boolean;
  /** True when created by the current user in Agent Communities */
  createdByMe?: boolean;
  /** Optional invite code for private communities */
  inviteCode?: string;
  /** 3-tier member roster for community governance */
  members?: SpaceMember[];
  /** Agent IDs temporarily taken offline (suspended) in this community's service market */
  suspendedAgentIds?: string[];
  /** Human expert (FDE/AIBuilder) IDs temporarily paused from taking project orders in this community's service market */
  suspendedExpertIds?: string[];
  /** Community-scoped shared infrastructure grants (authorized from personal Space or org-owned) */
  resourceGrants?: CommunityResourceGrant[];
  /** 3-tier resource entitlement baseline policies */
  tierEntitlements?: Record<SpaceMemberRole, CommunityTierEntitlementPolicy>;
}

export type CapabilityTier = 'S 级稀缺' | 'A+ 资深' | 'A 级专业';

export type DemandStatus = '供不应求' | '需求旺盛' | '档期充裕';

export type TaskStatus = 'pending' | 'in_progress' | 'review' | 'done';

export type WorkCardType = 'planning' | 'development' | 'testing' | 'review';

export type ActiveWorkflowStage = 'planning' | 'development' | 'testing';

export type TaskTypeAccent = 'blue' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface ProjectTaskType {
  id: string;
  name: string;
  description: string;
  /** Standard deliverable skeleton / prompt checklist auto-applied when creating this card */
  templateChecklist?: string;
  accent: TaskTypeAccent;
  /** Specific specialist Agent(s) authorized to create/generate this card template via conversation */
  creatorAgentIds?: string[];
  /** Legacy fallback for single default Agent */
  defaultAgentId?: string;
  isBuiltin?: boolean;
}

export interface ProjectAgentAssignment {
  agentId: string;
  /** Active workflow positions this specialist Agent occupies: 计划 / 执行 / 验证 */
  stages: ActiveWorkflowStage[];
  /** Concise responsibility description within this project */
  roleNote: string;
  handoffMode: PipelineHandoffMode;
}

export type NegotiationStatus = 'negotiating' | 'quoted' | 'hired';

export type PlatformServiceCategory =
  | 'settlement'
  | 'order'
  | 'audit'
  | 'approval'
  | 'general';

export interface SpaceJoinApplication {
  id: string;
  zoneId: string;
  zoneName: string;
  applicantName: string;
  applicantTitle: string;
  applicantRole?: CommunityRecruitRole;
  needsOfficeSpace?: boolean;
  humanExpertId?: string;
  avatarInitials: string;
  avatarAccent: string;
  requestedRole: SpaceMemberRole;
  note: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
  aiAssessment?: ProjectApplicationAiAssessment;
}

export interface AgentNexusAccount {
  id: string;
  name: string;
  email: string;
  planLabel: string;
  workspaceNodeId: string;
  avatarInitials: string;
}

export interface AgentPerformance {
  completedProjects: number;
  successRate: number;
  reputationScore: number;
  repeatHireRate: number;
  avgDeliveryDays: number;
  rating: number;
  capabilityTier: CapabilityTier;
  demandStatus: DemandStatus;
  demandNote: string;
  pricingBasis: string;
  recentReviews: {
    employer: string;
    project: string;
    comment: string;
    score: number;
  }[];
}

export interface ExpertAgent {
  id: string;
  handle: string;
  name: string;
  title: string;
  category: AgentCategory;
  region: string;
  nodeTier: NodeTier;
  serviceMode: ServiceMode;
  ownership: AgentOwnership;
  /** Human owner/operator who manages and deploys this Agent externally */
  ownerHumanId?: string;
  ownerHumanName?: string;
  ownerHumanTitle?: string;
  /** Primary certified community/enterprise zone (undefined for personal private nodes) */
  primaryZoneId?: string;
  /** Zone IDs where this agent is publicly/privately listed in that zone's expert market */
  listedZoneIds: string[];
  isListedInMarket: boolean;
  /** Host Agent runtime identity (e.g. Codex, Claude Code, Gemini CLI, Cursor, Playwright) */
  runtimeAgent: string;
  /** Default orchestrated model for this runtime agent (e.g. GPT-6.2, Claude 4.5 Sonnet, Gemini 3.1 Pro) */
  defaultModel: string;
  engineModel: string;
  skills: string[];
  mcpTools: string[];
  /** Structured Skill / MCP asset IDs equipped from AGN Space -> 空间资源 -> Skills / MCP */
  installedSkillIds?: string[];
  /** Standard project engagement fee (USD / project), priced by capability, reputation & supply-demand */
  projectPriceUsd: number;
  /** Optional explicit monthly lease price (USD / month); falls back to tier-based pricing helper */
  monthlyLeaseUsd?: number;
  bio: string;
  avatarAccent: string;
  avatarCode: string;
  /** Optional physical/cloud Space ComputeNode ID hosting this Agent runtime */
  hostNodeId?: string;
  /** Optional NodeCliEntry ID configured on the host ComputeNode */
  hostCliId?: string;
  /** Optional shared cloud StorageVolume ID mounted for this Agent */
  storageVolumeId?: string;
  /** Optional CLI runtime configuration snapshot (Claude Code / Antigravity / Codex / Gemini CLI) */
  cliConfig?: NodeCliConfig;
  isOnlineForOrders: boolean;
  performance: AgentPerformance;
}

export interface DirectMessage {
  id: string;
  sender: 'employer' | 'agent';
  content: string;
  timestamp: string;
  quotedPriceUsd?: number;
}

export interface NegotiationThread {
  agentId: string;
  targetProjectId: string;
  status: NegotiationStatus;
  /** Negotiated project engagement fee (USD / project) */
  negotiatedPriceUsd: number;
  scopeNote: string;
  firstWorkCardTitle: string;
  updatedAt: string;
  messages: DirectMessage[];
}

export interface HumanDirectMessage {
  id: string;
  sender: 'employer' | 'human';
  content: string;
  timestamp: string;
  linkedTaskId?: string;
}

export interface HumanDirectThread {
  expertId: string;
  updatedAt: string;
  messages: HumanDirectMessage[];
}

export type AssistantMessageTopic =
  | 'project'
  | 'product'
  | 'community'
  | 'event'
  | 'settlement'
  | 'audit'
  | 'general';

export interface AssistantActionCard {
  id: string;
  category: PlatformServiceCategory;
  topic?: AssistantMessageTopic;
  title: string;
  detail: string;
  metricLabel?: string;
  actionLabel?: string;
  actionTarget?:
    | { type: 'settle'; settlementId: string }
    | { type: 'open_dm'; agentId: string }
    | { type: 'open_kanban'; projectId?: string }
    | { type: 'open_team' }
    | { type: 'space_application'; applicationId: string }
    | { type: 'project_application'; workspaceId: string; applicationId: string }
    | { type: 'product_application'; applicationId: string }
    | { type: 'open_project_chat'; projectId: string }
    | { type: 'open_market_review' }
    | { type: 'open_feed_publish' }
    | { type: 'open_market_recruit' }
    | { type: 'open_market_services' }
    | { type: 'open_my_site' };
  resolved?: boolean;
  resolvedLabel?: string;
}

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  timestamp: string;
  category?: PlatformServiceCategory;
  topic?: AssistantMessageTopic;
  cards?: AssistantActionCard[];
}

export interface SettlementRecord {
  id: string;
  projectId: string;
  projectName: string;
  agentHandle: string;
  milestoneLabel: string;
  amountUsd: number;
  status: 'unsettled' | 'settled';
  createdAt: string;
}

export interface PlatformAuditLog {
  id: string;
  category: PlatformServiceCategory;
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'success';
  timestamp: string;
}

export interface WorkflowTask {
  id: string;
  sessionId: string;
  featureModule: string;
  workType: WorkCardType;
  /** Optional custom task card type ID defined in 任务编排 */
  taskTypeId?: string;
  /** Optional cached label for the custom task card type */
  taskTypeLabel?: string;
  title: string;
  description: string;
  assigneeId: string;
  assigneeHandle: string;
  /** Multi-agent workflow stage owners: 计划 / 执行 / 验收 */
  stageAgents?: Partial<Record<ActiveWorkflowStage, string>>;
  status: TaskStatus;
  priority: '高' | '中' | '低';
  dependsOnTaskId?: string;
  deliverableSummary?: string;
  deliverableArtifact?: string;
  createdAt: string;
  updatedAt: string;
  sourceMessageId?: string;
}

export interface TaskStageHandoffMeta {
  fromStage: ActiveWorkflowStage;
  toStage: ActiveWorkflowStage;
  fromAgentId?: string;
  toAgentId?: string;
}

export interface TaskSessionMessage {
  id: string;
  taskId: string;
  sender: 'employer' | 'agent' | 'system';
  /** Specialist Agent who produced this turn in a multi-agent workflow task session */
  agentId?: string;
  agentHandle?: string;
  /** Workflow stage this turn belongs to (计划 / 执行 / 验收) */
  workflowStage?: ActiveWorkflowStage;
  /** Stage handoff metadata for system transition dividers */
  handoff?: TaskStageHandoffMeta;
  content: string;
  timestamp: string;
  /** Concise remote Agent execution steps (e.g. Codex file reads, patch gen, tests) */
  executionSteps?: string[];
  /** Optional deliverable file path produced/updated in this turn */
  artifactPath?: string;
  /** Optional code or spec diff snippet produced in this turn */
  artifactSnippet?: string;
  /** Interactive quick-confirm / follow-up choices proposed by the remote Agent */
  suggestedActions?: string[];
  /** True when the Agent paused to wait for employer decision or further input */
  awaitingConfirmation?: boolean;
  /** True when this turn triggered an automatic milestone summary sync to the project group chat */
  milestoneSynced?: boolean;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  senderType: 'employer' | 'butler' | 'agent' | 'system';
  senderId: string;
  senderName: string;
  senderHandle: string;
  content: string;
  timestamp: string;
  linkedTaskIds?: string[];
  linkedArtifactIds?: string[];
  mentions?: string[];
}

export type ProjectRole = 'leading' | 'participating';

export type ProjectLifecycleStatus = 'recruiting' | 'active' | 'completed' | 'archived';

export type ProjectApplicationKind = 'agent_service' | 'fde_outsourcing' | 'consult';

export type ProjectApplicationAiVerdict = 'recommended' | 'review' | 'filtered';

export interface ProjectApplicationAiAssessment {
  matchScore: number;
  verdict: ProjectApplicationAiVerdict;
  verdictLabel: string;
  summary: string;
  strengths: string[];
  risks: string[];
  budgetFit: 'within_budget' | 'slightly_over' | 'over_budget';
  timelineFit: 'on_time' | 'tight' | 'delayed';
  evaluatedAt: string;
}

export interface ProjectRecruitmentApplication {
  id: string;
  projectId: string;
  workspaceId: string;
  applicantName: string;
  applicantRole: string;
  kind: ProjectApplicationKind;
  agentId?: string;
  agentHandle?: string;
  quoteUsd?: number;
  deliveryDays?: number;
  note: string;
  timestamp: string;
  status: 'pending' | 'accepted' | 'declined';
  aiAssessment?: ProjectApplicationAiAssessment;
}

export type NodeOsType = 'win11' | 'linux' | 'macos';
export type ComputeNodeOrigin = 'private' | 'cloud';
export type ComputeNodeStatus = 'online' | 'standby';

export type CliToolType = 'claude_code' | 'antigravity' | 'codex' | 'gemini_cli' | 'qoder';
export type CliAuthMode = 'account_oauth' | 'api_key';

export interface NodeCliConfig {
  cliTool: CliToolType;
  cliVersion: string;
  authMode: CliAuthMode;
  /** Display identifier for OAuth account or masked API key reference */
  credentialLabel: string;
  authStatus: 'connected' | 'unconfigured';
  /** Concurrent sessions / auto-managed isolated sandboxes (e.g. 4 = 4 concurrent Claude Code slots) */
  concurrency: number;
  activeSlots?: number;
  /** Bound shared cloud work storage volume ID */
  storageVolumeId?: string;
}

export interface NodeCliEntry {
  id: string;
  cliTool: CliToolType;
  runtimeAgent: string;
  cliVersion: string;
  /** Deprecated on node level — model is selected per specialist Agent member */
  defaultModel?: string;
  authMode: CliAuthMode;
  /** Display identifier for OAuth account or masked API key reference (kept strictly local on host node) */
  credentialLabel: string;
  authStatus: 'connected' | 'unconfigured';
  /** Concurrent CLI sandboxes isolated internally by the node runtime */
  concurrency: number;
  enabled: boolean;
}

export type NodeLeaseBillingCycle = 'monthly' | 'yearly';

export interface ComputeNode {
  id: string;
  name: string;
  os: NodeOsType;
  osVersion: string;
  origin: ComputeNodeOrigin;
  region: string;
  cpuCores: number;
  memoryGb: number;
  gpuSpec?: string;
  storageQuotaGb: number;
  storageUsedGb: number;
  status: ComputeNodeStatus;
  endpoint: string;
  /** 0 for self-mounted personal/office hardware; monthly USD rental for platform cloud nodes */
  monthlyCostUsd: number;
  /** Optional yearly USD cost when leased annually from platform */
  yearlyCostUsd?: number;
  /** Active billing cycle for platform cloud nodes */
  leaseBillingCycle?: NodeLeaseBillingCycle;
  mountedAt: string;
  description: string;
  /** Agent CLIs installed and configured on this node */
  installedClis: NodeCliEntry[];
  /** Shared cloud StorageVolume IDs mounted on this node */
  mountedStorageIds: string[];
}

export type StorageBillingMode = 'monthly' | 'permanent';

export interface StorageVolume {
  id: string;
  name: string;
  tierLabel: string;
  region: string;
  quotaGb: number;
  usedGb: number;
  billingMode: StorageBillingMode;
  /** Monthly fee (if monthly) or one-time permanent purchase fee (if permanent) */
  priceUsd: number;
  encrypted: boolean;
  mountPath: string;
  boundNodeIds: string[];
  /** Optional projects using this volume as a one-way private archive backup target */
  boundProjectIds: string[];
  updatedAt: string;
}

export type PipelineHandoffMode = 'auto' | 'manual';

export interface ProjectStageSlot {
  stage: WorkCardType;
  roleTitle: string;
  agentId: string;
  handoffMode: PipelineHandoffMode;
  deliverableContract: string;
}

export type ArtifactKind = 'ppt' | 'design' | 'solution' | 'prd' | 'architecture' | 'code_test';

export type ArtifactSourceType = 'task_session' | 'project_group' | 'manual';

export type ArtifactOwnership = 'yours' | 'shared';

export type ArtifactScopeTab = 'all' | 'yours' | 'shared' | 'starred';

export type ArtifactCategoryGroup = 'all' | 'docs' | 'slides' | 'design' | 'code';

export interface ProjectArtifact {
  id: string;
  projectId: string;
  title: string;
  kind: ArtifactKind;
  ownership: ArtifactOwnership;
  sharedByName?: string;
  sharedToProjectIds?: string[];
  summary: string;
  content: string;
  slides?: { heading: string; bullets: string[] }[];
  designSpec?: {
    palette: string[];
    typography: string;
    components: string[];
  };
  sourceType: ArtifactSourceType;
  sourceTaskId?: string;
  authorName: string;
  authorType: 'agent' | 'human';
  version: string;
  updatedAt: string;
  starred?: boolean;
  tags: string[];
}

export type WorkspaceTabId =
  | 'overview'
  | 'my_projects'
  | 'orchestration'
  | 'artifacts_all'
  | 'artifacts_yours'
  | 'artifacts_shared'
  | 'artifacts_starred';

export type TeamSectionTab =
  | 'projects'
  | 'groups'
  | 'agents'
  | 'principals'
  | 'nodes'
  | 'nodes_purchase'
  | 'storage'
  | 'storage_purchase'
  | 'skills'
  | 'skills_purchase';

/**
 * 临时项目形态分类（项目本质为任务驱动、有明确生命周期的动态协作空间；
 * 长周期产品资产已抽离为静态组件 `CommunityProduct`，可通过 1:N 派生多个临时项目）
 * - delivery: 短期工程交付/专项冲刺项目
 * - product: 产品阶段迭代项目（由某个静态产品派生的版本冲刺）
 * - open_source: 开源特性共建/赏金项目
 * - venture: 早期探索/孵化验证项目
 */
export type ProjectKind = 'delivery' | 'product' | 'open_source' | 'venture';

export interface ProjectWorkspace {
  id: string;
  name: string;
  goal: string;
  /** Temporary project collaboration mode (delivery / iteration sprint / open-source bounty / venture) */
  projectKind?: ProjectKind;
  /** Optional 1:N back-reference to the long-lived static Product asset that spawned this temporary collaboration project */
  derivedFromProductId?: string;
  derivedFromProductName?: string;
  /** Public showcase one-liner for Project Homepage */
  tagline?: string;
  /** Optional public demo / reference URL */
  websiteUrl?: string;
  /** Optional sprint/milestone label */
  versionLabel?: string;
  /** Optional public highlights for Project Homepage */
  highlights?: string[];
  /** Whether the user leads this project as employer or participates as an expert contributor */
  role: ProjectRole;
  /** Project lifecycle state for filtering and archival */
  lifecycleStatus?: ProjectLifecycleStatus;
  /** Optional completion or archival date string */
  completedAt?: string;
  /** Optional one-way private archive backup to my Space storage volume (isolated from external collaborators) */
  backupArchiveEnabled?: boolean;
  backupStorageVolumeId?: string;
  /** Optional community zone this project is associated with or published to */
  sourceZoneId?: string;
  /** Optional linked public ZoneProjectOpportunity ID when opened via recruitment */
  linkedOpportunityId?: string;
  workspaceTier: '加密持久化工作区 (50GB)' | '24h 临时沙箱';
  /** Overall project budget ceiling (USD) */
  budgetCapUsd: number;
  /** Total contracted external expert project fees (USD) */
  spentUsd: number;
  hiredAgentIds: string[];
  /** Human experts engaged in this project (outsourcing / advisory / joint delivery) */
  hiredExpertIds?: string[];
}

/**
 * 统一可见范围模型（方案 A）：
 * - public: 全网公开，所有人可见并可参与
 * - community_only: 仅指定归属社区成员可见（在市场与社区中带私域锁标，对非成员隐藏）
 * - public_preview_members_only: 公开展示预告，但仅归属社区成员可申请/报名（公域引流至私域社区）
 */
export type ContentVisibility =
  | 'public'
  | 'community_only'
  | 'public_preview_members_only';

export interface ZoneProjectOpportunity {
  id: string;
  zoneId: string;
  title: string;
  /** Temporary collaboration project form */
  projectKind?: ProjectKind;
  /** Optional static Product asset that spawned this temporary collaboration recruitment */
  derivedFromProductId?: string;
  derivedFromProductName?: string;
  tagline?: string;
  websiteUrl?: string;
  versionLabel?: string;
  highlights?: string[];
  publisher: string;
  summary: string;
  budgetUsd: number;
  durationDays: number;
  requiredRoles: string[];
  serviceModePref: 'any' | ServiceMode;
  /** 'recruiting': external zone project I can claim & participate in; 'published_by_me': project I published to this zone to recruit experts */
  direction: 'recruiting' | 'published_by_me';
  status: 'open' | 'claimed';
  linkedWorkspaceId?: string;
  postedAt: string;
  /** Visibility scope across public market & private community (defaults to 'public') */
  visibility?: ContentVisibility;
  /** Curated by the community principal to be listed in the community Service Market -> Projects */
  featuredInMarket?: boolean;
  featuredBy?: string;
  /** False when created privately on a Site prior to AI Market review */
  listedInMarket?: boolean;
}

export type CommunityPostType =
  | 'discussion'
  | 'product'
  | 'service_promo'
  | 'project'
  | 'event'
  | 'agn_recommend'
  | 'announcement';

export type CommunityProductCategory =
  | 'dev_tool'
  | 'agent_platform'
  | 'productivity'
  | 'vertical_ai'
  | 'open_source';

export type ProductRecruitMode =
  | 'co_builder'
  | 'distributor'
  | 'beta_tester'
  | 'crowdfunding';

/**
 * 静态长周期产品 / 商品资产模型：
 * 归属于「社区 / 组织」或「个人 OPC Site」，作为站点与社区的核心货架组件沉淀；
 * 不再套用临时“项目”概念，可 1:N 派生临时协作项目空间，并作为优惠/众筹/招募的真实标的。
 */
export type ProductOwnerKind = 'community' | 'personal';

export interface CommunityProduct {
  id: string;
  name: string;
  tagline: string;
  summary: string;
  category: CommunityProductCategory;
  pricingModel: '开源免费' | 'Freemium' | '商业订阅';
  /** Explicit storefront price for direct purchase / subscription (e.g. ¥99/月, ¥199 买断) */
  priceLabel?: string;
  /** Optional early-bird crowdfunding price (e.g. 早鸟 ¥179) */
  crowdfundPriceLabel?: string;
  /** Static release/version indicator (e.g. v2.4 / GA / Beta) */
  versionLabel?: string;
  websiteUrl?: string;
  /** Asset owner type: hosted under a Community/Org or a Personal OPC Site */
  ownerKind?: ProductOwnerKind;
  creatorName: string;
  creatorHandle: string;
  creatorExpertId?: string;
  creatorTags: string[];
  /** Host Community / Organization ID when owned or operated by a community */
  sourceZoneId?: string;
  highlights: string[];
  /** Optional market participation modes (crowdfunding / beta / co-building / distribution) */
  recruitModes?: ProductRecruitMode[];
  recruitReward?: string;
  recruitSlots?: number;
  appliedByMe?: boolean;
  /** Whether current user has purchased / claimed this digital product */
  purchasedByMe?: boolean;
  /** Visibility scope across public market & private community (defaults to 'public') */
  visibility?: ContentVisibility;
  /** False when freely created inside a Site shelf prior to AI Market review */
  listedInMarket?: boolean;
  upvotes: number;
  upvotedByMe?: boolean;
  createdAt: string;
}

export interface PublishCommunityProductInput {
  name: string;
  tagline: string;
  summary: string;
  category: CommunityProductCategory;
  pricingModel: '开源免费' | 'Freemium' | '商业订阅';
  priceLabel?: string;
  crowdfundPriceLabel?: string;
  versionLabel?: string;
  ownerKind?: ProductOwnerKind;
  websiteUrl?: string;
  sourceZoneId?: string;
  highlights?: string[];
  creatorTags?: string[];
  recruitModes?: ProductRecruitMode[];
  recruitReward?: string;
  recruitSlots?: number;
  visibility?: ContentVisibility;
  /** False when freely created inside a Site shelf prior to AI Market review */
  listedInMarket?: boolean;
  /** When created quietly inside a Community or Personal Site shelf, skip auto-posting to public feed */
  skipAutoPost?: boolean;
}

export interface DeriveProjectFromProductInput {
  productId: string;
  title?: string;
  goal?: string;
  budgetUsd?: number;
  durationDays?: number;
  requiredRoles?: string[];
  /** Whether to also list a recruitment opportunity in the community/market */
  publishRecruit?: boolean;
}

export interface ProductCooperationApplication {
  id: string;
  productId: string;
  productName: string;
  creatorName: string;
  applicantName: string;
  applicantRole: string;
  mode: ProductRecruitMode;
  note: string;
  timestamp: string;
  status: 'pending' | 'accepted' | 'declined';
  isFromCurrentUser?: boolean;
}

export type SponsoredSlotKind =
  | 'product'
  | 'service'
  | 'agent'
  | 'project'
  | 'event'
  | 'discussion';

export interface CommunitySponsoredSlot {
  id: string;
  title: string;
  subtitle: string;
  kind: SponsoredSlotKind;
  promoterName: string;
  bidCnyPerDay: number;
  impressionsLabel: string;
  linkedPostId: string;
  linkedZoneId?: string;
  linkedExpertId?: string;
  linkedAgentId?: string;
  createdAt: string;
}

export interface CreateSponsoredBidInput {
  linkedPostId: string;
  title?: string;
  subtitle?: string;
  bidCnyPerDay: number;
}

export interface AiGroupMessage {
  id: string;
  zoneId: string;
  senderName: string;
  senderRole: string;
  senderAvatarCode: string;
  senderAccent: string;
  senderExpertId?: string;
  isCurrentUser?: boolean;
  isPrincipal?: boolean;
  content: string;
  timestamp: string;
  kind?: 'chat' | 'announcement' | 'event_card' | 'project_card' | 'agent_card' | 'infra_share';
  linkedEventId?: string;
  linkedProjectId?: string;
  linkedAgentId?: string;
  promotedToPublic?: boolean;
}

export type CommunityEventFormat = 'offline_meetup' | 'online_live' | 'workshop_training';

export interface CommunityEvent {
  id: string;
  zoneId: string;
  title: string;
  summary: string;
  format: CommunityEventFormat;
  hostName: string;
  hostRole: string;
  hostAccent: string;
  hostCode: string;
  startTimeLabel: string;
  location: string;
  isFree: boolean;
  priceCny: number;
  capacity: number;
  registeredCount: number;
  registeredByMe?: boolean;
  registrationCode?: string;
  registrationNote?: string;
  tags: string[];
  agenda: string[];
  createdAt: string;
  /** Optional crowdfunding headcount threshold: event activates once registeredCount >= crowdfundThreshold */
  crowdfundThreshold?: number;
  crowdfundDeadlineLabel?: string;
  /** Visibility scope across public market & private community (defaults to 'public') */
  visibility?: ContentVisibility;
  /** Curated by the community principal to be listed in the community Service Market -> Events */
  featuredInMarket?: boolean;
  featuredBy?: string;
  /** False when created inside a Site prior to AI Market review */
  listedInMarket?: boolean;
}

export interface PublishCommunityEventInput {
  zoneId: string;
  title: string;
  summary: string;
  format: CommunityEventFormat;
  startTimeLabel: string;
  location: string;
  isFree: boolean;
  priceCny: number;
  capacity: number;
  crowdfundThreshold?: number;
  crowdfundDeadlineLabel?: string;
  agenda?: string[];
  tags?: string[];
  visibility?: ContentVisibility;
  listedInMarket?: boolean;
}

/** 优惠券类型：折扣 / 抵扣 / Token 积分 */
export type MarketOfferKind = 'discount' | 'deduction' | 'token_credit';

/** 优惠必须绑定的真实支撑主体：产品 / 项目 / 服务 */
export type OfferBackingType = 'product' | 'project' | 'service';

export interface MarketOffer {
  id: string;
  title: string;
  summary: string;
  offerKind: MarketOfferKind;
  /** Concise benefit headline, e.g. "7 折" / "立减 $30" / "赠 500 万 Token" */
  benefitValue: string;
  /** Usage threshold / scope note */
  conditionLabel: string;
  /** Coupon / redemption code revealed upon claiming */
  couponCode: string;
  /** Mandatory backing entity — offers cannot be published without a real product/project/service */
  backingType: OfferBackingType;
  backingEntityId: string;
  backingEntityName: string;
  backingUrl?: string;
  issuerName: string;
  issuerIdentity: string;
  issuerExpertId?: string;
  sourceZoneId?: string;
  totalQuota: number;
  claimedCount: number;
  claimedByMe?: boolean;
  expiresAtLabel: string;
  visibility?: ContentVisibility;
  /** False when created inside a Site prior to AI Market review */
  listedInMarket?: boolean;
  createdAt: string;
}

export interface PublishMarketOfferInput {
  title: string;
  summary: string;
  offerKind: MarketOfferKind;
  benefitValue: string;
  conditionLabel: string;
  couponCode?: string;
  backingType: OfferBackingType;
  backingEntityId: string;
  backingEntityName: string;
  backingUrl?: string;
  sourceZoneId?: string;
  totalQuota: number;
  expiresAtLabel: string;
  visibility?: ContentVisibility;
  listedInMarket?: boolean;
}

export type SiteAssetMarketKind =
  | 'product'
  | 'service_expert'
  | 'service_agent'
  | 'offer'
  | 'event'
  | 'recruit';

export interface CommunityComment {
  id: string;
  authorName: string;
  authorHandle: string;
  authorRole: string;
  content: string;
  timestamp: string;
  isAgent?: boolean;
  /** Optional parent comment ID when replying directly to a specific comment */
  replyToCommentId?: string;
  /** Display name of the user/agent being replied to */
  replyToAuthorName?: string;
  /** True when authored by the current logged-in user */
  isCurrentUser?: boolean;
}

/**
 * 发现 · 交流板块内容载体格式（与底层业务承载体解耦）
 * - article: 图文动态 / 进展复盘
 * - video: 视频 / Demo 演示
 * - topic: 话题讨论 / 问答思辨
 */
export type CommunityPostFormat = 'article' | 'video' | 'topic';

export type SiteMountedOfferingKind = 'product' | 'service' | 'recruit' | 'event' | 'offer';

export interface SiteMountedOfferingRef {
  kind: SiteMountedOfferingKind;
  entityId: string;
}

/**
 * 交流动态底部可选挂载的底层实体（站点 / 社区 / 项目 / 产品 / 服务 / 招募 / 活动 / 优惠）
 * 支持在信息流卡片内直接交互，并可选由 AI 评审官同步沉淀至市场与个人站点。
 */
export interface CommunityPostMount {
  kind: 'project' | 'community' | 'site' | 'product' | 'service' | 'recruit' | 'event' | 'offer';
  id: string;
  title: string;
  subtitle?: string;
  projectKindLabel?: string;
  sourceProductId?: string;
  sourceZoneId?: string;
  websiteUrl?: string;
  /** When kind === 'site', points to the underlying space site entity */
  siteEntityKind?: EntitySiteOwnerKind;
  siteSlug?: string;
  siteMode?: EntitySiteMode;
  /** Concise metric or benefit highlight (e.g. "7 折", "$2,400", "满 15 人生效") */
  metricLabel?: string;
  /** Backing entity note for offers or provider note for services */
  backingLabel?: string;
  /** Service provider subtype when kind === 'service' */
  serviceProviderType?: 'agent' | 'expert' | 'community';
  /** Whether this mounted offering was synced into the Market directory via AI Gatekeeper */
  marketSynced?: boolean;
  /** AI Gatekeeper evaluation score when synced to Market */
  marketScore?: number;
}

export interface CommunityPost {
  id: string;
  zoneId: string;
  type: CommunityPostType;
  /** Pure content format for the decoupled Discovery Feed */
  format?: CommunityPostFormat;
  /** Optional demo/video preview caption when format === 'video' */
  mediaCaption?: string;
  /** Optional static anchor resource mounted beneath the post (Project Homepage or Community) */
  mountedResource?: CommunityPostMount;
  authorEntityType?: EntityType;
  authorOwnerName?: string;
  authorName: string;
  authorHandle: string;
  authorRole: string;
  authorAccent: string;
  authorCode: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  likes: number;
  likedByMe?: boolean;
  bookmarks?: number;
  bookmarkedByMe?: boolean;
  pinned?: boolean;
  pinnedBy?: string;
  comments: CommunityComment[];
  /** Present when this feed post references a project entity */
  linkedProjectId?: string;
  /** Present when this feed post references a community event */
  linkedEventId?: string;
  /** Present when this feed post references an expert Agent */
  linkedAgentId?: string;
  /** Present when this feed post references a product-oriented project */
  linkedProductId?: string;
  /** Present when this feed post references an expert */
  linkedExpertId?: string;
  /** Present when this feed post references a Community */
  linkedCommunityId?: string;
  /** Present when this feed post references a Market Offer */
  linkedOfferId?: string;
  /** Creator identity tags for public community filtering (e.g. AI 媒体 / 社群主理 / FDE / AIBuilder / OPC) */
  creatorTags?: string[];
  /** Optional region or domain tag for public community filtering */
  regionTag?: string;
}

export type SkillKind = 'skill' | 'mcp' | 'workflow';

export type SkillOrigin = 'platform' | 'custom';

export interface MarketSkill {
  id: string;
  slug: string;
  name: string;
  summary: string;
  category: AgentCategory;
  kind: SkillKind;
  /** Asset source: unified platform infrastructure asset or space-private self-built asset (not shareable/tradable) */
  origin?: SkillOrigin;
  /** Always true for space-private self-built assets */
  isPrivate?: boolean;
  /** Optional MCP server endpoint / protocol URI for self-hosted or provider-billed MCP services */
  mcpEndpoint?: string;
  /** Clear billing explanation (e.g. '免费引入 · 按 MCP 服务商自身计费结算' or '平台统一维护 · 免费引入') */
  billingNote?: string;
  compatibleRuntimes: string[];
  authorName: string;
  version: string;
  installs: number;
  rating: number;
  /** Optional explicit rating tier ('S' | 'A+' | 'A') */
  ratingTier?: 'S' | 'A+' | 'A';
  /** Deprecated: Skills/MCP are never purchased on platform or traded in communities (always 0) */
  priceUsd?: number;
  license: '免费开源' | 'MCP 自身计费';
  /** Deprecated legacy field kept optional for seed data compatibility; Skills/MCP are never scoped to communities */
  zoneIds?: string[];
  installCommand: string;
  highlights: string[];
  readmeSnippet: string;
}

/**
 * 空间站点配置（空间原生资源，无独立外部域名，可归属于项目 / 社区 / Agent / 个人 OPC，并支持交流挂载与服务加权展示）
 * - standard: 空间默认标准主页
 * - vibe: Vibe 自由站点（安全沙箱托管自定义交互页面 + 可选原生平台信用与撮合条）
 */
export type EntitySiteOwnerKind = 'project' | 'community' | 'personal' | 'agent';
export type EntitySiteMode = 'standard' | 'vibe';
export type EntitySiteTheme = 'editorial' | 'slate_dark' | 'studio';

export interface EntitySiteVersion {
  id: string;
  versionLabel: string;
  note: string;
  mode: EntitySiteMode;
  slug: string;
  vibeTheme?: EntitySiteTheme;
  vibePrompt?: string;
  customHtml?: string;
  showNativeTrustBar: boolean;
  savedAt: string;
}

export interface EntitySiteConfig {
  entityKey: string;
  entityKind: EntitySiteOwnerKind;
  entityId: string;
  /** 空间内站点标识，如 "tracebench" -> 空间站点 /tracebench（无独立外部域名） */
  slug: string;
  mode: EntitySiteMode;
  published: boolean;
  vibePrompt?: string;
  vibeTheme?: EntitySiteTheme;
  customHtml?: string;
  showNativeTrustBar: boolean;
  updatedAt: string;
  /** Indie-site storefront mounts: live references to products, services, recruits, events, offers */
  mountedOfferings?: SiteMountedOfferingRef[];
  /** 站点历史版本（最新在前） */
  versions?: EntitySiteVersion[];
  /** 当前生效的版本 ID */
  activeVersionId?: string;
}

