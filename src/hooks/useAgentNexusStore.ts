import { useCallback, useMemo, useState } from 'react';
import {
  COMMUNITY_ORG_CATEGORY_META,
  INITIAL_AGENT_LEASES,
  INITIAL_AI_GROUP_MESSAGES,
  INITIAL_ASSISTANT_MESSAGES,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMMUNITY_EVENTS,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_COMMUNITY_PRODUCTS,
  INITIAL_COMPUTE_NODES,
  INITIAL_EXPERT_AGENTS,
  INITIAL_HUMAN_DMS,
  INITIAL_HUMAN_EXPERTS,
  INITIAL_MARKET_OFFERS,
  INITIAL_MARKET_SKILLS,
  INITIAL_MESSAGES,
  INITIAL_NEGOTIATIONS,
  INITIAL_PROJECT_AGENT_ASSIGNMENTS,
  INITIAL_PROJECT_APPLICATIONS,
  INITIAL_PROJECT_ARTIFACTS,
  INITIAL_PROJECT_PIPELINES,
  INITIAL_SETTLEMENTS,
  INITIAL_SPACE_APPLICATIONS,
  INITIAL_SPONSORED_SLOTS,
  INITIAL_STORAGE_VOLUMES,
  INITIAL_TASKS,
  INITIAL_TASK_SESSIONS,
  INITIAL_TEAM_EXPERTS,
  INITIAL_WORKSPACES,
  INITIAL_ZONES,
  INITIAL_ZONE_PROJECTS,
  buildDefaultTierEntitlements,
} from '../data/initialData';
import {
  LEASE_PERIOD_META,
  formatAgentDisplayName,
  getAgentLeasePricing,
} from '../components/shared/EntityIdentity';
import {
  executeKanbanTask,
  orchestrateGroupChat,
  sendExpertDirectMessage,
  sendPlatformAssistantMessage,
  sendTaskSessionMessage,
} from '../services/api';
import { matchAssistantBusinessIntent } from '../services/assistantSkills';
import {
  DEFAULT_PROJECT_TASK_TYPES,
  STAGE_TO_STATUS,
  STATUS_TO_STAGE,
  TASK_STATUS_LABEL_MAP,
  buildTaskTypesFromPack,
  createInitialProjectTaskTypes,
  deriveInitialAgentAssignments,
  getDefaultProjectPipelineSlots,
  getDefaultStagesForAgentCategory,
  getNextPipelineStage,
  getPipelineStageMeta,
  getPipelineStageMetaByStatus,
  getTemplateCreatorIds,
  syncSlotsFromAssignments,
  type TaskTemplatePackId,
} from '../utils/pipelineSync';
import {
  STAGE_LABEL_MAP,
  getTaskCurrentStage,
  resolveTaskWorkflowTeam,
} from '../utils/taskWorkflow';
import {
  evaluateCommunityJoinApplication,
  evaluateProjectApplication,
} from '../utils/marketEvaluation';
import {
  buildDefaultEntitySites,
  buildEntitySiteKey,
  sanitizeSiteSlug,
} from '../utils/entitySite';
import type {
  ActiveChatChannel,
  ActiveWorkflowStage,
  AgentCategory,
  AgentLeaseRecord,
  AgentNexusAccount,
  AgentSliceFirewallPolicy,
  AiGroupMessage,
  ArtifactKind,
  ArtifactSourceType,
  AssistantActionCard,
  AssistantMessage,
  AssistantMessageTopic,
  ChatMessage,
  CliAuthMode,
  CliToolType,
  CommunityEvent,
  CommunityHubTab,
  CommunityOrgCategory,
  CommunityOverlayMode,
  CommunityPost,
  CommunityPostFormat,
  CommunityPostMount,
  CommunityPostType,
  CommunityPresenceMode,
  CommunityProduct,
  CommunityRecruitRole,
  CommunityRecruitmentConfig,
  CommunityResourceAccessLevel,
  CommunityResourceGrant,
  CommunityResourceKind,
  CommunityResourceProfile,
  CommunitySponsoredSlot,
  CommunityTierEntitlementPolicy,
  CommunityZone,
  ComputeNode,
  ContentVisibility,
  ConversationInteractionMode,
  CreateSponsoredBidInput,
  DirectMessage,
  EntitySiteConfig,
  ExpertAgent,
  ExpertRelationType,
  HumanDirectThread,
  HumanExpert,
  LeasePeriod,
  MarketOffer,
  MarketSkill,
  NavViewId,
  NegotiationThread,
  NodeCliConfig,
  NodeCliEntry,
  NodeLeaseBillingCycle,
  NodeOsType,
  PipelineHandoffMode,
  PlatformAuditLog,
  PlatformServiceCategory,
  ProductCooperationApplication,
  ProductRecruitMode,
  ProjectAgentAssignment,
  ProjectApplicationAiAssessment,
  ProjectApplicationKind,
  ProjectArtifact,
  ProjectLifecycleStatus,
  ProjectRecruitmentApplication,
  ProjectStageSlot,
  ProjectTaskType,
  ProjectWorkspace,
  DeriveProjectFromProductInput,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  ServiceMode,
  SettlementRecord,
  SiteMountedOfferingRef,
  SkillKind,
  SpaceJoinApplication,
  SpaceMember,
  SpaceMemberRole,
  SponsoredSlotKind,
  StorageBillingMode,
  StorageVolume,
  TaskSessionMessage,
  TaskStatus,
  TaskTypeAccent,
  TeamExpertMembership,
  TeamSectionTab,
  WorkCardType,
  WorkflowTask,
  WorkspaceTabId,
  ZoneProjectOpportunity,
} from '../types/agentnexus';

export interface CreateArtifactInput {
  projectId: string;
  title: string;
  kind: ArtifactKind;
  summary: string;
  content: string;
  sourceType: ArtifactSourceType;
  sourceTaskId?: string;
  authorName?: string;
  authorType?: 'agent' | 'human';
  tags: string[];
  slides?: { heading: string; bullets: string[] }[];
  designSpec?: { palette: string[]; typography: string; components: string[] };
  /** When true, also posts a chat message carrying this Artifact as an inline card */
  postToGroupChat?: boolean;
  /** Optional custom chat message text accompanying the posted Artifact card */
  chatMessageContent?: string;
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function isWorkspaceReadOnly(workspace?: ProjectWorkspace | null): boolean {
  return (
    workspace?.lifecycleStatus === 'completed' || workspace?.lifecycleStatus === 'archived'
  );
}

function isAgentAuthorizedForProject(
  workspace: ProjectWorkspace | undefined,
  agent: ExpertAgent,
  leases: Record<string, AgentLeaseRecord>,
): boolean {
  if (agent.ownership === 'private') return true;
  if (workspace && workspace.hiredAgentIds.includes(agent.id)) return true;
  if (Boolean(leases[agent.id])) return true;
  return false;
}

function buildArtifactFromTask(
  task: WorkflowTask,
  artifactPath?: string,
  summary?: string,
  updatedAt?: string,
): ProjectArtifact {
  const resolvedPath = artifactPath?.trim() || task.deliverableArtifact || `artifacts/${task.id}.md`;
  const resolvedSummary = summary?.trim() || task.deliverableSummary || task.description;
  const resolvedTime = updatedAt || task.updatedAt || nowTimeStr();
  return {
    id: `art_task_${task.id}`,
    projectId: task.sessionId,
    title: `${task.title}（${resolvedPath}）`,
    kind:
      task.workType === 'planning'
        ? 'prd'
        : task.workType === 'review'
          ? 'architecture'
          : 'code_test',
    ownership: 'yours',
    summary: resolvedSummary,
    content: `来源任务：#${task.id} ${task.title}\n产物路径：${resolvedPath}\n\n${resolvedSummary}`,
    sourceType: 'task_session',
    sourceTaskId: task.id,
    authorName: task.assigneeHandle.replace(/^@/, ''),
    authorType: 'agent',
    version: 'v1.0',
    updatedAt: resolvedTime,
    tags: [task.featureModule || '任务交付', '任务自动生成'],
  };
}

function mapStatusToActiveStage(status: TaskStatus): ActiveWorkflowStage | null {
  if (status === 'pending') return 'planning';
  if (status === 'in_progress') return 'development';
  if (status === 'review') return 'testing';
  return null;
}

function pickLoadBalancedStageAgent(
  projectId: string,
  targetStage: ActiveWorkflowStage,
  currentAssigneeId: string | undefined,
  assignments: ProjectAgentAssignment[],
  allAgents: ExpertAgent[],
  tasks: WorkflowTask[],
  excludeAgentId?: string,
): ExpertAgent | undefined {
  const candidates = assignments
    .filter(
      (a) =>
        a.stages.includes(targetStage) &&
        a.agentId !== excludeAgentId &&
        allAgents.some((ag) => ag.id === a.agentId),
    )
    .map((a) => allAgents.find((ag) => ag.id === a.agentId)!)
    .filter(Boolean);

  if (candidates.length === 0) return undefined;

  // Keep current assignee if they are already stationed at this stage and not excluded
  if (
    currentAssigneeId &&
    currentAssigneeId !== excludeAgentId &&
    candidates.some((c) => c.id === currentAssigneeId)
  ) {
    return candidates.find((c) => c.id === currentAssigneeId);
  }

  // Load-balance across concurrent experts stationed at this stage by active task count
  let best = candidates[0];
  let bestLoad = Number.POSITIVE_INFINITY;
  for (const ag of candidates) {
    const load = tasks.filter(
      (t) => t.sessionId === projectId && t.status !== 'done' && t.assigneeId === ag.id,
    ).length;
    if (load < bestLoad) {
      bestLoad = load;
      best = ag;
    }
  }
  return best;
}

export interface CreateWorkCardInput {
  sessionId?: string;
  featureModule: string;
  workType: WorkCardType;
  title: string;
  description: string;
  assigneeId: string;
  priority: '高' | '中' | '低';
}

export function useAgentNexusStore() {
  const [zones, setZones] = useState<CommunityZone[]>(INITIAL_ZONES);
  const [humanExperts, setHumanExperts] = useState(INITIAL_HUMAN_EXPERTS);
  const [activeZoneId, setActiveZoneId] = useState<string>('zone_aibuilder');
  const [joinedZoneIds, setJoinedZoneIds] = useState<string[]>([
    'zone_public',
    'zone_my_company',
    'zone_aibuilder',
    'zone_hz_dnx',
    'zone_zj_opc',
    'zone_ai_robotics',
  ]);
  const [communityEvents, setCommunityEvents] = useState<CommunityEvent[]>(
    INITIAL_COMMUNITY_EVENTS,
  );

  const [activeView, setActiveView] = useState<NavViewId>('chat');
  const [workspaces, setWorkspaces] = useState<ProjectWorkspace[]>(INITIAL_WORKSPACES);
  const [zoneProjects, setZoneProjects] = useState<ZoneProjectOpportunity[]>(INITIAL_ZONE_PROJECTS);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>(INITIAL_COMMUNITY_POSTS);
  const [communityProducts, setCommunityProducts] = useState<CommunityProduct[]>(
    INITIAL_COMMUNITY_PRODUCTS,
  );
  const [sponsoredSlots, setSponsoredSlots] =
    useState<CommunitySponsoredSlot[]>(INITIAL_SPONSORED_SLOTS);
  const [communityTopicSeed, setCommunityTopicSeed] = useState<'all' | CommunityPostType | null>(
    null,
  );
  const [aiGroupMessages, setAiGroupMessages] = useState<Record<string, AiGroupMessage[]>>(
    INITIAL_AI_GROUP_MESSAGES,
  );
  const [managedSpaceGroupIdSeed, setManagedSpaceGroupIdSeed] = useState<string | null>(null);
  const [followedEntityKeys, setFollowedEntityKeys] = useState<string[]>([
    'human:程予安',
    'human:唐星河',
    'human:陈可心',
    'human:沈知行',
    'agent:全栈创客极速手',
    'agent:架构审查员',
  ]);
  const defaultActiveWorkspaceId =
    INITIAL_WORKSPACES.find((w) => w.lifecycleStatus === 'active')?.id || INITIAL_WORKSPACES[0].id;
  const [activeSessionId, setActiveSessionId] = useState<string>(defaultActiveWorkspaceId);

  // Unified Chat Channel: New Session Launcher | Platform Assistant | Project Group | Human DM | Agent DM | Task Session
  const [activeChatChannel, setActiveChatChannel] = useState<ActiveChatChannel>({
    type: 'new_session',
  });
  const [lastChatChannel, setLastChatChannel] = useState<ActiveChatChannel>({
    type: 'group',
    projectId: defaultActiveWorkspaceId,
  });
  const [lastTaskSessionId, setLastTaskSessionId] = useState<string>(
    INITIAL_TASKS[1]?.id || INITIAL_TASKS[0]?.id || '',
  );
  const [preferredConversationMode, setPreferredConversationMode] =
    useState<ConversationInteractionMode>('task');

  const conversationMode: ConversationInteractionMode =
    activeChatChannel.type === 'task_session'
      ? 'task'
      : activeChatChannel.type === 'new_session'
        ? preferredConversationMode
        : 'chat';

  const [agents, setAgents] = useState<ExpertAgent[]>(INITIAL_EXPERT_AGENTS);
  const [allTasks, setAllTasks] = useState<WorkflowTask[]>(INITIAL_TASKS);
  const [allMessages, setAllMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [taskSessions, setTaskSessions] =
    useState<Record<string, TaskSessionMessage[]>>(INITIAL_TASK_SESSIONS);
  const [negotiations, setNegotiations] = useState<NegotiationThread[]>(INITIAL_NEGOTIATIONS);
  const [humanDmThreads, setHumanDmThreads] = useState<HumanDirectThread[]>(INITIAL_HUMAN_DMS);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>(
    INITIAL_ASSISTANT_MESSAGES,
  );
  const appendAssistantNotice = useCallback(
    (notice: {
      category: PlatformServiceCategory;
      topic: AssistantMessageTopic;
      content: string;
      cards?: AssistantActionCard[];
      timestamp?: string;
    }) => {
      setAssistantMessages((prev) => [
        ...prev,
        {
          id: `asst_evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender: 'assistant',
          category: notice.category,
          topic: notice.topic,
          content: notice.content,
          timestamp: notice.timestamp || nowTimeStr(),
          cards: notice.cards,
        },
      ]);
    },
    [],
  );
  const [settlements, setSettlements] = useState<SettlementRecord[]>(INITIAL_SETTLEMENTS);
  const [spaceApplications, setSpaceApplications] = useState<SpaceJoinApplication[]>(
    INITIAL_SPACE_APPLICATIONS,
  );
  const [projectApplications, setProjectApplications] = useState<
    Record<string, ProjectRecruitmentApplication[]>
  >(INITIAL_PROJECT_APPLICATIONS);
  const [productApplications, setProductApplications] = useState<ProductCooperationApplication[]>([
    {
      id: 'prodapp_in_1',
      productId: INITIAL_COMMUNITY_PRODUCTS[0]?.id || 'prod_1',
      productName: INITIAL_COMMUNITY_PRODUCTS[0]?.name || 'AgentMesh CLI',
      creatorName: '林致远（我）',
      applicantName: '陈思远',
      applicantRole: 'OPC · 开发者生态分销',
      mode: 'distributor',
      note: '运营 3 个 500 人 AI 工程社群，希望申请分销推广合作，首月可组织 2 场实操分享带量。',
      timestamp: '今天 10:15',
      status: 'pending',
      isFromCurrentUser: false,
    },
  ]);
  const [auditLogs, setAuditLogs] = useState<PlatformAuditLog[]>(INITIAL_AUDIT_LOGS);
  const [agentLeases, setAgentLeases] =
    useState<Record<string, AgentLeaseRecord>>(INITIAL_AGENT_LEASES);
  const [purchasedSkillIds, setPurchasedSkillIds] = useState<string[]>([
    'skill_ts_scaffold',
    'skill_git_pr_guard',
    'skill_playwright_suite',
    'skill_stripe_idempotency',
    'skill_custom_internal_pay',
    'skill_robot_cloud_mcp',
  ]);
  const [teamExperts, setTeamExperts] = useState<TeamExpertMembership[]>(INITIAL_TEAM_EXPERTS);
  const [computeNodes, setComputeNodes] = useState<ComputeNode[]>(INITIAL_COMPUTE_NODES);
  const [storageVolumes, setStorageVolumes] = useState<StorageVolume[]>(INITIAL_STORAGE_VOLUMES);
  const [projectPipelines, setProjectPipelines] =
    useState<Record<string, ProjectStageSlot[]>>(INITIAL_PROJECT_PIPELINES);
  const [projectAgentAssignments, setProjectAgentAssignments] = useState<
    Record<string, ProjectAgentAssignment[]>
  >(() => ({
    ...deriveInitialAgentAssignments(
      INITIAL_WORKSPACES,
      INITIAL_PROJECT_PIPELINES,
      INITIAL_EXPERT_AGENTS,
    ),
    ...INITIAL_PROJECT_AGENT_ASSIGNMENTS,
  }));
  const [projectTaskTypes, setProjectTaskTypes] = useState<Record<string, ProjectTaskType[]>>(
    () =>
      createInitialProjectTaskTypes(INITIAL_WORKSPACES, {
        ...deriveInitialAgentAssignments(
          INITIAL_WORKSPACES,
          INITIAL_PROJECT_PIPELINES,
          INITIAL_EXPERT_AGENTS,
        ),
        ...INITIAL_PROJECT_AGENT_ASSIGNMENTS,
      }),
  );
  const [artifacts, setArtifacts] = useState<ProjectArtifact[]>(() => {
    const existingTaskIds = new Set(
      INITIAL_PROJECT_ARTIFACTS.map((a) => a.sourceTaskId).filter(Boolean),
    );
    const derived = INITIAL_TASKS.filter(
      (t) => Boolean(t.deliverableArtifact) && !existingTaskIds.has(t.id),
    ).map((t) => buildArtifactFromTask(t));
    return [...INITIAL_PROJECT_ARTIFACTS, ...derived];
  });
  const [marketSkills, setMarketSkills] = useState<MarketSkill[]>(INITIAL_MARKET_SKILLS);
  const [marketOffers, setMarketOffers] = useState<MarketOffer[]>(INITIAL_MARKET_OFFERS);
  const [activeCommunityTab, setActiveCommunityTab] = useState<CommunityHubTab>('social_all');
  const [communityOverlayMode, setCommunityOverlayMode] = useState<CommunityOverlayMode | null>(
    null,
  );
  const [communityManageTabSeed, setCommunityManageTabSeed] = useState<
    'overview' | 'members' | 'entitlements' | 'resources' | 'services' | null
  >(null);

  const [dmBusyAgentId, setDmBusyAgentId] = useState<string | null>(null);
  const [dmError, setDmError] = useState<string | null>(null);
  const [taskSessionBusyId, setTaskSessionBusyId] = useState<string | null>(null);
  const [taskSessionError, setTaskSessionError] = useState<string | null>(null);
  const [assistantBusy, setAssistantBusy] = useState(false);

  const [isAiBusy, setIsAiBusy] = useState(false);
  const [executingTaskId, setExecutingTaskId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [chatDraftSeed, setChatDraftSeed] = useState<string>('');
  const [marketCategorySeed, setMarketCategorySeed] = useState<'all' | AgentCategory>('all');
  const [openMountDrawerSignal, setOpenMountDrawerSignal] = useState(0);
  const [kanbanProjectSeed, setKanbanProjectSeed] = useState<string | null>(null);
  const [kanbanTabSeed, setKanbanTabSeed] = useState<WorkspaceTabId | null>(null);
  const [groupKanbanOpenSignal, setGroupKanbanOpenSignal] = useState(0);
  const [artifactsProjectSeed, setArtifactsProjectSeed] = useState<string | null>(null);
  const [teamTabSeed, setTeamTabSeed] = useState<TeamSectionTab | null>(null);
  const [discoverZoneSeed, setDiscoverZoneSeed] = useState<string | null>(null);
  const ACCOUNT_STORAGE_KEY = 'agentnexus_account_session_v1';
  const DEFAULT_ACCOUNT: AgentNexusAccount = {
    id: 'usr_ronnie_01',
    name: 'Ronnie',
    email: 'Ronnie.Shi79@gmail.com',
    planLabel: 'Pro 主理',
    workspaceNodeId: 'anx-node-cn-01',
    avatarInitials: 'RO',
  };

  const [account, setAccount] = useState<AgentNexusAccount | null>(() => {
    if (typeof window === 'undefined') return DEFAULT_ACCOUNT;
    try {
      const saved = window.localStorage.getItem(ACCOUNT_STORAGE_KEY);
      if (saved === '__LOGGED_OUT__') return null;
      if (saved) {
        const parsed = JSON.parse(saved) as AgentNexusAccount;
        if (parsed && parsed.email) return parsed;
      }
    } catch {
      // Fallback to default active account if storage is unavailable
    }
    return DEFAULT_ACCOUNT;
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loginAccount = useCallback((email: string, name?: string) => {
    const cleanEmail = email.trim();
    const derivedName =
      name?.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .trim() ||
      'AgentNexus 用户';
    const initials = derivedName.slice(0, 2).toUpperCase();
    const nextAccount: AgentNexusAccount = {
      id: `usr_${Date.now().toString().slice(-5)}`,
      name: derivedName,
      email: cleanEmail,
      planLabel: 'Pro 主理',
      workspaceNodeId: 'anx-node-cn-01',
      avatarInitials: initials,
    };
    setAccount(nextAccount);
    try {
      window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(nextAccount));
    } catch {
      // ignore storage errors
    }
  }, []);

  const logoutAccount = useCallback(() => {
    setAccount(null);
    try {
      window.localStorage.setItem(ACCOUNT_STORAGE_KEY, '__LOGGED_OUT__');
    } catch {
      // ignore storage errors
    }
  }, []);

  const ENTITY_SITES_STORAGE_KEY = 'agentnexus_entity_sites_v4';
  const [entitySites, setEntitySites] = useState<Record<string, EntitySiteConfig>>(() => {
    const defaults = buildDefaultEntitySites({
      products: INITIAL_COMMUNITY_PRODUCTS,
      zoneProjects: INITIAL_ZONE_PROJECTS,
      zones: INITIAL_ZONES,
      humanExperts: INITIAL_HUMAN_EXPERTS,
      agents: INITIAL_EXPERT_AGENTS,
      workspaces: INITIAL_WORKSPACES,
      events: INITIAL_COMMUNITY_EVENTS,
      offers: INITIAL_MARKET_OFFERS,
    });
    if (typeof window === 'undefined') return defaults;
    try {
      const saved = window.localStorage.getItem(ENTITY_SITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, EntitySiteConfig>;
        if (parsed && typeof parsed === 'object') {
          const merged: Record<string, EntitySiteConfig> = { ...defaults };
          Object.entries(parsed).forEach(([k, v]) => {
            merged[k] = {
              ...v,
              mountedOfferings:
                v.mountedOfferings !== undefined
                  ? v.mountedOfferings
                  : defaults[k]?.mountedOfferings,
            };
          });
          return merged;
        }
      }
    } catch {
      // Fallback to seeded entity sites
    }
    return defaults;
  });

  const saveEntitySite = useCallback(
    (input: Omit<EntitySiteConfig, 'updatedAt'> & { versionNote?: string }) => {
      const { versionNote, ...siteFields } = input;
      const entityKey = buildEntitySiteKey(siteFields.entityKind, siteFields.entityId);
      const cleanSlug = sanitizeSiteSlug(siteFields.slug, siteFields.entityId);
      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const savedAt = `今天 ${timeLabel}`;

      setEntitySites((prev) => {
        const existing = prev[entityKey];
        const baseVersions = existing?.versions?.length
          ? [...existing.versions]
          : existing
            ? [
                {
                  id: `ver_init_${entityKey}`,
                  versionLabel: 'v1',
                  note: '初始站点版本',
                  mode: existing.mode,
                  slug: existing.slug,
                  vibeTheme: existing.vibeTheme,
                  vibePrompt: existing.vibePrompt,
                  customHtml: existing.customHtml,
                  showNativeTrustBar: existing.showNativeTrustBar,
                  savedAt: existing.updatedAt || '早期版本',
                },
              ]
            : [];

        const maxVerNum = baseVersions.reduce((acc, v) => {
          const m = /^v(\d+)$/.exec(v.versionLabel);
          return m ? Math.max(acc, Number(m[1])) : acc;
        }, 0);
        const nextVersionNum = maxVerNum + 1;
        const newVersionId = `ver_${Date.now()}_${nextVersionNum}`;
        const newVersion = {
          id: newVersionId,
          versionLabel: `v${nextVersionNum}`,
          note:
            versionNote?.trim() ||
            (baseVersions.length === 0 ? '首次发布站点' : `保存站点更新 v${nextVersionNum}`),
          mode: siteFields.mode,
          slug: cleanSlug,
          vibeTheme: siteFields.vibeTheme,
          vibePrompt: siteFields.vibePrompt,
          customHtml: siteFields.customHtml,
          showNativeTrustBar: siteFields.showNativeTrustBar,
          savedAt,
        };

        const nextConfig: EntitySiteConfig = {
          ...siteFields,
          entityKey,
          slug: cleanSlug,
          mountedOfferings:
            siteFields.mountedOfferings !== undefined
              ? siteFields.mountedOfferings
              : existing?.mountedOfferings,
          updatedAt: savedAt,
          versions: [newVersion, ...baseVersions].slice(0, 20),
          activeVersionId: newVersionId,
        };

        const next = { ...prev, [entityKey]: nextConfig };
        try {
          window.localStorage.setItem(ENTITY_SITES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [],
  );

  const restoreEntitySiteVersion = useCallback((entityKey: string, versionId: string) => {
    setEntitySites((prev) => {
      const existing = prev[entityKey];
      if (!existing || !existing.versions) return prev;
      const target = existing.versions.find((v) => v.id === versionId);
      if (!target) return prev;
      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const nextConfig: EntitySiteConfig = {
        ...existing,
        slug: target.slug,
        mode: target.mode,
        vibeTheme: target.vibeTheme,
        vibePrompt: target.vibePrompt,
        customHtml: target.customHtml,
        showNativeTrustBar: target.showNativeTrustBar,
        activeVersionId: target.id,
        updatedAt: `今天 ${timeLabel}（已恢复 ${target.versionLabel}）`,
      };
      const next = { ...prev, [entityKey]: nextConfig };
      try {
        window.localStorage.setItem(ENTITY_SITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const toggleEntitySiteMount = useCallback(
    (
      entityKey: string,
      ref: SiteMountedOfferingRef,
      mode: 'toggle' | 'add' = 'toggle',
      fallbackMeta?: {
        entityKind: EntitySiteConfig['entityKind'];
        entityId: string;
        ownerName: string;
      },
    ) => {
      setEntitySites((prev) => {
        const existing = prev[entityKey];
        const baseConfig: EntitySiteConfig = existing || {
          entityKey,
          entityKind: fallbackMeta?.entityKind || 'personal',
          entityId: fallbackMeta?.entityId || entityKey.split(':')[1] || 'human_me',
          slug: sanitizeSiteSlug(fallbackMeta?.ownerName || entityKey, 'site'),
          mode: 'standard',
          published: true,
          showNativeTrustBar: true,
          vibeTheme: 'studio',
          updatedAt: '刚刚',
          mountedOfferings: [],
        };

        const currentList = baseConfig.mountedOfferings || [];
        const exists = currentList.some(
          (item) => item.kind === ref.kind && item.entityId === ref.entityId,
        );
        let nextList: SiteMountedOfferingRef[];
        if (mode === 'add') {
          nextList = exists ? currentList : [ref, ...currentList];
        } else {
          nextList = exists
            ? currentList.filter(
                (item) => !(item.kind === ref.kind && item.entityId === ref.entityId),
              )
            : [ref, ...currentList];
        }

        const now = new Date();
        const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const nextConfig: EntitySiteConfig = {
          ...baseConfig,
          mountedOfferings: nextList,
          updatedAt: `今天 ${timeLabel}`,
        };
        const next = { ...prev, [entityKey]: nextConfig };
        try {
          window.localStorage.setItem(ENTITY_SITES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [],
  );

  const joinedZones = useMemo(
    () => zones.filter((z) => !z.comingSoon && (z.isPlatformDefault || joinedZoneIds.includes(z.id))),
    [joinedZoneIds, zones],
  );

  const activeZone = useMemo(
    () => joinedZones.find((z) => z.id === activeZoneId) || joinedZones[0] || zones[0],
    [joinedZones, zones, activeZoneId],
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeSessionId) || workspaces[0],
    [workspaces, activeSessionId],
  );

  const hiredIds = activeWorkspace.hiredAgentIds;

  const hiredAgents = useMemo(
    () => agents.filter((a) => hiredIds.includes(a.id)),
    [agents, hiredIds],
  );

  // Unified open public AI community Service Market: lists all public-listed Agents across the network
  const marketplaceAgents = useMemo(() => {
    return agents.filter((a) => a.isListedInMarket);
  }, [agents]);

  const totalMarketExpertsCount = useMemo(
    () => agents.filter((a) => a.isListedInMarket).length,
    [agents],
  );

  const privateAgents = useMemo(
    () => agents.filter((a) => a.ownership === 'private'),
    [agents],
  );

  const sessionTasks = useMemo(
    () => allTasks.filter((t) => t.sessionId === activeWorkspace.id),
    [allTasks, activeWorkspace.id],
  );

  const sessionMessages = useMemo(
    () => allMessages.filter((m) => m.sessionId === activeWorkspace.id),
    [allMessages, activeWorkspace.id],
  );

  const dmHistories = useMemo(() => {
    const map: Record<string, DirectMessage[]> = {};
    negotiations.forEach((n) => {
      map[n.agentId] = n.messages;
    });
    return map;
  }, [negotiations]);

  const activeNegotiationCount = useMemo(
    () => negotiations.filter((n) => n.status !== 'hired').length,
    [negotiations],
  );

  const unsettledCount = useMemo(
    () => settlements.filter((s) => s.status === 'unsettled').length,
    [settlements],
  );

  const reviewTaskCount = useMemo(
    () => allTasks.filter((t) => t.status === 'review').length,
    [allTasks],
  );

  const managedZoneIdSet = useMemo(
    () =>
      new Set(
        zones
          .filter((z) => Boolean(z.createdByMe || z.isCurrentUserPrincipal))
          .map((z) => z.id),
      ),
    [zones],
  );

  const managedSpaceApplications = useMemo(
    () =>
      spaceApplications.filter(
        (a) => managedZoneIdSet.has(a.zoneId) && a.humanExpertId !== 'human_me',
      ),
    [managedZoneIdSet, spaceApplications],
  );

  const pendingSpaceApplicationCount = useMemo(
    () => managedSpaceApplications.filter((a) => a.status === 'pending').length,
    [managedSpaceApplications],
  );

  const pendingIncomingProductAppCount = useMemo(
    () => productApplications.filter((a) => !a.isFromCurrentUser && a.status === 'pending').length,
    [productApplications],
  );

  const pendingIncomingProjectAppCount = useMemo(
    () =>
      Object.values(projectApplications)
        .flat()
        .filter((a) => a.status === 'pending' && a.kind !== 'consult').length,
    [projectApplications],
  );

  const assistantPendingCount =
    unsettledCount +
    reviewTaskCount +
    activeNegotiationCount +
    pendingSpaceApplicationCount +
    pendingIncomingProductAppCount +
    pendingIncomingProjectAppCount;

  const openNewSessionLauncher = useCallback(() => {
    setActiveChatChannel({ type: 'new_session' });
    setActiveView('chat');
  }, []);

  const openAssistantChat = useCallback(() => {
    setPreferredConversationMode('chat');
    setActiveChatChannel({ type: 'assistant' });
    setActiveView('chat');
  }, []);

  const selectSession = useCallback((sessionId: string) => {
    setPreferredConversationMode('chat');
    setActiveSessionId(sessionId);
    setActiveChatChannel({ type: 'group', projectId: sessionId });
    setActiveView('chat');
  }, []);

  const openKanbanForProject = useCallback(
    (projectId?: string) => {
      const targetId = projectId || activeWorkspace.id;
      setPreferredConversationMode('chat');
      setActiveSessionId(targetId);
      setActiveChatChannel({ type: 'group', projectId: targetId });
      setActiveView('chat');
      setGroupKanbanOpenSignal((n) => n + 1);
    },
    [activeWorkspace.id],
  );

  const openArtifactsForProject = useCallback((projectId?: string) => {
    setArtifactsProjectSeed(projectId || 'all');
    setActiveView('artifacts');
  }, []);

  const openWorkspaceTab = useCallback((tab: WorkspaceTabId) => {
    setKanbanTabSeed(tab);
    setActiveView('artifacts');
  }, []);

  const openTeamTab = useCallback((tab: TeamSectionTab) => {
    setTeamTabSeed(tab);
    setActiveView('team');
  }, []);

  const openAiGroupChat = useCallback((zoneId: string) => {
    setPreferredConversationMode('chat');
    setActiveChatChannel({ type: 'ai_group', zoneId });
    setActiveView('chat');
  }, []);

  const openCommunityService = useCallback(
    (zoneId?: string, topic: 'all' | CommunityPostType = 'all') => {
      if (zoneId) setActiveZoneId(zoneId);
      const nextTab: CommunityHubTab =
        topic === 'project'
          ? 'market_opp_recruit'
          : topic === 'event'
            ? 'market_opp_event'
            : topic === 'product'
              ? 'market_opp_crowdfund'
              : 'market_services';
      setActiveCommunityTab(nextTab);
      setCommunityOverlayMode(null);
      setActiveView('community');
    },
    [],
  );

  const openCommunityDiscover = useCallback((zoneId?: string) => {
    if (zoneId) {
      setActiveZoneId(zoneId);
      setDiscoverZoneSeed(zoneId);
    }
    setActiveCommunityTab('social_all');
    setCommunityOverlayMode(null);
    setActiveView('community');
  }, []);

  const openCommunityManage = useCallback(
    (
      zoneId?: string,
      initialTab?: 'overview' | 'members' | 'entitlements' | 'resources' | 'services',
    ) => {
      if (zoneId) {
        setActiveZoneId(zoneId);
        setManagedSpaceGroupIdSeed(zoneId);
        setPreferredConversationMode('chat');
        setActiveChatChannel({ type: 'ai_group', zoneId });
      }
      setCommunityManageTabSeed(initialTab || 'overview');
      setActiveView('chat');
    },
    [],
  );

  const openCommunityDirectory = useCallback(() => {
    setTeamTabSeed('groups');
    setActiveView('team');
  }, []);

  const closeCommunityOverlay = useCallback(() => {
    setCommunityOverlayMode(null);
  }, []);

  const openMarketForZone = useCallback((zoneId: string) => {
    setActiveZoneId(zoneId);
    setActiveCommunityTab('market_services');
    setCommunityOverlayMode(null);
    setActiveView('community');
  }, []);

  const createSponsoredBid = useCallback(
    (input: CreateSponsoredBidInput) => {
      const targetPost = communityPosts.find((p) => p.id === input.linkedPostId);
      if (!targetPost) return '';
      const bid = Math.max(99, Math.round(input.bidCnyPerDay || 299));
      const kindMap: Record<CommunityPostType, SponsoredSlotKind> = {
        product: 'product',
        service_promo: 'service',
        agn_recommend: 'agent',
        project: 'project',
        event: 'event',
        discussion: 'discussion',
        announcement: 'discussion',
      };
      const cleanTitle = input.title?.trim() || targetPost.title;
      const cleanSubtitle =
        input.subtitle?.trim() || targetPost.content.slice(0, 44);
      const promoterName = (
        targetPost.authorEntityType === 'agent'
          ? targetPost.authorOwnerName || targetPost.authorName
          : targetPost.authorName
      )
        .replace(/（我）$/, '')
        .trim();
      const id = `bid_${Date.now().toString().slice(-6)}`;
      const nextSlot: CommunitySponsoredSlot = {
        id,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        kind: kindMap[targetPost.type] || 'discussion',
        promoterName,
        bidCnyPerDay: bid,
        impressionsLabel: '刚上线 · 实时竞价中',
        linkedPostId: targetPost.id,
        linkedZoneId: targetPost.zoneId,
        linkedAgentId: targetPost.linkedAgentId,
        linkedExpertId: targetPost.linkedExpertId,
        createdAt: '刚刚',
      };
      setSponsoredSlots((prev) => {
        const filtered = prev.filter((s) => s.linkedPostId !== targetPost.id);
        return [nextSlot, ...filtered].sort((a, b) => b.bidCnyPerDay - a.bidCnyPerDay);
      });
      setAuditLogs((prev) => [
        {
          id: `aud_bid_${Date.now()}`,
          category: 'general',
          title: `已提交内容竞价投流：${cleanTitle.slice(0, 22)}`,
          detail: `日出价 ¥${bid}/天 · 已按出价更新左侧竞价榜排名`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [communityPosts],
  );

  const createProjectArtifact = useCallback(
    (input: CreateArtifactInput) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle) return;
      const ts = nowTimeStr();
      const creatorName = account?.name || '林致远（我）';
      const resolvedAuthorType =
        input.authorType ?? (input.sourceType === 'manual' ? 'human' : 'agent');
      const resolvedAuthorName =
        input.authorName?.trim() ||
        (input.sourceType === 'manual' ? creatorName : 'AI 协同沉淀');
      const newArtifact: ProjectArtifact = {
        id: `art_${Date.now().toString().slice(-6)}`,
        projectId: input.projectId,
        title: cleanTitle,
        kind: input.kind,
        ownership: 'yours',
        summary:
          input.summary.trim() ||
          (input.sourceType === 'manual'
            ? '由本地上传归档的项目参考资料与产物。'
            : '由对话 AI 自动沉淀的结构化项目产物。'),
        content: input.content.trim() || input.summary.trim() || cleanTitle,
        slides: input.slides,
        designSpec: input.designSpec,
        sourceType: input.sourceType,
        sourceTaskId: input.sourceTaskId,
        authorName: resolvedAuthorName,
        authorType: resolvedAuthorType,
        version: 'v1.0',
        updatedAt: `今天 ${ts}`,
        tags: input.tags.length > 0 ? input.tags : ['Artifact'],
      };
      setArtifacts((prev) => [newArtifact, ...prev]);

      if (input.postToGroupChat) {
        const isUserUpload = input.sourceType === 'manual';
        const messageText =
          input.chatMessageContent?.trim() ||
          (isUserUpload
            ? `上传了参考文件「${cleanTitle}」，请各位专家结合该资料推进协作。`
            : `已基于群聊内容自动整理并沉淀 Artifact「${cleanTitle}」，可点击卡片查看完整内容。`);
        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_art_${Date.now()}`,
            sessionId: input.projectId,
            senderType: isUserUpload ? 'employer' : 'butler',
            senderId: isUserUpload ? 'employer' : 'butler',
            senderName: isUserUpload ? creatorName : 'Nexa · 协同沉淀',
            senderHandle: isUserUpload ? `@${creatorName}` : '@Nexa',
            content: messageText,
            timestamp: ts,
            linkedArtifactIds: [newArtifact.id],
          },
        ]);
      }

      const projName = workspaces.find((w) => w.id === input.projectId)?.name || '当前项目';
      const actionVerb = input.sourceType === 'manual' ? '对话上传文件' : 'AI 沉淀 Artifact';
      setAuditLogs((prev) => [
        {
          id: `aud_art_${Date.now()}`,
          category: 'audit',
          title: `${actionVerb}：${cleanTitle}`,
          detail: `关联项目：${projName}，已同步归档至 Artifacts 产物库。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [account?.name, workspaces],
  );

  const upsertTaskDeliverableArtifact = useCallback(
    (task: WorkflowTask, artifactPath?: string, summary?: string, updatedAt?: string) => {
      const resolvedPath = artifactPath?.trim() || task.deliverableArtifact;
      if (!resolvedPath) return;
      const nextArt = buildArtifactFromTask(task, resolvedPath, summary, updatedAt);
      setArtifacts((prev) => {
        const idx = prev.findIndex((a) => a.sourceTaskId === task.id || a.id === nextArt.id);
        if (idx === -1) return [nextArt, ...prev];
        const existing = prev[idx];
        const updated: ProjectArtifact = {
          ...existing,
          title: nextArt.title,
          summary: nextArt.summary,
          content: nextArt.content,
          authorName: nextArt.authorName,
          updatedAt: nextArt.updatedAt,
        };
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
    },
    [],
  );

  const shareArtifactToProjectChat = useCallback(
    (artifactId: string, targetProjectId: string, note?: string) => {
      const targetProj = workspaces.find((w) => w.id === targetProjectId);
      if (!targetProj || isWorkspaceReadOnly(targetProj)) return;
      let targetArt = artifacts.find((a) => a.id === artifactId);
      if (!targetArt && artifactId.startsWith('art_task_')) {
        const sourceTaskId = artifactId.replace(/^art_task_/, '');
        const sourceTask = allTasks.find((t) => t.id === sourceTaskId);
        if (sourceTask) {
          targetArt = buildArtifactFromTask(sourceTask);
          const materialized = targetArt;
          setArtifacts((prev) =>
            prev.some((a) => a.id === materialized.id) ? prev : [materialized, ...prev],
          );
        }
      }
      if (!targetArt) return;
      const ts = nowTimeStr();
      const senderName = account?.name || '林致远（我）';
      const resolvedArt = targetArt;
      setArtifacts((prev) =>
        prev.map((a) =>
          a.id === resolvedArt.id
            ? {
                ...a,
                sharedToProjectIds: Array.from(
                  new Set([...(a.sharedToProjectIds || []), targetProjectId]),
                ),
              }
            : a,
        ),
      );
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_art_share_${Date.now()}`,
          sessionId: targetProjectId,
          senderType: 'employer',
          senderId: 'employer',
          senderName,
          senderHandle: `@${senderName}`,
          content: note?.trim() || `分享了 Artifact「${resolvedArt.title}」，请各位查看并协同评审。`,
          timestamp: ts,
          linkedArtifactIds: [resolvedArt.id],
        },
      ]);
      setAuditLogs((prev) => [
        {
          id: `aud_art_share_${Date.now()}`,
          category: 'general',
          title: `已分享 Artifact 至项目群「${targetProj.name}」`,
          detail: `产物：${resolvedArt.title}（${resolvedArt.version}）`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [account?.name, allTasks, artifacts, workspaces],
  );

  const toggleStarArtifact = useCallback((artifactId: string) => {
    setArtifacts((prev) =>
      prev.map((a) => (a.id === artifactId ? { ...a, starred: !a.starred } : a)),
    );
  }, []);

  const deleteProjectArtifact = useCallback((artifactId: string) => {
    setArtifacts((prev) => prev.filter((a) => a.id !== artifactId));
  }, []);

  const toggleJoinZone = useCallback(
    (zoneId: string) => {
      const target = zones.find((z) => z.id === zoneId);
      if (!target || target.comingSoon) return;
      if (target.isPlatformDefault) return;

      const currentlyJoined = joinedZoneIds.includes(zoneId);
      setJoinedZoneIds((prev) =>
        currentlyJoined ? prev.filter((id) => id !== zoneId) : [...prev, zoneId],
      );
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? { ...z, memberCount: Math.max(1, z.memberCount + (currentlyJoined ? -1 : 1)) }
            : z,
        ),
      );
      if (currentlyJoined && activeZoneId === zoneId) {
        setActiveZoneId('zone_public');
      }
      setAuditLogs((prev) => [
        {
          id: `aud_zone_${Date.now()}`,
          category: 'general',
          title: currentlyJoined ? `已退出社区：${target.name}` : `已加入社区：${target.name}`,
          detail: currentlyJoined
            ? '已从顶部社区切换器列表中移除，可随时在「社区 → 发现社区」重新加入。'
            : `社区类型：${target.typeLabel}；已同步开放至顶部社区切换器。`,
          severity: currentlyJoined ? 'info' : 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [activeZoneId, joinedZoneIds, zones],
  );

  const applyToJoinZone = useCallback(
    (
      zoneId: string,
      note: string,
      options?: {
        applicantRole?: CommunityRecruitRole;
        needsOfficeSpace?: boolean;
        agentId?: string;
        aiAssessment?: ProjectApplicationAiAssessment;
      },
    ) => {
      const target = zones.find((z) => z.id === zoneId);
      if (!target || target.kind !== 'private' || target.comingSoon) return;
      const applicantName = account?.name || '林致远（我）';
      const alreadyPending = spaceApplications.some(
        (a) => a.zoneId === zoneId && a.humanExpertId === 'human_me' && a.status === 'pending',
      );
      if (alreadyPending) return;
      const ts = nowTimeStr();
      const resolvedRole: CommunityRecruitRole = options?.applicantRole || 'OPC';
      const cleanNote =
        note.trim() || `以 ${resolvedRole} 身份申请入驻「${target.name}」，参与长期共创与项目协作。`;
      const attachedAgent = options?.agentId
        ? agents.find((a) => a.id === options.agentId)
        : undefined;
      const assessment =
        options?.aiAssessment ||
        evaluateCommunityJoinApplication({
          zone: target,
          applicantRole: resolvedRole,
          note: cleanNote,
          needsOfficeSpace: options?.needsOfficeSpace,
          agent: attachedAgent,
        });
      const newApp: SpaceJoinApplication = {
        id: `app_self_${Date.now().toString().slice(-5)}`,
        zoneId: target.id,
        zoneName: target.name,
        applicantName,
        applicantTitle: `${resolvedRole} · 全栈工程与 Agent 协作负责人`,
        applicantRole: resolvedRole,
        needsOfficeSpace: Boolean(options?.needsOfficeSpace),
        humanExpertId: 'human_me',
        avatarInitials: account?.avatarInitials || '致远',
        avatarAccent: '#0284c7',
        requestedRole: 'member',
        note: cleanNote,
        createdAt: ts,
        status: 'pending',
        aiAssessment: assessment,
      };
      setSpaceApplications((prev) => [newApp, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `aud_zone_apply_${Date.now()}`,
          category: 'approval',
          title: `已向 @Nexa 助理提交社区入驻申请：${target.name}`,
          detail: `申请角色：${resolvedRole} · AI 匹配 ${assessment.matchScore} 分（${assessment.verdictLabel}），已推入主理人 ${target.principalName} 审批队列。`,
          severity: assessment.verdict === 'filtered' ? 'warning' : 'info',
          timestamp: ts,
        },
        ...prev,
      ]);
      appendAssistantNotice({
        category: 'approval',
        topic: 'community',
        content: `已为你提交社区入驻申请：申请以「${resolvedRole}」身份加入「${target.name}」（AI 匹配 ${assessment.matchScore} 分 · ${assessment.verdictLabel}），后续主理人审批结果将第一时间同步至此会话。`,
        timestamp: ts,
        cards: [
          {
            id: `card_zone_apply_${Date.now().toString().slice(-5)}`,
            category: 'approval',
            topic: 'community',
            title: `我的社区入驻申请：${target.name}`,
            detail: `${resolvedRole} · ${cleanNote.slice(0, 72)}`,
            metricLabel: `AI ${assessment.matchScore} 分 · 待主理人审批`,
          },
        ],
      });
    },
    [account?.avatarInitials, account?.name, agents, appendAssistantNotice, spaceApplications, zones],
  );

  const updateZoneInviteCode = useCallback(
    (zoneId: string, newCode: string) => {
      const clean = newCode.trim().toUpperCase();
      if (!clean) return;
      setZones((prev) =>
        prev.map((z) => (z.id === zoneId && z.kind === 'private' ? { ...z, inviteCode: clean } : z)),
      );
      const target = zones.find((z) => z.id === zoneId);
      if (target) {
        setAuditLogs((prev) => [
          {
            id: `aud_zone_code_${Date.now()}`,
            category: 'general',
            title: `已更新社区邀请码：${target.name}`,
            detail: `最新邀请码：${clean}`,
            severity: 'info',
            timestamp: nowTimeStr(),
          },
          ...prev,
        ]);
      }
    },
    [zones],
  );

  const createCollabZone = useCallback(
    (input: {
      name: string;
      shortCode: string;
      visibility: 'public' | 'private';
      orgCategory?: CommunityOrgCategory;
      regionCulture: string;
      tagline: string;
      focusDomains: string[];
      accentColor: string;
      inviteCode?: string;
      presenceMode?: CommunityPresenceMode;
      resourceProfile?: CommunityResourceProfile;
      recruitment?: CommunityRecruitmentConfig;
    }) => {
      const newId = `zone_custom_${Date.now().toString().slice(-5)}`;
      const isPublic = input.visibility === 'public';
      const resolvedCategory: CommunityOrgCategory =
        input.orgCategory || (isPublic ? 'open_hub' : 'collab_studio');
      const categoryMeta = COMMUNITY_ORG_CATEGORY_META[resolvedCategory];
      const ownerName = account?.name || '林致远（我）';
      const resolvedCode = isPublic
        ? undefined
        : input.inviteCode?.trim().toUpperCase() || `AGN-${Date.now().toString().slice(-4)}`;
      const resolvedPresence: CommunityPresenceMode = input.presenceMode || 'online';
      const resolvedResource: CommunityResourceProfile = input.resourceProfile || {
        city: input.regionCulture.trim() || '线上分布式',
        hasOfficeSpace: resolvedPresence !== 'online',
        supportsCompanyRegistration: false,
      };
      const newZone: CommunityZone = {
        id: newId,
        name: input.name.trim(),
        shortCode: input.shortCode.trim().slice(0, 2) || input.name.trim().slice(0, 1),
        kind: isPublic ? 'official' : 'private',
        orgCategory: resolvedCategory,
        typeLabel: categoryMeta.label,
        regionCulture: input.regionCulture.trim() || categoryMeta.defaultRegionHint,
        tagline: input.tagline.trim(),
        focusDomains: input.focusDomains,
        accentColor: input.accentColor,
        memberCount: 1,
        principalName: ownerName,
        isCurrentUserPrincipal: true,
        allowApplication: !isPublic,
        createdByMe: true,
        inviteCode: resolvedCode,
        presenceMode: resolvedPresence,
        resourceProfile: resolvedResource,
        recruitment: input.recruitment,
        members: [
          {
            id: `mem_owner_${newId}`,
            humanExpertId: 'human_me',
            name: ownerName,
            title: '社区主理人 · 发起人',
            role: 'owner',
            avatarInitials: account?.avatarInitials || '致远',
            avatarAccent: input.accentColor,
            joinedAt: nowTimeStr(),
          },
        ],
        suspendedAgentIds: [],
        tierEntitlements: buildDefaultTierEntitlements(resolvedCategory),
        resourceGrants: [],
      };
      const ts = nowTimeStr();
      setZones((prev) => [newZone, ...prev]);
      setJoinedZoneIds((prev) => (prev.includes(newId) ? prev : [...prev, newId]));
      const initPosts: CommunityPost[] = [
        {
          id: `post_init_${newId}`,
          zoneId: newId,
          type: 'announcement',
          pinned: true,
          pinnedBy: newZone.principalName,
          authorName: newZone.principalName,
          authorHandle: '@zhiyuan_opc',
          authorRole: `${newZone.name} · 社区主理人`,
          authorAccent: newZone.accentColor,
          authorCode: newZone.shortCode,
          title: `【社区公告】欢迎加入「${newZone.name}」`,
          content: isPublic
            ? `${newZone.tagline}（公开社区，所有成员可自由加入交流与对接专家 Agent）`
            : `${newZone.tagline}（私有社区，凭邀请码或通过 AI 入驻评估由主理人审批加入）`,
          tags: newZone.focusDomains.slice(0, 3),
          createdAt: ts,
          likes: 1,
          comments: [],
        },
      ];
      if (input.recruitment?.listedInMarket && input.recruitment.isRecruiting) {
        const presenceLabel =
          resolvedPresence === 'offline'
            ? '线下实体'
            : resolvedPresence === 'hybrid'
              ? '线上线下混合'
              : '纯线上';
        initPosts.push({
          id: `post_comm_recruit_${newId}`,
          zoneId: 'zone_public',
          type: 'discussion',
          linkedCommunityId: newId,
          authorName: newZone.principalName,
          authorHandle: '@zhiyuan_opc',
          authorRole: `${newZone.name} · 社区主理人`,
          authorAccent: newZone.accentColor,
          authorCode: newZone.shortCode,
          title: `【社区招募】${newZone.name}（${presenceLabel} · ${resolvedResource.city || '分布式'}）开放入驻`,
          content: `${input.recruitment.recruitmentPitch || newZone.tagline}${
            resolvedResource.hasOfficeSpace
              ? `｜线下空间：${resolvedResource.officeNote || '提供固定工位与路演协作区'}`
              : ''
          }｜面向角色：${input.recruitment.targetRoles.join(' / ')}（拟招募 ${input.recruitment.openSlots} 席）`,
          tags: [presenceLabel, ...input.recruitment.targetRoles.slice(0, 2), ...newZone.focusDomains.slice(0, 1)],
          createdAt: ts,
          likes: 1,
          comments: [],
        });
      }
      setCommunityPosts((prev) => [...initPosts, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `aud_zone_new_${Date.now()}`,
          category: 'general',
          title: `已创建${isPublic ? '公开' : '私有'}社区：${newZone.name}`,
          detail: `${newZone.typeLabel} · ${resolvedResource.city || newZone.regionCulture}${
            input.recruitment?.listedInMarket ? '；已同步上架服务市场「社区」板块并发布招募动态。' : '；已自动加入私有工作区。'
          }`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
      return newId;
    },
    [account?.avatarInitials, account?.name],
  );

  const publishCommunityToMarket = useCallback(
    (input: {
      zoneId: string;
      presenceMode: CommunityPresenceMode;
      resourceProfile: CommunityResourceProfile;
      recruitment: CommunityRecruitmentConfig;
      tagline?: string;
    }) => {
      const target = zones.find((z) => z.id === input.zoneId);
      if (!target) return;
      const ts = nowTimeStr();
      const updatedRecruitment: CommunityRecruitmentConfig = {
        ...input.recruitment,
        isRecruiting: true,
        listedInMarket: true,
      };
      setZones((prev) =>
        prev.map((z) =>
          z.id === input.zoneId
            ? {
                ...z,
                tagline: input.tagline?.trim() || z.tagline,
                presenceMode: input.presenceMode,
                resourceProfile: input.resourceProfile,
                recruitment: updatedRecruitment,
                allowApplication: true,
              }
            : z,
        ),
      );
      const presenceLabel =
        input.presenceMode === 'offline'
          ? '线下实体'
          : input.presenceMode === 'hybrid'
            ? '线上线下混合'
            : '纯线上';
      setCommunityPosts((prev) => {
        const exists = prev.some((p) => p.linkedCommunityId === target.id && p.zoneId === 'zone_public');
        if (exists) return prev;
        return [
          {
            id: `post_comm_market_${Date.now().toString().slice(-5)}`,
            zoneId: 'zone_public',
            type: 'discussion',
            linkedCommunityId: target.id,
            authorName: account?.name || target.principalName,
            authorHandle: '@zhiyuan_opc',
            authorRole: `${target.name} · 社区主理人`,
            authorAccent: target.accentColor,
            authorCode: target.shortCode,
            title: `【社区上架招募】${target.name}（${presenceLabel}）面向 ${updatedRecruitment.targetRoles.join(' / ')} 开放入驻`,
            content: `${updatedRecruitment.recruitmentPitch || target.tagline}${
              input.resourceProfile.hasOfficeSpace
                ? `｜提供线下工位：${input.resourceProfile.officeNote || input.resourceProfile.city || '本地实体空间'}`
                : ''
            }${input.resourceProfile.tokenComputeSupport ? `｜资源支持：${input.resourceProfile.tokenComputeSupport}` : ''}`,
            tags: [presenceLabel, ...updatedRecruitment.targetRoles.slice(0, 2), ...target.focusDomains.slice(0, 1)],
            createdAt: ts,
            likes: 1,
            comments: [],
          },
          ...prev,
        ];
      });
      setAuditLogs((prev) => [
        {
          id: `aud_comm_market_${Date.now()}`,
          category: 'general',
          title: `社区已通过 AI 审核并上架服务市场：${target.name}`,
          detail: `形态：${presenceLabel} · 招募 ${updatedRecruitment.targetRoles.join('/')}（${updatedRecruitment.openSlots} 席），已同步交流动态。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
      appendAssistantNotice({
        category: 'general',
        topic: 'community',
        content: `社区「${target.name}」已上架至「市场 · 机会 → 社区」招募席位，后续所有外部入驻申请都将自动汇总至 @Nexa 助理审批队列。`,
        timestamp: ts,
        cards: [
          {
            id: `card_comm_mkt_${Date.now().toString().slice(-5)}`,
            category: 'general',
            topic: 'community',
            title: `社区已开放招募：${target.name}`,
            detail: `形态：${presenceLabel} · 面向 ${updatedRecruitment.targetRoles.join(' / ')}（拟招募 ${updatedRecruitment.openSlots} 席）`,
            metricLabel: `${presenceLabel} · 招募中`,
          },
        ],
      });
    },
    [account?.name, appendAssistantNotice, zones],
  );

  const deleteCollabZone = useCallback(
    (zoneId: string) => {
      const target = zones.find((z) => z.id === zoneId);
      if (!target || target.isPlatformDefault || target.kind === 'official' || !target.createdByMe)
        return;
      setZones((prev) => prev.filter((z) => z.id !== zoneId));
      setJoinedZoneIds((prev) => prev.filter((id) => id !== zoneId));
      if (activeZoneId === zoneId) {
        setActiveZoneId('zone_public');
      }
      setAuditLogs((prev) => [
        {
          id: `aud_zone_del_${Date.now()}`,
          category: 'general',
          title: `已解散私有社区：${target.name}`,
          detail: '该自建私有社区已从您的社区列表与切换器中移除。',
          severity: 'warning',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [activeZoneId, zones],
  );

  // ---------------- Self-Created Collaboration Space Governance ----------------

  const inviteSpaceMember = useCallback(
    (
      zoneId: string,
      input: {
        humanExpertId?: string;
        name: string;
        title: string;
        role: SpaceMemberRole;
        avatarInitials?: string;
        avatarAccent?: string;
      },
    ) => {
      const target = zones.find((z) => z.id === zoneId);
      if (!target) return;
      const cleanName = input.name.trim();
      if (!cleanName) return;
      const newMember: SpaceMember = {
        id: `mem_${Date.now().toString().slice(-5)}`,
        humanExpertId: input.humanExpertId,
        name: cleanName,
        title: input.title.trim() || '私有社区成员',
        role: input.role,
        avatarInitials: input.avatarInitials || cleanName.slice(0, 2).toUpperCase(),
        avatarAccent: input.avatarAccent || '#1d4ed8',
        joinedAt: nowTimeStr(),
      };
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          const existing = z.members || [];
          if (
            input.humanExpertId &&
            existing.some((m) => m.humanExpertId === input.humanExpertId)
          ) {
            return z;
          }
          return {
            ...z,
            members: [...existing, newMember],
            memberCount: Math.max(existing.length + 1, z.memberCount + 1),
          };
        }),
      );
      const roleLabel =
        input.role === 'owner' ? '主理层' : input.role === 'core' ? '核心成员' : '普通成员';
      setAuditLogs((prev) => [
        {
          id: `aud_mem_add_${Date.now()}`,
          category: 'general',
          title: `社区成员加入：${cleanName} → ${target.name}`,
          detail: `成员层级：${roleLabel} · ${newMember.title}`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [zones],
  );

  const updateSpaceMemberRole = useCallback(
    (zoneId: string, memberId: string, role: SpaceMemberRole) => {
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          return {
            ...z,
            members: (z.members || []).map((m) => {
              if (m.id !== memberId) return m;
              // Protect the founder (current user) from losing owner tier
              if (m.humanExpertId === 'human_me' && m.role === 'owner') return m;
              return { ...m, role };
            }),
          };
        }),
      );
    },
    [],
  );

  const kickSpaceMember = useCallback(
    (zoneId: string, memberId: string) => {
      const target = zones.find((z) => z.id === zoneId);
      const member = target?.members?.find((m) => m.id === memberId);
      if (!target || !member) return;
      if (member.humanExpertId === 'human_me' && member.role === 'owner') return;
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          const nextMembers = (z.members || []).filter((m) => m.id !== memberId);
          return {
            ...z,
            members: nextMembers,
            memberCount: Math.max(nextMembers.length, z.memberCount - 1),
          };
        }),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_mem_kick_${Date.now()}`,
          category: 'general',
          title: `已将 ${member.name} 移出「${target.name}」`,
          detail: '该成员已失去该私有社区的内部动态与专属服务市场访问权限。',
          severity: 'warning',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [zones],
  );

  const toggleSpaceAgentOnline = useCallback(
    (zoneId: string, agentId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      const targetAgent = agents.find((a) => a.id === agentId);
      if (!targetZone || !targetAgent) return;
      const currentlySuspended = (targetZone.suspendedAgentIds || []).includes(agentId);
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          const cur = z.suspendedAgentIds || [];
          return {
            ...z,
            suspendedAgentIds: currentlySuspended
              ? cur.filter((id) => id !== agentId)
              : [...cur, agentId],
          };
        }),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_zagent_toggle_${Date.now()}`,
          category: 'general',
          title: currentlySuspended
            ? `已恢复上线：${targetAgent.handle}（${targetZone.name}）`
            : `已下线停服：${targetAgent.handle}（${targetZone.name}）`,
          detail: currentlySuspended
            ? '该专业 Agent 已重新展示在该社区的服务市场并恢复接单。'
            : '该专业 Agent 已从该社区服务市场暂时下线，不影响其他社区或历史项目。',
          severity: currentlySuspended ? 'success' : 'warning',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [agents, zones],
  );

  const publishAgentToSpace = useCallback(
    (zoneId: string, agentId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      const targetAgent = agents.find((a) => a.id === agentId);
      if (!targetZone || !targetAgent) return;
      setAgents((prev) =>
        prev.map((a) =>
          a.id === agentId
            ? {
                ...a,
                isListedInMarket: true,
                listedZoneIds: Array.from(new Set([...a.listedZoneIds, zoneId])),
              }
            : a,
        ),
      );
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? {
                ...z,
                suspendedAgentIds: (z.suspendedAgentIds || []).filter((id) => id !== agentId),
              }
            : z,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_zagent_pub_${Date.now()}`,
          category: 'general',
          title: `已发布专业 Agent 至「${targetZone.name}」：${targetAgent.handle}`,
          detail: '已在空间服务市场上线，空间成员可直接咨询与雇佣。',
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [agents, zones],
  );

  const removeAgentFromSpace = useCallback(
    (zoneId: string, agentId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      const targetAgent = agents.find((a) => a.id === agentId);
      if (!targetZone || !targetAgent) return;
      setAgents((prev) =>
        prev.map((a) =>
          a.id === agentId
            ? { ...a, listedZoneIds: a.listedZoneIds.filter((id) => id !== zoneId) }
            : a,
        ),
      );
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? {
                ...z,
                suspendedAgentIds: (z.suspendedAgentIds || []).filter((id) => id !== agentId),
              }
            : z,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_zagent_rm_${Date.now()}`,
          category: 'general',
          title: `已从「${targetZone.name}」移除专业 Agent：${targetAgent.handle}`,
          detail: '该 Agent 已取消在该社区的服务市场发布。',
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [agents, zones],
  );

  const toggleSpaceExpertOrderStatus = useCallback(
    (zoneId: string, expertId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      const targetExpert = humanExperts.find((h) => h.id === expertId);
      if (!targetZone || !targetExpert) return;
      const currentlySuspended = (targetZone.suspendedExpertIds || []).includes(expertId);
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          const cur = z.suspendedExpertIds || [];
          return {
            ...z,
            suspendedExpertIds: currentlySuspended
              ? cur.filter((id) => id !== expertId)
              : [...cur, expertId],
          };
        }),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_zexp_toggle_${Date.now()}`,
          category: 'general',
          title: currentlySuspended
            ? `已恢复接单曝光：${targetExpert.name}（${targetZone.name}）`
            : `已暂停接单曝光：${targetExpert.name}（${targetZone.name}）`,
          detail: currentlySuspended
            ? '该 FDE/AIBuilder 已重新出现在本社区服务市场的「FDE/AIBuilder」接单名录中。'
            : '已暂时从本社区服务市场隐藏该专家接单曝光，不影响其社区成员身份或进行中项目。',
          severity: currentlySuspended ? 'success' : 'warning',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [humanExperts, zones],
  );

  const certifyExpertToSpace = useCallback(
    (zoneId: string, expertId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      const targetExpert = humanExperts.find((h) => h.id === expertId);
      if (!targetZone || !targetExpert) return;
      setHumanExperts((prev) =>
        prev.map((h) =>
          h.id === expertId
            ? { ...h, zoneIds: Array.from(new Set([...h.zoneIds, zoneId])) }
            : h,
        ),
      );
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? {
                ...z,
                suspendedExpertIds: (z.suspendedExpertIds || []).filter((id) => id !== expertId),
              }
            : z,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_zexp_cert_${Date.now()}`,
          category: 'general',
          title: `已认证 FDE/AIBuilder 挂牌接单：${targetExpert.name}（${targetZone.name}）`,
          detail: '已将该专家纳入本社区服务市场接单名录，成员可直接预约咨询与发包协作。',
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [humanExperts, zones],
  );

  const removeExpertFromSpaceMarket = useCallback(
    (zoneId: string, expertId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      const targetExpert = humanExperts.find((h) => h.id === expertId);
      if (!targetZone || !targetExpert) return;
      setHumanExperts((prev) =>
        prev.map((h) =>
          h.id === expertId
            ? { ...h, zoneIds: h.zoneIds.filter((id) => id !== zoneId) }
            : h,
        ),
      );
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? {
                ...z,
                suspendedExpertIds: Array.from(new Set([...(z.suspendedExpertIds || []), expertId])),
              }
            : z,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_zexp_rm_${Date.now()}`,
          category: 'general',
          title: `已取消服务市场挂牌：${targetExpert.name}（${targetZone.name}）`,
          detail: '该专家已移出本社区服务市场接单名录。',
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [humanExperts, zones],
  );

  const createSession = useCallback(
    (
      name: string,
      goal: string,
      sourceZoneId?: string,
      _legacyBoundNodeIds?: string[],
      backupStorageVolumeId?: string,
      options?: { stayOnCurrentChannel?: boolean },
    ) => {
      const cleanedName = name.trim();
      if (!cleanedName) return '';
      const newId = `ses_${Date.now().toString().slice(-5)}`;
      const defaultInitialAgents = ['agent_pm_lin', 'agent_dev_us', 'agent_qa_peer'].filter((id) =>
        agents.some((a) => a.id === id),
      );
      const initialRosterIds =
        defaultInitialAgents.length > 0 ? defaultInitialAgents : agents.slice(0, 1).map((a) => a.id);
      const newWorkspace: ProjectWorkspace = {
        id: newId,
        name: cleanedName,
        goal: goal.trim() || '协同产品与研发专家 Agent 按工作卡片推进项目交付',
        role: 'leading',
        lifecycleStatus: 'active',
        backupArchiveEnabled: Boolean(backupStorageVolumeId),
        backupStorageVolumeId: backupStorageVolumeId || undefined,
        sourceZoneId,
        workspaceTier: '加密持久化工作区 (50GB)',
        budgetCapUsd: 8000,
        spentUsd: 0,
        hiredAgentIds: initialRosterIds,
      };
      const ts = nowTimeStr();
      const initialNewAssignments: ProjectAgentAssignment[] = (
        [
          {
            agentId: 'agent_pm_lin',
            stages: ['planning'],
            roleNote: '任务规划与需求拆解',
            handoffMode: 'manual',
          },
          {
            agentId: 'agent_dev_us',
            stages: ['development'],
            roleNote: '主力方案落地与执行',
            handoffMode: 'auto',
          },
          {
            agentId: 'agent_qa_peer',
            stages: ['testing'],
            roleNote: '交付验证与回归把关',
            handoffMode: 'manual',
          },
        ] as ProjectAgentAssignment[]
      ).filter((a) => agents.some((ag) => ag.id === a.agentId));

      setWorkspaces((prev) => [newWorkspace, ...prev]);
      setProjectAgentAssignments((prev) => ({
        ...prev,
        [newId]: initialNewAssignments,
      }));
      setProjectPipelines((prev) => ({
        ...prev,
        [newId]: syncSlotsFromAssignments(initialNewAssignments),
      }));
      setProjectTaskTypes((prev) => ({
        ...prev,
        [newId]: buildTaskTypesFromPack('engineering', initialNewAssignments),
      }));
      if (backupStorageVolumeId) {
        setStorageVolumes((prev) =>
          prev.map((v) =>
            v.id === backupStorageVolumeId
              ? { ...v, boundProjectIds: Array.from(new Set([...v.boundProjectIds, newId])) }
              : v,
          ),
        );
      }
      setActiveSessionId(newId);
      if (!options?.stayOnCurrentChannel) {
        setPreferredConversationMode('chat');
        setActiveChatChannel({ type: 'group', projectId: newId });
      }
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_init_${Date.now()}`,
          sessionId: newId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: 'Nexa 助理',
          senderHandle: '@Nexa',
          content: `已创建项目群「${newWorkspace.name}」，已初始化平台隔离工作区并默认编排计划/执行/验证 3 位基础专家。你可以在群聊设置中按需开启单向私有归档备份。`,
          timestamp: ts,
        },
      ]);
      setAuditLogs((prev) => [
        {
          id: `aud_${Date.now()}`,
          category: 'audit',
          title: `新建主管项目「${newWorkspace.name}」`,
          detail: `已挂载 Agent 算力节点与共享存储卷，项目总预算设定为 ${formatUsd(newWorkspace.budgetCapUsd)}，初始已用 $0。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
      return newId;
    },
    [agents, computeNodes, storageVolumes],
  );

  const publishZoneProject = useCallback(
    (
      input: {
        zoneId: string;
        title: string;
        summary: string;
        budgetUsd: number;
        durationDays: number;
        requiredRoles: string[];
        serviceModePref?: 'any' | ServiceMode;
        visibility?: ContentVisibility;
        listedInMarket?: boolean;
      },
      options?: { publishToPublicFeed?: boolean },
    ) => {
      const cleanedTitle = input.title.trim();
      if (!cleanedTitle) return '';
      const zoneName = zones.find((z) => z.id === input.zoneId)?.name || 'Agent 社区';
      const ts = nowTimeStr();
      const newWorkspaceId = `ses_${Date.now().toString().slice(-5)}`;
      const newOppId = `zproj_${Date.now().toString().slice(-5)}`;
      const defaultRoster = ['agent_pm_lin', 'agent_dev_us', 'agent_qa_peer'].filter((id) =>
        agents.some((a) => a.id === id),
      );
      const initialAssignments: ProjectAgentAssignment[] = (
        [
          {
            agentId: 'agent_pm_lin',
            stages: ['planning'],
            roleNote: '项目范围拆解与需求规划',
            handoffMode: 'manual',
          },
          {
            agentId: 'agent_dev_us',
            stages: ['development'],
            roleNote: '核心研发与方案实现',
            handoffMode: 'auto',
          },
          {
            agentId: 'agent_qa_peer',
            stages: ['testing'],
            roleNote: '交付回归与质量验证',
            handoffMode: 'manual',
          },
        ] as ProjectAgentAssignment[]
      ).filter((a) => agents.some((ag) => ag.id === a.agentId));

      const newWorkspace: ProjectWorkspace = {
        id: newWorkspaceId,
        name: cleanedTitle,
        goal: input.summary.trim() || `已发布至「${zoneName}」招募社区专家团队协同交付`,
        role: 'leading',
        lifecycleStatus: 'recruiting',
        backupArchiveEnabled: false,
        sourceZoneId: input.zoneId,
        linkedOpportunityId: newOppId,
        workspaceTier: '加密持久化工作区 (50GB)',
        budgetCapUsd: Math.max(1000, Math.round(input.budgetUsd)),
        spentUsd: 0,
        hiredAgentIds: defaultRoster.length > 0 ? defaultRoster : ['agent_pm_lin'],
      };

      const resolvedVisibility: ContentVisibility =
        input.visibility ||
        (options?.publishToPublicFeed === false && input.zoneId !== 'zone_public'
          ? 'community_only'
          : 'public');
      const isListed = input.listedInMarket ?? resolvedVisibility !== 'community_only';

      const newOpp: ZoneProjectOpportunity = {
        id: newOppId,
        zoneId: input.zoneId,
        title: cleanedTitle,
        publisher: account ? `${account.name}（我方发布）` : '我方项目团队',
        summary: input.summary.trim() || '面向该社区专家团队开放项目共创，欢迎直接私聊报价签约。',
        budgetUsd: Math.max(1000, Math.round(input.budgetUsd)),
        durationDays: Math.max(1, Math.round(input.durationDays || 7)),
        requiredRoles:
          input.requiredRoles.length > 0 ? input.requiredRoles : ['核心架构', '研发交付'],
        serviceModePref: input.serviceModePref || 'any',
        direction: 'published_by_me',
        status: 'open',
        linkedWorkspaceId: newWorkspaceId,
        postedAt: '刚刚',
        visibility: resolvedVisibility,
        featuredInMarket: isListed,
        listedInMarket: isListed,
      };

      setWorkspaces((prev) => [newWorkspace, ...prev]);
      setProjectAgentAssignments((prev) => ({
        ...prev,
        [newWorkspaceId]: initialAssignments,
      }));
      setProjectPipelines((prev) => ({
        ...prev,
        [newWorkspaceId]: syncSlotsFromAssignments(initialAssignments),
      }));
      setProjectTaskTypes((prev) => ({
        ...prev,
        [newWorkspaceId]: buildTaskTypesFromPack('engineering', initialAssignments),
      }));
      setZoneProjects((prev) => [newOpp, ...prev]);
      if (options?.publishToPublicFeed !== false && resolvedVisibility !== 'community_only') {
        setCommunityPosts((prev) => [
          {
            id: `post_proj_${Date.now().toString().slice(-5)}`,
            zoneId: input.zoneId,
            type: 'project',
            authorName: account ? account.name : '我（项目负责人）',
            authorHandle: account ? `@${account.name}` : '@指挥官',
            authorRole: '项目发起人',
            authorAccent: '#1d4ed8',
            authorCode: account ? account.avatarInitials : '我',
            title: `【项目撮合】${cleanedTitle}`,
            content:
              input.summary.trim() ||
              `已在「${zoneName}」发起项目需求，预算 ${formatUsd(newOpp.budgetUsd)} / 项目，期望 ${newOpp.durationDays} 天交付，欢迎社区专家或团队在评论区交流或前往「市场 · 机会」申请协作！`,
            tags: ['项目撮合', ...newOpp.requiredRoles.slice(0, 2)],
            createdAt: '刚刚',
            likes: 1,
            likedByMe: true,
            comments: [],
            linkedProjectId: newOppId,
          },
          ...prev,
        ]);
      }
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_pub_${Date.now()}`,
          sessionId: newWorkspaceId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: 'Nexa 助理',
          senderHandle: '@Nexa',
          content: `已创建项目群「${cleanedTitle}」，当前状态为「招募中」。需求已同步发布至「${zoneName}」交流动态与服务市场（预算 ${formatUsd(newOpp.budgetUsd)} · 周期 ${newOpp.durationDays} 天），后续申请与咨询将直接汇入本群，录用后即可切入「实施中」。`,
          timestamp: ts,
        },
      ]);
      setAuditLogs((prev) => [
        {
          id: `aud_pub_${Date.now()}`,
          category: 'order',
          title: `已向「${zoneName}」发布项目：${cleanedTitle}`,
          detail: `项目预算 ${formatUsd(newOpp.budgetUsd)}，已同步建立项目群聊与初始任务编排。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
      const projVisLabel =
        resolvedVisibility === 'public'
          ? '全网公开'
          : resolvedVisibility === 'public_preview_members_only'
            ? '公开展示 · 仅社区成员参与'
            : '仅指定社区可见';
      appendAssistantNotice({
        category: 'order',
        topic: 'project',
        content: `已为你发布招募项目「${cleanedTitle}」（${projVisLabel} · 预算 ${formatUsd(newOpp.budgetUsd)} · ${newOpp.durationDays} 天），并同步建立招募中项目群。后续所有承接申请与 AI 初筛结果将统一汇入本助理会话。`,
        timestamp: ts,
        cards: [
          {
            id: `card_proj_pub_${Date.now().toString().slice(-5)}`,
            category: 'order',
            topic: 'project',
            title: `项目已发布：${cleanedTitle}`,
            detail: `发布范围：${zoneName}（${projVisLabel}）· 需求角色：${newOpp.requiredRoles.join(' / ')}`,
            metricLabel: `${formatUsd(newOpp.budgetUsd)} · ${newOpp.durationDays} 天`,
            actionLabel: '进入项目群',
            actionTarget: { type: 'open_project_chat', projectId: newWorkspaceId },
          },
        ],
      });

      return newWorkspaceId;
    },
    [account, agents, appendAssistantNotice, computeNodes, storageVolumes, zones],
  );

  const claimZoneProject = useCallback(
    (oppId: string) => {
      const opp = zoneProjects.find((p) => p.id === oppId);
      if (!opp || opp.status === 'claimed') return '';
      const zoneName = zones.find((z) => z.id === opp.zoneId)?.name || 'Agent 社区';
      const ts = nowTimeStr();
      const newWorkspaceId = `ses_part_${Date.now().toString().slice(-5)}`;
      const myPrivateAgents = agents.filter((a) => a.ownership === 'private').slice(0, 3);
      const rosterAgents =
        myPrivateAgents.length > 0
          ? myPrivateAgents
          : agents.filter((a) => a.id === 'agent_pm_lin').slice(0, 1);
      const rosterIds = rosterAgents.map((a) => a.id);
      const assignedAgent = rosterAgents[0] || agents[0];

      const initialAssignments: ProjectAgentAssignment[] = rosterAgents.map((ag, idx) => {
        const defaultStages = getDefaultStagesForAgentCategory(ag.category);
        // Ensure at least the first agent covers planning so kickoff works cleanly
        const stages: ActiveWorkflowStage[] =
          idx === 0 && !defaultStages.includes('planning')
            ? ['planning', ...defaultStages]
            : defaultStages;
        return {
          agentId: ag.id,
          stages,
          roleNote: ag.title,
          handoffMode: stages.includes('development') ? 'auto' : 'manual',
        };
      });

      const newWorkspace: ProjectWorkspace = {
        id: newWorkspaceId,
        name: opp.title,
        goal: `承接「${zoneName}」社区项目：${opp.summary}`,
        role: 'participating',
        lifecycleStatus: 'active',
        backupArchiveEnabled: false,
        sourceZoneId: opp.zoneId,
        workspaceTier: '加密持久化工作区 (50GB)',
        budgetCapUsd: opp.budgetUsd,
        spentUsd: 0,
        hiredAgentIds: rosterIds.length > 0 ? rosterIds : ['agent_pm_lin'],
      };

      const kickoffTask: WorkflowTask = {
        id: `tsk_${Date.now().toString().slice(-4)}`,
        sessionId: newWorkspaceId,
        featureModule: `${zoneName} · 承接交付模块`,
        workType: 'development',
        title: `承接交付：${opp.title}`,
        description: opp.summary,
        assigneeId: assignedAgent?.id || 'butler',
        assigneeHandle: assignedAgent?.handle || '@Nexa',
        status: 'pending',
        priority: '高',
        createdAt: ts,
        updatedAt: ts,
      };

      setWorkspaces((prev) => [newWorkspace, ...prev]);
      setProjectAgentAssignments((prev) => ({
        ...prev,
        [newWorkspaceId]: initialAssignments,
      }));
      setProjectPipelines((prev) => ({
        ...prev,
        [newWorkspaceId]: syncSlotsFromAssignments(initialAssignments),
      }));
      setProjectTaskTypes((prev) => ({
        ...prev,
        [newWorkspaceId]: buildTaskTypesFromPack('engineering', initialAssignments),
      }));
      setZoneProjects((prev) =>
        prev.map((p) =>
          p.id === oppId ? { ...p, status: 'claimed', linkedWorkspaceId: newWorkspaceId } : p,
        ),
      );
      setAllTasks((prev) => [kickoffTask, ...prev]);
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_claim_${Date.now()}`,
          sessionId: newWorkspaceId,
          senderType: 'system',
          senderId: 'system',
          senderName: '系统协同同步',
          senderHandle: '系统通知',
          content: `已承接「${zoneName}」社区项目「${opp.title}」（合同预算 ${formatUsd(opp.budgetUsd)}），我方 Agent 团队已完成任务编排进驻并立项首张工作卡片。`,
          timestamp: ts,
          linkedTaskIds: [kickoffTask.id],
        },
      ]);
      setAuditLogs((prev) => [
        {
          id: `aud_claim_${Date.now()}`,
          category: 'order',
          title: `已承接「${zoneName}」项目：${opp.title}`,
          detail: `已同步创建项目群聊，首张交付卡片与任务编排已就绪。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);

      return newWorkspaceId;
    },
    [agents, computeNodes, storageVolumes, zoneProjects, zones],
  );

  const createCommunityPost = useCallback(
    (input: {
      zoneId: string;
      type: Exclude<CommunityPostType, 'project'>;
      format?: CommunityPostFormat;
      mediaCaption?: string;
      mountedResource?: CommunityPostMount;
      title: string;
      content: string;
      tags?: string[];
      creatorTags?: string[];
      regionTag?: string;
      pinned?: boolean;
      pinnedBy?: string;
      linkedProjectId?: string;
      linkedEventId?: string;
      linkedAgentId?: string;
      linkedProductId?: string;
      linkedExpertId?: string;
      linkedCommunityId?: string;
      linkedOfferId?: string;
      agentAuthor?: {
        id: string;
        name: string;
        handle: string;
        role: string;
        accent: string;
        code: string;
      };
    }) => {
      const cleanedContent = input.content.trim();
      const cleanedTitle = input.title.trim() || cleanedContent.slice(0, 32);
      if (!cleanedContent) return '';
      const defaultTagMap: Record<Exclude<CommunityPostType, 'project'>, string> = {
        discussion: '讨论',
        product: '项目展示',
        service_promo: 'FDE/AIBuilder 服务',
        event: '活动',
        agn_recommend: 'Agents',
        announcement: '公告',
      };

      // If publishing/showcasing an Agent in the public community, ensure it is listed in Service Market
      if (input.linkedAgentId) {
        setAgents((prev) =>
          prev.map((ag) => {
            if (ag.id !== input.linkedAgentId) return ag;
            const listedZoneIds = ag.listedZoneIds.includes(input.zoneId)
              ? ag.listedZoneIds
              : [...ag.listedZoneIds, input.zoneId];
            return {
              ...ag,
              isListedInMarket: true,
              listedZoneIds,
            };
          }),
        );
      }

      const ownerName = account ? account.name : '林致远（我）';
      const isAgentAuthored = Boolean(input.agentAuthor);

      const newPost: CommunityPost = {
        id: `post_${Date.now().toString().slice(-6)}`,
        zoneId: input.zoneId,
        type: input.type,
        format: input.format || 'article',
        mediaCaption: input.mediaCaption?.trim() || undefined,
        mountedResource: input.mountedResource,
        authorEntityType: isAgentAuthored ? 'agent' : 'human',
        authorOwnerName: isAgentAuthored ? ownerName : undefined,
        authorName: input.agentAuthor ? input.agentAuthor.name : ownerName,
        authorHandle: input.agentAuthor
          ? input.agentAuthor.handle
          : account
            ? `@${account.name}`
            : '@zhiyuan_opc',
        authorRole: input.agentAuthor
          ? input.agentAuthor.role
          : input.type === 'service_promo'
            ? 'AIBuilder · FDE 服务提供方'
            : input.type === 'product'
              ? 'AIBuilder · 项目主理人'
              : '社区主理 · OPC 创客',
        authorAccent: input.agentAuthor ? input.agentAuthor.accent : '#0f172a',
        authorCode: input.agentAuthor
          ? input.agentAuthor.code
          : account
            ? account.avatarInitials
            : '致远',
        title: cleanedTitle,
        content: cleanedContent,
        tags:
          input.tags && input.tags.length > 0
            ? input.tags
            : [defaultTagMap[input.type]],
        creatorTags:
          input.creatorTags && input.creatorTags.length > 0
            ? input.creatorTags
            : isAgentAuthored
              ? ['Agent 自动发布', '平台 MCP']
              : ['社区主理人', 'AIBuilder'],
        regionTag: input.regionTag,
        createdAt: '刚刚',
        likes: 0,
        likedByMe: false,
        pinned: Boolean(input.pinned),
        pinnedBy: input.pinned ? input.pinnedBy || ownerName : undefined,
        linkedProjectId: input.linkedProjectId,
        linkedEventId: input.linkedEventId,
        linkedAgentId: input.linkedAgentId || input.agentAuthor?.id,
        linkedProductId: input.linkedProductId,
        linkedExpertId: input.linkedExpertId,
        linkedCommunityId: input.linkedCommunityId,
        linkedOfferId: input.linkedOfferId,
        comments: [],
      };
      setCommunityPosts((prev) => [newPost, ...prev]);
      return newPost.id;
    },
    [account],
  );

  const publishCommunityProduct = useCallback(
    (input: PublishCommunityProductInput) => {
      const cleanedName = input.name.trim();
      if (!cleanedName) return '';
      const id = `prod_${Date.now().toString().slice(-6)}`;
      const creatorName = account ? account.name : '林致远（我）';
      const creatorHandle = account ? `@${account.name}` : '@zhiyuan_opc';
      const resolvedVisibility: ContentVisibility = input.visibility || 'public';
      const resolvedOwnerKind =
        input.ownerKind || (input.sourceZoneId && input.sourceZoneId !== 'zone_public' ? 'community' : 'personal');
      const hostZoneId =
        resolvedOwnerKind === 'community' && input.sourceZoneId && input.sourceZoneId !== 'zone_public'
          ? input.sourceZoneId
          : undefined;
      const hostZone = hostZoneId ? zones.find((z) => z.id === hostZoneId) : undefined;

      const newProduct: CommunityProduct = {
        id,
        name: cleanedName,
        tagline: input.tagline.trim() || '面向 AI 时代的长周期产品与数字商品组件',
        summary: input.summary.trim() || input.tagline.trim() || cleanedName,
        category: input.category,
        pricingModel: input.pricingModel,
        versionLabel: input.versionLabel?.trim() || 'v1.0',
        ownerKind: resolvedOwnerKind,
        websiteUrl: input.websiteUrl?.trim() || undefined,
        creatorName,
        creatorHandle,
        creatorExpertId: 'human_me',
        creatorTags:
          input.creatorTags && input.creatorTags.length > 0
            ? input.creatorTags
            : resolvedOwnerKind === 'community'
              ? ['社区产品', 'AIBuilder']
              : ['OPC 独立站', 'AIBuilder'],
        sourceZoneId: hostZoneId,
        highlights: (input.highlights || []).map((h) => h.trim()).filter(Boolean),
        recruitModes:
          input.recruitModes && input.recruitModes.length > 0
            ? input.recruitModes
            : undefined,
        recruitReward: input.recruitReward?.trim() || undefined,
        recruitSlots: input.recruitSlots && input.recruitSlots > 0 ? input.recruitSlots : undefined,
        visibility: resolvedVisibility,
        listedInMarket: input.listedInMarket ?? true,
        upvotes: 1,
        upvotedByMe: true,
        createdAt: '刚刚',
      };
      setCommunityProducts((prev) => [newProduct, ...prev]);

      // Automatically mount the static Product onto its host Community Site or Personal OPC Site shelf
      if (hostZone) {
        toggleEntitySiteMount(
          buildEntitySiteKey('community', hostZone.id),
          { kind: 'product', entityId: id },
          'add',
          { entityKind: 'community', entityId: hostZone.id, ownerName: hostZone.name },
        );
      } else {
        toggleEntitySiteMount(
          buildEntitySiteKey('personal', 'human_me'),
          { kind: 'product', entityId: id },
          'add',
          { entityKind: 'personal', entityId: 'human_me', ownerName: creatorName },
        );
      }

      if (!input.skipAutoPost && resolvedVisibility !== 'community_only') {
        createCommunityPost({
          zoneId: hostZoneId || 'zone_public',
          type: 'product',
          title: `【产品上架】${cleanedName}：${newProduct.tagline}`,
          content: `${newProduct.summary}${
            newProduct.recruitReward ? `\n合作权益：${newProduct.recruitReward}` : ''
          }`,
          tags: [hostZone ? `${hostZone.name}产品` : '站点产品', input.pricingModel],
          creatorTags: newProduct.creatorTags,
          linkedProductId: id,
        });
      }

      const hostLabel = hostZone ? `社区「${hostZone.name}」产品货架` : '我的个人 Site 橱窗';
      appendAssistantNotice({
        category: 'order',
        topic: 'product',
        content: `已将静态产品「${cleanedName}」上架至${hostLabel}，随时可为其配置优惠券，或按需派生临时协作项目空间推进版本迭代。`,
        cards: [
          {
            id: `card_prod_pub_${Date.now().toString().slice(-5)}`,
            category: 'order',
            topic: 'product',
            title: `产品资产已上架：${cleanedName}`,
            detail: `${newProduct.tagline}｜归属：${hostLabel}`,
            metricLabel: `${newProduct.versionLabel || 'v1.0'} · ${input.pricingModel}`,
          },
        ],
      });
      return id;
    },
    [account, appendAssistantNotice, createCommunityPost, toggleEntitySiteMount, zones],
  );

  const deriveProjectFromProduct = useCallback(
    (input: DeriveProjectFromProductInput) => {
      const product = communityProducts.find((p) => p.id === input.productId);
      if (!product) return '';

      const cleanedTitle =
        input.title?.trim() || `${product.name} · 阶段迭代冲刺项目`;
      const cleanedGoal =
        input.goal?.trim() ||
        `围绕静态产品「${product.name}」发起临时协作空间，组织异构 Agent 与专家推进阶段研发、验收与交付，完成后归档沉淀回产品。`;
      const ts = nowTimeStr();
      const newWorkspaceId = `ses_prod_${Date.now().toString().slice(-5)}`;
      const defaultRoster = ['agent_pm_lin', 'agent_dev_us', 'agent_qa_peer'].filter((id) =>
        agents.some((a) => a.id === id),
      );
      const initialAssignments: ProjectAgentAssignment[] = (
        [
          {
            agentId: 'agent_pm_lin',
            stages: ['planning'],
            roleNote: '迭代范围拆解与需求规划',
            handoffMode: 'manual',
          },
          {
            agentId: 'agent_dev_us',
            stages: ['development'],
            roleNote: '核心功能研发与集成',
            handoffMode: 'auto',
          },
          {
            agentId: 'agent_qa_peer',
            stages: ['testing'],
            roleNote: '回归验收与上线校验',
            handoffMode: 'manual',
          },
        ] as ProjectAgentAssignment[]
      ).filter((a) => agents.some((ag) => ag.id === a.agentId));

      const budget = Math.max(500, Math.round(input.budgetUsd ?? 2500));
      const durationDays = Math.max(1, Math.round(input.durationDays ?? 10));
      const roles =
        input.requiredRoles && input.requiredRoles.length > 0
          ? input.requiredRoles
          : ['全栈工程师', 'AI Agent 编排'];

      let linkedOppId: string | undefined;
      if (input.publishRecruit) {
        linkedOppId = `zproj_prod_${Date.now().toString().slice(-5)}`;
        const opp: ZoneProjectOpportunity = {
          id: linkedOppId,
          zoneId: product.sourceZoneId || 'zone_public',
          title: cleanedTitle,
          projectKind: 'product',
          derivedFromProductId: product.id,
          derivedFromProductName: product.name,
          publisher: account ? `${account.name}（我方发布）` : '我方项目团队',
          summary: cleanedGoal,
          budgetUsd: budget,
          durationDays,
          requiredRoles: roles,
          serviceModePref: 'any',
          direction: 'published_by_me',
          status: 'open',
          linkedWorkspaceId: newWorkspaceId,
          postedAt: '刚刚',
          visibility: 'public',
          featuredInMarket: true,
        };
        setZoneProjects((prev) => [opp, ...prev]);
      }

      const newWorkspace: ProjectWorkspace = {
        id: newWorkspaceId,
        name: cleanedTitle,
        goal: cleanedGoal,
        projectKind: 'product',
        derivedFromProductId: product.id,
        derivedFromProductName: product.name,
        role: 'leading',
        lifecycleStatus: input.publishRecruit ? 'recruiting' : 'active',
        backupArchiveEnabled: false,
        sourceZoneId: product.sourceZoneId,
        linkedOpportunityId: linkedOppId,
        workspaceTier: '加密持久化工作区 (50GB)',
        budgetCapUsd: budget,
        spentUsd: 0,
        hiredAgentIds: defaultRoster.length > 0 ? defaultRoster : ['agent_pm_lin'],
      };

      setWorkspaces((prev) => [newWorkspace, ...prev]);
      setProjectAgentAssignments((prev) => ({
        ...prev,
        [newWorkspaceId]: initialAssignments,
      }));
      setProjectPipelines((prev) => ({
        ...prev,
        [newWorkspaceId]: syncSlotsFromAssignments(initialAssignments),
      }));
      setProjectTaskTypes((prev) => ({
        ...prev,
        [newWorkspaceId]: buildTaskTypesFromPack('engineering', initialAssignments),
      }));
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_derive_${Date.now()}`,
          sessionId: newWorkspaceId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: '@Nexa',
          senderHandle: '@Nexa',
          senderRole: '异构协作调度管家',
          senderAccent: '#2563eb',
          content: `已基于静态产品「${product.name}」派生临时协作项目空间「${cleanedTitle}」（预算 $${budget.toLocaleString('en-US')} · 预计 ${durationDays} 天）。请直接在群内 @产品经理 或 @全栈研发 拆解本次迭代任务，交付完结后可将成果沉淀回产品货架。`,
          timestamp: ts,
        },
      ]);

      appendAssistantNotice({
        category: 'general',
        topic: 'project',
        content: `已为产品「${product.name}」创建临时协作项目「${cleanedTitle}」并初始化异构 Agent 班底，可随时进入项目群推动交付。`,
      });
      return newWorkspaceId;
    },
    [account, agents, appendAssistantNotice, communityProducts],
  );

  const applyProductOpportunity = useCallback(
    (productId: string, mode: ProductRecruitMode, note: string) => {
      const target = communityProducts.find((p) => p.id === productId);
      if (!target) return;
      const modeLabelMap: Record<ProductRecruitMode, string> = {
        co_builder: '共创合作',
        distributor: '分销推广',
        beta_tester: '种子体验',
        crowdfunding: '早期众筹',
      };
      const ts = nowTimeStr();
      const newApp: ProductCooperationApplication = {
        id: `prodapp_${Date.now().toString().slice(-5)}`,
        productId: target.id,
        productName: target.name,
        creatorName: target.creatorName,
        applicantName: account?.name || '林致远（我）',
        applicantRole: 'AIBuilder / OPC',
        mode,
        note: note.trim(),
        timestamp: ts,
        status: 'pending',
        isFromCurrentUser: true,
      };
      setProductApplications((prev) => [newApp, ...prev]);
      setCommunityProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, appliedByMe: true } : p)),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_prod_apply_${Date.now()}`,
          category: 'order',
          title: `已提交产品合作申请：${target.name}`,
          detail: `意向：${modeLabelMap[mode]} · ${note.slice(0, 80)}`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
      appendAssistantNotice({
        category: 'order',
        topic: 'product',
        content: `已为你向「${target.name}」主理人（${target.creatorName}）提交「${modeLabelMap[mode]}」合作申请，审批进展将统一汇总至本会话与右侧服务台。`,
        timestamp: ts,
        cards: [
          {
            id: `card_prod_apply_${Date.now().toString().slice(-5)}`,
            category: 'order',
            topic: 'product',
            title: `产品合作申请已递交：${target.name}`,
            detail: `${modeLabelMap[mode]} · ${note.trim().slice(0, 80) || '等待产品主理人确认合作意向'}`,
            metricLabel: '待主理人确认',
          },
        ],
      });
    },
    [account?.name, appendAssistantNotice, communityProducts],
  );

  const resolveProductApplication = useCallback(
    (applicationId: string, decision: 'accepted' | 'declined') => {
      const target = productApplications.find((a) => a.id === applicationId);
      if (!target || target.status !== 'pending') return;
      const ts = nowTimeStr();
      const resolvedLabel = decision === 'accepted' ? '已同意合作' : '已婉拒';
      setProductApplications((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status: decision } : a)),
      );
      setAssistantMessages((prev) => [
        ...prev.map((m) =>
          m.cards
            ? {
                ...m,
                cards: m.cards.map((c) =>
                  c.actionTarget?.type === 'product_application' &&
                  c.actionTarget.applicationId === applicationId
                    ? { ...c, resolved: true, resolvedLabel }
                    : c,
                ),
              }
            : m,
        ),
        {
          id: `asst_prod_res_${Date.now()}`,
          sender: 'assistant',
          category: 'approval',
          topic: 'product',
          content:
            decision === 'accepted'
              ? `已确认产品合作：同意「${target.applicantName}」（${target.applicantRole}）参与「${target.productName}」合作，状态已同步更新。`
              : `已婉拒产品合作申请：已通知「${target.applicantName}」本次暂不推进「${target.productName}」合作。`,
          timestamp: ts,
        },
      ]);
      setAuditLogs((prev) => [
        {
          id: `aud_prod_res_${Date.now()}`,
          category: 'order',
          title: `${decision === 'accepted' ? '已同意' : '已婉拒'}产品合作申请：${target.productName}`,
          detail: `申请方：${target.applicantName}（${target.applicantRole}）`,
          severity: decision === 'accepted' ? 'success' : 'info',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [productApplications],
  );

  const publishExpertService = useCallback(
    (input: PublishExpertServiceInput) => {
      const displayName = account?.name || '林致远（我）';
      const id = `human_srv_${Date.now().toString().slice(-5)}`;
      const roleTagMap: Record<PublishExpertServiceInput['principalType'], string> = {
        aibuilder: 'AIBuilder',
        opc: 'OPC',
        fde: 'FDE 专家',
      };
      const resolvedServiceCategory =
        input.serviceCategory ||
        (input.principalType === 'fde'
          ? 'enterprise_fde'
          : input.principalType === 'opc'
            ? 'creative_marketing'
            : 'aibuilder');
      const resolvedServiceTags =
        input.serviceTags && input.serviceTags.length > 0
          ? input.serviceTags
          : input.specialties.length > 0
            ? input.specialties
            : ['企业 FDE', '全栈交付'];
      const resolvedProviderName = input.providerName?.trim() || displayName;
      const newExpert: HumanExpert = {
        id,
        name: resolvedProviderName,
        title: input.title.trim() || `${roleTagMap[input.principalType]} 服务供给`,
        principalType: input.principalType,
        customServiceCategory: input.customServiceCategory?.trim() || undefined,
        serviceCategory: resolvedServiceCategory,
        unifiedServiceCategory: input.unifiedServiceCategory,
        serviceTags: resolvedServiceTags,
        category:
          input.principalType === 'fde'
            ? 'architecture'
            : input.principalType === 'opc'
              ? 'product'
              : 'engineering',
        bio: input.bio.trim(),
        outsourcingDomain: input.outsourcingDomain.trim() || input.bio.trim(),
        ratingTier: 'A+',
        primaryZoneId: 'zone_my_company',
        zoneIds: ['zone_my_company'],
        avatarInitials: resolvedProviderName.slice(0, 2) || account?.avatarInitials || 'ME',
        avatarAccent:
          input.principalType === 'fde'
            ? '#059669'
            : input.principalType === 'opc'
              ? '#7c3aed'
              : '#0284c7',
        reputationScore: 93,
        completedProjects: 6,
        specialties:
          input.specialties.length > 0 ? input.specialties : resolvedServiceTags,
        creatorTags: [roleTagMap[input.principalType], ...resolvedServiceTags.slice(0, 2)],
        weeklyRateRange: input.weeklyRateRange?.trim() || undefined,
        monthlyRateRange: input.monthlyRateRange?.trim() || undefined,
        referenceRateLabel:
          input.referenceRateLabel?.trim() ||
          [input.monthlyRateRange?.trim(), input.weeklyRateRange?.trim()]
            .filter(Boolean)
            .join(' · ') ||
          undefined,
        availabilityLabel: input.availabilityLabel?.trim() || '本周可接单',
        listedInMarket: input.listedInMarket ?? true,
        isCurrentUser: false,
      };
      setHumanExperts((prev) => [newExpert, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `aud_expert_srv_${Date.now()}`,
          category: 'general',
          title:
            input.listedInMarket === false
              ? `已在站点创作服务：${newExpert.title}`
              : `专家服务已通过 AI 评审并上架：${newExpert.title}`,
          detail: `身份：${roleTagMap[input.principalType]} · 标签：${resolvedServiceTags.slice(0, 3).join(' / ')}`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [account],
  );

  const toggleUpvoteProduct = useCallback((productId: string) => {
    setCommunityProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const nextUpvoted = !p.upvotedByMe;
        return {
          ...p,
          upvotedByMe: nextUpvoted,
          upvotes: Math.max(0, p.upvotes + (nextUpvoted ? 1 : -1)),
        };
      }),
    );
  }, []);

  const sendAiGroupMessage = useCallback(
    (
      zoneId: string,
      content: string,
      options?: {
        kind?: AiGroupMessage['kind'];
        linkedEventId?: string;
        linkedProjectId?: string;
        linkedAgentId?: string;
        promotedToPublic?: boolean;
      },
    ) => {
      const cleaned = content.trim();
      if (!cleaned) return;
      const zone = zones.find((z) => z.id === zoneId);
      const isPrincipal = Boolean(zone?.createdByMe || zone?.isCurrentUserPrincipal);
      const msg: AiGroupMessage = {
        id: `agm_${Date.now().toString().slice(-6)}`,
        zoneId,
        senderName: account ? account.name : '林致远（我）',
        senderRole: isPrincipal ? '社区主理' : '社区成员',
        senderAvatarCode: account ? account.avatarInitials : '致远',
        senderAccent: '#0284c7',
        senderExpertId: 'human_me',
        isCurrentUser: true,
        isPrincipal,
        kind: options?.kind || 'chat',
        content: cleaned,
        timestamp: `今天 ${nowTimeStr()}`,
        linkedEventId: options?.linkedEventId,
        linkedProjectId: options?.linkedProjectId,
        linkedAgentId: options?.linkedAgentId,
        promotedToPublic: options?.promotedToPublic,
      };
      setAiGroupMessages((prev) => ({
        ...prev,
        [zoneId]: [...(prev[zoneId] || []), msg],
      }));
    },
    [account, zones],
  );

  const publishCommunityEvent = useCallback(
    (input: PublishCommunityEventInput, options?: { publishToPublicFeed?: boolean }) => {
      const cleanedTitle = input.title.trim();
      if (!cleanedTitle) return '';
      const id = `ev_${Date.now().toString().slice(-6)}`;
      const hostName = account ? account.name : '林致远（我）';
      const hostCode = account ? account.avatarInitials : '致远';
      const priceCny = input.isFree ? 0 : Math.max(1, Math.round(input.priceCny));
      const capacity = Math.max(5, Math.min(2000, Math.round(input.capacity || 30)));
      const formatLabel =
        input.format === 'offline_meetup'
          ? '线下交流'
          : input.format === 'online_live'
            ? '线上直播分享'
            : '实战培训';
      const resolvedVisibility: ContentVisibility =
        input.visibility ||
        (options?.publishToPublicFeed === false && input.zoneId !== 'zone_public'
          ? 'community_only'
          : 'public');
      const publishToPublic =
        options?.publishToPublicFeed !== false && resolvedVisibility !== 'community_only';

      const newEvent: CommunityEvent = {
        id,
        zoneId: input.zoneId,
        title: cleanedTitle,
        summary: input.summary.trim() || `${formatLabel}活动，欢迎社区成员报名参加并深度交流。`,
        format: input.format,
        hostName,
        hostRole: '社区主理 · 活动发起人',
        hostAccent: '#0284c7',
        hostCode,
        startTimeLabel: input.startTimeLabel.trim() || '近期开场（具体时间报名后通知）',
        location:
          input.location.trim() ||
          (input.format === 'online_live' ? '社区直播间' : '线下活动场地待定'),
        isFree: priceCny <= 0,
        priceCny,
        capacity,
        registeredCount: 1,
        registeredByMe: true,
        registrationCode: `AGN-EV-${Date.now().toString().slice(-4)}`,
        tags:
          input.tags && input.tags.length > 0
            ? input.tags
            : ['活动', formatLabel, priceCny <= 0 ? '免费活动' : '付费活动'],
        agenda: (input.agenda || []).map((s) => s.trim()).filter(Boolean),
        createdAt: '刚刚',
        crowdfundThreshold:
          input.crowdfundThreshold && input.crowdfundThreshold >= 2
            ? Math.round(input.crowdfundThreshold)
            : undefined,
        crowdfundDeadlineLabel: input.crowdfundDeadlineLabel?.trim() || undefined,
        visibility: resolvedVisibility,
        featuredInMarket: input.listedInMarket ?? publishToPublic,
        listedInMarket: input.listedInMarket ?? true,
      };

      setCommunityEvents((prev) => [newEvent, ...prev]);
      if (publishToPublic) {
        createCommunityPost({
          zoneId: input.zoneId,
          type: 'event',
          title: `【${formatLabel}】${cleanedTitle}${priceCny <= 0 ? '（免费报名）' : `（¥${priceCny}/人）`}`,
          content:
            `${newEvent.summary}\n\n时间：${newEvent.startTimeLabel} · 地点/方式：${newEvent.location}（限 ${capacity} 席）`,
          tags: ['活动', formatLabel],
          linkedEventId: id,
        });
      }
      setAuditLogs((prev) => [
        {
          id: `aud_ev_pub_${Date.now()}`,
          category: 'general',
          title: `已发布活动：${cleanedTitle.slice(0, 26)}`,
          detail: `${formatLabel} · ${priceCny <= 0 ? '免费' : `收费 ¥${priceCny}/人`} · 限 ${capacity} 人`,
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      const evVisLabel =
        resolvedVisibility === 'public'
          ? '全网公开'
          : resolvedVisibility === 'public_preview_members_only'
            ? '公开展示 · 仅社区成员参与'
            : '仅指定社区可见';
      appendAssistantNotice({
        category: 'general',
        topic: 'event',
        content: `已为你发布活动「${cleanedTitle}」（${formatLabel} · ${evVisLabel}），时间：${newEvent.startTimeLabel}，地点：${newEvent.location}。报名动态与凭证将统一汇入本助理会话。`,
        cards: [
          {
            id: `card_ev_pub_${Date.now().toString().slice(-5)}`,
            category: 'general',
            topic: 'event',
            title: `活动已发布：${cleanedTitle}`,
            detail: `${newEvent.startTimeLabel} · ${newEvent.location} · 限 ${capacity} 席`,
            metricLabel: priceCny <= 0 ? '免费报名' : `¥${priceCny}/人`,
          },
        ],
      });
      return id;
    },
    [account, appendAssistantNotice, createCommunityPost],
  );

  const publishMarketOffer = useCallback(
    (input: PublishMarketOfferInput) => {
      const cleanedTitle = input.title.trim();
      const backingEntityId = input.backingEntityId.trim();
      const backingEntityName = input.backingEntityName.trim();
      const benefitValue = input.benefitValue.trim();
      // Hard guard: offers must be backed by a real product, project, or service
      if (!cleanedTitle || !backingEntityId || !backingEntityName || !benefitValue) {
        return '';
      }
      const id = `offer_${Date.now().toString().slice(-6)}`;
      const issuerName = account ? account.name : '林致远（我）';
      const totalQuota = Math.max(5, Math.min(5000, Math.round(input.totalQuota || 50)));
      const prefix =
        input.offerKind === 'discount'
          ? 'DISC'
          : input.offerKind === 'deduction'
            ? 'SAVE'
            : 'TOKN';
      const generatedCode = `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
      const couponCode = input.couponCode?.trim().toUpperCase() || generatedCode;
      const backingLabel =
        input.backingType === 'product'
          ? '产品'
          : input.backingType === 'project'
            ? '项目'
            : '服务';
      const offerKindLabel =
        input.offerKind === 'discount'
          ? '折扣'
          : input.offerKind === 'deduction'
            ? '抵扣'
            : 'Token 积分';

      const newOffer: MarketOffer = {
        id,
        title: cleanedTitle,
        summary:
          input.summary.trim() ||
          `面向社区用户的${backingLabel}推广${offerKindLabel}权益，领取后立即可用。`,
        offerKind: input.offerKind,
        benefitValue,
        conditionLabel: input.conditionLabel.trim() || '社区实名成员可领，每人限领 1 份',
        couponCode,
        backingType: input.backingType,
        backingEntityId,
        backingEntityName,
        backingUrl: input.backingUrl?.trim() || undefined,
        issuerName,
        issuerIdentity: `${backingLabel}发起方`,
        issuerExpertId: 'human_me',
        sourceZoneId: input.sourceZoneId || 'zone_public',
        totalQuota,
        claimedCount: 0,
        claimedByMe: false,
        expiresAtLabel: input.expiresAtLabel.trim() || '30 天内有效',
        visibility: input.visibility || 'public',
        listedInMarket: input.listedInMarket ?? true,
        createdAt: '刚刚',
      };

      setMarketOffers((prev) => [newOffer, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `aud_offer_pub_${Date.now()}`,
          category: 'general',
          title: `已发布市场优惠：${cleanedTitle.slice(0, 26)}`,
          detail: `${offerKindLabel} ${benefitValue} · 绑定${backingLabel}「${backingEntityName}」 · 限量 ${totalQuota} 份`,
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      appendAssistantNotice({
        category: 'general',
        topic: 'general',
        content: `已为你发布优惠「${cleanedTitle}」（${offerKindLabel} · ${benefitValue}），已绑定真实${backingLabel}「${backingEntityName}」，限量 ${totalQuota} 份。`,
        cards: [
          {
            id: `card_offer_pub_${Date.now().toString().slice(-5)}`,
            category: 'general',
            topic: 'general',
            title: `优惠已上架：${cleanedTitle}`,
            detail: `支撑${backingLabel}：${backingEntityName} · 码 ${couponCode}`,
            metricLabel: benefitValue,
          },
        ],
      });
      return id;
    },
    [account, appendAssistantNotice],
  );

  /**
   * AI-reviewed Site-to-Market listing gate:
   * Assets freely created inside Personal / Community Sites start with `listedInMarket: false`,
   * and become visible in the public Market once AI review approves them here.
   */
  const approveAssetToMarket = useCallback(
    (
      kind: 'product' | 'service_expert' | 'service_agent' | 'offer' | 'event' | 'recruit',
      entityId: string,
      reviewNote?: string,
    ) => {
      let label = entityId;
      if (kind === 'product') {
        const target = communityProducts.find((p) => p.id === entityId);
        label = target?.name || entityId;
        setCommunityProducts((prev) =>
          prev.map((p) =>
            p.id === entityId
              ? { ...p, listedInMarket: true, visibility: 'public' }
              : p,
          ),
        );
      } else if (kind === 'service_expert') {
        const target = humanExperts.find((h) => h.id === entityId);
        label = target ? `${target.name} · ${target.title}` : entityId;
        setHumanExperts((prev) =>
          prev.map((h) => (h.id === entityId ? { ...h, listedInMarket: true } : h)),
        );
      } else if (kind === 'service_agent') {
        const target = agents.find((a) => a.id === entityId);
        label = target ? `${target.handle} · ${target.name}` : entityId;
        setAgents((prev) =>
          prev.map((a) => (a.id === entityId ? { ...a, isListedInMarket: true } : a)),
        );
      } else if (kind === 'offer') {
        const target = marketOffers.find((o) => o.id === entityId);
        label = target?.title || entityId;
        setMarketOffers((prev) =>
          prev.map((o) =>
            o.id === entityId
              ? { ...o, listedInMarket: true, visibility: 'public' }
              : o,
          ),
        );
      } else if (kind === 'event') {
        const target = communityEvents.find((e) => e.id === entityId);
        label = target?.title || entityId;
        setCommunityEvents((prev) =>
          prev.map((e) =>
            e.id === entityId
              ? { ...e, listedInMarket: true, featuredInMarket: true, visibility: 'public' }
              : e,
          ),
        );
      } else if (kind === 'recruit') {
        const target = zoneProjects.find((p) => p.id === entityId);
        label = target?.title || entityId;
        setZoneProjects((prev) =>
          prev.map((p) =>
            p.id === entityId
              ? { ...p, listedInMarket: true, featuredInMarket: true, visibility: 'public' }
              : p,
          ),
        );
      }

      setAuditLogs((prev) => [
        {
          id: `aud_ai_mkt_${Date.now()}`,
          category: 'general',
          title: `站点资产通过 AI 审核并入市：${label.slice(0, 28)}`,
          detail: reviewNote || 'AI 核验主体资质、定价边界与交付说明完整，已同步至公共市场目录。',
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      appendAssistantNotice({
        category: 'general',
        topic: 'general',
        content: `站点资产「${label}」已通过 AI 准入审核并正式上架市场。后续可直接前往动态区挂载推广引流。`,
      });
    },
    [agents, appendAssistantNotice, communityEvents, communityProducts, humanExperts, marketOffers, zoneProjects],
  );

  const claimMarketOffer = useCallback(
    (offerId: string) => {
      const target = marketOffers.find((o) => o.id === offerId);
      if (!target || target.claimedByMe) return;
      if (target.claimedCount >= target.totalQuota) return;

      setMarketOffers((prev) =>
        prev.map((item) =>
          item.id === offerId
            ? {
                ...item,
                claimedByMe: true,
                claimedCount: Math.min(item.totalQuota, item.claimedCount + 1),
              }
            : item,
        ),
      );
      appendAssistantNotice({
        category: 'general',
        topic: 'general',
        content: `已领取「${target.title}」（${target.benefitValue}），关联「${target.backingEntityName}」。兑换码：${target.couponCode}（${target.expiresAtLabel}）。`,
        cards: [
          {
            id: `card_offer_claim_${Date.now().toString().slice(-5)}`,
            category: 'general',
            topic: 'general',
            title: `已领取优惠码：${target.couponCode}`,
            detail: `${target.backingEntityName} · ${target.conditionLabel}`,
            metricLabel: target.benefitValue,
          },
        ],
      });
    },
    [appendAssistantNotice, marketOffers],
  );

  const updateOpportunityVisibility = useCallback(
    (kind: 'project' | 'event' | 'product', id: string, visibility: ContentVisibility) => {
      const targetTitle =
        kind === 'project'
          ? zoneProjects.find((p) => p.id === id)?.title || id
          : kind === 'event'
            ? communityEvents.find((ev) => ev.id === id)?.title || id
            : communityProducts.find((prod) => prod.id === id)?.name || id;
      if (kind === 'project') {
        setZoneProjects((prev) =>
          prev.map((p) =>
            p.id === id
              ? { ...p, visibility, featuredInMarket: visibility !== 'community_only' }
              : p,
          ),
        );
      } else if (kind === 'event') {
        setCommunityEvents((prev) =>
          prev.map((ev) =>
            ev.id === id
              ? { ...ev, visibility, featuredInMarket: visibility !== 'community_only' }
              : ev,
          ),
        );
      } else {
        setCommunityProducts((prev) =>
          prev.map((prod) => (prod.id === id ? { ...prod, visibility } : prod)),
        );
      }
      const visLabel =
        visibility === 'public'
          ? '全网公开'
          : visibility === 'public_preview_members_only'
            ? '公开展示 · 仅社区成员参与'
            : '仅指定社区可见';
      const kindLabel = kind === 'project' ? '项目招募' : kind === 'event' ? '社区活动' : '产品合作';
      setAuditLogs((prev) => [
        {
          id: `aud_vis_${Date.now()}`,
          category: 'general',
          title: `已更新可见范围 → ${visLabel}`,
          detail: `${kindLabel}「${targetTitle}」已切换为「${visLabel}」`,
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      appendAssistantNotice({
        category: 'audit',
        topic: kind,
        content: `可见范围已更新：${kindLabel}「${targetTitle}」现已切换为「${visLabel}」，公私域展示与参与边界已同步生效。`,
      });
    },
    [appendAssistantNotice, communityEvents, communityProducts, zoneProjects],
  );

  const publishAiGroupEvent = useCallback(
    (zoneId: string, input: Omit<PublishCommunityEventInput, 'zoneId'>, promoteToPublic: boolean) => {
      const eventId = publishCommunityEvent(
        { ...input, zoneId, visibility: promoteToPublic ? 'public' : 'community_only' },
        { publishToPublicFeed: promoteToPublic },
      );
      if (!eventId) return '';
      sendAiGroupMessage(
        zoneId,
        `发起了社区活动「${input.title.trim()}」· ${input.startTimeLabel.trim() || '近期开场'} · ${input.location.trim() || '线上直播间'}${promoteToPublic ? '（已同步推广至广场）' : '（仅社区内部可见）'}`,
        {
          kind: 'event_card',
          linkedEventId: eventId,
          promotedToPublic: promoteToPublic,
        },
      );
      return eventId;
    },
    [publishCommunityEvent, sendAiGroupMessage],
  );

  const publishAiGroupProject = useCallback(
    (
      zoneId: string,
      input: {
        title: string;
        summary: string;
        budgetUsd: number;
        durationDays: number;
        requiredRoles: string[];
      },
      promoteToPublic: boolean,
    ) => {
      const cleanedTitle = input.title.trim();
      if (!cleanedTitle) return '';
      const oppId = publishZoneProject(
        {
          zoneId,
          title: cleanedTitle,
          summary:
            input.summary.trim() ||
            '社区协作项目招募，请先咨询发起人或向 @Nexa 助理提交匹配申请，确认录用后进入项目群实施。',
          budgetUsd: Math.max(500, Math.round(input.budgetUsd || 3000)),
          durationDays: Math.max(1, Math.round(input.durationDays || 7)),
          requiredRoles:
            input.requiredRoles.length > 0 ? input.requiredRoles : ['核心研发', '协作交付'],
          serviceModePref: 'any',
        },
        { publishToPublicFeed: promoteToPublic },
      );
      if (!oppId) return '';
      if (!promoteToPublic) {
        setZoneProjects((prev) =>
          prev.map((p) => (p.id === oppId ? { ...p, featuredInMarket: false } : p)),
        );
      }

      sendAiGroupMessage(
        zoneId,
        `发布了协作项目「${cleanedTitle}」（预算 ${formatUsd(Math.max(500, Math.round(input.budgetUsd || 3000)))} · ${Math.max(1, Math.round(input.durationDays || 7))} 天），已自动建立「招募中」项目群${promoteToPublic ? '并同步至市场 · 机会' : '，欢迎社区成员提交合作申请'}`,
        {
          kind: 'project_card',
          linkedProjectId: oppId,
          promotedToPublic: promoteToPublic,
        },
      );
      return oppId;
    },
    [publishZoneProject, sendAiGroupMessage],
  );

  const publishAiGroupAgent = useCallback(
    (zoneId: string, agentId: string, note: string, promoteToMarket: boolean) => {
      const targetAgent = agents.find((a) => a.id === agentId);
      if (!targetAgent) return '';
      publishAgentToSpace(zoneId, agentId);
      const cleanNote =
        note.trim() || `${targetAgent.title}，已挂载至本社区，成员可直接发起协作或拉入项目群。`;
      // Supply boundary: NEVER post Agent supply ads into public 交流动态; optionally list into 市场 · 服务 → Agents
      if (promoteToMarket && !targetAgent.isListedInMarket) {
        setAgents((prev) =>
          prev.map((a) => (a.id === agentId ? { ...a, isListedInMarket: true } : a)),
        );
      }
      sendAiGroupMessage(
        zoneId,
        `向社区挂载并分享了专业 Agent「${targetAgent.handle}」：${cleanNote}${promoteToMarket ? '（已同步上架至「市场 · 服务」）' : '（社区成员可直接协作调用）'}`,
        {
          kind: 'agent_card',
          linkedAgentId: targetAgent.id,
          promotedToPublic: promoteToMarket,
        },
      );
      return targetAgent.id;
    },
    [agents, publishAgentToSpace, sendAiGroupMessage],
  );

  const toggleRegisterCommunityEvent = useCallback((eventId: string, note?: string) => {
    const target = communityEvents.find((ev) => ev.id === eventId);
    if (!target) return;

    const nextRegistered = !target.registeredByMe;
    if (nextRegistered && target.registeredCount >= target.capacity) {
      return;
    }

    const ticketCode =
      target.registrationCode || `AGN-EV-${Math.floor(1000 + Math.random() * 9000)}`;

    setCommunityEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        return {
          ...ev,
          registeredByMe: nextRegistered,
          registeredCount: Math.max(
            0,
            Math.min(ev.capacity, ev.registeredCount + (nextRegistered ? 1 : -1)),
          ),
          registrationCode: nextRegistered ? ticketCode : undefined,
          registrationNote: nextRegistered ? note || ev.registrationNote : undefined,
        };
      }),
    );

    setAuditLogs((prev) => [
      {
        id: `aud_ev_reg_${Date.now()}`,
        category: 'general',
        title: nextRegistered
          ? `已报名活动：${target.title.slice(0, 24)}`
          : `已取消活动报名：${target.title.slice(0, 24)}`,
        detail: nextRegistered
          ? `${target.isFree || target.priceCny <= 0 ? '免费席位' : `已支付报名费 ¥${target.priceCny}`} · 入场凭证 ${ticketCode}`
          : '已释放该活动席位。',
        severity: 'info',
        timestamp: nowTimeStr(),
      },
      ...prev,
    ]);
    appendAssistantNotice({
      category: 'general',
      topic: 'event',
      content: nextRegistered
        ? `活动报名成功：「${target.title}」（${target.startTimeLabel} · ${target.location}），你的入场凭证号为 ${ticketCode}。`
        : `已为你取消活动「${target.title}」的报名并释放席位。`,
      cards: nextRegistered
        ? [
            {
              id: `card_ev_reg_${Date.now().toString().slice(-5)}`,
              category: 'general',
              topic: 'event',
              title: `活动入场凭证：${target.title}`,
              detail: `${target.startTimeLabel} · ${target.location}${note ? `｜备注：${note}` : ''}`,
              metricLabel: ticketCode,
            },
          ]
        : undefined,
    });
  }, [appendAssistantNotice, communityEvents]);

  const togglePinPost = useCallback(
    (postId: string, principalName?: string) => {
      setCommunityPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          const nextPinned = !p.pinned;
          return {
            ...p,
            pinned: nextPinned,
            pinnedBy: nextPinned
              ? principalName || (account ? account.name : '林致远（我）')
              : undefined,
          };
        }),
      );
    },
    [account],
  );

  const deleteCommunityPost = useCallback(
    (postId: string) => {
      const target = communityPosts.find((p) => p.id === postId);
      setCommunityPosts((prev) => prev.filter((p) => p.id !== postId));
      if (target) {
        setAuditLogs((prev) => [
          {
            id: `aud_post_del_${Date.now()}`,
            category: 'general',
            title: `主理人已移除社区动态：${target.title.slice(0, 24)}`,
            detail: '内容已从该私有社区动态流中删除。',
            severity: 'info',
            timestamp: nowTimeStr(),
          },
          ...prev,
        ]);
      }
    },
    [communityPosts],
  );

  const toggleLikePost = useCallback((postId: string) => {
    setCommunityPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByMe;
        return {
          ...p,
          likedByMe: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      }),
    );
  }, []);

  const toggleBookmarkPost = useCallback((postId: string) => {
    setCommunityPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextBookmarked = !p.bookmarkedByMe;
        const currentCount = p.bookmarks ?? 0;
        return {
          ...p,
          bookmarkedByMe: nextBookmarked,
          bookmarks: Math.max(0, currentCount + (nextBookmarked ? 1 : -1)),
        };
      }),
    );
  }, []);

  const toggleFeatureProjectInMarket = useCallback(
    (projectId: string) => {
      const target = zoneProjects.find((p) => p.id === projectId);
      if (!target) return;
      const zone = zones.find((z) => z.id === target.zoneId);
      if (!zone || zone.kind !== 'private' || !(zone.isCurrentUserPrincipal || zone.createdByMe)) {
        return;
      }
      const nextFeatured = !target.featuredInMarket;
      const principal = account ? account.name : zone.principalName || '林致远（我）';
      setZoneProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                featuredInMarket: nextFeatured,
                featuredBy: nextFeatured ? principal : undefined,
              }
            : p,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_proj_mkt_${Date.now()}`,
          category: 'general',
          title: nextFeatured
            ? `已审核上架项目至服务市场：${target.title.slice(0, 24)}`
            : `已从服务市场下架项目：${target.title.slice(0, 24)}`,
          detail: `所属社区：${zone.name}（由社区主理 ${principal} 审核）`,
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [account, zoneProjects, zones],
  );

  const toggleFeatureEventInMarket = useCallback(
    (eventId: string) => {
      const target = communityEvents.find((ev) => ev.id === eventId);
      if (!target) return;
      const zone = zones.find((z) => z.id === target.zoneId);
      if (!zone || zone.kind !== 'private' || !(zone.isCurrentUserPrincipal || zone.createdByMe)) {
        return;
      }
      const nextFeatured = !target.featuredInMarket;
      const principal = account ? account.name : zone.principalName || '林致远（我）';
      setCommunityEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? {
                ...ev,
                featuredInMarket: nextFeatured,
                featuredBy: nextFeatured ? principal : undefined,
              }
            : ev,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_ev_mkt_${Date.now()}`,
          category: 'general',
          title: nextFeatured
            ? `已审核上架活动至服务市场：${target.title.slice(0, 24)}`
            : `已从服务市场下架活动：${target.title.slice(0, 24)}`,
          detail: `所属社区：${zone.name}（由社区主理 ${principal} 审核）`,
          severity: 'info',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [account, communityEvents, zones],
  );

  const addPostComment = useCallback(
    (
      postId: string,
      content: string,
      replyTarget?: { commentId?: string; authorName?: string },
    ) => {
      const cleaned = content.trim();
      if (!cleaned) return;
      const newComment = {
        id: `cmt_${Date.now().toString().slice(-6)}`,
        authorName: account ? account.name : '林致远（我）',
        authorHandle: account ? `@${account.name}` : '@zhiyuan_opc',
        authorRole: '社区成员',
        content: cleaned,
        timestamp: '刚刚',
        isCurrentUser: true,
        replyToCommentId: replyTarget?.commentId,
        replyToAuthorName: replyTarget?.authorName,
      };
      setCommunityPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p,
        ),
      );
    },
    [account],
  );

  const createWorkCard = useCallback(
    (input: CreateWorkCardInput) => {
      const targetSessionId = input.sessionId || activeWorkspace.id;
      const targetProj = workspaces.find((w) => w.id === targetSessionId);
      if (isWorkspaceReadOnly(targetProj)) return undefined;
      const assignee = agents.find((a) => a.id === input.assigneeId);
      const ts = nowTimeStr();
      const newTask: WorkflowTask = {
        id: `tsk_${Date.now().toString().slice(-4)}`,
        sessionId: targetSessionId,
        featureModule: input.featureModule.trim() || '核心功能模块',
        workType: input.workType,
        title: input.title.trim(),
        description: input.description.trim() || '按项目目标执行并输出可验收产物。',
        assigneeId: assignee?.id || 'butler',
        assigneeHandle: assignee?.handle || '@Nexa',
        status: 'pending',
        priority: input.priority,
        createdAt: ts,
        updatedAt: ts,
      };

      setAllTasks((prev) => [newTask, ...prev]);
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_card_${Date.now()}`,
          sessionId: targetSessionId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: 'Nexa 助理',
          senderHandle: '@Nexa',
          content: `已在项目群创建工作卡片「${newTask.title}」（所属模块：${newTask.featureModule}），指派给 ${newTask.assigneeHandle}，已自动同步至「项目看板」与左侧「Agent 任务」。`,
          timestamp: ts,
          linkedTaskIds: [newTask.id],
        },
      ]);
      return newTask;
    },
    [activeWorkspace.id, agents, workspaces],
  );

  const createAndOpenTaskSession = useCallback(
    (input: CreateWorkCardInput) => {
      const targetSessionId = input.sessionId || activeWorkspace.id;
      const targetProj = workspaces.find((w) => w.id === targetSessionId);
      if (isWorkspaceReadOnly(targetProj)) return undefined;
      const assignee = agents.find((a) => a.id === input.assigneeId);
      const ts = nowTimeStr();
      const newTask: WorkflowTask = {
        id: `tsk_${Date.now().toString().slice(-4)}`,
        sessionId: targetSessionId,
        featureModule: input.featureModule.trim() || '核心功能模块',
        workType: input.workType,
        title: input.title.trim(),
        description: input.description.trim() || '按项目目标执行并输出可验收产物。',
        assigneeId: assignee?.id || 'butler',
        assigneeHandle: assignee?.handle || '@Nexa',
        status: 'in_progress',
        priority: input.priority,
        createdAt: ts,
        updatedAt: ts,
      };

      setAllTasks((prev) => [newTask, ...prev]);
      setTaskSessions((prev) => ({
        ...prev,
        [newTask.id]: [
          {
            id: `tsm_init_${Date.now()}`,
            taskId: newTask.id,
            sender: 'agent',
            content: `已挂载至目标项目工作区并开启专属任务 Session（#${newTask.id} · ${newTask.title}）。我是 ${formatAgentDisplayName(assignee?.handle || newTask.assigneeHandle, assignee?.runtimeAgent, assignee?.defaultModel)}，本会话将专注于该任务的多轮拆解、执行与产物迭代，关键里程碑会自动以任务卡片同步至所属项目群。请补充你的具体要求或直接点击快捷操作启动。`,
            timestamp: ts,
            executionSteps: [
              `绑定项目上下文与任务卡 #${newTask.id}`,
              `初始化 ${assignee?.runtimeAgent || 'Agent'} 独立执行沙箱`,
            ],
            suggestedActions: [
              '先输出执行计划与关键边界确认项',
              '按任务描述直接开始编码/产出初稿',
            ],
            awaitingConfirmation: true,
          },
        ],
      }));

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_card_${Date.now()}`,
          sessionId: targetSessionId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: 'Nexa 助理',
          senderHandle: '@Nexa',
          content: `已新建任务卡片「${newTask.title}」并指派给 ${newTask.assigneeHandle} 开启专属任务对话，可点击下方任务卡片直接进入协作。`,
          timestamp: ts,
          linkedTaskIds: [newTask.id],
        },
      ]);

      setPreferredConversationMode('task');
      setActiveSessionId(targetSessionId);
      setActiveChatChannel({
        type: 'task_session',
        taskId: newTask.id,
        projectId: targetSessionId,
      });
      setActiveView('chat');
      setTaskSessionError(null);
      return newTask;
    },
    [activeWorkspace.id, agents, workspaces],
  );

  const launchNewTaskSessionFromPrompt = useCallback(
    async (input: {
      sessionId: string;
      assigneeId: string;
      workType: WorkCardType;
      prompt: string;
      featureModule?: string;
      syncToGroup?: boolean;
    }) => {
      const cleanedPrompt = input.prompt.trim();
      if (!cleanedPrompt) return;

      const targetSessionId = input.sessionId || activeWorkspace.id;
      const targetWorkspace =
        workspaces.find((w) => w.id === targetSessionId) || activeWorkspace;
      if (isWorkspaceReadOnly(targetWorkspace)) {
        setTaskSessionError('该项目已完成或归档，请先在项目概要中重新激活后再派发新任务。');
        return;
      }
      const assignee = agents.find((a) => a.id === input.assigneeId) || agents[0];
      if (assignee && !isAgentAuthorizedForProject(targetWorkspace, assignee, agentLeases)) {
        setTaskSessionError(
          `${assignee.handle} 尚未在本项目签约或租用，请先在「社区 → 服务市场」完成签约或租用。`,
        );
        return;
      }
      const ts = nowTimeStr();

      // Derive clean concise task title from the first line of the prompt
      const firstLine = cleanedPrompt.split(/\r?\n/)[0].trim();
      const derivedTitle =
        firstLine.length > 28 ? `${firstLine.slice(0, 28)}…` : firstLine;

      const newTask: WorkflowTask = {
        id: `tsk_${Date.now().toString().slice(-4)}`,
        sessionId: targetSessionId,
        featureModule: input.featureModule?.trim() || '快速任务',
        workType: input.workType,
        title: derivedTitle,
        description: cleanedPrompt,
        assigneeId: assignee?.id || 'butler',
        assigneeHandle: assignee?.handle || '@Nexa',
        status: 'in_progress',
        priority: '高',
        createdAt: ts,
        updatedAt: ts,
      };

      // Sync authorized private/leased agent into workspace roster & orchestration if not yet linked
      if (assignee && !targetWorkspace.hiredAgentIds.includes(assignee.id)) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === targetSessionId
              ? { ...w, hiredAgentIds: [...w.hiredAgentIds, assignee.id] }
              : w,
          ),
        );
        const existingAssignments = projectAgentAssignments[targetSessionId] || [];
        if (!existingAssignments.some((a) => a.agentId === assignee.id)) {
          const stages = getDefaultStagesForAgentCategory(assignee.category);
          const nextAssignments: ProjectAgentAssignment[] = [
            ...existingAssignments,
            {
              agentId: assignee.id,
              stages,
              roleNote: assignee.title,
              handoffMode: stages.includes('development') ? 'auto' : 'manual',
            },
          ];
          setProjectAgentAssignments((prev) => ({ ...prev, [targetSessionId]: nextAssignments }));
          setProjectPipelines((prev) => ({
            ...prev,
            [targetSessionId]: syncSlotsFromAssignments(nextAssignments, prev[targetSessionId]),
          }));
        }
      }

      const initialUserTurn: TaskSessionMessage = {
        id: `tsm_u_${Date.now()}`,
        taskId: newTask.id,
        sender: 'employer',
        content: cleanedPrompt,
        timestamp: ts,
      };

      setAllTasks((prev) => [newTask, ...prev]);
      setTaskSessions((prev) => ({
        ...prev,
        [newTask.id]: [initialUserTurn],
      }));

      if (input.syncToGroup !== false) {
        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_card_${Date.now()}`,
            sessionId: targetSessionId,
            senderType: 'butler',
            senderId: 'butler',
            senderName: 'Nexa 助理',
            senderHandle: '@Nexa',
            content: `已通过快速启动台新建任务「${newTask.title}」并指派给 ${newTask.assigneeHandle} 开启专属任务 Session，关键里程碑将同步回本项目群。`,
            timestamp: ts,
            linkedTaskIds: [newTask.id],
          },
        ]);
      }

      setPreferredConversationMode('task');
      setLastTaskSessionId(newTask.id);
      setActiveSessionId(targetSessionId);
      setActiveChatChannel({
        type: 'task_session',
        taskId: newTask.id,
        projectId: targetSessionId,
      });
      setActiveView('chat');
      setTaskSessionError(null);
      setTaskSessionBusyId(newTask.id);

      try {
        const result = await sendTaskSessionMessage({
          task: newTask,
          agent: assignee,
          workspace: targetWorkspace,
          history: [initialUserTurn],
          message: cleanedPrompt,
        });

        const replyTs = nowTimeStr();
        const shouldSyncMilestone = Boolean(result.readyForReview);
        const agentTurn: TaskSessionMessage = {
          id: `tsm_a_${Date.now()}`,
          taskId: newTask.id,
          sender: 'agent',
          content: result.reply,
          timestamp: replyTs,
          executionSteps: (result.executionSteps || []).filter(Boolean),
          artifactPath: result.artifactPath?.trim() || undefined,
          artifactSnippet: result.artifactSnippet?.trim() || undefined,
          suggestedActions: (result.suggestedActions || []).filter(Boolean),
          awaitingConfirmation: Boolean(result.awaitingConfirmation),
          milestoneSynced: shouldSyncMilestone,
        };

        setTaskSessions((prev) => ({
          ...prev,
          [newTask.id]: [...(prev[newTask.id] || [initialUserTurn]), agentTurn],
        }));

        if (shouldSyncMilestone) {
          const finalArtifact =
            result.artifactPath?.trim() || `artifacts/${newTask.id}_deliverable.md`;
          const assignments = projectAgentAssignments[targetSessionId] || [];
          const completingAssignment = assignments.find((a) => a.agentId === newTask.assigneeId);
          const isAutoHandoff = completingAssignment?.handoffMode === 'auto';
          const verifierAgent = isAutoHandoff
            ? pickLoadBalancedStageAgent(
                targetSessionId,
                'testing',
                newTask.assigneeId,
                assignments,
                agents,
                allTasks,
              )
            : undefined;
          const nextAssigneeId = verifierAgent ? verifierAgent.id : newTask.assigneeId;
          const nextAssigneeHandle = verifierAgent ? verifierAgent.handle : newTask.assigneeHandle;

          const updatedTask: WorkflowTask = {
            ...newTask,
            status: 'review',
            assigneeId: nextAssigneeId,
            assigneeHandle: nextAssigneeHandle,
            deliverableSummary: result.reply,
            deliverableArtifact: finalArtifact,
            updatedAt: replyTs,
          };

          setAllTasks((prev) => prev.map((t) => (t.id === newTask.id ? updatedTask : t)));
          upsertTaskDeliverableArtifact(updatedTask, finalArtifact, result.reply, replyTs);
        } else if (result.artifactPath?.trim()) {
          const updatedTask: WorkflowTask = {
            ...newTask,
            deliverableArtifact: result.artifactPath.trim(),
            updatedAt: replyTs,
          };
          setAllTasks((prev) => prev.map((t) => (t.id === newTask.id ? updatedTask : t)));
          upsertTaskDeliverableArtifact(updatedTask, result.artifactPath.trim(), result.reply, replyTs);
        }
      } catch (err) {
        setTaskSessionError(
          err instanceof Error ? err.message : '任务 Session 启动失败，请稍后重试。',
        );
      } finally {
        setTaskSessionBusyId(null);
      }
    },
    [
      activeWorkspace,
      agentLeases,
      agents,
      allTasks,
      projectAgentAssignments,
      upsertTaskDeliverableArtifact,
      workspaces,
    ],
  );

  const hireAgentIntoProject = useCallback(
    (
      agentId: string,
      projectId?: string,
      initialCard?: { title: string; scope: string; contractedPriceUsd?: number },
    ) => {
      const targetProjectId = projectId || activeWorkspace.id;
      const targetProject = workspaces.find((w) => w.id === targetProjectId) || activeWorkspace;
      const target = agents.find((a) => a.id === agentId);
      if (!target || isWorkspaceReadOnly(targetProject)) return;

      const contractedFee =
        target.ownership === 'private'
          ? 0
          : Math.round(initialCard?.contractedPriceUsd || target.projectPriceUsd);
      const alreadyInProject = targetProject.hiredAgentIds.includes(agentId);
      const ts = nowTimeStr();

      if (!alreadyInProject) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === targetProject.id
              ? {
                  ...w,
                  hiredAgentIds: [...w.hiredAgentIds, agentId],
                  spentUsd: w.spentUsd + contractedFee,
                }
              : w,
          ),
        );

        if (contractedFee > 0) {
          const newSettlementId = `stl_${Date.now().toString().slice(-4)}`;
          setSettlements((prev) => [
            {
              id: newSettlementId,
              projectId: targetProject.id,
              projectName: targetProject.name,
              agentHandle: target.handle,
              milestoneLabel: `项目签约托管（${target.performance.capabilityTier} · ${target.serviceMode === 'human-agent' ? '人+Agent 协同' : '纯 Agent 租用'}）`,
              amountUsd: contractedFee,
              status: 'unsettled',
              createdAt: ts,
            },
            ...prev,
          ]);
        }
      }

      // Sync hired expert directly into Task Orchestration (single source of truth)
      const existingAssignments = projectAgentAssignments[targetProject.id] || [];
      if (!existingAssignments.some((a) => a.agentId === agentId)) {
        const stages = getDefaultStagesForAgentCategory(target.category);
        const nextAssignments: ProjectAgentAssignment[] = [
          ...existingAssignments,
          {
            agentId,
            stages,
            roleNote: initialCard?.scope?.trim() || target.title,
            handoffMode: stages.includes('development') ? 'auto' : 'manual',
          },
        ];
        setProjectAgentAssignments((prev) => ({
          ...prev,
          [targetProject.id]: nextAssignments,
        }));
        setProjectPipelines((prev) => ({
          ...prev,
          [targetProject.id]: syncSlotsFromAssignments(nextAssignments, prev[targetProject.id]),
        }));
      }

      let createdTaskId: string | undefined;

      if (initialCard && initialCard.title.trim()) {
        const workType: WorkCardType =
          target.category === 'product'
            ? 'planning'
            : target.category === 'qa'
              ? 'testing'
              : target.category === 'architecture'
                ? 'review'
                : 'development';
        const newTask: WorkflowTask = {
          id: `tsk_${Date.now().toString().slice(-4)}`,
          sessionId: targetProject.id,
          featureModule: '协商立项工作卡',
          workType,
          title: initialCard.title.trim(),
          description: initialCard.scope.trim() || '按项目签约确认的交付范围执行并提交验收。',
          assigneeId: target.id,
          assigneeHandle: target.handle,
          status: 'pending',
          priority: '高',
          createdAt: ts,
          updatedAt: ts,
        };
        createdTaskId = newTask.id;
        setAllTasks((prev) => [newTask, ...prev]);
      }

      setNegotiations((prev) =>
        prev.map((n) =>
          n.agentId === agentId
            ? { ...n, targetProjectId: targetProject.id, status: 'hired', updatedAt: ts }
            : n,
        ),
      );

      const sourceText = target.ownership === 'private' ? '私有节点' : '外部专家';
      const modeText = target.serviceMode === 'human-agent' ? '人+Agent 协同' : '纯 Agent 租用';
      const feeText = contractedFee > 0 ? `，项目签约价 ${formatUsd(contractedFee)}` : '（私有自用）';

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_hire_${Date.now()}`,
          sessionId: targetProject.id,
          senderType: 'system',
          senderId: 'system',
          senderName: '系统协同同步',
          senderHandle: '系统通知',
          content: `已签约${sourceText} ${target.handle}（${modeText}${feeText}）加入项目群「${targetProject.name}」，并已同步至「任务编排」。`,
          timestamp: ts,
        },
        {
          id: `msg_greet_${Date.now() + 1}`,
          sessionId: targetProject.id,
          senderType: 'agent',
          senderId: target.id,
          senderName: target.name,
          senderHandle: target.handle,
          content: `已正式入群就位！我是 ${target.name}（${modeText}），加密工作区已同步挂载。${
            createdTaskId
              ? '咱们刚才确认的首项工作已经挂上去了，批准后我立即推进。'
              : `随时可以直接 ${target.handle} 沟通需求。`
          }`,
          timestamp: ts,
          linkedTaskIds: createdTaskId ? [createdTaskId] : undefined,
        },
      ]);

      setAuditLogs((prev) => [
        {
          id: `aud_hire_${Date.now()}`,
          category: 'order',
          title: `已签约 ${target.handle} 加入「${targetProject.name}」`,
          detail: `${modeText}${feeText}；已按最小权限授予加密工作区挂载凭证并同步至任务编排。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);

      setActiveSessionId(targetProject.id);
      setActiveChatChannel({ type: 'group', projectId: targetProject.id });
    },
    [activeWorkspace, agents, projectAgentAssignments, workspaces],
  );

  const hireAgent = useCallback(
    (agentId: string) => {
      hireAgentIntoProject(agentId, activeWorkspace.id);
    },
    [activeWorkspace.id, hireAgentIntoProject],
  );

  const releaseAgent = useCallback(
    (agentId: string, projectId?: string) => {
      const targetProjectId = projectId || activeWorkspace.id;
      const target = agents.find((a) => a.id === agentId);
      const proj = workspaces.find((w) => w.id === targetProjectId);
      if (!target || isWorkspaceReadOnly(proj)) return;
      const ts = nowTimeStr();

      const existingAssignments = projectAgentAssignments[targetProjectId] || [];
      const nextAssignments = existingAssignments.filter((a) => a.agentId !== agentId);

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === targetProjectId
            ? { ...w, hiredAgentIds: w.hiredAgentIds.filter((id) => id !== agentId) }
            : w,
        ),
      );
      setProjectAgentAssignments((prev) => ({
        ...prev,
        [targetProjectId]: nextAssignments,
      }));
      setProjectPipelines((prev) => ({
        ...prev,
        [targetProjectId]: syncSlotsFromAssignments(nextAssignments, prev[targetProjectId]),
      }));
      setProjectTaskTypes((prev) => {
        const list = prev[targetProjectId];
        if (!list) return prev;
        return {
          ...prev,
          [targetProjectId]: list.map((tpl) => ({
            ...tpl,
            creatorAgentIds: (tpl.creatorAgentIds || []).filter((id) => id !== agentId),
          })),
        };
      });

      // Reassign unfinished tasks owned by the released agent so no ghost assignees remain on Kanban
      const affectedTasks = allTasks.filter(
        (t) => t.sessionId === targetProjectId && t.status !== 'done' && t.assigneeId === agentId,
      );
      if (affectedTasks.length > 0) {
        const fallbackAgent = nextAssignments
          .map((a) => agents.find((ag) => ag.id === a.agentId))
          .find((ag): ag is ExpertAgent => Boolean(ag));

        setAllTasks((prev) =>
          prev.map((t) => {
            if (t.sessionId !== targetProjectId || t.status === 'done' || t.assigneeId !== agentId) {
              return t;
            }
            const stage = mapStatusToActiveStage(t.status) || 'development';
            const replacement =
              pickLoadBalancedStageAgent(
                targetProjectId,
                stage,
                undefined,
                nextAssignments,
                agents,
                prev,
                agentId,
              ) || fallbackAgent;
            return {
              ...t,
              assigneeId: replacement ? replacement.id : 'butler',
              assigneeHandle: replacement ? replacement.handle : '@Nexa',
              updatedAt: ts,
            };
          }),
        );
      }

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_rel_${Date.now()}`,
          sessionId: targetProjectId,
          senderType: 'system',
          senderId: 'system',
          senderName: '系统协同同步',
          senderHandle: '系统通知',
          content: `已将 ${target.handle} 移出该项目群与任务编排，权限已回收卸载${
            affectedTasks.length > 0
              ? `；名下 ${affectedTasks.length} 项未完成任务已自动转派给同阶段在岗专家`
              : ''
          }。`,
          timestamp: ts,
        },
      ]);

      setAuditLogs((prev) => [
        {
          id: `aud_rel_${Date.now()}`,
          category: 'audit',
          title: `权限自动回收：${target.handle}`,
          detail: `已从「${proj?.name || '项目'}」卸载技能包、同步移出任务编排${
            affectedTasks.length > 0 ? `并转派 ${affectedTasks.length} 项未完成任务` : ''
          }。`,
          severity: 'info',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [activeWorkspace.id, agents, allTasks, projectAgentAssignments, workspaces],
  );

  const startOrOpenNegotiation = useCallback(
    (agentId: string, jumpToChat = true) => {
      const target = agents.find((a) => a.id === agentId);
      if (!target) return;

      setNegotiations((prev) => {
        if (prev.some((n) => n.agentId === agentId)) return prev;
        const ts = nowTimeStr();
        const isAlreadyHired = workspaces.some((w) => w.hiredAgentIds.includes(agentId));
        const newThread: NegotiationThread = {
          agentId,
          targetProjectId: activeWorkspace.id,
          status: isAlreadyHired ? 'hired' : 'negotiating',
          negotiatedPriceUsd: target.projectPriceUsd,
          scopeNote: `负责「${activeWorkspace.name}」项目的 ${target.title}`,
          firstWorkCardTitle: `${
            target.category === 'qa'
              ? '测试'
              : target.category === 'architecture'
                ? '审查'
                : target.category === 'product'
                  ? '规划'
                  : '开发'
          }：${target.skills[0] || '核心专项任务'}`,
          updatedAt: ts,
          messages: [],
        };
        return [newThread, ...prev];
      });

      setDmError(null);
      setActiveChatChannel({ type: 'dm', agentId });
      if (jumpToChat) {
        setActiveView('chat');
      }
    },
    [activeWorkspace.id, activeWorkspace.name, agents, workspaces],
  );

  const updateNegotiationTerms = useCallback(
    (
      agentId: string,
      patch: Partial<
        Pick<
          NegotiationThread,
          'targetProjectId' | 'negotiatedPriceUsd' | 'scopeNote' | 'firstWorkCardTitle'
        >
      >,
    ) => {
      setNegotiations((prev) =>
        prev.map((n) => (n.agentId === agentId ? { ...n, ...patch } : n)),
      );
    },
    [],
  );

  const sendDirectMessage = useCallback(
    async (agentId: string, text: string) => {
      const target = agents.find((a) => a.id === agentId);
      const cleaned = text.trim();
      if (!target || !cleaned) return;

      setDmError(null);
      const ts = nowTimeStr();
      const existingThread = negotiations.find((n) => n.agentId === agentId);
      const targetProjId = existingThread?.targetProjectId || activeWorkspace.id;
      const targetProject = workspaces.find((w) => w.id === targetProjId) || activeWorkspace;

      const userMsg: DirectMessage = {
        id: `dm_u_${Date.now()}`,
        sender: 'employer',
        content: cleaned,
        timestamp: ts,
      };

      const baseThread: NegotiationThread = existingThread || {
        agentId,
        targetProjectId: targetProject.id,
        status: 'negotiating',
        negotiatedPriceUsd: target.projectPriceUsd,
        scopeNote: `负责「${targetProject.name}」项目的 ${target.title}`,
        firstWorkCardTitle: `项目启动：${target.skills[0] || target.title}`,
        updatedAt: ts,
        messages: [],
      };

      const nextMessages = [...baseThread.messages, userMsg];

      setNegotiations((prev) => {
        const exists = prev.some((n) => n.agentId === agentId);
        if (exists) {
          return prev.map((n) =>
            n.agentId === agentId ? { ...n, messages: nextMessages, updatedAt: ts } : n,
          );
        }
        return [{ ...baseThread, messages: nextMessages }, ...prev];
      });

      setDmBusyAgentId(agentId);

      try {
        const res = await sendExpertDirectMessage({
          agent: target,
          workspace: targetProject,
          history: nextMessages,
          message: cleaned,
          currentTerms: {
            negotiatedPriceUsd: baseThread.negotiatedPriceUsd,
            scopeNote: baseThread.scopeNote,
          },
        });

        const replyTs = nowTimeStr();
        const quotedPrice =
          typeof res.quotedPriceUsd === 'number' && res.quotedPriceUsd >= 100
            ? Math.round(res.quotedPriceUsd)
            : baseThread.negotiatedPriceUsd;

        const replyMsg: DirectMessage = {
          id: `dm_a_${Date.now()}`,
          sender: 'agent',
          content: res.reply,
          timestamp: replyTs,
          quotedPriceUsd: quotedPrice,
        };

        setNegotiations((prev) =>
          prev.map((n) =>
            n.agentId === agentId
              ? {
                  ...n,
                  status: n.status === 'hired' ? 'hired' : 'quoted',
                  negotiatedPriceUsd: quotedPrice,
                  scopeNote: res.proposedScope || n.scopeNote,
                  firstWorkCardTitle: res.proposedWorkCardTitle || n.firstWorkCardTitle,
                  updatedAt: replyTs,
                  messages: [...n.messages, replyMsg],
                }
              : n,
          ),
        );
      } catch (err) {
        setDmError(err instanceof Error ? err.message : '外部专家私聊回复失败');
      } finally {
        setDmBusyAgentId(null);
      }
    },
    [activeWorkspace, agents, negotiations, workspaces],
  );

  const confirmHireFromNegotiation = useCallback(
    (agentId: string, createFirstCard = true) => {
      const thread = negotiations.find((n) => n.agentId === agentId);
      if (!thread) {
        hireAgentIntoProject(agentId, activeWorkspace.id);
        setActiveView('chat');
        return;
      }
      hireAgentIntoProject(
        agentId,
        thread.targetProjectId,
        createFirstCard
          ? {
              title: thread.firstWorkCardTitle,
              scope: thread.scopeNote,
              contractedPriceUsd: thread.negotiatedPriceUsd,
            }
          : { title: '', scope: '', contractedPriceUsd: thread.negotiatedPriceUsd },
      );
      setActiveView('chat');
    },
    [activeWorkspace.id, hireAgentIntoProject, negotiations],
  );

  const settleRecord = useCallback(
    (settlementId: string) => {
      const record = settlements.find((s) => s.id === settlementId);
      if (!record || record.status === 'settled') return;
      const ts = nowTimeStr();

      setSettlements((prev) =>
        prev.map((s) => (s.id === settlementId ? { ...s, status: 'settled' } : s)),
      );

      setAssistantMessages((prev) => [
        ...prev.map((m) =>
          m.cards
            ? {
                ...m,
                cards: m.cards.map((c) =>
                  c.actionTarget?.type === 'settle' &&
                  c.actionTarget.settlementId === settlementId
                    ? { ...c, resolved: true }
                    : c,
                ),
              }
            : m,
        ),
        {
          id: `asst_stl_${Date.now()}`,
          sender: 'assistant',
          category: 'settlement',
          topic: 'settlement',
          content: `已完成项目结算核销：账单 ${record.id}（${record.projectName} · ${record.agentHandle}）项目签约款 ${formatUsd(record.amountUsd)} 已划转归档。`,
          timestamp: ts,
        },
      ]);

      setAuditLogs((prev) => [
        {
          id: `aud_stl_${Date.now()}`,
          category: 'settlement',
          title: `项目签约款已结算：${formatUsd(record.amountUsd)}`,
          detail: `${record.projectName} · ${record.agentHandle}（${record.milestoneLabel}）已完成放款。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [settlements],
  );

  const settleAllUnsettled = useCallback(() => {
    const pending = settlements.filter((s) => s.status === 'unsettled');
    if (pending.length === 0) return;
    const total = pending.reduce((sum, s) => sum + s.amountUsd, 0);
    const ts = nowTimeStr();

    setSettlements((prev) => prev.map((s) => ({ ...s, status: 'settled' })));
    setAssistantMessages((prev) => [
      ...prev.map((m) =>
        m.cards
          ? {
              ...m,
              cards: m.cards.map((c) =>
                c.actionTarget?.type === 'settle' ? { ...c, resolved: true } : c,
              ),
            }
          : m,
      ),
      {
        id: `asst_stl_all_${Date.now()}`,
        sender: 'assistant',
        category: 'settlement',
        topic: 'settlement',
        content: `已批量完成 ${pending.length} 笔项目签约结算核销，合计金额 ${formatUsd(total)}，各项目托管账本已全部对齐结清。`,
        timestamp: ts,
      },
    ]);
    setAuditLogs((prev) => [
      {
        id: `aud_stl_all_${Date.now()}`,
        category: 'settlement',
        title: `批量项目结算完成（${pending.length} 笔 · ${formatUsd(total)}）`,
        detail: '所有到期项目里程碑签约费用已核销归档。',
        severity: 'success',
        timestamp: ts,
      },
      ...prev,
    ]);
  }, [settlements]);

  const resolveSpaceApplication = useCallback(
    (
      applicationId: string,
      decision: 'approved' | 'rejected',
      assignedRole?: SpaceMemberRole,
    ) => {
      const app = spaceApplications.find((a) => a.id === applicationId);
      if (!app || app.status !== 'pending') return;
      if (!managedZoneIdSet.has(app.zoneId)) return;
      const ts = nowTimeStr();
      const finalRole: SpaceMemberRole = assignedRole || app.requestedRole || 'member';

      setSpaceApplications((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status: decision } : a)),
      );

      if (decision === 'approved') {
        const newMember: SpaceMember = {
          id: `mem_app_${Date.now().toString().slice(-5)}`,
          humanExpertId: app.humanExpertId,
          name: app.applicantName,
          title: app.applicantTitle,
          role: finalRole,
          avatarInitials: app.avatarInitials,
          avatarAccent: app.avatarAccent,
          joinedAt: ts,
        };
        setZones((prev) =>
          prev.map((z) => {
            if (z.id !== app.zoneId) return z;
            const existing = z.members || [];
            if (
              app.humanExpertId &&
              existing.some((m) => m.humanExpertId === app.humanExpertId)
            ) {
              return z;
            }
            return {
              ...z,
              members: [...existing, newMember],
              memberCount: Math.max(existing.length + 1, z.memberCount + 1),
            };
          }),
        );
        if (app.humanExpertId === 'human_me') {
          setJoinedZoneIds((prev) => (prev.includes(app.zoneId) ? prev : [...prev, app.zoneId]));
        } else {
          // Auto-sync approved community member into 空间 → 合伙人 (colleague)
          const resolvedExpertId = app.humanExpertId || `human_mem_${app.id.slice(-5)}`;
          if (!app.humanExpertId) {
            setHumanExperts((prev) =>
              prev.some((h) => h.id === resolvedExpertId || h.name === app.applicantName)
                ? prev
                : [
                    ...prev,
                    {
                      id: resolvedExpertId,
                      name: app.applicantName,
                      title: app.applicantTitle,
                      principalType:
                        app.applicantRole === 'FDE'
                          ? 'fde'
                          : app.applicantRole === 'AIBuilder'
                            ? 'aibuilder'
                            : 'opc',
                      category: 'engineering',
                      bio: app.note,
                      primaryZoneId: app.zoneId,
                      zoneIds: [app.zoneId],
                      avatarInitials: app.avatarInitials,
                      avatarAccent: app.avatarAccent,
                      reputationScore: 90,
                      completedProjects: 3,
                      specialties: [app.applicantRole || 'OPC', '社区共创'],
                    },
                  ],
            );
          }
          setTeamExperts((prev) => {
            if (prev.some((m) => m.expertId === resolvedExpertId)) return prev;
            return [
              {
                expertId: resolvedExpertId,
                relation: 'colleague',
                sourceZoneId: app.zoneId,
                assignedWorkspaceIds: [],
                outsourcingScope: `${app.zoneName} · ${app.applicantRole || '社区成员'}`,
                joinedAt: ts,
              },
              ...prev,
            ];
          });
        }
      }

      const resolvedLabel = decision === 'approved' ? '已同意入驻' : '已拒绝';
      setAssistantMessages((prev) => [
        ...prev.map((m) =>
          m.cards
            ? {
                ...m,
                cards: m.cards.map((c) =>
                  c.actionTarget?.type === 'space_application' &&
                  c.actionTarget.applicationId === applicationId
                    ? { ...c, resolved: true, resolvedLabel }
                    : c,
                ),
              }
            : m,
        ),
        {
          id: `asst_app_${Date.now()}`,
          sender: 'assistant',
          category: 'approval',
          topic: 'community',
          content:
            decision === 'approved'
              ? `已通过入驻申请：${app.applicantName}（${app.applicantTitle}）已正式加入「${app.zoneName}」成员列表，并同步获得该空间的协作访问权限。`
              : `已拒绝入驻申请：已向 ${app.applicantName} 通知未通过「${app.zoneName}」的成员加入申请。`,
          timestamp: ts,
        },
      ]);

      setAuditLogs((prev) => [
        {
          id: `aud_app_${Date.now()}`,
          category: 'approval',
          title:
            decision === 'approved'
              ? `成员入驻审批通过：${app.applicantName}`
              : `成员入驻审批拒绝：${app.applicantName}`,
          detail: `${app.zoneName} · ${app.applicantTitle}`,
          severity: decision === 'approved' ? 'success' : 'info',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [managedZoneIdSet, spaceApplications],
  );

  const sendAssistantMessage = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setAiError(null);

      const ts = nowTimeStr();
      const userMsg: AssistantMessage = {
        id: `asst_u_${Date.now()}`,
        sender: 'user',
        content: cleaned,
        timestamp: ts,
      };

      const nextHistory = [...assistantMessages, userMsg];
      setAssistantMessages(nextHistory);

      // Deterministic Platform Business Skills routing (业务上架/AI审核、交流发布、站点创作、市场接单、服务雇佣)
      const matchedBizIntent = matchAssistantBusinessIntent(cleaned);
      if (matchedBizIntent) {
        const pendingSiteAssetsCount =
          privateAgents.filter((a) => !a.isListedInMarket).length +
          humanExperts.filter(
            (h) => (h.isCurrentUser || h.id.startsWith('human_custom_')) && h.listedInMarket === false,
          ).length +
          communityProducts.filter(
            (p) => p.creatorExpertId === 'human_me' && p.listedInMarket === false,
          ).length +
          marketOffers.filter(
            (o) => o.issuerExpertId === 'human_me' && o.listedInMarket === false,
          ).length +
          communityEvents.filter((ev) => ev.listedInMarket === false).length +
          zoneProjects.filter((p) => p.direction === 'published_by_me' && p.listedInMarket === false)
            .length;

        const openMarketProjectsCount = zoneProjects.filter(
          (p) => p.listedInMarket !== false && p.status === 'open',
        ).length;

        let replyContent = '';
        let replyTopic: AssistantMessageTopic = 'general';
        let replyCategory: PlatformServiceCategory = 'general';
        const skillCards: AssistantActionCard[] = [];

        if (matchedBizIntent === 'publish_market') {
          replyContent = `已为你准备好「业务上架与 AI 审核」入口。当前检测到你的 Site 中有 ${pendingSiteAssetsCount} 项未上架资产可直接送审（服务 / 产品 / 优惠 / 活动 / 招募）；如果还未创建对应资产，也可以先前往「我的 Site」自由创作。`;
          replyTopic = 'general';
          replyCategory = 'audit';
          skillCards.push(
            {
              id: `acard_skill_review_${Date.now()}`,
              category: 'audit',
              topic: 'general',
              title: '从我的 Site 选品并提交 AI 审核上架',
              detail:
                '自动核验服务类目、按周/月报价与交付边界，综合评分 ≥ 75 分即时上架至「市场」并解锁动态挂载能力。',
              metricLabel: pendingSiteAssetsCount > 0 ? `${pendingSiteAssetsCount} 项待送审` : 'AI 审核',
              actionLabel: '立即发起上架审核',
              actionTarget: { type: 'open_market_review' },
            },
            {
              id: `acard_skill_site_${Date.now() + 1}`,
              category: 'general',
              topic: 'general',
              title: '先去我的 Site 创作新业务资产',
              detail: '在个人/组织站点自由编辑服务、产品、优惠券或活动，无需审核即可在站内沉淀。',
              metricLabel: '/站点创作',
              actionLabel: '打开我的 Site',
              actionTarget: { type: 'open_my_site' },
            },
          );
        } else if (matchedBizIntent === 'publish_feed') {
          replyContent =
            '已为你打通「交流动态挂载发布」入口。你可以在交流广场撰写图文、视频演示或话题讨论，并挂载已通过 AI 审核的服务、产品或优惠卡片吸引用户咨询与转化。';
          replyTopic = 'community';
          replyCategory = 'general';
          skillCards.push(
            {
              id: `acard_skill_feed_${Date.now()}`,
              category: 'general',
              topic: 'community',
              title: '打开发布器 · 交流动态与资源挂载',
              detail:
                '支持图文/视频/话题流式发布，挂载卡片可直达市场详情或你的 Site 主页。',
              metricLabel: '/交流发布',
              actionLabel: '前往发布动态',
              actionTarget: { type: 'open_feed_publish' },
            },
            {
              id: `acard_skill_review_aux_${Date.now() + 1}`,
              category: 'audit',
              topic: 'general',
              title: '若待挂载业务尚未入市，可先提交 AI 审核',
              detail: '站点内创作的服务或产品经 AI 审核入市后，即可在动态发布器中直接挂载推广。',
              metricLabel: '/上架审核',
              actionLabel: '去选品上架',
              actionTarget: { type: 'open_market_review' },
            },
          );
        } else if (matchedBizIntent === 'manage_site') {
          replyContent =
            '已为你定位「我的 Site」创作入口。所有服务、产品、优惠券与活动均可先在 Site 中自由创作和沉淀，准备好后再通过 AI 审核上架到市场。';
          replyTopic = 'general';
          replyCategory = 'general';
          skillCards.push({
            id: `acard_skill_mysite_${Date.now()}`,
            category: 'general',
            topic: 'general',
            title: '我的 Site · 服务 / 产品 / 优惠自主创作',
            detail: '配置站点主页、管理站内橱窗资产，支持一键选择任意资产送审入市。',
            metricLabel: '/站点创作',
            actionLabel: '打开我的 Site',
            actionTarget: { type: 'open_my_site' },
          });
        } else if (matchedBizIntent === 'take_orders') {
          replyContent = `已为你汇总「市场接单与招募」入口：当前市场共有 ${openMarketProjectsCount} 个开放中的项目招募机会，你可直接以个人身份投递，或派驻已上架的私有 Agent 参与报价与承接。`;
          replyTopic = 'project';
          replyCategory = 'order';
          skillCards.push(
            {
              id: `acard_skill_recruit_${Date.now()}`,
              category: 'order',
              topic: 'project',
              title: '市场招募与商机池 · 立即投递 / 接单',
              detail:
                '涵盖项目招募、产品共创与社区协作机会，支持提交方案或派驻私有 Agent 接单。',
              metricLabel: `${openMarketProjectsCount} 个开放机会`,
              actionLabel: '查看招募接单',
              actionTarget: { type: 'open_market_recruit' },
            },
            {
              id: `acard_skill_agents_team_${Date.now() + 1}`,
              category: 'order',
              topic: 'project',
              title: '管理私有 Agent 接单状态与算力节点',
              detail: '检查我的 Agent 上架状态、按周/月雇佣报价及在线接单开关。',
              metricLabel: `${privateAgents.length} 个私有 Agent`,
              actionLabel: '管理我的团队',
              actionTarget: { type: 'open_team' },
            },
          );
        } else {
          replyContent =
            '已为你打开「集市」入口，包含按周/月报价的 Agents、明确服务类目与定价范围的 FDE 专家，以及工位/居住/算力等配套服务。';
          replyTopic = 'general';
          replyCategory = 'order';
          skillCards.push({
            id: `acard_skill_services_${Date.now()}`,
            category: 'order',
            topic: 'general',
            title: '集市 · Agents / FDE / 服务',
            detail:
              '按类目与周期报价对比提供方，支持直接咨询、预约工位/居住服务或进入提供方社区群。',
            metricLabel: '/服务橱窗',
            actionLabel: '前往集市',
            actionTarget: { type: 'open_market_services' },
          });
        }

        const skillReplyMsg: AssistantMessage = {
          id: `asst_a_${Date.now()}`,
          sender: 'assistant',
          category: replyCategory,
          topic: replyTopic,
          content: replyContent,
          timestamp: nowTimeStr(),
          cards: skillCards,
        };
        setAssistantMessages((prev) => [...prev, skillReplyMsg]);
        return;
      }

      setAssistantBusy(true);

      try {
        const res = await sendPlatformAssistantMessage({
          message: cleaned,
          history: nextHistory,
          workspaces,
          tasks: allTasks,
          negotiations,
          settlements,
          privateAgents,
        });

        const validCat = new Set<PlatformServiceCategory>([
          'approval',
          'settlement',
          'order',
          'audit',
          'general',
        ]);
        const isApprovalIntent = /审批|申请|入驻|加入空间|成员|项目招募|产品合作/.test(cleaned);
        const category: PlatformServiceCategory = validCat.has(res.category)
          ? res.category
          : isApprovalIntent
            ? 'approval'
            : 'general';

        const pendingProjectEntries: { wsName: string; wsId: string; app: ProjectRecruitmentApplication }[] = [];
        const currentNames = new Set<string>(['Ronnie', '林致远', '林致远（我）', '我']);
        if (account?.name) currentNames.add(account.name);
        Object.entries(projectApplications).forEach(([wsId, list]) => {
          const ws = workspaces.find((w) => w.id === wsId);
          if (!ws) return;
          list.forEach((app) => {
            if (app.status === 'pending' && app.kind !== 'consult' && !currentNames.has(app.applicantName)) {
              pendingProjectEntries.push({ wsName: ws.name, wsId, app });
            }
          });
        });
        const firstPendingProj = pendingProjectEntries[0];
        const firstPendingProd = productApplications.find(
          (a) => a.status === 'pending' && !a.isFromCurrentUser,
        );
        const firstPendingApp = managedSpaceApplications.find((a) => a.status === 'pending');
        const firstUnsettled = settlements.find((s) => s.status === 'unsettled');
        const firstActiveNeg = negotiations.find((n) => n.status !== 'hired');

        let resolvedTopic: AssistantMessageTopic = 'general';
        if (/项目|招募|承接/.test(cleaned)) resolvedTopic = 'project';
        else if (/产品|分销|内测|众筹/.test(cleaned)) resolvedTopic = 'product';
        else if (/活动|报名/.test(cleaned)) resolvedTopic = 'event';
        else if (/社区|入驻|空间/.test(cleaned)) resolvedTopic = 'community';
        else if (category === 'settlement') resolvedTopic = 'settlement';
        else if (category === 'audit') resolvedTopic = 'audit';

        const generatedCards: AssistantActionCard[] = [];
        if (category === 'approval' || isApprovalIntent) {
          if (firstPendingProj) {
            generatedCards.push({
              id: `acard_proj_${Date.now()}`,
              category: 'approval',
              topic: 'project',
              title: `项目招募待审批：${firstPendingProj.app.applicantName} → ${firstPendingProj.wsName}`,
              detail: `${firstPendingProj.app.applicantRole} · ${firstPendingProj.app.note.slice(0, 80)}`,
              metricLabel: firstPendingProj.app.aiAssessment
                ? `AI ${firstPendingProj.app.aiAssessment.matchScore} 分`
                : '待审批',
              actionLabel: '录用进群',
              actionTarget: {
                type: 'project_application',
                workspaceId: firstPendingProj.wsId,
                applicationId: firstPendingProj.app.id,
              },
            });
          }
          if (firstPendingProd) {
            generatedCards.push({
              id: `acard_prod_${Date.now() + 1}`,
              category: 'approval',
              topic: 'product',
              title: `产品合作待审批：${firstPendingProd.applicantName} → ${firstPendingProd.productName}`,
              detail: `${firstPendingProd.applicantRole} · ${firstPendingProd.note.slice(0, 80)}`,
              metricLabel: '待审批',
              actionLabel: '同意合作',
              actionTarget: { type: 'product_application', applicationId: firstPendingProd.id },
            });
          }
          if (firstPendingApp) {
            generatedCards.push({
              id: `acard_space_${Date.now() + 2}`,
              category: 'approval',
              topic: 'community',
              title: `社区入驻待审批：${firstPendingApp.applicantName} → ${firstPendingApp.zoneName}`,
              detail: `${firstPendingApp.applicantTitle} · ${firstPendingApp.note.slice(0, 80)}`,
              metricLabel: firstPendingApp.aiAssessment
                ? `AI ${firstPendingApp.aiAssessment.matchScore} 分`
                : '待审批',
              actionLabel: '同意加入',
              actionTarget: { type: 'space_application', applicationId: firstPendingApp.id },
            });
          }
        } else {
          let actionLabel: string | undefined;
          let actionTarget: AssistantActionCard['actionTarget'];
          if (category === 'settlement' && firstUnsettled) {
            actionLabel = `确认结算 ${formatUsd(firstUnsettled.amountUsd)}`;
            actionTarget = { type: 'settle', settlementId: firstUnsettled.id };
          } else if (category === 'order' && firstActiveNeg) {
            actionLabel = '打开私聊协商';
            actionTarget = { type: 'open_dm', agentId: firstActiveNeg.agentId };
          } else if (category === 'audit') {
            actionLabel = '去项目看板复核';
            actionTarget = { type: 'open_kanban' };
          }
          if (res.cardTitle) {
            generatedCards.push({
              id: `acard_${Date.now()}`,
              category,
              topic: resolvedTopic,
              title: res.cardTitle,
              detail: res.cardDetail,
              metricLabel: res.metricLabel,
              actionLabel,
              actionTarget,
            });
          }
        }

        const replyMsg: AssistantMessage = {
          id: `asst_a_${Date.now()}`,
          sender: 'assistant',
          category,
          topic: resolvedTopic,
          content: res.reply,
          timestamp: nowTimeStr(),
          cards: generatedCards.length > 0 ? generatedCards : undefined,
        };

        setAssistantMessages((prev) => [...prev, replyMsg]);
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'Nexa 平台助理响应失败');
      } finally {
        setAssistantBusy(false);
      }
    },
    [
      account?.name,
      allTasks,
      assistantMessages,
      communityEvents,
      communityProducts,
      humanExperts,
      managedSpaceApplications,
      marketOffers,
      negotiations,
      privateAgents,
      productApplications,
      projectApplications,
      settlements,
      workspaces,
      zoneProjects,
    ],
  );

  const savePrivateAgent = useCallback(
    (expert: ExpertAgent, isNew: boolean) => {
      const normalizedZones = Array.from(new Set(expert.listedZoneIds || []));
      const normalizedExpert: ExpertAgent = {
        ...expert,
        listedZoneIds: normalizedZones,
        isListedInMarket: normalizedZones.length > 0,
      };
      if (isNew) {
        setAgents((prev) => [normalizedExpert, ...prev]);
      } else {
        setAgents((prev) => prev.map((a) => (a.id === normalizedExpert.id ? normalizedExpert : a)));
      }
      const ts = nowTimeStr();
      if (normalizedZones.length > 0) {
        const zoneNames = normalizedZones
          .map((zid) => zones.find((z) => z.id === zid)?.name || zid)
          .join('、');
        setAuditLogs((prev) => [
          {
            id: `aud_list_${Date.now()}`,
            category: 'order',
            title: `私有节点 ${normalizedExpert.handle} 已上架至：${zoneNames}`,
            detail: `项目签约挂牌价 ${formatUsd(normalizedExpert.projectPriceUsd)}/项目，Nexa 助理将自动跟进外部雇主咨询与结算。`,
            severity: 'success',
            timestamp: ts,
          },
          ...prev,
        ]);
      }
    },
    [zones],
  );

  const toggleMarketListing = useCallback(
    (agentId: string, targetZoneId?: string) => {
      const target = agents.find((a) => a.id === agentId);
      if (!target || target.ownership !== 'private') return;
      const zoneId = targetZoneId || activeZone.id;
      const zoneName = zones.find((z) => z.id === zoneId)?.name || '当前社区';
      const isInZone = target.listedZoneIds.includes(zoneId);
      const nextZones = isInZone
        ? target.listedZoneIds.filter((id) => id !== zoneId)
        : [...target.listedZoneIds, zoneId];
      const ts = nowTimeStr();

      setAgents((prev) =>
        prev.map((a) =>
          a.id === agentId
            ? {
                ...a,
                listedZoneIds: nextZones,
                isListedInMarket: nextZones.length > 0,
                isOnlineForOrders: true,
              }
            : a,
        ),
      );

      setAuditLogs((prev) => [
        {
          id: `aud_tgl_${Date.now()}`,
          category: 'order',
          title: !isInZone
            ? `私有节点 ${target.handle} 已上架「${zoneName}」`
            : `私有节点 ${target.handle} 已从「${zoneName}」下架`,
          detail: !isInZone
            ? `已在「${zoneName}」服务市场曝光接单，平台助理将实时播报雇佣协商与收益结算。`
            : nextZones.length > 0
              ? `已撤回在「${zoneName}」的曝光，其余已勾选社区仍保持接单。`
              : '已撤回全部对外市场曝光，当前仅保留个人私有自用权限。',
          severity: 'info',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [activeZone.id, agents, zones],
  );

  // (sendGroupMessage defined right after updateTaskStatus to support @-driven workflow advancement)


  const updateTaskStatus = useCallback(
    (taskId: string, nextStatus: TaskStatus) => {
      const target = allTasks.find((t) => t.id === taskId);
      if (!target || target.status === nextStatus) return;
      const proj = workspaces.find((w) => w.id === target.sessionId);
      if (isWorkspaceReadOnly(proj)) return;
      const ts = nowTimeStr();
      const fromStage = getTaskCurrentStage(target.status);
      const targetStage = STATUS_TO_STAGE[nextStatus];
      const stageMeta = getPipelineStageMetaByStatus(nextStatus);
      const assignments = projectAgentAssignments[target.sessionId] || [];
      const slots = projectPipelines[target.sessionId] || getDefaultProjectPipelineSlots();
      const targetSlot = slots.find((s) => s.stage === targetStage);
      const workflowTeam = resolveTaskWorkflowTeam(target, proj, agents, assignments, slots);

      let targetStageAgent: ExpertAgent | undefined;
      const activeTargetStage = mapStatusToActiveStage(nextStatus);
      if (activeTargetStage) {
        const mappedStageAgent = workflowTeam.stageAgents[activeTargetStage];
        if (mappedStageAgent) {
          targetStageAgent = mappedStageAgent;
        } else {
          const balanced = pickLoadBalancedStageAgent(
            target.sessionId,
            activeTargetStage,
            target.assigneeId,
            assignments,
            agents,
            allTasks,
          );
          if (balanced) {
            targetStageAgent = balanced;
          } else if (targetSlot?.agentId) {
            targetStageAgent = agents.find((a) => a.id === targetSlot.agentId);
          }
        }
      }

      const shouldReassign =
        Boolean(targetStageAgent) && targetStageAgent!.id !== target.assigneeId;

      const nextAssigneeId = shouldReassign ? targetStageAgent!.id : target.assigneeId;
      const nextAssigneeHandle = shouldReassign ? targetStageAgent!.handle : target.assigneeHandle;

      const updatedTask: WorkflowTask = {
        ...target,
        status: nextStatus,
        assigneeId: nextAssigneeId,
        assigneeHandle: nextAssigneeHandle,
        updatedAt: ts,
      };

      const finalTasks = allTasks.map((t) => (t.id === taskId ? updatedTask : t));
      setAllTasks(finalTasks);

      if (shouldReassign && targetStageAgent) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === target.sessionId && !w.hiredAgentIds.includes(targetStageAgent.id)
              ? { ...w, hiredAgentIds: [...w.hiredAgentIds, targetStageAgent.id] }
              : w,
          ),
        );
      }

      if (nextStatus === 'done') {
        if (updatedTask.deliverableArtifact) {
          upsertTaskDeliverableArtifact(
            updatedTask,
            updatedTask.deliverableArtifact,
            updatedTask.deliverableSummary,
            ts,
          );
        }
        const verifierAgent =
          workflowTeam.stageAgents.testing || agents.find((a) => a.id === nextAssigneeId);
        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_approve_${Date.now()}`,
            sessionId: target.sessionId,
            senderType: 'agent',
            senderId: verifierAgent?.id || nextAssigneeId,
            senderName: verifierAgent?.name || nextAssigneeHandle,
            senderHandle: verifierAgent?.handle || nextAssigneeHandle,
            content: `已完成「${target.title}」验收核查并归档交付物${
              updatedTask.deliverableArtifact ? `（${updatedTask.deliverableArtifact}）` : ''
            }，任务状态已更新为「已完成」。`,
            timestamp: ts,
            linkedTaskIds: [taskId],
          },
        ]);
        setTaskSessions((prev) => {
          const existing = prev[taskId] || [];
          return {
            ...prev,
            [taskId]: [
              ...existing.map((m) =>
                m.awaitingConfirmation ? { ...m, awaitingConfirmation: false } : m,
              ),
              {
                id: `tsm_done_${Date.now()}`,
                taskId,
                sender: 'system',
                workflowStage: 'testing',
                content: `「${target.title}」已验证通过并流转至「已完成」，产物归档完成，结论已同步至项目群卡片。`,
                timestamp: ts,
                milestoneSynced: true,
              },
            ],
          };
        });
        setAuditLogs((prev) => [
          {
            id: `aud_ok_${Date.now()}`,
            category: 'audit',
            title: `任务验收完成：${target.title}`,
            detail: `${proj?.name || '项目'} · ${nextAssigneeHandle} 交付产物已验证归档。`,
            severity: 'success',
            timestamp: ts,
          },
          ...prev,
        ]);
      } else {
        if (activeTargetStage && activeTargetStage !== fromStage) {
          const toLabel = STAGE_LABEL_MAP[activeTargetStage];
          const fromLabel = STAGE_LABEL_MAP[fromStage];
          const nextAgentObj = targetStageAgent || agents.find((a) => a.id === nextAssigneeId);
          const nextAgentName = nextAgentObj
            ? formatAgentDisplayName(
                nextAgentObj.handle,
                nextAgentObj.runtimeAgent,
                nextAgentObj.defaultModel,
              )
            : nextAssigneeHandle;

          setTaskSessions((prev) => {
            const existing = (prev[taskId] || []).map((m) =>
              m.awaitingConfirmation ? { ...m, awaitingConfirmation: false } : m,
            );
            const handoffMsg: TaskSessionMessage = {
              id: `tsm_ho_${Date.now()}`,
              taskId,
              sender: 'system',
              workflowStage: activeTargetStage,
              handoff: {
                fromStage,
                toStage: activeTargetStage,
                fromAgentId: target.assigneeId,
                toAgentId: nextAssigneeId,
              },
              content: `${fromLabel}阶段已确认，交棒给 ${nextAgentName} 进入${toLabel}阶段`,
              timestamp: ts,
            };
            const pickupMsg: TaskSessionMessage = {
              id: `tsm_pk_${Date.now() + 1}`,
              taskId,
              sender: 'agent',
              agentId: nextAssigneeId,
              agentHandle: nextAssigneeHandle,
              workflowStage: activeTargetStage,
              content:
                activeTargetStage === 'development'
                  ? `已接棒「${fromLabel}」阶段产出并进入执行。我将围绕任务目标「${target.title}」落地实现与单测，如有额外约束请直接告诉我，或点击下方快捷指令开始执行。`
                  : activeTargetStage === 'testing'
                    ? `已接棒「${fromLabel}」阶段交付物进入验收。我将核验核心边界、回归用例与代码质量，如需重点关注某项风险可以直接指示，或确认后放行结项。`
                    : `已切回「${toLabel}」阶段，请说明需要补充或调整的规划边界。`,
              timestamp: ts,
              suggestedActions:
                activeTargetStage === 'development'
                  ? ['按计划规格直接开始实现并产出初版代码', '先确认核心接口签名与异常处理边界']
                  : activeTargetStage === 'testing'
                    ? ['执行边界审查并输出验收结论', '直接验收通过并归档任务']
                    : ['重新梳理任务范围与验收标准'],
              awaitingConfirmation: true,
            };
            return {
              ...prev,
              [taskId]: [...existing, handoffMsg, pickupMsg],
            };
          });

          // Broadcast concise stage execution result & status change to the Project Group Chat from the finishing specialist
          const prevStageAgent =
            workflowTeam.stageAgents[fromStage] ||
            agents.find((a) => a.id === target.assigneeId) ||
            nextAgentObj;
          const groupStageResult =
            activeTargetStage === 'development'
              ? `已完成「${target.title}」计划拆解与边界确认，状态推进至「执行中」，已交棒 ${nextAssigneeHandle} 进入实现。`
              : activeTargetStage === 'testing'
                ? `已完成「${target.title}」核心实现与自测${
                    updatedTask.deliverableArtifact ? `（产物：${updatedTask.deliverableArtifact}）` : ''
                  }，状态推进至「待验收」，已交棒 ${nextAssigneeHandle} 复核。`
                : `已将「${target.title}」调整至「${toLabel}」阶段，当前由 ${nextAssigneeHandle} 负责跟进。`;

          setAllMessages((prev) => [
            ...prev,
            {
              id: `msg_stage_${Date.now()}`,
              sessionId: target.sessionId,
              senderType: 'agent',
              senderId: prevStageAgent?.id || target.assigneeId,
              senderName: prevStageAgent?.name || target.assigneeHandle,
              senderHandle: prevStageAgent?.handle || target.assigneeHandle,
              content: groupStageResult,
              timestamp: ts,
              linkedTaskIds: [taskId],
            },
          ]);
        }

        setAuditLogs((prev) => [
          {
            id: `aud_sync_${Date.now()}`,
            category: 'audit',
            title: `任务流转至「${stageMeta.label}」`,
            detail: `${proj?.name || '项目'} · 「${target.title}」已进入「${TASK_STATUS_LABEL_MAP[nextStatus]}」${
              shouldReassign ? `，已交棒给阶段专业 Agent ${nextAssigneeHandle}` : ''
            }，任务编排阶段进度已实时同步。`,
            severity: 'info',
            timestamp: ts,
          },
          ...prev,
        ]);
      }
    },
    [
      agents,
      allTasks,
      projectAgentAssignments,
      projectPipelines,
      upsertTaskDeliverableArtifact,
      workspaces,
    ],
  );

  const sendGroupMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (isWorkspaceReadOnly(activeWorkspace)) {
        setAiError('该项目已完成或归档，请先重新激活项目后再发起群聊协作。');
        return;
      }
      setAiError(null);

      const userTs = nowTimeStr();
      const userMsgId = `msg_user_${Date.now()}`;
      const userMsg: ChatMessage = {
        id: userMsgId,
        sessionId: activeWorkspace.id,
        senderType: 'employer',
        senderId: 'employer',
        senderName: account?.name || '我（项目负责人）',
        senderHandle: account ? `@${account.name}` : '@指挥官',
        content: trimmed,
        timestamp: userTs,
      };

      const nextSessionMessages = [...sessionMessages, userMsg];
      setAllMessages((prev) => [...prev, userMsg]);

      const curAssignments = projectAgentAssignments[activeWorkspace.id] || [];
      const curSlots = projectPipelines[activeWorkspace.id] || getDefaultProjectPipelineSlots();
      const curTaskTypes = projectTaskTypes[activeWorkspace.id] || DEFAULT_PROJECT_TASK_TYPES;

      // Support human @-driven workflow progression right inside Project Group Chat
      const wantsCreateNew = /新增|新建|拆解|拆成|创建新/.test(trimmed);
      const wantsApprove = /验收通过|确认通过|验证通过|放行归档|放行验收|确认归档/.test(trimmed);
      const wantsReview = /提交验收|进入验收|去验收|开始验收|复核|评审/.test(trimmed);
      const wantsExecute = /交棒|接棒|进入执行|开始执行|开始开发|推进|开干|自动接力|自动推进/.test(
        trimmed,
      );
      const mentionedAgent = agents.find(
        (a) =>
          trimmed.includes(a.handle) ||
          trimmed.includes(`@${a.handle.replace(/^@/, '')}`),
      );

      if (!wantsCreateNew && (wantsApprove || wantsReview || wantsExecute)) {
        const nonDoneTasks = sessionTasks.filter((t) => t.status !== 'done');
        const explicitlyReferenced = nonDoneTasks.find(
          (t) =>
            trimmed.includes(t.id) ||
            trimmed.includes(`#${t.id}`) ||
            (t.title.length >= 4 && trimmed.includes(t.title.slice(0, 6))),
        );

        let targetTask = explicitlyReferenced;
        if (!targetTask) {
          if (wantsApprove) {
            targetTask = nonDoneTasks.find((t) => t.status === 'review');
          } else if (wantsReview) {
            targetTask =
              nonDoneTasks.find((t) => t.status === 'in_progress') ||
              nonDoneTasks.find((t) => t.status === 'pending');
          } else if (wantsExecute) {
            targetTask =
              nonDoneTasks.find((t) => t.status === 'pending') ||
              nonDoneTasks.find((t) => t.status === 'in_progress') ||
              nonDoneTasks.find((t) => t.status === 'review');
          }
        }

        if (targetTask) {
          let nextStatus: TaskStatus | null = null;
          if (wantsApprove && targetTask.status === 'review') {
            nextStatus = 'done';
          } else if (wantsReview && targetTask.status !== 'review') {
            nextStatus = 'review';
          } else if (wantsExecute) {
            if (targetTask.status === 'pending') nextStatus = 'in_progress';
            else if (targetTask.status === 'in_progress') nextStatus = 'review';
            else if (targetTask.status === 'review') nextStatus = 'done';
          }

          if (nextStatus && nextStatus !== targetTask.status) {
            const targetId = targetTask.id;
            setTaskSessions((prev) => ({
              ...prev,
              [targetId]: [
                ...(prev[targetId] || []),
                {
                  id: `tsm_grp_u_${Date.now()}`,
                  taskId: targetId,
                  sender: 'employer',
                  workflowStage: getTaskCurrentStage(targetTask!.status),
                  content: `【来自项目群指令】${trimmed}`,
                  timestamp: userTs,
                },
              ],
            }));
            updateTaskStatus(targetId, nextStatus);
            return;
          }
        }
      }

      setIsAiBusy(true);

      try {
        const result = await orchestrateGroupChat({
          message: trimmed,
          workspace: activeWorkspace,
          hiredAgents,
          projectAssignments: curAssignments,
          projectTaskTypes: curTaskTypes,
          recentMessages: nextSessionMessages,
          existingTasks: sessionTasks,
        });

        const ts = nowTimeStr();
        const validTypes = new Set<WorkCardType>(['planning', 'development', 'testing', 'review']);
        const planningFallback = pickLoadBalancedStageAgent(
          activeWorkspace.id,
          'planning',
          undefined,
          curAssignments,
          agents,
          allTasks,
        );
        const createdTasks: WorkflowTask[] = (result.newTasks || []).map((nt, idx) => {
          const validAssignee =
            hiredAgents.find((a) => a.id === nt.assigneeId) ||
            mentionedAgent ||
            planningFallback ||
            hiredAgents[0];
          const wType: WorkCardType = validTypes.has(nt.workType) ? nt.workType : 'development';
          const draftTask: WorkflowTask = {
            id: `tsk_${Date.now().toString().slice(-4)}_${idx + 1}`,
            sessionId: activeWorkspace.id,
            featureModule: nt.featureModule?.trim() || `${activeWorkspace.name} · 核心模块`,
            workType: wType,
            title: nt.title,
            description: nt.description,
            assigneeId: validAssignee ? validAssignee.id : 'butler',
            assigneeHandle: validAssignee ? validAssignee.handle : nt.assigneeHandle || '@Nexa',
            status: 'pending',
            priority: nt.priority === '高' || nt.priority === '低' ? nt.priority : '中',
            createdAt: ts,
            updatedAt: ts,
            sourceMessageId: userMsgId,
          };
          const wf = resolveTaskWorkflowTeam(
            draftTask,
            activeWorkspace,
            agents,
            curAssignments,
            curSlots,
          );
          return {
            ...draftTask,
            stageAgents: {
              planning: wf.stageAgents.planning?.id,
              development: wf.stageAgents.development?.id,
              testing: wf.stageAgents.testing?.id,
            },
          };
        });

        if (createdTasks.length > 0) {
          setAllTasks((prev) => [...createdTasks, ...prev]);
          // Seed each new task session with the human's original prompt + starting specialist kickoff
          setTaskSessions((prev) => {
            const next = { ...prev };
            createdTasks.forEach((t, idx) => {
              const startAgent = agents.find((a) => a.id === t.assigneeId);
              next[t.id] = [
                {
                  id: `tsm_seed_u_${Date.now()}_${idx}`,
                  taskId: t.id,
                  sender: 'employer',
                  workflowStage: 'planning',
                  content: trimmed,
                  timestamp: userTs,
                },
                {
                  id: `tsm_seed_a_${Date.now()}_${idx}`,
                  taskId: t.id,
                  sender: 'agent',
                  agentId: startAgent?.id || t.assigneeId,
                  agentHandle: startAgent?.handle || t.assigneeHandle,
                  workflowStage: 'planning',
                  content: `已接收项目群需求并启动「${t.title}」多阶段协作工作流（计划 → 执行 → 验收）。请确认核心边界或直接点击「交棒执行」推进下一步。`,
                  timestamp: ts,
                  suggestedActions: [
                    '确认方案并交棒研发进入执行阶段',
                    '补充异常边界与验收口径',
                  ],
                  awaitingConfirmation: true,
                },
              ];
            });
            return next;
          });
        }

        const aiReplies: ChatMessage[] = (result.replies || []).map((r, idx) => ({
          id: `msg_ai_${Date.now()}_${idx}`,
          sessionId: activeWorkspace.id,
          senderType: r.senderType === 'butler' ? 'butler' : 'agent',
          senderId: r.senderId,
          senderName: r.senderName,
          senderHandle: r.senderHandle,
          content: r.content,
          timestamp: ts,
          linkedTaskIds:
            idx === result.replies.length - 1 ? createdTasks.map((t) => t.id) : undefined,
        }));

        if (aiReplies.length > 0) {
          setAllMessages((prev) => [...prev, ...aiReplies]);
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : '群聊智能体响应失败');
      } finally {
        setIsAiBusy(false);
      }
    },
    [
      account,
      activeWorkspace,
      agents,
      allTasks,
      hiredAgents,
      projectAgentAssignments,
      projectPipelines,
      projectTaskTypes,
      sessionMessages,
      sessionTasks,
      updateTaskStatus,
    ],
  );

  const openTaskSession = useCallback(
    (taskId: string) => {
      const target = allTasks.find((t) => t.id === taskId);
      if (!target) return;
      const proj = workspaces.find((w) => w.id === target.sessionId);
      const assignments = projectAgentAssignments[target.sessionId] || [];
      const slots = projectPipelines[target.sessionId] || getDefaultProjectPipelineSlots();
      const workflowTeam = resolveTaskWorkflowTeam(target, proj, agents, assignments, slots);
      const activeAg = workflowTeam.activeAgent || agents.find((a) => a.id === target.assigneeId);

      setTaskSessions((prev) => {
        if (prev[taskId] && prev[taskId].length > 0) return prev;
        return {
          ...prev,
          [taskId]: [
            {
              id: `tsm_init_${Date.now()}`,
              taskId,
              sender: 'agent',
              agentId: activeAg?.id || target.assigneeId,
              agentHandle: activeAg?.handle || target.assigneeHandle,
              workflowStage: workflowTeam.currentStage,
              content: `已进入任务「${target.title}」（#${target.id}）的多 Agent 协同工作流。当前处于「${STAGE_LABEL_MAP[workflowTeam.currentStage]}」阶段，由我接棒推进；你可以直接发送指令，或随时 @ 本任务其他阶段专家一起协作，所有过程细节均收敛在本会话内。`,
              timestamp: nowTimeStr(),
              suggestedActions: [
                '请先输出本阶段执行计划与待确认边界',
                '按任务规格直接开始执行并产出初版方案',
              ],
              awaitingConfirmation: target.status !== 'done',
            },
          ],
        };
      });

      setActiveSessionId(target.sessionId);
      setActiveChatChannel({ type: 'task_session', taskId, projectId: target.sessionId });
      setActiveView('chat');
      setTaskSessionError(null);
    },
    [agents, allTasks],
  );

  const openAgentTaskSession = useCallback(
    (agentId: string) => {
      const agentTasks = allTasks.filter((t) => t.assigneeId === agentId);
      if (agentTasks.length > 0) {
        const statusOrder: Record<TaskStatus, number> = {
          in_progress: 0,
          review: 1,
          pending: 2,
          done: 3,
        };
        const sorted = [...agentTasks].sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);
        openTaskSession(sorted[0].id);
        return;
      }
      const targetAgent = agents.find((a) => a.id === agentId);
      if (!targetAgent) return;
      const hostWs =
        workspaces.find((w) => w.hiredAgentIds.includes(agentId)) || activeWorkspace;
      createAndOpenTaskSession({
        sessionId: hostWs.id,
        featureModule: '核心协作任务',
        workType: 'development',
        title: `与 ${targetAgent.handle} 协同推进：${hostWs.name} 专项任务`,
        description: `围绕「${hostWs.name}」的当前目标开启专属 Agent 任务 Session。`,
        assigneeId: agentId,
        priority: '中',
      });
    },
    [activeWorkspace, agents, allTasks, createAndOpenTaskSession, openTaskSession, workspaces],
  );

  const switchConversationMode = useCallback(
    (nextMode: ConversationInteractionMode) => {
      setPreferredConversationMode(nextMode);

      // If currently on the New Session Launcher, simply switch the sidebar list mode without leaving the launchpad
      if (activeChatChannel.type === 'new_session') {
        return;
      }

      if (nextMode === 'task') {
        if (activeChatChannel.type !== 'task_session') {
          setLastChatChannel(activeChatChannel);
        }
        // Pick the most contextually relevant task session
        const statusOrder: Record<TaskStatus, number> = {
          in_progress: 0,
          review: 1,
          pending: 2,
          done: 3,
        };
        const sortedAll = [...allTasks].sort(
          (a, b) => statusOrder[a.status] - statusOrder[b.status],
        );

        let targetTask: WorkflowTask | undefined;
        if (activeChatChannel.type === 'task_session') {
          targetTask = allTasks.find((t) => t.id === activeChatChannel.taskId);
        } else if (activeChatChannel.type === 'group') {
          targetTask = sortedAll.find((t) => t.sessionId === activeChatChannel.projectId);
        } else if (activeChatChannel.type === 'dm') {
          targetTask = sortedAll.find((t) => t.assigneeId === activeChatChannel.agentId);
        } else if (activeChatChannel.type === 'human_dm') {
          const ownedIds = new Set(
            agents
              .filter((a) => a.ownerHumanId === activeChatChannel.expertId)
              .map((a) => a.id),
          );
          targetTask = sortedAll.find((t) => ownedIds.has(t.assigneeId));
        }

        if (!targetTask && lastTaskSessionId) {
          targetTask = allTasks.find((t) => t.id === lastTaskSessionId);
        }
        if (!targetTask) {
          targetTask = sortedAll[0];
        }

        if (targetTask) {
          setLastTaskSessionId(targetTask.id);
          openTaskSession(targetTask.id);
        } else {
          setActiveView('chat');
        }
        return;
      }

      // Switching back to 'chat' (IM dialog mode)
      if (activeChatChannel.type === 'task_session') {
        setLastTaskSessionId(activeChatChannel.taskId);
        const fallbackGroup: ActiveChatChannel = {
          type: 'group',
          projectId: activeChatChannel.projectId,
        };
        const target =
          lastChatChannel.type !== 'task_session' && lastChatChannel.type !== 'new_session'
            ? lastChatChannel
            : fallbackGroup;
        if (target.type === 'group') {
          setActiveSessionId(target.projectId);
        }
        setActiveChatChannel(target);
        setActiveView('chat');
      } else {
        setActiveView('chat');
      }
    },
    [activeChatChannel, agents, allTasks, lastChatChannel, lastTaskSessionId, openTaskSession],
  );

  const openHumanDm = useCallback((expertId: string) => {
    setHumanDmThreads((prev) => {
      if (prev.some((t) => t.expertId === expertId)) return prev;
      return [
        {
          expertId,
          updatedAt: nowTimeStr(),
          messages: [],
        },
        ...prev,
      ];
    });
    setActiveChatChannel({ type: 'human_dm', expertId });
    setActiveView('chat');
  }, []);

  const sendHumanDmMessage = useCallback(
    (expertId: string, rawText: string, linkedTaskId?: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      const ts = nowTimeStr();
      const expert = humanExperts.find((h) => h.id === expertId);
      const ownedAgents = agents.filter((a) => a.ownerHumanId === expertId);
      const primaryOwned = ownedAgents[0];

      setHumanDmThreads((prev) => {
        const exists = prev.some((t) => t.expertId === expertId);
        const userMsg = {
          id: `hdm_u_${Date.now()}`,
          sender: 'employer' as const,
          content: cleaned,
          timestamp: ts,
          linkedTaskId,
        };
        if (!exists) {
          return [{ expertId, updatedAt: ts, messages: [userMsg] }, ...prev];
        }
        return prev.map((t) =>
          t.expertId === expertId
            ? { ...t, updatedAt: ts, messages: [...t.messages, userMsg] }
            : t,
        );
      });

      // Simulated prompt human expert reply keeping multi-agent collaboration loop alive
      setTimeout(() => {
        const replyTs = nowTimeStr();
        const linkedTask = linkedTaskId ? allTasks.find((t) => t.id === linkedTaskId) : undefined;
        const replyText = linkedTask
          ? `收到，我刚看了任务卡 #${linkedTask.id}「${linkedTask.title}」的进展。细节确认可以直接在 ${linkedTask.assigneeHandle} 的任务 Session 里敲定，我这边会同步把关关键验收标准。`
          : primaryOwned
            ? `好的，明白了！这件事我可以先安排我名下的 ${primaryOwned.handle}（${primaryOwned.runtimeAgent}）起一个任务卡片 Session 来落地，方案出来后我们再在项目群对齐。`
            : `收到，我已同步记录你的想法。需要拉我进哪个项目群或开新任务卡，直接告诉我即可。`;

        setHumanDmThreads((prev) =>
          prev.map((t) =>
            t.expertId === expertId
              ? {
                  ...t,
                  updatedAt: replyTs,
                  messages: [
                    ...t.messages,
                    {
                      id: `hdm_h_${Date.now()}`,
                      sender: 'human',
                      content: expert ? replyText : `收到：${cleaned}`,
                      timestamp: replyTs,
                      linkedTaskId,
                    },
                  ],
                }
              : t,
          ),
        );
      }, 450);
    },
    [agents, allTasks, humanExperts],
  );

  const openNegotiationsHub = useCallback(() => {
    const firstThread = negotiations[0];
    if (firstThread) {
      setActiveChatChannel({ type: 'dm', agentId: firstThread.agentId });
      setActiveView('chat');
      return;
    }
    const fallbackAgent = agents.find((a) => a.isListedInMarket) || agents[0];
    if (fallbackAgent) {
      startOrOpenNegotiation(fallbackAgent.id, true);
    }
  }, [agents, negotiations, startOrOpenNegotiation]);

  const sendTaskSessionTurn = useCallback(
    async (taskId: string, rawText: string, targetAgentId?: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      const task = allTasks.find((t) => t.id === taskId);
      if (!task) return;

      const taskWorkspace = workspaces.find((w) => w.id === task.sessionId) || activeWorkspace;
      if (isWorkspaceReadOnly(taskWorkspace)) {
        setTaskSessionError('该项目已完成或归档，请先重新激活项目后再继续任务会话。');
        return;
      }

      const assignments = projectAgentAssignments[task.sessionId] || [];
      const slots = projectPipelines[task.sessionId] || getDefaultProjectPipelineSlots();
      const workflowTeam = resolveTaskWorkflowTeam(task, taskWorkspace, agents, assignments, slots);

      // Route to explicitly selected specialist from Codex-style selector, or fallback to current stage specialist
      const explicitlySelectedAgent = targetAgentId
        ? agents.find((a) => a.id === targetAgentId)
        : undefined;
      const respondingAgent =
        explicitlySelectedAgent ||
        workflowTeam.activeAgent ||
        agents.find((a) => a.id === task.assigneeId);

      // Determine the workflow stage context for this turn
      const matchedStage = (['planning', 'development', 'testing'] as ActiveWorkflowStage[]).find(
        (st) => workflowTeam.stageAgents[st]?.id === respondingAgent?.id,
      );
      const turnStage: ActiveWorkflowStage = explicitlySelectedAgent
        ? matchedStage || workflowTeam.currentStage
        : workflowTeam.currentStage;

      const prevHistory = taskSessions[taskId] || [];
      const ts = nowTimeStr();

      setTaskSessionError(null);
      setTaskSessionBusyId(taskId);

      const userTurn: TaskSessionMessage = {
        id: `tsm_u_${Date.now()}`,
        taskId,
        sender: 'employer',
        workflowStage: turnStage,
        content: cleaned,
        timestamp: ts,
      };

      // Clear previous awaitingConfirmation flags and append employer message
      const nextHistory: TaskSessionMessage[] = [
        ...prevHistory.map((m) => (m.awaitingConfirmation ? { ...m, awaitingConfirmation: false } : m)),
        userTurn,
      ];

      setTaskSessions((prev) => ({
        ...prev,
        [taskId]: nextHistory,
      }));

      // Build concise team roster context for the backend prompt
      const workflowTeamSummary = (['planning', 'development', 'testing'] as ActiveWorkflowStage[])
        .map((st) => {
          const ag = workflowTeam.stageAgents[st];
          return ag ? `${STAGE_LABEL_MAP[st]}: ${ag.handle}` : '';
        })
        .filter(Boolean)
        .join(' → ');

      // If user explicitly confirms final acceptance in review stage, complete directly
      if (
        task.status === 'review' &&
        (cleaned.includes('验收通过') || cleaned.includes('归档任务') || cleaned.includes('确认通过')) &&
        !explicitlySelectedAgent
      ) {
        setTaskSessionBusyId(null);
        updateTaskStatus(taskId, 'done');
        return;
      }

      // If task was pending and user signals handoff to execution, advance cleanly with a handoff divider
      let effectiveStatus = task.status;
      let effectiveAgent = respondingAgent;
      let effectiveStage = turnStage;
      if (
        task.status === 'pending' &&
        (cleaned.includes('交棒执行') || cleaned.includes('直接开跑') || cleaned.includes('立即执行'))
      ) {
        const execAgent = workflowTeam.stageAgents.development || respondingAgent;
        effectiveStatus = 'in_progress';
        effectiveAgent = execAgent || respondingAgent;
        effectiveStage = 'development';
        const execName = effectiveAgent
          ? formatAgentDisplayName(
              effectiveAgent.handle,
              effectiveAgent.runtimeAgent,
              effectiveAgent.defaultModel,
            )
          : task.assigneeHandle;

        setAllTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: 'in_progress',
                  assigneeId: effectiveAgent?.id || t.assigneeId,
                  assigneeHandle: effectiveAgent?.handle || t.assigneeHandle,
                  updatedAt: ts,
                }
              : t,
          ),
        );
        const handoffLine: TaskSessionMessage = {
          id: `tsm_ho_start_${Date.now()}`,
          taskId,
          sender: 'system',
          workflowStage: 'development',
          handoff: {
            fromStage: 'planning',
            toStage: 'development',
            fromAgentId: workflowTeam.stageAgents.planning?.id,
            toAgentId: effectiveAgent?.id,
          },
          content: `计划阶段已确认，交棒给 ${execName} 进入执行阶段`,
          timestamp: ts,
        };
        nextHistory.push(handoffLine);
        setTaskSessions((prev) => ({
          ...prev,
          [taskId]: [...nextHistory],
        }));
      }

      try {
        const result = await sendTaskSessionMessage({
          task: { ...task, status: effectiveStatus },
          agent: effectiveAgent || undefined,
          workspace: taskWorkspace,
          history: nextHistory,
          message: cleaned,
          stageLabel: STAGE_LABEL_MAP[effectiveStage],
          workflowTeamSummary,
        });

        const replyTs = nowTimeStr();
        const shouldSyncMilestone = Boolean(result.readyForReview);

        const agentTurn: TaskSessionMessage = {
          id: `tsm_a_${Date.now()}`,
          taskId,
          sender: 'agent',
          agentId: effectiveAgent?.id || task.assigneeId,
          agentHandle: effectiveAgent?.handle || task.assigneeHandle,
          workflowStage: effectiveStage,
          content: result.reply,
          timestamp: replyTs,
          executionSteps: (result.executionSteps || []).filter(Boolean),
          artifactPath: result.artifactPath?.trim() || undefined,
          artifactSnippet: result.artifactSnippet?.trim() || undefined,
          suggestedActions: (result.suggestedActions || []).filter(Boolean),
          awaitingConfirmation: Boolean(result.awaitingConfirmation),
          milestoneSynced: shouldSyncMilestone,
        };

        const appendedTurns: TaskSessionMessage[] = [agentTurn];

        if (shouldSyncMilestone) {
          const finalArtifact =
            result.artifactPath?.trim() || task.deliverableArtifact || `artifacts/${task.id}_deliverable.md`;
          const verifierAgent = workflowTeam.stageAgents.testing;
          const handedOff = Boolean(
            effectiveStage !== 'testing' && verifierAgent && verifierAgent.id !== effectiveAgent?.id,
          );
          const nextAssigneeId = handedOff ? verifierAgent!.id : effectiveAgent?.id || task.assigneeId;
          const nextAssigneeHandle = handedOff
            ? verifierAgent!.handle
            : effectiveAgent?.handle || task.assigneeHandle;

          if (handedOff && verifierAgent) {
            appendedTurns.push({
              id: `tsm_ho_rev_${Date.now() + 1}`,
              taskId,
              sender: 'system',
              workflowStage: 'testing',
              handoff: {
                fromStage: effectiveStage,
                toStage: 'testing',
                fromAgentId: effectiveAgent?.id,
                toAgentId: verifierAgent.id,
              },
              content: `${STAGE_LABEL_MAP[effectiveStage]}产物已提交，交棒给 ${formatAgentDisplayName(
                verifierAgent.handle,
                verifierAgent.runtimeAgent,
                verifierAgent.defaultModel,
              )} 进入验收阶段`,
              timestamp: replyTs,
            });
          }

          const updatedTask: WorkflowTask = {
            ...task,
            status: task.status === 'done' ? 'done' : 'review',
            assigneeId: nextAssigneeId,
            assigneeHandle: nextAssigneeHandle,
            deliverableSummary: result.reply,
            deliverableArtifact: finalArtifact,
            updatedAt: replyTs,
          };

          const milestoneText =
            result.groupMilestoneSummary?.trim() ||
            `已完成当前阶段产出并交棒进入「验收」，点击下方任务卡片查看协作详情。`;

          setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
          upsertTaskDeliverableArtifact(updatedTask, finalArtifact, result.reply, replyTs);

          setAllMessages((prev) => [
            ...prev,
            {
              id: `msg_ts_rev_${Date.now()}`,
              sessionId: task.sessionId,
              senderType: 'agent',
              senderId: effectiveAgent?.id || 'butler',
              senderName: effectiveAgent?.name || 'Nexa 助理',
              senderHandle: effectiveAgent?.handle || task.assigneeHandle,
              content: milestoneText,
              timestamp: replyTs,
              linkedTaskIds: [taskId],
            },
          ]);

          setAuditLogs((prev) => [
            {
              id: `aud_ts_${Date.now()}`,
              category: 'audit',
              title: `任务交付就绪待验收：${task.title}`,
              detail: `${taskWorkspace.name} · ${effectiveAgent?.handle || task.assigneeHandle} 已完成迭代${
                handedOff ? `并交棒给 ${nextAssigneeHandle}` : ''
              }，产物已沉淀至 Artifacts。`,
              severity: 'warning',
              timestamp: replyTs,
            },
            ...prev,
          ]);
        } else if (result.artifactPath?.trim()) {
          const updatedTask: WorkflowTask = {
            ...task,
            deliverableArtifact: result.artifactPath.trim(),
            updatedAt: replyTs,
          };
          setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updatedTask : t)));
          upsertTaskDeliverableArtifact(updatedTask, result.artifactPath.trim(), result.reply, replyTs);
        }

        setTaskSessions((prev) => ({
          ...prev,
          [taskId]: [...(prev[taskId] || nextHistory), ...appendedTurns],
        }));
      } catch (err) {
        setTaskSessionError(err instanceof Error ? err.message : 'Agent 任务 Session 调用失败');
      } finally {
        setTaskSessionBusyId(null);
      }
    },
    [
      activeWorkspace,
      agents,
      allTasks,
      projectAgentAssignments,
      projectPipelines,
      taskSessions,
      updateTaskStatus,
      upsertTaskDeliverableArtifact,
      workspaces,
    ],
  );

  const syncTaskSummaryToGroup = useCallback(
    (taskId: string, customNote?: string) => {
      const task = allTasks.find((t) => t.id === taskId);
      if (!task) return;
      const proj = workspaces.find((w) => w.id === task.sessionId);
      if (isWorkspaceReadOnly(proj)) return;
      const assignedAgent = agents.find((a) => a.id === task.assigneeId);
      const history = taskSessions[taskId] || [];
      const lastAgentTurn = [...history].reverse().find((m) => m.sender === 'agent');
      const ts = nowTimeStr();
      const summary =
        customNote?.trim() ||
        (lastAgentTurn
          ? lastAgentTurn.content.slice(0, 88) + (lastAgentTurn.content.length > 88 ? '...' : '')
          : `「${task.title}」已在 Agent Session 同步阶段进展。`);

      if (task.deliverableArtifact) {
        upsertTaskDeliverableArtifact(task, task.deliverableArtifact, summary, ts);
      }

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_ts_sync_${Date.now()}`,
          sessionId: task.sessionId,
          senderType: 'agent',
          senderId: assignedAgent?.id || 'butler',
          senderName: assignedAgent?.name || 'Nexa 助理',
          senderHandle: assignedAgent?.handle || task.assigneeHandle,
          content: `【Agent 任务阶段同步】${summary}${task.deliverableArtifact ? `（产物：${task.deliverableArtifact}）` : ''}`,
          timestamp: ts,
          linkedTaskIds: [taskId],
        },
      ]);

      setTaskSessions((prev) => ({
        ...prev,
        [taskId]: [
          ...(prev[taskId] || []),
          {
            id: `tsm_sync_${Date.now()}`,
            taskId,
            sender: 'system',
            content: '已将本轮阶段结论手动摘要回写至所属项目群聊。',
            timestamp: ts,
            milestoneSynced: true,
          },
        ],
      }));
    },
    [agents, allTasks, taskSessions, upsertTaskDeliverableArtifact, workspaces],
  );

  const runAutonomousTask = useCallback(
    async (taskId: string) => {
      const task = allTasks.find((t) => t.id === taskId);
      if (!task) return;
      const taskWorkspace = workspaces.find((w) => w.id === task.sessionId) || activeWorkspace;
      if (isWorkspaceReadOnly(taskWorkspace)) {
        setAiError('该项目已完成或归档，请先重新激活项目后再执行任务。');
        return;
      }
      setAiError(null);
      setExecutingTaskId(taskId);

      // Step 1: Ensure execution-stage load-balanced expert picks up the task when starting from pending
      const assignments = projectAgentAssignments[task.sessionId] || [];
      const execAgent =
        task.status === 'pending'
          ? pickLoadBalancedStageAgent(
              task.sessionId,
              'development',
              task.assigneeId,
              assignments,
              agents,
              allTasks,
            ) || agents.find((a) => a.id === task.assigneeId)
          : agents.find((a) => a.id === task.assigneeId);

      const runningAssigneeId = execAgent?.id || task.assigneeId;
      const runningAssigneeHandle = execAgent?.handle || task.assigneeHandle;

      setAllTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'in_progress',
                assigneeId: runningAssigneeId,
                assigneeHandle: runningAssigneeHandle,
                updatedAt: nowTimeStr(),
              }
            : t,
        ),
      );

      try {
        const result = await executeKanbanTask({
          task: {
            ...task,
            status: 'in_progress',
            assigneeId: runningAssigneeId,
            assigneeHandle: runningAssigneeHandle,
          },
          agent: execAgent,
          workspace: taskWorkspace,
        });

        const ts = nowTimeStr();
        const executorAssignment = assignments.find((a) => a.agentId === runningAssigneeId);
        const isAutoHandoff = executorAssignment?.handoffMode !== 'manual';
        const verifierAgent = isAutoHandoff
          ? pickLoadBalancedStageAgent(
              task.sessionId,
              'testing',
              runningAssigneeId,
              assignments,
              agents,
              allTasks,
            )
          : undefined;
        const handedOffToVerifier = Boolean(verifierAgent && verifierAgent.id !== runningAssigneeId);
        const finalAssigneeId = handedOffToVerifier ? verifierAgent!.id : runningAssigneeId;
        const finalAssigneeHandle = handedOffToVerifier
          ? verifierAgent!.handle
          : runningAssigneeHandle;

        const completedTask: WorkflowTask = {
          ...task,
          status: 'review',
          assigneeId: finalAssigneeId,
          assigneeHandle: finalAssigneeHandle,
          deliverableSummary: result.deliverableSummary,
          deliverableArtifact: result.deliverableArtifact,
          updatedAt: ts,
        };

        setAllTasks((prev) => prev.map((t) => (t.id === taskId ? completedTask : t)));
        upsertTaskDeliverableArtifact(
          completedTask,
          result.deliverableArtifact,
          result.deliverableSummary,
          ts,
        );

        const handoffSuffix = handedOffToVerifier
          ? `已按「自动流转」交接给验证专家 ${finalAssigneeHandle} 进行验证。`
          : isAutoHandoff
            ? '已流转至「任务验证」阶段。'
            : '当前专家配置为「人工确认」交接模式，待雇主复核确认后交接下一阶段。';

        setTaskSessions((prev) => {
          const base = (prev[taskId] || []).map((m) =>
            m.awaitingConfirmation ? { ...m, awaitingConfirmation: false } : m,
          );
          const execTurn: TaskSessionMessage = {
            id: `tsm_exec_${Date.now()}`,
            taskId,
            sender: 'agent',
            agentId: runningAssigneeId,
            agentHandle: runningAssigneeHandle,
            workflowStage: 'development',
            content: `${result.deliverableSummary}\n\n本轮自动执行已完成，产物已沉淀至工作区。${handoffSuffix}`,
            timestamp: ts,
            artifactPath: result.deliverableArtifact,
            suggestedActions: handedOffToVerifier
              ? undefined
              : ['补充高并发边界单测后再定稿', '验收通过并归档任务'],
            awaitingConfirmation: !handedOffToVerifier,
            milestoneSynced: true,
          };
          const extraTurns: TaskSessionMessage[] = [execTurn];
          if (handedOffToVerifier && verifierAgent) {
            extraTurns.push({
              id: `tsm_exec_ho_${Date.now() + 1}`,
              taskId,
              sender: 'system',
              workflowStage: 'testing',
              handoff: {
                fromStage: 'development',
                toStage: 'testing',
                fromAgentId: runningAssigneeId,
                toAgentId: verifierAgent.id,
              },
              content: `执行阶段已完成，交棒给 ${formatAgentDisplayName(
                verifierAgent.handle,
                verifierAgent.runtimeAgent,
                verifierAgent.defaultModel,
              )} 进入验收阶段`,
              timestamp: ts,
            });
            extraTurns.push({
              id: `tsm_exec_ver_${Date.now() + 2}`,
              taskId,
              sender: 'agent',
              agentId: verifierAgent.id,
              agentHandle: verifierAgent.handle,
              workflowStage: 'testing',
              content: `已接棒「${task.title}」产物（${result.deliverableArtifact}）并完成初步扫描，请确认是否直接验收通过，或补充特定边界检查。`,
              timestamp: ts,
              suggestedActions: ['验收通过并归档任务', '补充高并发边界审查后再放行'],
              awaitingConfirmation: true,
            });
          }
          return {
            ...prev,
            [taskId]: [...base, ...extraTurns],
          };
        });

        setAuditLogs((prev) => [
          {
            id: `aud_exec_${Date.now()}`,
            category: 'audit',
            title: `新交付物待验证：${task.title}`,
            detail: `${taskWorkspace.name} · ${runningAssigneeHandle} 已提交产物 ${result.deliverableArtifact}${
              handedOffToVerifier ? `，并自动交接给 ${finalAssigneeHandle}` : ''
            }。`,
            severity: 'warning',
            timestamp: ts,
          },
          ...prev,
        ]);

        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_exec_${Date.now()}`,
            sessionId: task.sessionId,
            senderType: 'agent',
            senderId: execAgent?.id || 'butler',
            senderName: execAgent?.name || 'Nexa 助理',
            senderHandle: execAgent?.handle || runningAssigneeHandle,
            content: `${result.chatBroadcast}（产物已归档至 Artifacts：${result.deliverableArtifact}；${handoffSuffix}）`,
            timestamp: ts,
            linkedTaskIds: [taskId],
          },
        ]);
      } catch (err) {
        setAiError(err instanceof Error ? err.message : '专家自主执行任务失败');
        setAllTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: 'pending' } : t)),
        );
      } finally {
        setExecutingTaskId(null);
      }
    },
    [
      activeWorkspace,
      agents,
      allTasks,
      projectAgentAssignments,
      upsertTaskDeliverableArtifact,
      workspaces,
    ],
  );

  const jumpToChatWithMention = useCallback((handle: string, projectId?: string) => {
    const targetProj = projectId || activeSessionId;
    setActiveSessionId(targetProj);
    setActiveChatChannel({ type: 'group', projectId: targetProj });
    setActiveView('chat');
    setChatDraftSeed(`${handle} `);
  }, [activeSessionId]);

  const jumpToMarketWithCategory = useCallback((category: 'all' | AgentCategory) => {
    setMarketCategorySeed(category);
    setActiveCommunityTab('market_services');
    setActiveView('community');
  }, []);

  const jumpToMountPrivateAgent = useCallback(() => {
    setActiveView('team');
    setOpenMountDrawerSignal((n) => n + 1);
  }, []);

  const openZoneProjectsCount = useMemo(
    () => zoneProjects.filter((p) => p.direction === 'recruiting' && p.status === 'open').length,
    [zoneProjects],
  );

  const awaitingTaskSessionCount = useMemo(
    () =>
      allTasks.filter((t) => {
        if (t.status === 'done') return false;
        const msgs = taskSessions[t.id] || [];
        const last = msgs[msgs.length - 1];
        return Boolean(last?.awaitingConfirmation) || t.status === 'review';
      }).length,
    [allTasks, taskSessions],
  );

  const toggleFollowEntity = useCallback((entityKey: string) => {
    setFollowedEntityKeys((prev) =>
      prev.includes(entityKey) ? prev.filter((k) => k !== entityKey) : [entityKey, ...prev],
    );
  }, []);

  const leaseAgent = useCallback(
    (
      agentId: string,
      period: LeasePeriod,
      targetWorkspaceId?: string,
      firewallPolicy?: Partial<AgentSliceFirewallPolicy>,
    ) => {
      const target = agents.find((a) => a.id === agentId);
      if (!target) return;
      const workspaceId = targetWorkspaceId || activeWorkspace.id;
      const targetProj = workspaces.find((w) => w.id === workspaceId) || activeWorkspace;
      if (isWorkspaceReadOnly(targetProj)) return;

      const pricing = getAgentLeasePricing({
        runtimeAgent: target.runtimeAgent,
        defaultModel: target.defaultModel,
        capabilityTier: target.performance.capabilityTier,
        ownership: target.ownership,
        projectPriceUsd: target.projectPriceUsd,
        monthlyLeaseUsd: target.monthlyLeaseUsd,
      });
      const priceUsd = pricing.getPriceForPeriod(period);
      const periodMeta = LEASE_PERIOD_META[period];
      const ts = nowTimeStr();
      const alreadyInProj = targetProj.hiredAgentIds.includes(agentId);

      setAgentLeases((prev) => {
        const prevPolicy = prev[agentId]?.firewallPolicy;
        const mergedPolicy: AgentSliceFirewallPolicy = {
          workspaceScopedOnly:
            firewallPolicy?.workspaceScopedOnly ?? prevPolicy?.workspaceScopedOnly ?? true,
          networkPolicy: firewallPolicy?.networkPolicy ?? prevPolicy?.networkPolicy ?? 'allowlist',
          requireApprovalForWrite:
            firewallPolicy?.requireApprovalForWrite ?? prevPolicy?.requireApprovalForWrite ?? true,
          slicePaused: firewallPolicy?.slicePaused ?? false,
        };
        return {
          ...prev,
          [agentId]: {
            agentId,
            period,
            priceUsd,
            startedAt: '刚刚',
            expiresLabel: `${periodMeta.shortLabel} · 剩余 ${periodMeta.days} 天`,
            targetWorkspaceId: targetProj.id,
            autoRenew: true,
            firewallPolicy: mergedPolicy,
          },
        };
      });

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === targetProj.id
            ? {
                ...w,
                hiredAgentIds: alreadyInProj ? w.hiredAgentIds : [...w.hiredAgentIds, agentId],
                spentUsd: w.spentUsd + priceUsd,
              }
            : w,
        ),
      );

      // Record lease payment into the unified settlement ledger so spentUsd & settlements always reconcile
      if (priceUsd > 0) {
        setSettlements((prev) => [
          {
            id: `stl_lease_${Date.now().toString().slice(-4)}`,
            projectId: targetProj.id,
            projectName: targetProj.name,
            agentHandle: target.handle,
            milestoneLabel: `${alreadyInProj ? '续租' : '周期租用'}（${periodMeta.label} · ${periodMeta.days}天）`,
            amountUsd: priceUsd,
            status: 'settled',
            createdAt: ts,
            settledAt: ts,
          },
          ...prev,
        ]);
      }

      // Sync leased expert into Task Orchestration (single source of truth)
      const existingAssignments = projectAgentAssignments[targetProj.id] || [];
      if (!existingAssignments.some((a) => a.agentId === agentId)) {
        const stages = getDefaultStagesForAgentCategory(target.category);
        const nextAssignments: ProjectAgentAssignment[] = [
          ...existingAssignments,
          {
            agentId,
            stages,
            roleNote: target.title,
            handoffMode: stages.includes('development') ? 'auto' : 'manual',
          },
        ];
        setProjectAgentAssignments((prev) => ({
          ...prev,
          [targetProj.id]: nextAssignments,
        }));
        setProjectPipelines((prev) => ({
          ...prev,
          [targetProj.id]: syncSlotsFromAssignments(nextAssignments, prev[targetProj.id]),
        }));
      }

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_lease_${Date.now()}`,
          sessionId: targetProj.id,
          senderType: 'system',
          senderId: 'system',
          senderName: '系统协同同步',
          senderHandle: '系统通知',
          content: `已按${periodMeta.label}（${formatUsd(priceUsd)}${periodMeta.unitSuffix}）${
            alreadyInProj ? '续租' : '租赁'
          } ${target.handle} 并同步至项目群「${targetProj.name}」与「任务编排」（已入账结算台账）。`,
          timestamp: ts,
        },
      ]);

      setAuditLogs((prev) => [
        {
          id: `aud_lease_${Date.now()}`,
          category: 'order',
          title: `已${alreadyInProj ? '续租' : '租赁'}专家 Agent 隔离切片：${target.handle}（${periodMeta.label}）`,
          detail: `租期费用 ${formatUsd(priceUsd)}${periodMeta.unitSuffix}，已开启安全防火墙并派驻项目「${targetProj.name}」（零账号交易，已记入结算台账）。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [activeWorkspace, agents, projectAgentAssignments, workspaces],
  );

  const updateAgentSliceFirewall = useCallback(
    (agentId: string, patch: Partial<AgentSliceFirewallPolicy>) => {
      const target = agents.find((a) => a.id === agentId);
      const ts = nowTimeStr();
      setAgentLeases((prev) => {
        const existing = prev[agentId];
        const prevPolicy: AgentSliceFirewallPolicy = existing?.firewallPolicy || {
          workspaceScopedOnly: true,
          networkPolicy: 'allowlist',
          requireApprovalForWrite: true,
          slicePaused: false,
        };
        const nextPolicy: AgentSliceFirewallPolicy = {
          ...prevPolicy,
          ...patch,
        };
        const baseRecord: AgentLeaseRecord = existing || {
          agentId,
          period: 'month',
          priceUsd: target?.monthlyLeaseUsd || 199,
          startedAt: '已生效',
          expiresLabel: '按月切片 · 隔离运行中',
        };
        return {
          ...prev,
          [agentId]: {
            ...baseRecord,
            firewallPolicy: nextPolicy,
          },
        };
      });

      if (target) {
        const stateSummary =
          patch.slicePaused !== undefined
            ? patch.slicePaused
              ? '已熔断暂停隔离切片，阻断所有工具与会话调用'
              : '已恢复隔离切片运行'
            : '已更新租户隔离防火墙与权限边界策略';
        setAuditLogs((prev) => [
          {
            id: `aud_fw_${Date.now()}`,
            category: 'audit',
            title: `切片防火墙变更：${target.handle}`,
            detail: stateSummary,
            severity: patch.slicePaused ? 'warning' : 'info',
            timestamp: ts,
          },
          ...prev,
        ]);
      }
    },
    [agents],
  );

  const acquireSkill = useCallback(
    (skillId: string, skillName?: string) => {
      const alreadyOwned = purchasedSkillIds.includes(skillId);
      const targetSkill = marketSkills.find((s) => s.id === skillId);
      const effectiveName = skillName || targetSkill?.name || skillId;
      const isMcp = targetSkill?.kind === 'mcp';

      setPurchasedSkillIds((prev) => (prev.includes(skillId) ? prev : [skillId, ...prev]));
      if (!alreadyOwned) {
        setMarketSkills((prev) =>
          prev.map((s) => (s.id === skillId ? { ...s, installs: s.installs + 1 } : s)),
        );
      }

      const ts = nowTimeStr();
      setAuditLogs((prev) => [
        {
          id: `aud_skill_import_${Date.now()}`,
          category: 'audit',
          title: `已引入 ${isMcp ? 'MCP' : 'Skill'} 至空间：${effectiveName}`,
          detail: isMcp
            ? '已从平台能力库免费引入至「空间 → Skills / MCP」，可直接装配至自建 Agent；调用费用由 MCP 服务商自身独立结算。'
            : '已从平台能力库免费引入至「空间 → Skills / MCP」，无需购买，可直接装配至自建 Agent。',
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [marketSkills, purchasedSkillIds],
  );

  const createSpaceSkill = useCallback(
    (input: {
      name: string;
      summary: string;
      kind: SkillKind;
      category: AgentCategory;
      mcpEndpoint?: string;
      billingNote?: string;
      compatibleRuntimes?: string[];
      bindAgentIds?: string[];
    }) => {
      const cleanedName = input.name.trim();
      if (!cleanedName) return '';
      const id = `skill_custom_${Date.now().toString().slice(-6)}`;
      const slugBase =
        cleanedName
          .toLowerCase()
          .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 26) || 'team-skill';
      const prefix =
        input.kind === 'mcp' ? 'mcp' : input.kind === 'workflow' ? 'workflow' : 'team-skill';
      const slug = `${prefix}/${slugBase}`;
      const isMcp = input.kind === 'mcp';
      const author = account ? account.name : '林致远（我）';
      const runtimes =
        input.compatibleRuntimes && input.compatibleRuntimes.length > 0
          ? input.compatibleRuntimes
          : ['Claude Code', 'Codex', 'Cursor', 'Gemini CLI'];
      const cleanedBillingNote =
        input.billingNote?.trim() ||
        (isMcp
          ? '空间免费接入 · 由 MCP 自身凭证/额度结算'
          : '空间自建 · 仅本空间私有使用');

      const newSkill: MarketSkill = {
        id,
        slug,
        name: cleanedName,
        summary:
          input.summary.trim() ||
          '空间自建封装的私有基础设施能力，可在 Agents 管理中按需加载，不对外分享或交易。',
        category: input.category,
        kind: input.kind,
        origin: 'custom',
        isPrivate: true,
        mcpEndpoint: isMcp ? input.mcpEndpoint?.trim() || undefined : undefined,
        billingNote: cleanedBillingNote,
        compatibleRuntimes: runtimes,
        authorName: author,
        version: 'v1.0.0',
        installs: Math.max(1, (input.bindAgentIds || []).length),
        rating: 5.0,
        ratingTier: 'A+',
        priceUsd: 0,
        license: isMcp ? 'MCP 自身计费' : '免费开源',
        installCommand:
          isMcp ? `anx mcp install ${slug}` : `anx skill add ${slug}`,
        highlights: [
          input.summary.trim() || '空间自建标准化能力规范与工具封装',
          '归属当前空间私有基础设施，仅内部 Agent 调用，不对外分享或交易',
        ],
        readmeSnippet: `---\nname: ${slugBase}\nkind: ${input.kind}\norigin: custom\nvisibility: space-private\n${isMcp && input.mcpEndpoint ? `endpoint: ${input.mcpEndpoint.trim()}\n` : ''}---\n${input.summary.trim() || cleanedName}`,
      };

      setMarketSkills((prev) => [newSkill, ...prev]);
      setPurchasedSkillIds((prev) => (prev.includes(id) ? prev : [id, ...prev]));

      const bindIds = Array.from(new Set(input.bindAgentIds || []));
      if (bindIds.length > 0) {
        setAgents((prev) =>
          prev.map((ag) => {
            if (!bindIds.includes(ag.id) || ag.ownership !== 'private') return ag;
            const nextInstalled = Array.from(new Set([...(ag.installedSkillIds || []), id]));
            const nextSkills =
              isMcp
                ? ag.skills
                : Array.from(new Set([...ag.skills, cleanedName]));
            const nextMcps =
              isMcp
                ? Array.from(new Set([...ag.mcpTools, cleanedName]))
                : ag.mcpTools;
            return {
              ...ag,
              installedSkillIds: nextInstalled,
              skills: nextSkills,
              mcpTools: nextMcps,
            };
          }),
        );
      }

      const ts = nowTimeStr();
      setAuditLogs((prev) => [
        {
          id: `aud_space_skill_${Date.now()}`,
          category: 'audit',
          title: `新建空间自建 ${isMcp ? 'MCP' : 'Skill'}：${cleanedName}`,
          detail: `${
            bindIds.length > 0 ? `已立即装配至 ${bindIds.length} 位自建 Agent；` : ''
          }仅限当前空间私有基础设施使用（不可分享/交易）。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);

      return id;
    },
    [account],
  );

  const toggleAgentSkillBinding = useCallback(
    (agentId: string, skillId: string) => {
      const skill = marketSkills.find((s) => s.id === skillId);
      const agent = agents.find((a) => a.id === agentId);
      if (!skill || !agent || agent.ownership !== 'private') return;

      const currentlyBound = (agent.installedSkillIds || []).includes(skillId);
      setAgents((prev) =>
        prev.map((ag) => {
          if (ag.id !== agentId) return ag;
          const prevIds = ag.installedSkillIds || [];
          const nextIds = currentlyBound
            ? prevIds.filter((id) => id !== skillId)
            : Array.from(new Set([...prevIds, skillId]));
          const nextSkills =
            skill.kind === 'mcp'
              ? ag.skills
              : currentlyBound
                ? ag.skills.filter((s) => s !== skill.name)
                : Array.from(new Set([...ag.skills, skill.name]));
          const nextMcps =
            skill.kind === 'mcp'
              ? currentlyBound
                ? ag.mcpTools.filter((m) => m !== skill.name)
                : Array.from(new Set([...ag.mcpTools, skill.name]))
              : ag.mcpTools;
          return {
            ...ag,
            installedSkillIds: nextIds,
            skills: nextSkills.length > 0 ? nextSkills : ag.skills,
            mcpTools: nextMcps.length > 0 ? nextMcps : ag.mcpTools,
          };
        }),
      );
    },
    [agents, marketSkills],
  );

  const inviteTeamExpert = useCallback(
    (input: {
      expertId: string;
      relation: ExpertRelationType;
      targetWorkspaceId?: string;
      sourceZoneId?: string;
      outsourcingScope?: string;
    }) => {
      const expert = humanExperts.find((h) => h.id === input.expertId);
      if (!expert) return;
      const ts = nowTimeStr();
      const targetProj = input.targetWorkspaceId
        ? workspaces.find((w) => w.id === input.targetWorkspaceId)
        : undefined;

      setTeamExperts((prev) => {
        const existing = prev.find((m) => m.expertId === input.expertId);
        if (existing) {
          const nextWorkspaceIds = targetProj
            ? Array.from(new Set([...existing.assignedWorkspaceIds, targetProj.id]))
            : existing.assignedWorkspaceIds;
          return prev.map((m) =>
            m.expertId === input.expertId
              ? {
                  ...m,
                  relation: input.relation,
                  assignedWorkspaceIds: nextWorkspaceIds,
                  outsourcingScope: input.outsourcingScope || m.outsourcingScope,
                }
              : m,
          );
        }
        return [
          {
            expertId: input.expertId,
            relation: input.relation,
            sourceZoneId: input.sourceZoneId || expert.zoneIds[0] || activeZone.id,
            assignedWorkspaceIds: targetProj ? [targetProj.id] : [],
            outsourcingScope:
              input.outsourcingScope || expert.outsourcingDomain || expert.specialties[0] || '',
            joinedAt: '刚刚',
            status: 'active',
          },
          ...prev,
        ];
      });

      if (input.relation === 'mutual_friend') {
        const followKey = `human:${expert.name}`;
        setFollowedEntityKeys((prev) => (prev.includes(followKey) ? prev : [...prev, followKey]));
      }

      if (targetProj) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === targetProj.id
              ? {
                  ...w,
                  hiredExpertIds: Array.from(new Set([...(w.hiredExpertIds || []), input.expertId])),
                }
              : w,
          ),
        );
      }

      const relationLabel =
        input.relation === 'colleague'
          ? '同事'
          : input.relation === 'mutual_friend'
            ? '好友'
            : '项目合作';

      setAuditLogs((prev) => [
        {
          id: `aud_exp_inv_${Date.now()}`,
          category: 'order',
          title: `已将 ${expert.name} 加入合伙人（${relationLabel}）`,
          detail: targetProj
            ? `已同步派驻项目「${targetProj.name}」，可协同调度名下 Agents。`
            : `已加入「空间 → 合伙人」，可随时直连沟通或派驻项目。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [activeZone.id, humanExperts, workspaces],
  );

  const assignExpertToWorkspace = useCallback(
    (expertId: string, workspaceId: string) => {
      const expert = humanExperts.find((h) => h.id === expertId);
      const proj = workspaces.find((w) => w.id === workspaceId);
      if (!expert || !proj) return;

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                hiredExpertIds: Array.from(new Set([...(w.hiredExpertIds || []), expertId])),
              }
            : w,
        ),
      );

      setTeamExperts((prev) => {
        const exists = prev.some((m) => m.expertId === expertId);
        if (exists) {
          return prev.map((m) =>
            m.expertId === expertId
              ? {
                  ...m,
                  assignedWorkspaceIds: Array.from(new Set([...m.assignedWorkspaceIds, workspaceId])),
                }
              : m,
          );
        }
        return [
          {
            expertId,
            relation: 'project_collab',
            sourceZoneId: expert.zoneIds[0] || activeZone.id,
            assignedWorkspaceIds: [workspaceId],
            outsourcingScope: expert.outsourcingDomain || expert.specialties[0] || '',
            joinedAt: '刚刚',
            status: 'active',
          },
          ...prev,
        ];
      });
    },
    [activeZone.id, humanExperts, workspaces],
  );

  const removeExpertFromWorkspace = useCallback((expertId: string, workspaceId: string) => {
    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === workspaceId
          ? {
              ...w,
              hiredExpertIds: (w.hiredExpertIds || []).filter((id) => id !== expertId),
            }
          : w,
      ),
    );
    setTeamExperts((prev) =>
      prev.map((m) =>
        m.expertId === expertId
          ? {
              ...m,
              assignedWorkspaceIds: m.assignedWorkspaceIds.filter((id) => id !== workspaceId),
            }
          : m,
      ),
    );
  }, []);

  const updateTeamExpertRelation = useCallback(
    (expertId: string, relation: ExpertRelationType) => {
      setTeamExperts((prev) =>
        prev.map((m) => (m.expertId === expertId ? { ...m, relation } : m)),
      );
    },
    [],
  );

  const removeTeamExpert = useCallback((expertId: string) => {
    setTeamExperts((prev) => prev.filter((m) => m.expertId !== expertId));
    setWorkspaces((prev) =>
      prev.map((w) => ({
        ...w,
        hiredExpertIds: (w.hiredExpertIds || []).filter((id) => id !== expertId),
      })),
    );
  }, []);

  // ================= DEDICATED SPACE (OS NODES, CLOUD STORAGE, CLI AGENTS) =================
  const mountPrivateNode = useCallback(
    (input: {
      name: string;
      os: NodeOsType;
      osVersion: string;
      region: string;
      cpuCores: number;
      memoryGb: number;
      storageQuotaGb: number;
      description: string;
    }) => {
      const cleaned = input.name.trim();
      if (!cleaned) return '';
      const id = `node_priv_${Date.now().toString().slice(-5)}`;
      const slug = id.replace('node_priv_', '');
      const newNode: ComputeNode = {
        id,
        name: cleaned,
        os: input.os,
        osVersion: input.osVersion,
        origin: 'private',
        region: input.region.trim() || '自有设备',
        cpuCores: Math.max(2, Math.round(input.cpuCores || 8)),
        memoryGb: Math.max(4, Math.round(input.memoryGb || 16)),
        storageQuotaGb: Math.max(50, Math.round(input.storageQuotaGb || 256)),
        storageUsedGb: 12,
        status: 'online',
        endpoint: `tunnel://${input.os}-${slug}.local`,
        monthlyCostUsd: 0,
        mountedAt: '刚刚挂载',
        description:
          input.description.trim() ||
          `挂载的自有 ${input.osVersion} 设备，可在「Agent 配置」安装 Claude Code / Antigravity / Codex 等 CLI 并挂载共享存储。`,
        installedClis: [],
        mountedStorageIds: [],
      };
      setComputeNodes((prev) => [newNode, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `aud_node_${Date.now()}`,
          category: 'audit',
          title: `挂载自有设备节点「${newNode.name}」`,
          detail: `${newNode.osVersion} · ${newNode.cpuCores}C / ${newNode.memoryGb}GB · 零月租费用`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [],
  );

  const provisionCloudNode = useCallback(
    (input: {
      name: string;
      os: NodeOsType;
      osVersion: string;
      region: string;
      cpuCores: number;
      memoryGb: number;
      gpuSpec?: string;
      storageQuotaGb: number;
      monthlyCostUsd: number;
      yearlyCostUsd?: number;
      leaseBillingCycle?: NodeLeaseBillingCycle;
      description: string;
    }) => {
      const cleaned = input.name.trim();
      if (!cleaned) return '';
      const id = `node_cloud_${Date.now().toString().slice(-5)}`;
      const slug = id.replace('node_cloud_', '');
      const monthly = Math.max(0, Math.round(input.monthlyCostUsd || 59));
      const yearly = Math.max(0, Math.round(input.yearlyCostUsd ?? monthly * 10));
      const cycle: NodeLeaseBillingCycle = input.leaseBillingCycle || 'monthly';
      const newNode: ComputeNode = {
        id,
        name: cleaned,
        os: input.os,
        osVersion: input.osVersion,
        origin: 'cloud',
        region: input.region.trim() || '华东-上海云区',
        cpuCores: Math.max(4, Math.round(input.cpuCores || 8)),
        memoryGb: Math.max(8, Math.round(input.memoryGb || 32)),
        gpuSpec: input.gpuSpec?.trim() || undefined,
        storageQuotaGb: Math.max(100, Math.round(input.storageQuotaGb || 256)),
        storageUsedGb: 16,
        status: 'online',
        endpoint: `cloud://${input.os}-${slug}.agentnexus.io`,
        monthlyCostUsd: monthly,
        yearlyCostUsd: yearly,
        leaseBillingCycle: cycle,
        mountedAt: cycle === 'yearly' ? '刚刚按年租用' : '刚刚按月租用',
        description:
          input.description.trim() ||
          `云端租用的 7×24 在线 ${input.osVersion} 裸机节点，可在列表配置多路 Agent CLI 与并发沙箱。`,
        installedClis: [],
        mountedStorageIds: [],
      };
      setComputeNodes((prev) => [newNode, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `aud_cloud_${Date.now()}`,
          category: 'settlement',
          title: `${cycle === 'yearly' ? '按年' : '按月'}租用云端节点「${newNode.name}」`,
          detail: `${newNode.osVersion} · ${newNode.region} · ${newNode.cpuCores}C/${newNode.memoryGb}GB · ${
            cycle === 'yearly' ? `$${yearly}/年` : `$${monthly}/月`
          }`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [],
  );

  const toggleNodeStatus = useCallback((nodeId: string) => {
    setComputeNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, status: n.status === 'online' ? 'standby' : 'online' }
          : n,
      ),
    );
  }, []);

  const removeComputeNode = useCallback((nodeId: string) => {
    setComputeNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setAgents((prev) =>
      prev.map((a) =>
        a.hostNodeId === nodeId ? { ...a, hostNodeId: undefined, hostCliId: undefined } : a,
      ),
    );
    setStorageVolumes((prev) =>
      prev.map((v) => ({
        ...v,
        boundNodeIds: v.boundNodeIds.filter((id) => id !== nodeId),
      })),
    );
    setZones((prev) =>
      prev.map((z) =>
        z.resourceGrants?.some((g) => g.resourceKind === 'node' && g.resourceId === nodeId)
          ? {
              ...z,
              resourceGrants: z.resourceGrants.filter(
                (g) => !(g.resourceKind === 'node' && g.resourceId === nodeId),
              ),
            }
          : z,
      ),
    );
  }, []);

  const createStorageVolume = useCallback(
    (input: {
      name: string;
      tierLabel: string;
      region: string;
      quotaGb: number;
      billingMode: StorageBillingMode;
      priceUsd: number;
      encrypted: boolean;
      boundNodeIds: string[];
      boundProjectIds: string[];
    }) => {
      const cleaned = input.name.trim();
      if (!cleaned) return '';
      const id = `vol_${Date.now().toString().slice(-5)}`;
      const newVol: StorageVolume = {
        id,
        name: cleaned,
        tierLabel: input.tierLabel,
        region: input.region || '华东-上海多可用区',
        quotaGb: Math.max(50, Math.round(input.quotaGb || 200)),
        usedGb: 2,
        billingMode: input.billingMode,
        priceUsd: Math.max(0, Math.round(input.priceUsd)),
        encrypted: input.encrypted,
        mountPath: `cloud://space-storage/${id}`,
        boundNodeIds: input.boundNodeIds,
        boundProjectIds: input.boundProjectIds,
        updatedAt: '刚刚开通',
      };
      setStorageVolumes((prev) => [newVol, ...prev]);
      if (input.boundNodeIds.length > 0) {
        setComputeNodes((prev) =>
          prev.map((n) =>
            input.boundNodeIds.includes(n.id)
              ? {
                  ...n,
                  mountedStorageIds: Array.from(new Set([...n.mountedStorageIds, id])),
                }
              : n,
          ),
        );
      }
      setAuditLogs((prev) => [
        {
          id: `aud_vol_${Date.now()}`,
          category: 'settlement',
          title: `${input.billingMode === 'permanent' ? '购买永久云存储' : '租用云存储'}「${newVol.name}」`,
          detail: `${newVol.quotaGb}GB · ${
            newVol.billingMode === 'permanent'
              ? `$${newVol.priceUsd} 永久买断`
              : `$${newVol.priceUsd}/月`
          } · 供多 Agent 共同读写`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [],
  );

  const expandStorageVolume = useCallback((volumeId: string, addGb: number) => {
    setStorageVolumes((prev) =>
      prev.map((v) =>
        v.id === volumeId
          ? { ...v, quotaGb: v.quotaGb + Math.max(50, addGb), updatedAt: '刚刚扩容' }
          : v,
      ),
    );
  }, []);

  const addNodeCli = useCallback(
    (
      nodeId: string,
      input: {
        cliTool: CliToolType;
        runtimeAgent: string;
        authMode: CliAuthMode;
        credentialLabel: string;
        concurrency: number;
      },
    ) => {
      const node = computeNodes.find((n) => n.id === nodeId);
      if (!node) return '';
      const cliVersionMap: Record<CliToolType, string> = {
        claude_code: 'v1.4.2',
        antigravity: 'v2.1.0',
        codex: 'v0.38.0',
        gemini_cli: 'v0.9.4',
        qoder: 'v1.2.0',
      };
      const id = `cli_${Date.now().toString().slice(-5)}`;
      const cleanCred = input.credentialLabel.trim();
      const entry: NodeCliEntry = {
        id,
        cliTool: input.cliTool,
        runtimeAgent: input.runtimeAgent,
        cliVersion: cliVersionMap[input.cliTool] || 'v1.0.0',
        authMode: input.authMode,
        credentialLabel:
          cleanCred ||
          (input.authMode === 'account_oauth' ? 'ronnie.shi@workspace.io' : 'sk-cli-••••••9a1f'),
        authStatus: 'connected',
        concurrency: Math.min(16, Math.max(1, Math.round(input.concurrency || 2))),
        enabled: true,
      };
      setComputeNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId ? { ...n, installedClis: [...n.installedClis, entry] } : n,
        ),
      );
      setAuditLogs((prev) => [
        {
          id: `aud_cli_add_${Date.now()}`,
          category: 'audit',
          title: `节点「${node.name}」新增 ${entry.runtimeAgent} CLI`,
          detail: `${entry.concurrency} 路并发 · ${
            entry.authMode === 'account_oauth' ? '账号登录' : 'API Key'
          }（模型由各 Agent 专家独立指定）`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [computeNodes],
  );

  const updateNodeCli = useCallback(
    (nodeId: string, cliId: string, patch: Partial<Omit<NodeCliEntry, 'id'>>) => {
      setComputeNodes((prev) =>
        prev.map((n) => {
          if (n.id !== nodeId) return n;
          return {
            ...n,
            installedClis: n.installedClis.map((cli) =>
              cli.id === cliId
                ? {
                    ...cli,
                    ...patch,
                    concurrency:
                      patch.concurrency !== undefined
                        ? Math.min(16, Math.max(1, Math.round(patch.concurrency)))
                        : cli.concurrency,
                  }
                : cli,
            ),
          };
        }),
      );
      // Sync CLI auth & concurrency only; each Expert Agent keeps its own independent model choice
      setAgents((prev) =>
        prev.map((ag) => {
          if (ag.hostCliId !== cliId) return ag;
          const nextConcurrency =
            patch.concurrency !== undefined
              ? Math.min(16, Math.max(1, Math.round(patch.concurrency)))
              : ag.cliConfig?.concurrency;
          return {
            ...ag,
            cliConfig: ag.cliConfig
              ? {
                  ...ag.cliConfig,
                  authMode: patch.authMode ?? ag.cliConfig.authMode,
                  credentialLabel: patch.credentialLabel ?? ag.cliConfig.credentialLabel,
                  concurrency: nextConcurrency ?? ag.cliConfig.concurrency,
                }
              : ag.cliConfig,
          };
        }),
      );
    },
    [],
  );

  const removeNodeCli = useCallback((nodeId: string, cliId: string) => {
    setComputeNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? { ...n, installedClis: n.installedClis.filter((c) => c.id !== cliId) }
          : n,
      ),
    );
    setAgents((prev) =>
      prev.map((ag) => (ag.hostCliId === cliId ? { ...ag, hostCliId: undefined } : ag)),
    );
  }, []);

  const toggleNodeStorageMount = useCallback((nodeId: string, volumeId: string) => {
    let mountedNow = false;
    setComputeNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const exists = n.mountedStorageIds.includes(volumeId);
        mountedNow = !exists;
        return {
          ...n,
          mountedStorageIds: exists
            ? n.mountedStorageIds.filter((id) => id !== volumeId)
            : [...n.mountedStorageIds, volumeId],
        };
      }),
    );
    setStorageVolumes((prev) =>
      prev.map((v) => {
        if (v.id !== volumeId) return v;
        const exists = v.boundNodeIds.includes(nodeId);
        return {
          ...v,
          boundNodeIds: exists
            ? v.boundNodeIds.filter((id) => id !== nodeId)
            : [...v.boundNodeIds, nodeId],
          updatedAt: mountedNow ? '刚刚挂载' : '刚刚卸载',
        };
      }),
    );
  }, []);

  const deployAgentOnNode = useCallback(
    (input: {
      nodeId: string;
      handle: string;
      name: string;
      title: string;
      category: AgentCategory;
      cliTool: CliToolType;
      runtimeAgent: string;
      defaultModel: string;
      authMode: CliAuthMode;
      credentialLabel: string;
      concurrency: number;
      storageVolumeId?: string;
      skills: string[];
      bio: string;
      bindToProjectId?: string;
    }) => {
      const node = computeNodes.find((n) => n.id === input.nodeId);
      const cleanedName = input.name.trim() || input.handle.replace(/^@/, '').trim();
      if (!node || !cleanedName) return '';
      const rawHandle = input.handle.trim() || cleanedName;
      const normalizedHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
      const id = `agent_space_${Date.now().toString().slice(-5)}`;
      const accents = ['#0284c7', '#4f46e5', '#0f766e', '#7c3aed', '#b45309'];
      const accent = accents[agents.length % accents.length];
      const code =
        cleanedName.replace(/[^A-Za-z0-9\u4e00-\u9fa5]/g, '').slice(0, 2).toUpperCase() || 'AG';

      const cliVersionMap: Record<CliToolType, string> = {
        claude_code: 'v1.4.2',
        antigravity: 'v2.1.0',
        codex: 'v0.38.0',
        gemini_cli: 'v0.9.4',
        qoder: 'v1.2.0',
      };

      const cleanCred = input.credentialLabel.trim();
      const newAgent: ExpertAgent = {
        id,
        handle: normalizedHandle,
        name: cleanedName,
        title: input.title.trim() || `${input.runtimeAgent} CLI 节点实例`,
        category: input.category,
        region: node.region,
        nodeTier: node.origin === 'cloud' ? 'official-cloud' : 'idle-peer',
        serviceMode: 'pure-agent',
        ownership: 'private',
        ownerHumanId: 'human_me',
        ownerHumanName: account?.name || '我（个人节点）',
        ownerHumanTitle: '节点负责人',
        listedZoneIds: [],
        isListedInMarket: false,
        runtimeAgent: input.runtimeAgent,
        defaultModel: input.defaultModel,
        engineModel: `${input.runtimeAgent} CLI (${input.defaultModel})`,
        skills: input.skills.length > 0 ? input.skills : ['CLI 自动化编码', '多路并发交付'],
        mcpTools: ['Cloud Work Storage', 'Git CLI'],
        projectPriceUsd: 0,
        bio:
          input.bio.trim() ||
          `配置在「${node.name}」的 ${input.runtimeAgent} CLI 专业 Agent，支持 ${Math.max(
            1,
            input.concurrency,
          )} 路并发并自动调度隔离环境。`,
        avatarAccent: accent,
        avatarCode: code,
        hostNodeId: node.id,
        cliConfig: {
          cliTool: input.cliTool,
          cliVersion: cliVersionMap[input.cliTool] || 'v1.0.0',
          authMode: input.authMode,
          credentialLabel:
            cleanCred ||
            (input.authMode === 'account_oauth' ? 'workspace-pro@account' : 'sk-cli-••••••9a1f'),
          authStatus: 'connected',
          concurrency: Math.min(16, Math.max(1, Math.round(input.concurrency || 2))),
          activeSlots: 0,
          storageVolumeId: input.storageVolumeId || storageVolumes[0]?.id,
        },
        isOnlineForOrders: node.status === 'online',
        performance: {
          completedProjects: 0,
          successRate: 100,
          reputationScore: 95,
          repeatHireRate: 100,
          avgDeliveryDays: 1.0,
          rating: 5.0,
          capabilityTier: 'A 级专业',
          demandStatus: '档期充裕',
          demandNote: `运行于 ${node.name}`,
          pricingBasis: '自有/租用节点 CLI 实例，按自身账号或 Key 配额消耗',
          recentReviews: [],
        },
      };

      setAgents((prev) => [newAgent, ...prev]);
      if (input.bindToProjectId) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === input.bindToProjectId
              ? {
                  ...w,
                  hiredAgentIds: Array.from(new Set([...w.hiredAgentIds, id])),
                }
              : w,
          ),
        );
      }
      setAuditLogs((prev) => [
        {
          id: `aud_dep_${Date.now()}`,
          category: 'audit',
          title: `配置节点 CLI Agent：${newAgent.handle}`,
          detail: `节点 ${node.name} · ${newAgent.runtimeAgent} CLI · ${
            newAgent.cliConfig?.concurrency || 1
          } 路并发`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
      return id;
    },
    [account?.name, agents.length, computeNodes, storageVolumes],
  );

  const assignAgentHostNode = useCallback((agentId: string, nodeId: string | undefined) => {
    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, hostNodeId: nodeId } : a)),
    );
  }, []);

  const updateAgentCliConfig = useCallback(
    (agentId: string, patch: Partial<NodeCliConfig>) => {
      setAgents((prev) =>
        prev.map((a) => {
          if (a.id !== agentId) return a;
          const base: NodeCliConfig = a.cliConfig || {
            cliTool:
              a.runtimeAgent === 'Antigravity'
                ? 'antigravity'
                : a.runtimeAgent === 'Codex'
                  ? 'codex'
                  : a.runtimeAgent === 'Gemini CLI'
                    ? 'gemini_cli'
                    : 'claude_code',
            cliVersion: 'v1.4.2',
            authMode: 'account_oauth',
            credentialLabel: 'ronnie.shi@workspace.io',
            authStatus: 'connected',
            concurrency: 2,
            activeSlots: 0,
            storageVolumeId: storageVolumes[0]?.id,
          };
          return {
            ...a,
            cliConfig: {
              ...base,
              ...patch,
              concurrency:
                patch.concurrency !== undefined
                  ? Math.min(16, Math.max(1, Math.round(patch.concurrency)))
                  : base.concurrency,
            },
          };
        }),
      );
    },
    [storageVolumes],
  );

  // ================= WORK PROJECT LIFECYCLE & STAGE PIPELINE ORCHESTRATION =================
  const updateProjectLifecycle = useCallback(
    (workspaceId: string, status: ProjectLifecycleStatus) => {
      const today = new Date().toISOString().slice(0, 10);
      const ts = nowTimeStr();
      const proj = workspaces.find((w) => w.id === workspaceId);

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                lifecycleStatus: status,
                completedAt:
                  status === 'active' || status === 'recruiting'
                    ? undefined
                    : w.completedAt || today,
              }
            : w,
        ),
      );

      if (proj?.linkedOpportunityId) {
        setZoneProjects((prev) =>
          prev.map((p) =>
            p.id === proj.linkedOpportunityId
              ? {
                  ...p,
                  status: status === 'recruiting' ? 'open' : 'claimed',
                }
              : p,
          ),
        );
      }

      if (proj) {
        const labelMap: Record<ProjectLifecycleStatus, string> = {
          recruiting: '招募中',
          active: '实施中',
          completed: '已完结',
          archived: '已归档',
        };
        const label = labelMap[status];
        const msgText =
          status === 'active'
            ? proj.lifecycleStatus === 'recruiting'
              ? '项目已结束招募并正式进入「实施中」，公域招募入口已关闭，可开始拆解工作卡片与协作交付。'
              : '项目群已重新激活为「实施中」，恢复群聊派单与任务协作。'
            : status === 'recruiting'
              ? '项目状态已切换为「招募中」，公域承接申请与咨询入口重新开放。'
              : status === 'completed'
                ? '项目已验收并标记为「已完结」，任务与对话已锁定只读，可随时执行归档或重新激活。'
                : '项目已转为「已归档」，完整对话与 Artifacts 产物已留存备查。';

        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_life_${Date.now()}`,
            sessionId: workspaceId,
            senderType: 'system',
            senderId: 'system_lifecycle',
            senderName: '项目生命周期同步',
            senderHandle: '@System',
            content: msgText,
            timestamp: ts,
          },
        ]);

        setAuditLogs((prev) => [
          {
            id: `aud_life_${Date.now()}`,
            category: 'audit',
            title: `项目状态变更：${proj.name}`,
            detail: `生命周期已更新为「${label}」。`,
            severity: 'info',
            timestamp: ts,
          },
          ...prev,
        ]);
      }
    },
    [workspaces],
  );

  const submitProjectApplication = useCallback(
    (input: {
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
    }) => {
      const opp = zoneProjects.find((p) => p.id === input.projectId);
      const ts = nowTimeStr();
      const targetWorkspaceId = opp?.linkedWorkspaceId || input.projectId;
      const cleanName = input.applicantName?.trim() || account?.name || 'Ronnie';
      const cleanRole =
        input.applicantRole?.trim() ||
        (input.kind === 'agent_service'
          ? '派驻 Agent 服务'
          : input.kind === 'fde_outsourcing'
            ? 'FDE 外包承接'
            : '需求咨询');

      const matchedAgent = input.agentId ? agents.find((a) => a.id === input.agentId) : undefined;
      const computedAssessment: ProjectApplicationAiAssessment | undefined =
        input.aiAssessment ||
        (opp && input.kind !== 'consult'
          ? evaluateProjectApplication({
              project: opp,
              kind: input.kind,
              agent: matchedAgent,
              quoteUsd: input.quoteUsd,
              deliveryDays: input.deliveryDays,
              note: input.note,
            })
          : undefined);

      const newApp: ProjectRecruitmentApplication = {
        id: `papp_${Date.now().toString().slice(-6)}`,
        projectId: input.projectId,
        workspaceId: targetWorkspaceId,
        applicantName: cleanName,
        applicantRole: cleanRole,
        kind: input.kind,
        agentId: input.agentId,
        agentHandle: input.agentHandle,
        quoteUsd: input.quoteUsd,
        deliveryDays: input.deliveryDays,
        note: input.note.trim(),
        timestamp: ts,
        status: 'pending',
        aiAssessment: computedAssessment,
      };

      setProjectApplications((prev) => ({
        ...prev,
        [targetWorkspaceId]: [newApp, ...(prev[targetWorkspaceId] || [])],
      }));

      // Only AI-screened candidates (not raw consultations or AI-filtered noise) are reported to the private recruiting Project Channel by @Nexa
      if (opp?.linkedWorkspaceId && input.kind !== 'consult' && computedAssessment?.verdict !== 'filtered') {
        const modeLabel =
          input.kind === 'agent_service'
            ? `派驻 Agent${input.agentHandle ? `（${input.agentHandle}）` : ''}`
            : 'FDE 外包承接';
        const quoteStr =
          input.quoteUsd && input.deliveryDays
            ? ` · 报价 ${formatUsd(input.quoteUsd)} / ${input.deliveryDays} 天`
            : '';
        const scoreTag = computedAssessment
          ? `【AI 匹配 ${computedAssessment.matchScore} 分 · ${computedAssessment.verdictLabel}】`
          : '';
        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_papp_${Date.now()}`,
            sessionId: opp.linkedWorkspaceId!,
            senderType: 'butler',
            senderId: 'butler',
            senderName: 'Nexa 撮合助理',
            senderHandle: '@Nexa',
            content: `${scoreTag}已完成「${cleanName}」的${modeLabel}初筛${quoteStr}，已推入上方 AI 候选队列。${computedAssessment?.summary || input.note.trim()}`,
            timestamp: ts,
          },
        ]);
      }

      setAuditLogs((prev) => [
        {
          id: `aud_papp_${Date.now()}`,
          category: 'order',
          title: `AI 撮合评估：${opp?.title || input.projectId}`,
          detail: `${cleanName}（${cleanRole}）· ${computedAssessment ? `AI 匹配 ${computedAssessment.matchScore} 分（${computedAssessment.verdictLabel}）` : '已记录'}`,
          severity: computedAssessment?.verdict === 'filtered' ? 'info' : 'success',
          timestamp: ts,
        },
        ...prev,
      ]);

      const currentUserNameSet = new Set<string>(['Ronnie', '林致远', '林致远（我）', '我']);
      if (account?.name) currentUserNameSet.add(account.name);
      const isSubmittedByMe = currentUserNameSet.has(cleanName);
      const projectTitle = opp?.title || input.projectId;
      const quoteBadge =
        input.quoteUsd && input.deliveryDays
          ? `${formatUsd(input.quoteUsd)} / ${input.deliveryDays} 天`
          : undefined;
      if (isSubmittedByMe) {
        appendAssistantNotice({
          category: 'order',
          topic: 'project',
          content:
            input.kind === 'consult'
              ? `已记录你对项目「${projectTitle}」的需求咨询，对方回复后将第一时间汇总至此会话。`
              : `已为你递交项目「${projectTitle}」的${cleanRole}申请${computedAssessment ? `（AI 匹配 ${computedAssessment.matchScore} 分 · ${computedAssessment.verdictLabel}）` : ''}，录用进展将同步追踪。`,
          timestamp: ts,
          cards: [
            {
              id: `card_papp_out_${Date.now().toString().slice(-5)}`,
              category: 'order',
              topic: 'project',
              title: `${input.kind === 'consult' ? '项目咨询已发送' : '我的项目申请'}：${projectTitle}`,
              detail: `${cleanRole}${quoteBadge ? ` · ${quoteBadge}` : ''}｜${input.note.trim().slice(0, 72)}`,
              metricLabel: computedAssessment
                ? `AI ${computedAssessment.matchScore} 分 · 待发起人确认`
                : '待发起人回复',
              actionLabel: opp?.linkedWorkspaceId ? '查看项目群' : undefined,
              actionTarget: opp?.linkedWorkspaceId
                ? { type: 'open_project_chat', projectId: opp.linkedWorkspaceId }
                : undefined,
            },
          ],
        });
      } else if (input.kind !== 'consult') {
        appendAssistantNotice({
          category: 'approval',
          topic: 'project',
          content: `收到新的项目承接申请：「${cleanName}」（${cleanRole}）申请承接「${projectTitle}」${computedAssessment ? `，AI 匹配 ${computedAssessment.matchScore} 分（${computedAssessment.verdictLabel}）` : ''}，可直接点击下方卡片审批。`,
          timestamp: ts,
          cards: [
            {
              id: `card_papp_in_${Date.now().toString().slice(-5)}`,
              category: 'approval',
              topic: 'project',
              title: `项目招募待审批：${cleanName} → ${projectTitle}`,
              detail: `${cleanRole}${quoteBadge ? ` · ${quoteBadge}` : ''}｜${input.note.trim().slice(0, 80)}`,
              metricLabel: computedAssessment
                ? `AI ${computedAssessment.matchScore} 分`
                : quoteBadge || '待审批',
              actionLabel: '录用进群',
              actionTarget: {
                type: 'project_application',
                workspaceId: targetWorkspaceId,
                applicationId: newApp.id,
              },
            },
          ],
        });
      }

      return newApp.id;
    },
    [account, agents, appendAssistantNotice, zoneProjects],
  );

  const acceptProjectApplication = useCallback(
    (workspaceId: string, applicationId: string) => {
      const list = projectApplications[workspaceId] || [];
      const target = list.find((a) => a.id === applicationId);
      if (!target || target.status !== 'pending') return;
      const ts = nowTimeStr();
      const proj = workspaces.find((w) => w.id === workspaceId);

      setProjectApplications((prev) => ({
        ...prev,
        [workspaceId]: (prev[workspaceId] || []).map((a) =>
          a.id === applicationId ? { ...a, status: 'accepted' } : a,
        ),
      }));

      setWorkspaces((prev) =>
        prev.map((w) => {
          if (w.id !== workspaceId) return w;
          const nextAgentIds =
            target.agentId && !w.hiredAgentIds.includes(target.agentId)
              ? [...w.hiredAgentIds, target.agentId]
              : w.hiredAgentIds;
          return {
            ...w,
            lifecycleStatus: 'active',
            hiredAgentIds: nextAgentIds,
            spentUsd: target.quoteUsd ? Math.max(w.spentUsd, target.quoteUsd) : w.spentUsd,
          };
        }),
      );

      if (target.agentId) {
        const hiredAg = agents.find((a) => a.id === target.agentId);
        if (hiredAg) {
          setProjectAgentAssignments((prev) => {
            const cur = prev[workspaceId] || [];
            if (cur.some((item) => item.agentId === hiredAg.id)) return prev;
            const stages = getDefaultStagesForAgentCategory(hiredAg.category);
            return {
              ...prev,
              [workspaceId]: [
                ...cur,
                {
                  agentId: hiredAg.id,
                  stages,
                  roleNote: hiredAg.title,
                  handoffMode: stages.includes('development') ? 'auto' : 'manual',
                },
              ],
            };
          });
        }
      }

      if (proj?.linkedOpportunityId) {
        setZoneProjects((prev) =>
          prev.map((p) =>
            p.id === proj.linkedOpportunityId ? { ...p, status: 'claimed' } : p,
          ),
        );
      }

      // Auto-sync accepted project collaborator into 空间 → 合伙人 (project_collab)
      const matchedHuman = humanExperts.find((h) => h.name === target.applicantName);
      const partnerExpertId = matchedHuman?.id || `human_collab_${target.id.slice(-5)}`;
      if (!matchedHuman) {
        setHumanExperts((prev) => [
          ...prev,
          {
            id: partnerExpertId,
            name: target.applicantName,
            title: target.applicantRole,
            principalType: target.kind === 'fde_outsourcing' ? 'fde' : 'aibuilder',
            category: 'engineering',
            bio: target.note,
            outsourcingDomain: proj?.name ? `项目合作：${proj.name}` : target.applicantRole,
            primaryZoneId: proj?.sourceZoneId || 'zone_my_company',
            zoneIds: [proj?.sourceZoneId || 'zone_my_company'],
            avatarInitials: target.applicantName.slice(0, 2),
            avatarAccent: '#0284c7',
            reputationScore: target.aiAssessment?.matchScore || 91,
            completedProjects: 4,
            specialties: [target.applicantRole, '项目交付'],
          },
        ]);
      }
      setTeamExperts((prev) => {
        const existing = prev.find((m) => m.expertId === partnerExpertId);
        if (existing) {
          return prev.map((m) =>
            m.expertId === partnerExpertId
              ? {
                  ...m,
                  assignedWorkspaceIds: m.assignedWorkspaceIds.includes(workspaceId)
                    ? m.assignedWorkspaceIds
                    : [...m.assignedWorkspaceIds, workspaceId],
                }
              : m,
          );
        }
        return [
          {
            expertId: partnerExpertId,
            relation: 'project_collab',
            sourceZoneId: proj?.sourceZoneId,
            assignedWorkspaceIds: [workspaceId],
            outsourcingScope: proj?.name || target.applicantRole,
            joinedAt: ts,
          },
          ...prev,
        ];
      });

      const quoteInfo =
        target.quoteUsd && target.deliveryDays
          ? `（签约报价 ${formatUsd(target.quoteUsd)} · 周期 ${target.deliveryDays} 天）`
          : '';
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_acc_${Date.now()}`,
          sessionId: workspaceId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: 'Nexa 助理',
          senderHandle: '@Nexa',
          content: `已确认录用「${target.applicantName}」${target.agentHandle ? `（${target.agentHandle}）` : ''}${quoteInfo}！公域招募已自动关闭，项目群状态切换为「实施中」，对方已自动沉淀至「空间 → 合伙人」。`,
          timestamp: ts,
        },
      ]);

      setAssistantMessages((prev) => [
        ...prev.map((m) =>
          m.cards
            ? {
                ...m,
                cards: m.cards.map((c) =>
                  c.actionTarget?.type === 'project_application' &&
                  c.actionTarget.applicationId === applicationId
                    ? { ...c, resolved: true, resolvedLabel: '已录用进群' }
                    : c,
                ),
              }
            : m,
        ),
        {
          id: `asst_papp_acc_${Date.now()}`,
          sender: 'assistant',
          category: 'approval',
          topic: 'project',
          content: `已确认录用「${target.applicantName}」承接「${proj?.name || workspaceId}」${quoteInfo}，公域招募已关闭并自动同步至「空间 → 合伙人」。`,
          timestamp: ts,
          cards: [
            {
              id: `card_papp_open_${Date.now().toString().slice(-5)}`,
              category: 'order',
              topic: 'project',
              title: `项目已转入实施中：${proj?.name || workspaceId}`,
              detail: `合作方：${target.applicantName}${target.agentHandle ? `（${target.agentHandle}）` : ''}，已入群就绪。`,
              metricLabel: '实施中',
              actionLabel: '进入项目群',
              actionTarget: { type: 'open_project_chat', projectId: workspaceId },
            },
          ],
        },
      ]);

      setAuditLogs((prev) => [
        {
          id: `aud_acc_${Date.now()}`,
          category: 'order',
          title: `确认录用并立项实施：${proj?.name || workspaceId}`,
          detail: `已录用「${target.applicantName}」${quoteInfo}，项目从招募中转入实施中并同步至空间合伙人。`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [agents, humanExperts, projectApplications, workspaces],
  );

  const declineProjectApplication = useCallback(
    (workspaceId: string, applicationId: string) => {
      const list = projectApplications[workspaceId] || [];
      const target = list.find((a) => a.id === applicationId);
      if (!target || target.status !== 'pending') return;
      const ts = nowTimeStr();
      const proj = workspaces.find((w) => w.id === workspaceId);

      setProjectApplications((prev) => ({
        ...prev,
        [workspaceId]: (prev[workspaceId] || []).map((a) =>
          a.id === applicationId ? { ...a, status: 'declined' } : a,
        ),
      }));

      setAssistantMessages((prev) => [
        ...prev.map((m) =>
          m.cards
            ? {
                ...m,
                cards: m.cards.map((c) =>
                  c.actionTarget?.type === 'project_application' &&
                  c.actionTarget.applicationId === applicationId
                    ? { ...c, resolved: true, resolvedLabel: '已婉拒' }
                    : c,
                ),
              }
            : m,
        ),
        {
          id: `asst_papp_dec_${Date.now()}`,
          sender: 'assistant',
          category: 'approval',
          topic: 'project',
          content: `已婉拒「${target.applicantName}」对项目「${proj?.name || workspaceId}」的承接申请，其余候选人与公域招募保持开放。`,
          timestamp: ts,
        },
      ]);

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_dec_${Date.now()}`,
          sessionId: workspaceId,
          senderType: 'system',
          senderId: 'system_market',
          senderName: '招募队列记录',
          senderHandle: '@MarketSync',
          content: `已婉拒「${target.applicantName}」的申请，其余候选与公域招募保持开放。`,
          timestamp: ts,
        },
      ]);
    },
    [projectApplications, workspaces],
  );

  const updateProjectSettings = useCallback(
    (
      workspaceId: string,
      patch: Partial<Pick<ProjectWorkspace, 'name' | 'goal' | 'budgetCapUsd' | 'sourceZoneId'>>,
    ) => {
      setWorkspaces((prev) =>
        prev.map((w) => {
          if (w.id !== workspaceId) return w;
          const nextName = patch.name !== undefined ? patch.name.trim() || w.name : w.name;
          const nextGoal = patch.goal !== undefined ? patch.goal.trim() || w.goal : w.goal;
          const nextBudget =
            patch.budgetCapUsd !== undefined
              ? Math.max(0, Math.round(Number(patch.budgetCapUsd) || 0))
              : w.budgetCapUsd;
          const nextSourceZoneId =
            patch.sourceZoneId !== undefined ? patch.sourceZoneId || undefined : w.sourceZoneId;
          return {
            ...w,
            name: nextName,
            goal: nextGoal,
            budgetCapUsd: nextBudget,
            sourceZoneId: nextSourceZoneId,
          };
        }),
      );
      const proj = workspaces.find((w) => w.id === workspaceId);
      if (proj) {
        setAuditLogs((prev) => [
          {
            id: `aud_proj_cfg_${Date.now()}`,
            category: 'audit',
            title: `已更新项目基础配置：${patch.name?.trim() || proj.name}`,
            detail:
              patch.budgetCapUsd !== undefined
                ? `项目预算上限调整为 $${Math.max(0, Math.round(Number(patch.budgetCapUsd) || 0)).toLocaleString()}。`
                : '项目名称、目标范围或关联社区已同步保存。',
            severity: 'info',
            timestamp: nowTimeStr(),
          },
          ...prev,
        ]);
      }
    },
    [workspaces],
  );

  const updateProjectBackupArchive = useCallback(
    (workspaceId: string, enabled: boolean, volumeId?: string) => {
      const targetVolId = enabled ? volumeId || storageVolumes[0]?.id : undefined;
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                backupArchiveEnabled: enabled,
                backupStorageVolumeId: enabled
                  ? targetVolId || w.backupStorageVolumeId
                  : w.backupStorageVolumeId,
              }
            : w,
        ),
      );
      setStorageVolumes((prev) =>
        prev.map((v) => {
          const withoutProj = v.boundProjectIds.filter((id) => id !== workspaceId);
          if (enabled && targetVolId && v.id === targetVolId) {
            return { ...v, boundProjectIds: [...withoutProj, workspaceId] };
          }
          return { ...v, boundProjectIds: withoutProj };
        }),
      );
      const proj = workspaces.find((w) => w.id === workspaceId);
      const vol = targetVolId ? storageVolumes.find((v) => v.id === targetVolId) : undefined;
      if (proj) {
        setAuditLogs((prev) => [
          {
            id: `aud_backup_${Date.now()}`,
            category: 'audit',
            title: enabled
              ? `已开启项目单向私有归档：${proj.name}`
              : `已关闭项目私有归档：${proj.name}`,
            detail: enabled
              ? `项目产出与会话记录将单向备份至空间存储「${vol?.name || '默认存储卷'}」（仅本空间可见，对外隔离）。`
              : '已停止自动向空间存储卷单向归档，项目仍保留在平台隔离工作区中。',
            severity: 'info',
            timestamp: nowTimeStr(),
          },
          ...prev,
        ]);
      }
    },
    [storageVolumes, workspaces],
  );

  // ================= COMMUNITY RESOURCES & 3-TIER ENTITLEMENT GOVERNANCE =================
  const grantCommunityResource = useCallback(
    (
      zoneId: string,
      input: {
        resourceKind: CommunityResourceKind;
        resourceId: string;
        accessLevel: CommunityResourceAccessLevel;
        quotaNote?: string;
      },
    ) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      if (!targetZone) return;
      const ts = nowTimeStr();
      const granter = account?.name || '林致远（我）';
      const defaultQuota =
        input.accessLevel === 'owner_only'
          ? '仅主理层可管理与使用'
          : input.accessLevel === 'all_members'
            ? '全员开放 · 普通成员限额使用'
            : '核心成员及以上按配额使用';

      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          const existing = z.resourceGrants || [];
          if (
            existing.some(
              (g) =>
                g.resourceKind === input.resourceKind && g.resourceId === input.resourceId,
            )
          ) {
            return z;
          }
          const nextGrant: CommunityResourceGrant = {
            id: `grant_${Date.now().toString().slice(-6)}`,
            resourceKind: input.resourceKind,
            resourceId: input.resourceId,
            accessLevel: input.accessLevel,
            quotaNote: input.quotaNote?.trim() || defaultQuota,
            enabled: true,
            grantedBy: granter,
            grantedAt: ts,
          };
          return { ...z, resourceGrants: [nextGrant, ...existing] };
        }),
      );

      setAuditLogs((prev) => [
        {
          id: `aud_res_grant_${Date.now()}`,
          category: 'general',
          title: `社区资源授权：已挂载至「${targetZone.name}」`,
          detail: `${input.resourceKind === 'node' ? '算力节点' : input.resourceKind === 'volume' ? '共享存储' : 'Skills / MCP'} · ${input.quotaNote?.trim() || defaultQuota}`,
          severity: 'success',
          timestamp: ts,
        },
        ...prev,
      ]);
    },
    [account?.name, zones],
  );

  const updateCommunityResourceGrant = useCallback(
    (
      zoneId: string,
      grantId: string,
      patch: Partial<Pick<CommunityResourceGrant, 'accessLevel' | 'quotaNote' | 'enabled'>>,
    ) => {
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          return {
            ...z,
            resourceGrants: (z.resourceGrants || []).map((g) =>
              g.id === grantId ? { ...g, ...patch } : g,
            ),
          };
        }),
      );
    },
    [],
  );

  const revokeCommunityResourceGrant = useCallback(
    (zoneId: string, grantId: string) => {
      const targetZone = zones.find((z) => z.id === zoneId);
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          return {
            ...z,
            resourceGrants: (z.resourceGrants || []).filter((g) => g.id !== grantId),
          };
        }),
      );
      if (targetZone) {
        setAuditLogs((prev) => [
          {
            id: `aud_res_revoke_${Date.now()}`,
            category: 'audit',
            title: `已撤销社区资源授权：${targetZone.name}`,
            detail: '该资源已从社区共享池移除，个人空间原资产不受影响。',
            severity: 'info',
            timestamp: nowTimeStr(),
          },
          ...prev,
        ]);
      }
    },
    [zones],
  );

  const updateCommunityTierEntitlement = useCallback(
    (
      zoneId: string,
      tier: SpaceMemberRole,
      patch: Partial<Omit<CommunityTierEntitlementPolicy, 'tier'>>,
    ) => {
      setZones((prev) =>
        prev.map((z) => {
          if (z.id !== zoneId) return z;
          const base = z.tierEntitlements || buildDefaultTierEntitlements(z.orgCategory);
          return {
            ...z,
            tierEntitlements: {
              ...base,
              [tier]: {
                ...base[tier],
                ...patch,
                tier,
              },
            },
          };
        }),
      );
    },
    [],
  );

  const applyCommunityEntitlementPreset = useCallback(
    (zoneId: string, presetCategory: CommunityOrgCategory) => {
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId
            ? {
                ...z,
                tierEntitlements: buildDefaultTierEntitlements(presetCategory),
              }
            : z,
        ),
      );
    },
    [],
  );

  const updateProjectStageSlot = useCallback(
    (projectId: string, stage: WorkCardType, patch: Partial<Omit<ProjectStageSlot, 'stage'>>) => {
      setProjectPipelines((prev) => {
        const existing = prev[projectId] || getDefaultProjectPipelineSlots();
        return {
          ...prev,
          [projectId]: existing.map((slot) =>
            slot.stage === stage ? { ...slot, ...patch } : slot,
          ),
        };
      });

      // Bidirectional sync: when a stage's bound Agent changes in Work Orchestration,
      // sync the agent into the project's roster and update unfinished tasks in that stage on the Kanban board.
      if (patch.agentId) {
        const nextAgent = agents.find((a) => a.id === patch.agentId);
        if (nextAgent) {
          const ts = nowTimeStr();
          setWorkspaces((prev) =>
            prev.map((w) =>
              w.id === projectId && !w.hiredAgentIds.includes(nextAgent.id)
                ? { ...w, hiredAgentIds: [...w.hiredAgentIds, nextAgent.id] }
                : w,
            ),
          );
          const stageStatus = STAGE_TO_STATUS[stage];
          setAllTasks((prev) =>
            prev.map((t) =>
              t.sessionId === projectId && t.status === stageStatus && stageStatus !== 'done'
                ? {
                    ...t,
                    assigneeId: nextAgent.id,
                    assigneeHandle: nextAgent.handle,
                    updatedAt: ts,
                  }
                : t,
            ),
          );
        }
      }
    },
    [agents],
  );

  const addProjectAgentAssignment = useCallback(
    (projectId: string, agentId: string, initialStages?: ActiveWorkflowStage[]) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      const targetAgent = agents.find((a) => a.id === agentId);
      if (!targetAgent) return;

      // Commercial gatekeeping: uncontracted external marketplace experts cannot bypass Market/Negotiation/Lease
      if (!isAgentAuthorizedForProject(targetProj, targetAgent, agentLeases)) {
        setAuditLogs((prev) => [
          {
            id: `aud_gate_${Date.now()}`,
            category: 'order',
            title: `编排拦截：${targetAgent.handle} 尚未签约或租用`,
            detail: `外部市场专家需先在「社区 → 服务市场」完成签约或租用后，方可加入「${targetProj?.name || '项目'}」任务编排。`,
            severity: 'warning',
            timestamp: nowTimeStr(),
          },
          ...prev,
        ]);
        return;
      }

      const existing = projectAgentAssignments[projectId] || [];
      if (existing.some((a) => a.agentId === agentId)) return;

      const stages =
        initialStages && initialStages.length > 0
          ? initialStages
          : getDefaultStagesForAgentCategory(targetAgent.category);

      const nextAssignments: ProjectAgentAssignment[] = [
        ...existing,
        {
          agentId,
          stages,
          roleNote: targetAgent.title,
          handoffMode: stages.includes('development') ? 'auto' : 'manual',
        },
      ];

      setProjectAgentAssignments((prev) => ({
        ...prev,
        [projectId]: nextAssignments,
      }));

      setProjectPipelines((prev) => ({
        ...prev,
        [projectId]: syncSlotsFromAssignments(nextAssignments, prev[projectId]),
      }));

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === projectId && !w.hiredAgentIds.includes(agentId)
            ? { ...w, hiredAgentIds: [...w.hiredAgentIds, agentId] }
            : w,
        ),
      );
    },
    [agentLeases, agents, projectAgentAssignments, workspaces],
  );

  const removeProjectAgentAssignment = useCallback(
    (projectId: string, agentId: string) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      const existing = projectAgentAssignments[projectId] || [];
      if (existing.length <= 1) return;
      const nextAssignments = existing.filter((a) => a.agentId !== agentId);
      const removedAgent = agents.find((a) => a.id === agentId);
      const ts = nowTimeStr();

      setProjectAgentAssignments((prev) => ({
        ...prev,
        [projectId]: nextAssignments,
      }));

      setProjectPipelines((prev) => ({
        ...prev,
        [projectId]: syncSlotsFromAssignments(nextAssignments, prev[projectId]),
      }));

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === projectId
            ? { ...w, hiredAgentIds: w.hiredAgentIds.filter((id) => id !== agentId) }
            : w,
        ),
      );

      setProjectTaskTypes((prev) => {
        const list = prev[projectId];
        if (!list) return prev;
        return {
          ...prev,
          [projectId]: list.map((tpl) => ({
            ...tpl,
            creatorAgentIds: (tpl.creatorAgentIds || []).filter((id) => id !== agentId),
          })),
        };
      });

      // Reassign unfinished tasks owned by the removed agent to a load-balanced active stage expert
      const affectedTasks = allTasks.filter(
        (t) => t.sessionId === projectId && t.status !== 'done' && t.assigneeId === agentId,
      );
      if (affectedTasks.length > 0) {
        const fallbackAgent = nextAssignments
          .map((a) => agents.find((ag) => ag.id === a.agentId))
          .find((ag): ag is ExpertAgent => Boolean(ag));

        setAllTasks((prev) =>
          prev.map((t) => {
            if (t.sessionId !== projectId || t.status === 'done' || t.assigneeId !== agentId) {
              return t;
            }
            const stage = mapStatusToActiveStage(t.status) || 'development';
            const replacement =
              pickLoadBalancedStageAgent(
                projectId,
                stage,
                undefined,
                nextAssignments,
                agents,
                prev,
                agentId,
              ) || fallbackAgent;
            return {
              ...t,
              assigneeId: replacement ? replacement.id : 'butler',
              assigneeHandle: replacement ? replacement.handle : '@Nexa',
              updatedAt: ts,
            };
          }),
        );

        setAllMessages((prev) => [
          ...prev,
          {
            id: `msg_rm_assign_${Date.now()}`,
            sessionId: projectId,
            senderType: 'system',
            senderId: 'system',
            senderName: '任务编排同步',
            senderHandle: '任务编排',
            content: `已将 ${removedAgent?.handle || agentId} 移出项目编排，其名下 ${affectedTasks.length} 项未完成任务已自动转派给同阶段在岗专家。`,
            timestamp: ts,
          },
        ]);
      }
    },
    [agents, allTasks, projectAgentAssignments, workspaces],
  );

  const updateProjectAgentAssignment = useCallback(
    (
      projectId: string,
      agentId: string,
      patch: Partial<Omit<ProjectAgentAssignment, 'agentId'>>,
    ) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      const existing = projectAgentAssignments[projectId] || [];
      const nextAssignments = existing.map((item) =>
        item.agentId === agentId ? { ...item, ...patch } : item,
      );

      setProjectAgentAssignments((prev) => ({
        ...prev,
        [projectId]: nextAssignments,
      }));

      setProjectPipelines((prev) => ({
        ...prev,
        [projectId]: syncSlotsFromAssignments(nextAssignments, prev[projectId]),
      }));
    },
    [projectAgentAssignments, workspaces],
  );

  const addProjectTaskType = useCallback(
    (
      projectId: string,
      input: {
        name: string;
        description: string;
        templateChecklist?: string;
        accent: TaskTypeAccent;
        creatorAgentIds?: string[];
      },
    ) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      const cleanName = input.name.trim();
      if (!cleanName) return;
      const creators = (input.creatorAgentIds || []).filter(Boolean);
      const newType: ProjectTaskType = {
        id: `tt_${Date.now().toString(36)}`,
        name: cleanName,
        description: input.description.trim() || '自定义任务卡片模板',
        templateChecklist: input.templateChecklist?.trim() || undefined,
        accent: input.accent,
        creatorAgentIds: creators,
        defaultAgentId: creators[0],
        isBuiltin: false,
      };
      setProjectTaskTypes((prev) => {
        const existing = prev[projectId] || DEFAULT_PROJECT_TASK_TYPES.map((item) => ({ ...item }));
        return {
          ...prev,
          [projectId]: [...existing, newType],
        };
      });
    },
    [workspaces],
  );

  const updateProjectTaskType = useCallback(
    (
      projectId: string,
      typeId: string,
      patch: Partial<Omit<ProjectTaskType, 'id'>>,
    ) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      setProjectTaskTypes((prev) => {
        const existing = prev[projectId] || DEFAULT_PROJECT_TASK_TYPES.map((item) => ({ ...item }));
        return {
          ...prev,
          [projectId]: existing.map((item) =>
            item.id === typeId
              ? {
                  ...item,
                  ...patch,
                  defaultAgentId:
                    patch.creatorAgentIds !== undefined
                      ? patch.creatorAgentIds[0]
                      : item.defaultAgentId,
                }
              : item,
          ),
        };
      });
      if (patch.name) {
        const cleanName = patch.name.trim();
        if (cleanName) {
          setAllTasks((prev) =>
            prev.map((t) =>
              t.sessionId === projectId && t.taskTypeId === typeId
                ? { ...t, taskTypeLabel: cleanName }
                : t,
            ),
          );
        }
      }
    },
    [workspaces],
  );

  const deleteProjectTaskType = useCallback(
    (projectId: string, typeId: string) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      setProjectTaskTypes((prev) => {
        const existing = prev[projectId] || DEFAULT_PROJECT_TASK_TYPES.map((item) => ({ ...item }));
        if (existing.length <= 1) return prev;
        return {
          ...prev,
          [projectId]: existing.filter((item) => item.id !== typeId),
        };
      });
    },
    [workspaces],
  );

  const applyTaskTypePresetPack = useCallback(
    (projectId: string, packId: TaskTemplatePackId) => {
      const targetProj = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetProj)) return;
      const assignments = projectAgentAssignments[projectId] || [];
      const nextTypes = buildTaskTypesFromPack(packId, assignments);
      setProjectTaskTypes((prev) => ({
        ...prev,
        [projectId]: nextTypes,
      }));
    },
    [projectAgentAssignments, workspaces],
  );

  const startTemplateConversation = useCallback(
    async (
      projectId: string,
      taskTypeId: string,
      options?: { prompt?: string; creatorAgentId?: string; autoSend?: boolean },
    ) => {
      const targetWorkspace = workspaces.find((w) => w.id === projectId);
      if (isWorkspaceReadOnly(targetWorkspace)) {
        setAiError('该项目已完成或归档，请先重新激活项目后再发起任务规划对话。');
        return;
      }
      const types = projectTaskTypes[projectId] || DEFAULT_PROJECT_TASK_TYPES;
      const tpl = types.find((t) => t.id === taskTypeId) || types[0];
      const creatorIds = tpl ? getTemplateCreatorIds(tpl) : [];
      const chosenCreatorId =
        options?.creatorAgentId ||
        creatorIds[0] ||
        projectAgentAssignments[projectId]?.find((a) => a.stages.includes('planning'))?.agentId;
      const creatorAgent = chosenCreatorId
        ? agents.find((a) => a.id === chosenCreatorId)
        : undefined;
      const mentionPrefix = creatorAgent ? `${creatorAgent.handle} ` : '';
      const checklistHint = tpl?.templateChecklist
        ? `（按交付骨架：${tpl.templateChecklist}）`
        : '';
      const userPrompt = options?.prompt?.trim() || '';

      const messageText = userPrompt
        ? `${mentionPrefix}请基于【${tpl?.name || '任务'}】模板与我对话梳理，并生成标准任务计划卡${checklistHint}：\n${userPrompt}`
        : `${mentionPrefix}请按【${tpl?.name || '任务'}】模板与我对话梳理，并生成一张标准任务计划卡${checklistHint}：`;

      setActiveSessionId(projectId);
      setPreferredConversationMode('chat');
      setActiveChatChannel({ type: 'group', projectId });
      setActiveView('chat');

      if (!options?.autoSend || !userPrompt) {
        setChatDraftSeed(messageText);
        return;
      }

      if (!targetWorkspace) {
        setChatDraftSeed(messageText);
        return;
      }

      setChatDraftSeed('');
      setAiError(null);

      const userMsgId = `msg_user_${Date.now()}`;
      const userMsg: ChatMessage = {
        id: userMsgId,
        sessionId: targetWorkspace.id,
        senderType: 'employer',
        senderId: 'employer',
        senderName: '我（项目负责人）',
        senderHandle: '@指挥官',
        content: messageText,
        timestamp: nowTimeStr(),
      };

      const projectHiredAgents = agents.filter((a) =>
        targetWorkspace.hiredAgentIds.includes(a.id),
      );
      const curAssignments = projectAgentAssignments[targetWorkspace.id] || [];
      const recentProjectMessages = [
        ...allMessages.filter((m) => m.sessionId === targetWorkspace.id),
        userMsg,
      ];
      const existingProjectTasks = allTasks.filter((t) => t.sessionId === targetWorkspace.id);

      setAllMessages((prev) => [...prev, userMsg]);
      setIsAiBusy(true);

      try {
        const result = await orchestrateGroupChat({
          message: messageText,
          workspace: targetWorkspace,
          hiredAgents: projectHiredAgents,
          projectAssignments: curAssignments,
          projectTaskTypes: types,
          recentMessages: recentProjectMessages,
          existingTasks: existingProjectTasks,
        });

        const ts = nowTimeStr();
        const validTypes = new Set<WorkCardType>(['planning', 'development', 'testing', 'review']);
        const createdTasks: WorkflowTask[] = (result.newTasks || []).map((nt, idx) => {
          const validAssignee =
            projectHiredAgents.find((a) => a.id === nt.assigneeId) ||
            creatorAgent ||
            projectHiredAgents[0];
          const wType: WorkCardType = validTypes.has(nt.workType) ? nt.workType : 'planning';
          return {
            id: `tsk_${Date.now().toString().slice(-4)}_${idx + 1}`,
            sessionId: targetWorkspace.id,
            featureModule: nt.featureModule?.trim() || tpl?.name || '任务计划',
            workType: wType,
            taskTypeId: tpl?.id,
            taskTypeLabel: tpl?.name,
            title: nt.title,
            description: nt.description,
            assigneeId: validAssignee ? validAssignee.id : 'butler',
            assigneeHandle: validAssignee ? validAssignee.handle : nt.assigneeHandle || '@Nexa',
            status: 'pending',
            priority: nt.priority === '高' || nt.priority === '低' ? nt.priority : '中',
            createdAt: ts,
            updatedAt: ts,
            sourceMessageId: userMsgId,
          };
        });

        if (createdTasks.length > 0) {
          setAllTasks((prev) => [...createdTasks, ...prev]);
        }

        const aiReplies: ChatMessage[] = (result.replies || []).map((r, idx) => ({
          id: `msg_ai_${Date.now()}_${idx}`,
          sessionId: targetWorkspace.id,
          senderType: r.senderType === 'butler' ? 'butler' : 'agent',
          senderId: r.senderId,
          senderName: r.senderName,
          senderHandle: r.senderHandle,
          content: r.content,
          timestamp: ts,
          linkedTaskIds:
            idx === result.replies.length - 1 ? createdTasks.map((t) => t.id) : undefined,
        }));

        if (aiReplies.length > 0) {
          setAllMessages((prev) => [...prev, ...aiReplies]);
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : '发起任务对话失败');
      } finally {
        setIsAiBusy(false);
      }
    },
    [agents, allMessages, allTasks, projectAgentAssignments, projectTaskTypes, workspaces],
  );

  const createPipelineStageTask = useCallback(
    (projectId: string, stage: WorkCardType, customTitle?: string, taskTypeId?: string) => {
      const assignments = projectAgentAssignments[projectId] || [];
      const slots = projectPipelines[projectId] || getDefaultProjectPipelineSlots();
      const slot = slots.find((s) => s.stage === stage);
      const stageMeta = getPipelineStageMeta(stage);
      const types = projectTaskTypes[projectId] || DEFAULT_PROJECT_TASK_TYPES;
      const selectedType =
        (taskTypeId ? types.find((t) => t.id === taskTypeId) : undefined) || types[0];
      const creatorIds = selectedType ? getTemplateCreatorIds(selectedType) : [];
      const activeStage: ActiveWorkflowStage =
        stage === 'review' ? 'testing' : stage;
      const stageAssignedId = assignments.find((a) => a.stages.includes(activeStage))?.agentId;

      const preferredAgentId =
        stage === 'planning'
          ? creatorIds[0] || stageAssignedId || slot?.agentId
          : stageAssignedId || creatorIds[0] || slot?.agentId;

      const assignee =
        (preferredAgentId ? agents.find((a) => a.id === preferredAgentId) : undefined) ||
        agents[0];
      const ts = nowTimeStr();
      const title =
        customTitle?.trim() || `${selectedType?.name || stageMeta.label}：新建任务`;

      const newTask: WorkflowTask = {
        id: `tsk_${Date.now().toString().slice(-4)}`,
        sessionId: projectId,
        featureModule: selectedType?.name || stageMeta.label,
        workType: stage,
        taskTypeId: selectedType?.id,
        taskTypeLabel: selectedType?.name,
        title,
        description:
          selectedType?.templateChecklist ||
          selectedType?.description ||
          `按「${stageMeta.label}」阶段要求完成交付与验证。`,
        assigneeId: assignee?.id || 'butler',
        assigneeHandle: assignee?.handle || '@Nexa',
        status: STAGE_TO_STATUS[stage],
        priority: '高',
        createdAt: ts,
        updatedAt: ts,
      };

      setAllTasks((prev) => [newTask, ...prev]);
      if (assignee) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === projectId && !w.hiredAgentIds.includes(assignee.id)
              ? { ...w, hiredAgentIds: [...w.hiredAgentIds, assignee.id] }
              : w,
          ),
        );
      }
      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_stage_task_${Date.now()}`,
          sessionId: projectId,
          senderType: 'butler',
          senderId: 'butler',
          senderName: 'Nexa 助理',
          senderHandle: '@Nexa',
          content: `已按【${selectedType?.name || '任务'}】模板创建「${newTask.title}」并加入「${stageMeta.label}」，指派给 ${newTask.assigneeHandle}。`,
          timestamp: ts,
          linkedTaskIds: [newTask.id],
        },
      ]);
      return newTask;
    },
    [agents, projectAgentAssignments, projectPipelines, projectTaskTypes],
  );

  const handoffPipelineStage = useCallback(
    (projectId: string, fromStage: WorkCardType) => {
      const nextStage = getNextPipelineStage(fromStage);
      if (!nextStage) return;

      const slots = projectPipelines[projectId] || getDefaultProjectPipelineSlots();
      const fromMeta = getPipelineStageMeta(fromStage);
      const nextMeta = getPipelineStageMeta(nextStage);
      const nextSlot = slots.find((s) => s.stage === nextStage);
      const nextAgent = agents.find((a) => a.id === nextSlot?.agentId) || agents[0];
      const ts = nowTimeStr();

      const fromStatus = STAGE_TO_STATUS[fromStage];
      const nextStatus = STAGE_TO_STATUS[nextStage];
      const stageTasks = allTasks.filter(
        (t) => t.sessionId === projectId && t.status === fromStatus,
      );

      if (stageTasks.length === 0) return;

      const movedIds = new Set(stageTasks.map((t) => t.id));
      const reassignNext =
        Boolean(nextAgent) && (nextStatus === 'in_progress' || nextStatus === 'review');

      setAllTasks((prev) =>
        prev.map((t) =>
          movedIds.has(t.id)
            ? {
                ...t,
                status: nextStatus,
                assigneeId: reassignNext && nextAgent ? nextAgent.id : t.assigneeId,
                assigneeHandle: reassignNext && nextAgent ? nextAgent.handle : t.assigneeHandle,
                updatedAt: ts,
              }
            : t,
        ),
      );

      if (reassignNext && nextAgent) {
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === projectId && !w.hiredAgentIds.includes(nextAgent.id)
              ? { ...w, hiredAgentIds: [...w.hiredAgentIds, nextAgent.id] }
              : w,
          ),
        );
      }

      setAllMessages((prev) => [
        ...prev,
        {
          id: `msg_handoff_${Date.now()}`,
          sessionId: projectId,
          senderType: 'system',
          senderId: 'system',
          senderName: '阶段流转',
          senderHandle: '任务编排',
          content: `已将「${fromMeta.label}」中的 ${stageTasks.length} 项任务流转至「${nextMeta.label}」${
            reassignNext && nextAgent ? `，并交接给 ${nextAgent.handle}` : ''
          }。`,
          timestamp: ts,
          linkedTaskIds: stageTasks.map((t) => t.id),
        },
      ]);
    },
    [agents, allTasks, projectPipelines],
  );

  const syncPipelineAgentsToProject = useCallback(
    (projectId: string) => {
      const slots = projectPipelines[projectId] || [];
      const slotAgentIds = slots.map((s) => s.agentId).filter(Boolean);

      if (slotAgentIds.length === 0) return;

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === projectId
            ? {
                ...w,
                hiredAgentIds: Array.from(new Set([...w.hiredAgentIds, ...slotAgentIds])),
              }
            : w,
        ),
      );
      const proj = workspaces.find((w) => w.id === projectId);
      setAuditLogs((prev) => [
        {
          id: `aud_pipe_${Date.now()}`,
          category: 'audit',
          title: `任务编排已同步：${proj?.name || projectId}`,
          detail: `已将 ${slotAgentIds.length} 个阶段专业 Agent 同步至项目协同阵容。`,
          severity: 'success',
          timestamp: nowTimeStr(),
        },
        ...prev,
      ]);
    },
    [projectPipelines, workspaces],
  );

  return {
    zones,
    joinedZones,
    activeZoneId,
    activeZone,
    setActiveZoneId,
    joinedZoneIds,
    toggleJoinZone,
    applyToJoinZone,
    updateZoneInviteCode,
    createCollabZone,
    deleteCollabZone,
    inviteSpaceMember,
    updateSpaceMemberRole,
    kickSpaceMember,
    toggleSpaceAgentOnline,
    publishAgentToSpace,
    removeAgentFromSpace,
    toggleSpaceExpertOrderStatus,
    certifyExpertToSpace,
    removeExpertFromSpaceMarket,
    activeView,
    setActiveView,
    activeChatChannel,
    setActiveChatChannel,
    conversationMode,
    switchConversationMode,
    workspaces,
    zoneProjects,
    communityPosts,
    communityProducts,
    sponsoredSlots,
    createSponsoredBid,
    communityTopicSeed,
    clearCommunityTopicSeed: () => setCommunityTopicSeed(null),
    aiGroupMessages,
    publishCommunityProduct,
    deriveProjectFromProduct,
    applyProductOpportunity,
    publishExpertService,
    toggleUpvoteProduct,
    openAiGroupChat,
    sendAiGroupMessage,
    publishAiGroupEvent,
    publishAiGroupProject,
    publishAiGroupAgent,
    managedSpaceGroupIdSeed,
    clearManagedSpaceGroupIdSeed: () => setManagedSpaceGroupIdSeed(null),
    openZoneProjectsCount,
    activeWorkspace,
    selectSession,
    createSession,
    publishZoneProject,
    claimZoneProject,
    createCommunityPost,
    togglePinPost,
    deleteCommunityPost,
    toggleLikePost,
    toggleBookmarkPost,
    toggleFeatureProjectInMarket,
    toggleFeatureEventInMarket,
    addPostComment,
    followedEntityKeys,
    toggleFollowEntity,
    openNewSessionLauncher,
    openAssistantChat,
    openTaskSession,
    openAgentTaskSession,
    createAndOpenTaskSession,
    launchNewTaskSessionFromPrompt,
    openHumanDm,
    sendHumanDmMessage,
    humanDmThreads,
    openNegotiationsHub,
    openKanbanForProject,
    openArtifactsForProject,
    openWorkspaceTab,
    openTeamTab,
    openCommunityService,
    openCommunityDiscover,
    openCommunityManage,
    openCommunityDirectory,
    closeCommunityOverlay,
    openMarketForZone,
    activeCommunityTab,
    setActiveCommunityTab,
    communityOverlayMode,
    setCommunityOverlayMode,
    communityManageTabSeed,
    clearCommunityManageTabSeed: () => setCommunityManageTabSeed(null),
    artifacts,
    marketSkills,
    grantCommunityResource,
    updateCommunityResourceGrant,
    revokeCommunityResourceGrant,
    updateCommunityTierEntitlement,
    applyCommunityEntitlementPreset,
    createProjectArtifact,
    shareArtifactToProjectChat,
    toggleStarArtifact,
    deleteProjectArtifact,
    kanbanProjectSeed,
    clearKanbanProjectSeed: () => setKanbanProjectSeed(null),
    kanbanTabSeed,
    clearKanbanTabSeed: () => setKanbanTabSeed(null),
    groupKanbanOpenSignal,
    artifactsProjectSeed,
    clearArtifactsProjectSeed: () => setArtifactsProjectSeed(null),
    teamTabSeed,
    clearTeamTabSeed: () => setTeamTabSeed(null),
    discoverZoneSeed,
    clearDiscoverZoneSeed: () => setDiscoverZoneSeed(null),
    agents,
    humanExperts,
    agentLeases,
    purchasedSkillIds,
    teamExperts,
    computeNodes,
    storageVolumes,
    projectPipelines,
    projectAgentAssignments,
    projectTaskTypes,
    mountPrivateNode,
    provisionCloudNode,
    toggleNodeStatus,
    removeComputeNode,
    updateAgentSliceFirewall,
    createStorageVolume,
    expandStorageVolume,
    addNodeCli,
    updateNodeCli,
    removeNodeCli,
    toggleNodeStorageMount,
    deployAgentOnNode,
    assignAgentHostNode,
    updateAgentCliConfig,
    updateProjectLifecycle,
    projectApplications,
    submitProjectApplication,
    acceptProjectApplication,
    declineProjectApplication,
    updateProjectSettings,
    updateProjectBackupArchive,
    updateProjectStageSlot,
    addProjectAgentAssignment,
    removeProjectAgentAssignment,
    updateProjectAgentAssignment,
    addProjectTaskType,
    updateProjectTaskType,
    deleteProjectTaskType,
    applyTaskTypePresetPack,
    startTemplateConversation,
    createPipelineStageTask,
    handoffPipelineStage,
    syncPipelineAgentsToProject,
    leaseAgent,
    acquireSkill,
    createSpaceSkill,
    toggleAgentSkillBinding,
    inviteTeamExpert,
    assignExpertToWorkspace,
    removeExpertFromWorkspace,
    updateTeamExpertRelation,
    removeTeamExpert,
    marketplaceAgents,
    totalMarketExpertsCount,
    privateAgents,
    hiredIds,
    hiredAgents,
    allTasks,
    sessionTasks,
    allMessages,
    sessionMessages,
    taskSessions,
    taskSessionBusyId,
    taskSessionError,
    clearTaskSessionError: () => setTaskSessionError(null),
    awaitingTaskSessionCount,
    sendTaskSessionTurn,
    syncTaskSummaryToGroup,
    negotiations,
    activeNegotiationCount,
    assistantMessages,
    assistantBusy,
    assistantPendingCount,
    spaceApplications,
    managedSpaceApplications,
    pendingSpaceApplicationCount,
    resolveSpaceApplication,
    productApplications,
    resolveProductApplication,
    settlements,
    unsettledCount,
    auditLogs,
    reviewTaskCount,
    dmHistories,
    dmBusyAgentId,
    dmError,
    clearDmError: () => setDmError(null),
    startOrOpenNegotiation,
    updateNegotiationTerms,
    sendDirectMessage,
    confirmHireFromNegotiation,
    sendAssistantMessage,
    settleRecord,
    settleAllUnsettled,
    isAiBusy,
    executingTaskId,
    aiError,
    clearAiError: () => setAiError(null),
    chatDraftSeed,
    clearChatDraftSeed: () => setChatDraftSeed(''),
    marketCategorySeed,
    clearMarketCategorySeed: () => setMarketCategorySeed('all'),
    openMountDrawerSignal,
    account,
    authModalOpen,
    setAuthModalOpen,
    loginAccount,
    logoutAccount,
    createWorkCard,
    hireAgent,
    hireAgentIntoProject,
    releaseAgent,
    savePrivateAgent,
    toggleMarketListing,
    sendGroupMessage,
    updateTaskStatus,
    runAutonomousTask,
    communityEvents,
    publishCommunityEvent,
    marketOffers,
    publishMarketOffer,
    claimMarketOffer,
    approveAssetToMarket,
    updateOpportunityVisibility,
    publishCommunityToMarket,
    toggleRegisterCommunityEvent,
    entitySites,
    saveEntitySite,
    restoreEntitySiteVersion,
    toggleEntitySiteMount,
    jumpToChatWithMention,
    jumpToMarketWithCategory,
    jumpToMountPrivateAgent,
  };
}
