import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  CircleDot,
  Clock,
  FileText,
  FolderKanban,
  Globe,
  MessageSquare,
  Package,
  Plus,
  Receipt,
  Share2,
  Star,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import type { CreateArtifactInput } from '../../hooks/useAgentNexusStore';
import type {
  ActiveWorkflowStage,
  ArtifactKind,
  CommunityZone,
  EntitySiteConfig,
  ExpertAgent,
  HumanExpert,
  ProjectAgentAssignment,
  ProjectArtifact,
  ProjectLifecycleStatus,
  ProjectWorkspace,
  SettlementRecord,
  TaskStatus,
  TeamExpertMembership,
  WorkflowTask,
} from '../../types/agentnexus';
import {
  buildEntitySiteKey,
  formatFreeDomainUrl,
  sanitizeSiteSlug,
} from '../../utils/entitySite';
import { EmbeddedSiteWorkspace } from '../community/EmbeddedSiteWorkspace';
import { PRINCIPAL_ROLE_META } from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';
import { EntityTitleDropdown, type EntitySwitcherItem } from './FlatEntitySwitcher';

interface SpaceProjectsPanelProps {
  workspaces: ProjectWorkspace[];
  activeWorkspaceId?: string;
  zones: CommunityZone[];
  allAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  teamExperts: TeamExpertMembership[];
  tasks: WorkflowTask[];
  artifacts: ProjectArtifact[];
  settlements: SettlementRecord[];
  projectAgentAssignments: Record<string, ProjectAgentAssignment[]>;
  onEnterProjectChat: (projectId: string) => void;
  onOpenTaskSession?: (taskId: string) => void;
  onOpenProjectArtifacts?: (projectId: string) => void;
  onCreateArtifact?: (input: CreateArtifactInput) => void;
  onToggleStarArtifact?: (artifactId: string) => void;
  onShareArtifactToChat?: (artifactId: string, targetProjectId: string, note?: string) => void;
  onDeleteArtifact?: (artifactId: string) => void;
  onUpdateProjectLifecycle?: (projectId: string, status: ProjectLifecycleStatus) => void;
  onAddProjectAgentAssignment?: (
    projectId: string,
    agentId: string,
    initialStages?: ActiveWorkflowStage[],
  ) => void;
  onRemoveProjectAgentAssignment?: (projectId: string, agentId: string) => void;
  onAssignExpertToWorkspace?: (expertId: string, workspaceId: string) => void;
  onRemoveExpertFromWorkspace?: (expertId: string, workspaceId: string) => void;
  onOpenHumanDm?: (expertId: string) => void;
  onStartNegotiation?: (agentId: string) => void;
  entitySites?: Record<string, EntitySiteConfig>;
  onSaveEntitySite?: (config: Omit<EntitySiteConfig, 'updatedAt'> & { versionNote?: string }) => void;
  onRestoreEntitySiteVersion?: (entityKey: string, versionId: string) => void;
}

type ProjectTab = 'summary' | 'tasks' | 'artifacts' | 'members' | 'site';

const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending: '待启动',
  in_progress: '执行中',
  review: '待验收',
  done: '已完成',
};

const TASK_STATUS_TONE: Record<TaskStatus, string> = {
  pending: 'text-slate-500',
  in_progress: 'text-blue-700',
  review: 'text-amber-700',
  done: 'text-emerald-700',
};

const ARTIFACT_KIND_LABEL: Record<ArtifactKind, string> = {
  prd: 'PRD 文档',
  architecture: '架构方案',
  solution: '技术方案',
  ppt: '演示文稿',
  design: '设计规范',
  code_test: '代码与测试',
};

const LIFECYCLE_LABEL: Record<ProjectLifecycleStatus, string> = {
  recruiting: '招募中',
  active: '实施中',
  completed: '已完结',
  archived: '已归档',
};

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

/**
 * 空间 · 项目（单项目主标题下拉切换 + 概要 Tab + 角色内联操作）
 * - 顶部仅保留主标题下拉切换与 Tab 栏，取消常驻头部统计条；
 * - 概要 Tab 统一呈现项目简介、负责人、基础统计、生命周期与结算摘要；
 * - 负责人（我管理）可直接在列表内管理成员/Agent 与项目状态；
 * - 普通成员（我参与）可直接操作自己的 Artifact（新增、标星、分享到群、删除）与任务。
 */
export function SpaceProjectsPanel({
  workspaces,
  activeWorkspaceId,
  zones,
  allAgents,
  humanExperts,
  teamExperts,
  tasks,
  artifacts,
  settlements,
  projectAgentAssignments,
  onEnterProjectChat,
  onOpenTaskSession,
  onOpenProjectArtifacts,
  onCreateArtifact,
  onToggleStarArtifact,
  onShareArtifactToChat,
  onDeleteArtifact,
  onUpdateProjectLifecycle,
  onAddProjectAgentAssignment,
  onRemoveProjectAgentAssignment,
  onAssignExpertToWorkspace,
  onRemoveExpertFromWorkspace,
  onOpenHumanDm,
  onStartNegotiation,
  entitySites,
  onSaveEntitySite,
  onRestoreEntitySiteVersion,
}: SpaceProjectsPanelProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    activeWorkspaceId || workspaces[0]?.id || '',
  );
  const [activeTab, setActiveTab] = useState<ProjectTab>('summary');
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | TaskStatus>('all');
  const [sharedArtifactId, setSharedArtifactId] = useState<string | null>(null);

  // Add Artifact Modal (available to all project participants for their own deliverables)
  const [createArtOpen, setCreateArtOpen] = useState(false);
  const [artTitle, setArtTitle] = useState('');
  const [artKind, setArtKind] = useState<ArtifactKind>('solution');
  const [artSummary, setArtSummary] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artPostToChat, setArtPostToChat] = useState(true);

  // Admin Inline Add Agent / Partner
  const [addAgentId, setAddAgentId] = useState('');
  const [addExpertId, setAddExpertId] = useState('');

  useEffect(() => {
    if (!workspaces.some((w) => w.id === selectedProjectId) && workspaces[0]) {
      setSelectedProjectId(workspaces[0].id);
    }
  }, [workspaces, selectedProjectId]);

  const zoneMap = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
  const agentMap = useMemo(() => new Map(allAgents.map((a) => [a.id, a])), [allAgents]);
  const expertMap = useMemo(() => new Map(humanExperts.map((h) => [h.id, h])), [humanExperts]);

  const switcherItems = useMemo<EntitySwitcherItem[]>(
    () =>
      workspaces.map((w) => {
        const isArchived = w.lifecycleStatus === 'archived' || w.lifecycleStatus === 'completed';
        const projTaskCount = tasks.filter((t) => t.sessionId === w.id).length;
        const projArtCount = artifacts.filter(
          (a) => a.projectId === w.id || (a.sharedToProjectIds || []).includes(w.id),
        ).length;
        return {
          id: w.id,
          label: w.name,
          accentColor: isArchived ? '#94a3b8' : '#2563eb',
          isManagedByMe: w.role === 'leading',
          managedLabel: '我管理',
          memberLabel: '我参与',
          meta: w.derivedFromProductName
            ? `派生自 ${w.derivedFromProductName} · ${projTaskCount} 任务`
            : `${projTaskCount} 任务 · ${projArtCount} 产物`,
          archived: isArchived,
        };
      }),
    [workspaces, tasks, artifacts],
  );

  const project = useMemo(
    () => workspaces.find((w) => w.id === selectedProjectId) || workspaces[0] || null,
    [workspaces, selectedProjectId],
  );

  const projectTasks = useMemo(
    () => (project ? tasks.filter((t) => t.sessionId === project.id) : []),
    [tasks, project],
  );

  const filteredTasks = useMemo(() => {
    if (taskStatusFilter === 'all') return projectTasks;
    return projectTasks.filter((t) => t.status === taskStatusFilter);
  }, [projectTasks, taskStatusFilter]);

  const projectArtifacts = useMemo(
    () =>
      project
        ? artifacts.filter(
            (a) =>
              a.projectId === project.id ||
              (a.sharedToProjectIds || []).includes(project.id),
          )
        : [],
    [artifacts, project],
  );

  const projectSettlements = useMemo(
    () => (project ? settlements.filter((s) => s.projectId === project.id) : []),
    [settlements, project],
  );

  const assignedAgents = useMemo(() => {
    if (!project) return [];
    const list = projectAgentAssignments[project.id] || [];
    return list
      .map((asgn) => ({ assignment: asgn, agent: agentMap.get(asgn.agentId) }))
      .filter((x): x is { assignment: ProjectAgentAssignment; agent: ExpertAgent } =>
        Boolean(x.agent),
      );
  }, [project, projectAgentAssignments, agentMap]);

  const unassignedAgents = useMemo(() => {
    const assignedSet = new Set(assignedAgents.map((a) => a.agent.id));
    return allAgents.filter((a) => !assignedSet.has(a.id));
  }, [allAgents, assignedAgents]);

  const projectExperts = useMemo(() => {
    if (!project) return [];
    return teamExperts
      .filter((m) => (m.assignedWorkspaceIds || []).includes(project.id))
      .map((m) => ({ membership: m, expert: expertMap.get(m.expertId) }))
      .filter(
        (x): x is { membership: TeamExpertMembership; expert: HumanExpert } => Boolean(x.expert),
      );
  }, [project, teamExperts, expertMap]);

  const unassignedExperts = useMemo(() => {
    const assignedSet = new Set(projectExperts.map((e) => e.expert.id));
    return teamExperts
      .map((m) => expertMap.get(m.expertId))
      .filter((e): e is HumanExpert => Boolean(e))
      .filter((e) => !e.isCurrentUser && !assignedSet.has(e.id));
  }, [teamExperts, expertMap, projectExperts]);

  if (!project) {
    return (
      <div className="flex-1 min-w-0 h-full overflow-y-auto px-6 py-10">
        <div className="max-w-[960px] mx-auto rounded-xl border border-dashed border-slate-200 bg-white py-14 text-center space-y-1.5">
          <FolderKanban className="w-5 h-5 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">暂无参与的项目</p>
          <p className="text-xs text-slate-500">
            请前往左侧「对话」点击右上角「+ 新建项目群」发起协作项目。
          </p>
        </div>
      </div>
    );
  }

  const isManager = project.role === 'leading';
  const lifecycleStatus: ProjectLifecycleStatus = project.lifecycleStatus || 'active';
  const doneCount = projectTasks.filter((t) => t.status === 'done').length;
  const inProgressCount = projectTasks.filter(
    (t) => t.status === 'in_progress' || t.status === 'review',
  ).length;
  const totalSettledUsd = projectSettlements
    .filter((s) => s.status === 'settled')
    .reduce((acc, s) => acc + s.amountUsd, 0);
  const totalPendingUsd = projectSettlements
    .filter((s) => s.status === 'unsettled')
    .reduce((acc, s) => acc + s.amountUsd, 0);
  const sourceZone = project.sourceZoneId ? zoneMap.get(project.sourceZoneId) : undefined;
  const leadName = isManager
    ? '林致远（我）'
    : projectExperts[0]?.expert.name || sourceZone?.principalName || '项目负责人';

  const handleCreateArtifactSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateArtifact || !artTitle.trim()) return;
    onCreateArtifact({
      projectId: project.id,
      title: artTitle.trim(),
      kind: artKind,
      summary: artSummary.trim() || `${artTitle.trim()} 交付文档`,
      content: artContent.trim() || artSummary.trim() || artTitle.trim(),
      sourceType: 'manual',
      authorName: '林致远（我）',
      authorType: 'human',
      tags: [ARTIFACT_KIND_LABEL[artKind]],
      postToGroupChat: artPostToChat,
    });
    setArtTitle('');
    setArtSummary('');
    setArtContent('');
    setCreateArtOpen(false);
  };

  const handleShareArtifact = (artifactId: string) => {
    if (!onShareArtifactToChat) return;
    onShareArtifactToChat(artifactId, project.id);
    setSharedArtifactId(artifactId);
    setTimeout(() => setSharedArtifactId((cur) => (cur === artifactId ? null : cur)), 1800);
  };

  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto">
      <div className="max-w-[960px] mx-auto w-full px-5 py-5 space-y-5">
        {/* Clean 2-Row Top Skeleton: Primary Title Dropdown + Tabs (No Permanent Header Stats) */}
        <div className="space-y-3 border-b border-slate-200/80 pb-3">
          <EntityTitleDropdown
            items={switcherItems}
            activeId={project.id}
            onSelect={(id) => {
              setSelectedProjectId(id);
              setTaskStatusFilter('all');
              setAddAgentId('');
              setAddExpertId('');
            }}
            searchPlaceholder="搜索项目名称..."
            rightSlot={
              <button
                type="button"
                onClick={() => onEnterProjectChat(project.id)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>进入项目群</span>
              </button>
            }
          />

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100">
              {(
                [
                  { id: 'summary', label: '概要' },
                  { id: 'tasks', label: '任务' },
                  { id: 'artifacts', label: '产物' },
                  { id: 'members', label: '成员与 Agents' },
                  { id: 'site', label: 'Site' },
                ] as { id: ProjectTab; label: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'artifacts' && (
              <div className="flex items-center gap-2">
                {onOpenProjectArtifacts && (
                  <button
                    type="button"
                    onClick={() => onOpenProjectArtifacts(project.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 hover:underline cursor-pointer"
                  >
                    <span>产物库</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {onCreateArtifact && (
                  <button
                    type="button"
                    onClick={() => setCreateArtOpen(true)}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>新增产物</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Tab 1: 概要 (Summary Info, Lead, Core Metrics, Lifecycle & Settlements) */}
        {activeTab === 'summary' && (
          <div className="space-y-6 pb-8">
            <section className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">临时动态协作空间</span>
                    <span aria-hidden="true">·</span>
                    <span>负责人：{leadName}</span>
                    <span aria-hidden="true">·</span>
                    <span>状态：{LIFECYCLE_LABEL[lifecycleStatus]}</span>
                    {sourceZone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>归属社区：{sourceZone.name}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{project.goal}</p>
                  {project.derivedFromProductName && (
                    <div className="pt-1 flex items-center gap-1.5 text-xs text-blue-800">
                      <Package className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                      <span>
                        派生自静态产品：
                        <strong className="font-semibold">{project.derivedFromProductName}</strong>
                      </span>
                      <span className="text-slate-400">
                        · 阶段交付完结归档后，底层产品资产仍在原站点/社区持续沉淀
                      </span>
                    </div>
                  )}
                </div>

                {isManager && onUpdateProjectLifecycle && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-slate-400">项目状态</span>
                    <select
                      value={lifecycleStatus}
                      onChange={(e) =>
                        onUpdateProjectLifecycle(
                          project.id,
                          e.target.value as ProjectLifecycleStatus,
                        )
                      }
                      aria-label="调整项目状态"
                      className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:border-slate-400 focus:outline-none"
                    >
                      <option value="recruiting">招募中</option>
                      <option value="active">实施中</option>
                      <option value="completed">已完结</option>
                      <option value="archived">已归档</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
                <div>
                  <div className="text-[11px] text-slate-500">任务完成</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {doneCount} / {projectTasks.length}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {inProgressCount > 0 ? `${inProgressCount} 项推进中` : '无待办阻塞'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">交付产物</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {projectArtifacts.length}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {projectArtifacts.filter((a) => a.starred).length} 份已标星
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">协作阵容</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {assignedAgents.length + projectExperts.length}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {assignedAgents.length} Agents · {projectExperts.length} 合伙人
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">累计结算</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-slate-950">
                    {formatUsd(totalSettledUsd + totalPendingUsd)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    已结 {formatUsd(totalSettledUsd)}
                    {totalPendingUsd > 0 ? ` · 待结 ${formatUsd(totalPendingUsd)}` : ''}
                  </div>
                </div>
              </div>

              {(() => {
                const projectSite = entitySites?.[buildEntitySiteKey('project', project.id)];
                return (
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0 text-slate-600">
                      <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-medium text-slate-800 shrink-0">附属主页</span>
                      {projectSite?.published ? (
                        <span className="font-mono text-[11px] text-slate-500 truncate">
                          {formatFreeDomainUrl(projectSite.slug)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          未开启（增值服务 · 无需域名，可挂载至交流板块）
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('site')}
                      className="text-xs font-medium text-blue-700 hover:underline transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {isManager ? '查看 / 编辑 Site →' : '查看项目 Site →'}
                    </button>
                  </div>
                );
              })()}
            </section>

            {/* Recent Settlements Summary */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Receipt className="w-3.5 h-3.5 text-slate-500" />
                <span>结算记录 ({projectSettlements.length})</span>
              </div>
              {projectSettlements.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-7 text-center text-xs text-slate-400">
                  暂无项目结算记录
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                  {projectSettlements.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {rec.milestoneLabel}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {rec.agentHandle} · {rec.createdAt}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono tabular-nums font-bold text-slate-950">
                          {formatUsd(rec.amountUsd)}
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            rec.status === 'settled' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {rec.status === 'settled' ? '已结算' : '待结算'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 2: 任务 */}
        {activeTab === 'tasks' && (
          <div className="space-y-3 pb-8">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'in_progress', label: '执行中' },
                  { id: 'review', label: '待验收' },
                  { id: 'done', label: '已完成' },
                  { id: 'pending', label: '待启动' },
                ] as { id: 'all' | TaskStatus; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTaskStatusFilter(f.id)}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    taskStatusFilter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
                当前状态下暂无任务
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                {filteredTasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-4 flex items-start justify-between gap-3 hover:bg-slate-50/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        {task.status === 'done' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : task.status === 'in_progress' ? (
                          <CircleDot className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className={`font-semibold ${TASK_STATUS_TONE[task.status]}`}>
                          {TASK_STATUS_LABEL[task.status]}
                        </span>
                        <span>·</span>
                        <span>{task.featureModule}</span>
                        <span>·</span>
                        <span>{task.assigneeHandle}</span>
                        <span>·</span>
                        <span className="text-slate-400">{task.updatedAt}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-950">{task.title}</div>
                      <p className="text-xs text-slate-600 leading-relaxed">{task.description}</p>
                      {task.deliverableSummary && (
                        <div className="text-[11px] text-emerald-700">
                          交付结论：{task.deliverableSummary}
                        </div>
                      )}
                    </div>
                    {onOpenTaskSession && (
                      <button
                        type="button"
                        onClick={() => onOpenTaskSession(task.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>进入任务</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: 产物 (Artifacts — Members operate their own Artifacts; Managers can manage all) */}
        {activeTab === 'artifacts' && (
          <div className="space-y-3 pb-8">
            {projectArtifacts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white py-10 text-center space-y-2">
                <p className="text-xs text-slate-400">该项目暂无沉淀产物</p>
                {onCreateArtifact && (
                  <button
                    type="button"
                    onClick={() => setCreateArtOpen(true)}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    + 新增我的交付产物
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                {projectArtifacts.map((art) => {
                  const canDelete = isManager || art.ownership === 'yours';
                  const justShared = sharedArtifactId === art.id;
                  return (
                    <div
                      key={art.id}
                      className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{ARTIFACT_KIND_LABEL[art.kind]}</span>
                          <span>·</span>
                          <span className="font-mono">{art.version}</span>
                          <span>·</span>
                          <span>{art.authorName}</span>
                          <span>·</span>
                          <span className="text-slate-400">{art.updatedAt}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-950">{art.title}</div>
                        <p className="text-xs text-slate-600 leading-relaxed">{art.summary}</p>
                        {art.tags.length > 0 && (
                          <div className="text-[11px] text-slate-400">{art.tags.join(' · ')}</div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onToggleStarArtifact && (
                          <button
                            type="button"
                            onClick={() => onToggleStarArtifact(art.id)}
                            title={art.starred ? '取消标星' : '标星收藏'}
                            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 cursor-pointer"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                art.starred ? 'text-amber-500 fill-amber-400' : 'text-slate-400'
                              }`}
                            />
                          </button>
                        )}
                        {onShareArtifactToChat && (
                          <button
                            type="button"
                            onClick={() => handleShareArtifact(art.id)}
                            title="发送到项目群"
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                          >
                            {justShared ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">已发群</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-3 h-3 text-slate-400" />
                                <span>发至群聊</span>
                              </>
                            )}
                          </button>
                        )}
                        {canDelete && onDeleteArtifact && (
                          <button
                            type="button"
                            onClick={() => onDeleteArtifact(art.id)}
                            title="删除产物"
                            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: 成员与 Agents (Admin gets inline add/remove; Members view & DM) */}
        {activeTab === 'members' && (
          <div className="space-y-6 pb-8">
            {/* Agents Section */}
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Bot className="w-3.5 h-3.5 text-slate-500" />
                  <span>项目 Agents ({assignedAgents.length})</span>
                </div>
                {isManager && onAddProjectAgentAssignment && unassignedAgents.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={addAgentId}
                      onChange={(e) => setAddAgentId(e.target.value)}
                      className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                    >
                      <option value="">选择要加入项目的 Agent...</option>
                      {unassignedAgents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.handle} · {a.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!addAgentId}
                      onClick={() => {
                        if (!addAgentId) return;
                        onAddProjectAgentAssignment(project.id, addAgentId, ['development']);
                        setAddAgentId('');
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>添加</span>
                    </button>
                  </div>
                )}
              </div>

              {assignedAgents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                  暂未配置项目 Agents
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {assignedAgents.map(({ assignment, agent }) => (
                    <div
                      key={agent.id}
                      className="rounded-xl border border-slate-200/90 bg-white p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs font-bold text-slate-950 truncate">
                          {agent.handle} · {agent.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {agent.runtimeAgent} · 负责：{assignment.stages.join(' / ') || '协同执行'}
                        </div>
                        <p className="text-[11.5px] text-slate-600 line-clamp-1">
                          {assignment.roleNote || agent.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {onStartNegotiation && (
                          <button
                            type="button"
                            onClick={() => onStartNegotiation(agent.id)}
                            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                          >
                            单聊
                          </button>
                        )}
                        {isManager && onRemoveProjectAgentAssignment && (
                          <button
                            type="button"
                            onClick={() => onRemoveProjectAgentAssignment(project.id, agent.id)}
                            title="移出项目"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Human Partners Section */}
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>项目成员与合伙人 ({projectExperts.length})</span>
                </div>
                {isManager && onAssignExpertToWorkspace && unassignedExperts.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={addExpertId}
                      onChange={(e) => setAddExpertId(e.target.value)}
                      className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                    >
                      <option value="">邀请合伙人加入该项目...</option>
                      {unassignedExperts.map((exp) => (
                        <option key={exp.id} value={exp.id}>
                          {exp.name} · {exp.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!addExpertId}
                      onClick={() => {
                        if (!addExpertId) return;
                        onAssignExpertToWorkspace(addExpertId, project.id);
                        setAddExpertId('');
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>邀请</span>
                    </button>
                  </div>
                )}
              </div>

              {projectExperts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
                  暂无外部成员加入该项目
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {projectExperts.map(({ expert }) => (
                    <div
                      key={expert.id}
                      className="rounded-xl border border-slate-200/90 bg-white p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-950 truncate">
                          {expert.name} ·{' '}
                          <span className={PRINCIPAL_ROLE_META[expert.principalType].textCls}>
                            {PRINCIPAL_ROLE_META[expert.principalType].shortLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{expert.title}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {onOpenHumanDm && (
                          <button
                            type="button"
                            onClick={() => onOpenHumanDm(expert.id)}
                            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                          >
                            私聊
                          </button>
                        )}
                        {isManager && onRemoveExpertFromWorkspace && (
                          <button
                            type="button"
                            onClick={() => onRemoveExpertFromWorkspace(expert.id, project.id)}
                            title="移出项目"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab 5: 项目内嵌 Site（内嵌 Web 页面 + 在线编辑 + 版本记录） */}
        {activeTab === 'site' && (
          <div className="pb-8">
            <EmbeddedSiteWorkspace
              seed={{
                entityKind: 'project',
                entityId: project.id,
                title: project.name,
                tagline: project.goal,
                summary: project.goal,
                ownerName: leadName,
                defaultSlug:
                  entitySites?.[buildEntitySiteKey('project', project.id)]?.slug ||
                  sanitizeSiteSlug(project.name, project.id),
                highlights: [
                  `状态：${LIFECYCLE_LABEL[lifecycleStatus]}`,
                  `协作：${assignedAgents.length} Agents · ${projectExperts.length} 合伙人`,
                  `产物：${projectArtifacts.length} 份`,
                ],
              }}
              site={entitySites?.[buildEntitySiteKey('project', project.id)]}
              canEdit={isManager}
              onSave={onSaveEntitySite}
              onRestoreVersion={onRestoreEntitySiteVersion}
            />
          </div>
        )}
      </div>

      {/* Add Artifact Modal */}
      <ModalShell
        open={createArtOpen}
        onClose={() => setCreateArtOpen(false)}
        title={`新增产物 · ${project.name}`}
        subtitle="沉淀文档、架构方案或代码说明，可选同步发送至项目群"
        maxWidthClass="max-w-lg"
        onSubmit={handleCreateArtifactSubmit}
        footer={
          <>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={artPostToChat}
                onChange={(e) => setArtPostToChat(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>同步推送卡片至项目群</span>
            </label>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCreateArtOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                保存产物
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-700">产物标题 *</label>
              <input
                type="text"
                required
                autoFocus
                value={artTitle}
                onChange={(e) => setArtTitle(e.target.value)}
                placeholder="例：支付 Webhook 幂等校验方案 v1.2"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">类型</label>
              <select
                value={artKind}
                onChange={(e) => setArtKind(e.target.value as ArtifactKind)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
              >
                {(Object.keys(ARTIFACT_KIND_LABEL) as ArtifactKind[]).map((k) => (
                  <option key={k} value={k}>
                    {ARTIFACT_KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">一句话摘要 *</label>
            <input
              type="text"
              required
              value={artSummary}
              onChange={(e) => setArtSummary(e.target.value)}
              placeholder="概括本产物解决的问题与关键结论"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">正文内容</label>
            <textarea
              rows={4}
              value={artContent}
              onChange={(e) => setArtContent(e.target.value)}
              placeholder="填写详细方案、接口定义或交付说明..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
