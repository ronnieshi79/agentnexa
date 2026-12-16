import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  FolderKanban,
  MessageCircle,
  Plus,
  Settings2,
  ShieldCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import type {
  AgentLeaseRecord,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
  ProjectLifecycleStatus,
  ProjectRole,
  ProjectWorkspace,
  StorageVolume,
  TeamExpertMembership,
  WorkflowTask,
} from '../../types/agentnexus';
import {
  AgentIdentityName,
  EntityAvatar,
  PRINCIPAL_ROLE_META,
  displayEntityName,
} from '../shared/EntityIdentity';
import { EmptyStateCard, ModalShell } from '../shared/UiPrimitives';

interface SpaceProjectsPanelProps {
  workspaces: ProjectWorkspace[];
  tasks: WorkflowTask[];
  allAgents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  agentLeases: Record<string, AgentLeaseRecord>;
  humanExperts: HumanExpert[];
  teamExperts: TeamExpertMembership[];
  storageVolumes: StorageVolume[];
  zones: CommunityZone[];
  searchKeyword: string;
  statusFilter: 'all' | ProjectLifecycleStatus;
  roleFilter: 'all' | ProjectRole;
  createModalOpen: boolean;
  onChangeCreateModalOpen: (open: boolean) => void;
  onCreateProject: (name: string, goal: string, sourceZoneId?: string) => void;
  onOpenProjectChat: (projectId: string) => void;
  onUpdateProjectLifecycle: (workspaceId: string, status: ProjectLifecycleStatus) => void;
  onUpdateProjectBackupArchive: (workspaceId: string, enabled: boolean, volumeId?: string) => void;
  onAddAgentToProject: (projectId: string, agentId: string) => void;
  onRemoveAgentFromProject: (projectId: string, agentId: string) => void;
  onAssignExpertToWorkspace: (expertId: string, workspaceId: string) => void;
  onRemoveExpertFromWorkspace: (expertId: string, workspaceId: string) => void;
  onOpenHumanDm?: (expertId: string) => void;
  onJumpToAgents?: () => void;
}

const LIFECYCLE_META: Record<
  ProjectLifecycleStatus,
  { label: string; textCls: string }
> = {
  active: { label: '进行中', textCls: 'text-emerald-700' },
  completed: { label: '已完结', textCls: 'text-blue-700' },
  archived: { label: '已归档', textCls: 'text-slate-500' },
};

function getLifecycleStatus(w: ProjectWorkspace): ProjectLifecycleStatus {
  return w.lifecycleStatus || 'active';
}

export function SpaceProjectsPanel({
  workspaces,
  tasks,
  allAgents,
  privateAgents,
  agentLeases,
  humanExperts,
  teamExperts,
  storageVolumes,
  zones,
  searchKeyword,
  statusFilter,
  roleFilter,
  createModalOpen,
  onChangeCreateModalOpen,
  onCreateProject,
  onOpenProjectChat,
  onUpdateProjectLifecycle,
  onUpdateProjectBackupArchive,
  onAddAgentToProject,
  onRemoveAgentFromProject,
  onAssignExpertToWorkspace,
  onRemoveExpertFromWorkspace,
  onOpenHumanDm,
  onJumpToAgents,
}: SpaceProjectsPanelProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => workspaces[0]?.id || '',
  );
  const [pendingAddAgentId, setPendingAddAgentId] = useState<string>('');
  const [pendingAddExpertId, setPendingAddExpertId] = useState<string>('');

  // Create project modal fields
  const [newName, setNewName] = useState('');
  const [newGoal, setNewGoal] = useState('');
  const [newSourceZoneId, setNewSourceZoneId] = useState('');

  const agentById = useMemo(() => {
    const map = new Map<string, ExpertAgent>();
    allAgents.forEach((a) => map.set(a.id, a));
    return map;
  }, [allAgents]);

  const humanById = useMemo(() => {
    const map = new Map<string, HumanExpert>();
    humanExperts.forEach((h) => map.set(h.id, h));
    return map;
  }, [humanExperts]);

  const zoneById = useMemo(() => {
    const map = new Map<string, CommunityZone>();
    zones.forEach((z) => map.set(z.id, z));
    return map;
  }, [zones]);

  const volumeById = useMemo(() => {
    const map = new Map<string, StorageVolume>();
    storageVolumes.forEach((v) => map.set(v.id, v));
    return map;
  }, [storageVolumes]);

  // Pre-compute per-project metrics & member sets
  const projectStatsById = useMemo(() => {
    const map = new Map<
      string,
      {
        totalTasks: number;
        doneTasks: number;
        inProgressTasks: number;
        reviewTasks: number;
        pendingTasks: number;
        completionPct: number;
        expertIds: string[];
      }
    >();

    workspaces.forEach((w) => {
      const pTasks = tasks.filter((t) => t.sessionId === w.id);
      const done = pTasks.filter((t) => t.status === 'done').length;
      const inProg = pTasks.filter((t) => t.status === 'in_progress').length;
      const review = pTasks.filter((t) => t.status === 'review').length;
      const pending = pTasks.filter((t) => t.status === 'pending').length;
      const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0;

      const expertSet = new Set<string>(w.hiredExpertIds || []);
      teamExperts.forEach((m) => {
        if (m.assignedWorkspaceIds.includes(w.id)) expertSet.add(m.expertId);
      });

      map.set(w.id, {
        totalTasks: pTasks.length,
        doneTasks: done,
        inProgressTasks: inProg,
        reviewTasks: review,
        pendingTasks: pending,
        completionPct: pct,
        expertIds: Array.from(expertSet),
      });
    });

    return map;
  }, [tasks, teamExperts, workspaces]);

  // Cross-project portfolio analytics
  const portfolioStats = useMemo(() => {
    let activeCount = 0;
    let completedCount = 0;
    let archivedCount = 0;
    let employerCount = 0;
    let contributorCount = 0;
    let totalBudget = 0;
    let totalSpent = 0;
    let backupEnabledCount = 0;
    const uniqueAgentIds = new Set<string>();
    const uniqueHumanIds = new Set<string>();

    workspaces.forEach((w) => {
      const st = getLifecycleStatus(w);
      if (st === 'active') activeCount += 1;
      else if (st === 'completed') completedCount += 1;
      else archivedCount += 1;

      if (w.role === 'leading') employerCount += 1;
      else contributorCount += 1;

      totalBudget += w.budgetCapUsd || 0;
      totalSpent += w.spentUsd || 0;
      if (w.backupArchiveEnabled) backupEnabledCount += 1;

      w.hiredAgentIds.forEach((id) => uniqueAgentIds.add(id));
      const pStats = projectStatsById.get(w.id);
      pStats?.expertIds.forEach((id) => uniqueHumanIds.add(id));
    });

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter((t) => t.status === 'done').length;
    const activeTasks = tasks.filter((t) => t.status === 'in_progress').length;
    const reviewTasks = tasks.filter((t) => t.status === 'review').length;
    const overallPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    let privateInUse = 0;
    let externalInUse = 0;
    uniqueAgentIds.forEach((id) => {
      const ag = agentById.get(id);
      if (!ag) return;
      if (ag.ownership === 'private') privateInUse += 1;
      else externalInUse += 1;
    });

    const budgetRatio = totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;

    return {
      totalCount: workspaces.length,
      activeCount,
      completedCount,
      archivedCount,
      employerCount,
      contributorCount,
      totalTasks,
      doneTasks,
      activeTasks,
      reviewTasks,
      overallPct,
      uniqueAgentCount: uniqueAgentIds.size,
      uniqueHumanCount: uniqueHumanIds.size,
      privateInUse,
      externalInUse,
      totalBudget,
      totalSpent,
      budgetRatio,
      backupEnabledCount,
    };
  }, [agentById, projectStatsById, tasks, workspaces]);

  // Top Agents workload across all projects
  const agentWorkloadRows = useMemo(() => {
    const counts = new Map<string, { projectCount: number; activeTaskCount: number; doneTaskCount: number }>();
    workspaces.forEach((w) => {
      w.hiredAgentIds.forEach((agentId) => {
        const cur = counts.get(agentId) || { projectCount: 0, activeTaskCount: 0, doneTaskCount: 0 };
        cur.projectCount += 1;
        counts.set(agentId, cur);
      });
    });
    tasks.forEach((t) => {
      const cur = counts.get(t.assigneeId) || { projectCount: 0, activeTaskCount: 0, doneTaskCount: 0 };
      if (t.status === 'done') cur.doneTaskCount += 1;
      else cur.activeTaskCount += 1;
      counts.set(t.assigneeId, cur);
    });

    return Array.from(counts.entries())
      .map(([agentId, stat]) => ({
        agent: agentById.get(agentId),
        ...stat,
      }))
      .filter((row): row is { agent: ExpertAgent; projectCount: number; activeTaskCount: number; doneTaskCount: number } => Boolean(row.agent))
      .sort((a, b) => b.projectCount - a.projectCount || b.activeTaskCount - a.activeTaskCount)
      .slice(0, 5);
  }, [agentById, tasks, workspaces]);

  const filteredWorkspaces = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    return workspaces.filter((w) => {
      const st = getLifecycleStatus(w);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (roleFilter !== 'all' && w.role !== roleFilter) return false;
      if (!q) return true;
      const zoneName = w.sourceZoneId ? zoneById.get(w.sourceZoneId)?.name || '' : '';
      const agentNames = w.hiredAgentIds
        .map((id) => agentById.get(id)?.name || '')
        .join(' ');
      return `${w.name} ${w.goal} ${zoneName} ${agentNames}`.toLowerCase().includes(q);
    });
  }, [agentById, roleFilter, searchKeyword, statusFilter, workspaces, zoneById]);

  const selectedProject = useMemo(() => {
    if (filteredWorkspaces.length === 0) return null;
    return (
      filteredWorkspaces.find((w) => w.id === selectedProjectId) ||
      filteredWorkspaces[0]
    );
  }, [filteredWorkspaces, selectedProjectId]);

  const selectedStats = selectedProject ? projectStatsById.get(selectedProject.id) : undefined;
  const selectedReadOnly = selectedProject
    ? getLifecycleStatus(selectedProject) === 'archived'
    : false;

  // Agents available to add to selectedProject (private agents + actively leased agents not yet in project)
  const addableAgents = useMemo(() => {
    if (!selectedProject) return [];
    const existingSet = new Set(selectedProject.hiredAgentIds);
    const leasedAgents = allAgents.filter(
      (a) => a.ownership !== 'private' && Boolean(agentLeases[a.id]),
    );
    const pool = [...privateAgents, ...leasedAgents];
    const seen = new Set<string>();
    return pool.filter((a) => {
      if (seen.has(a.id) || existingSet.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });
  }, [agentLeases, allAgents, privateAgents, selectedProject]);

  // Space partners available to add to selectedProject
  const addableExperts = useMemo(() => {
    if (!selectedProject || !selectedStats) return [];
    const existingSet = new Set(selectedStats.expertIds);
    return teamExperts
      .map((m) => humanById.get(m.expertId))
      .filter((h): h is HumanExpert => Boolean(h && !existingSet.has(h.id)));
  }, [humanById, selectedProject, selectedStats, teamExperts]);

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateProject(
      newName.trim(),
      newGoal.trim() || '协同推进目标交付与阶段里程碑验收',
      newSourceZoneId || undefined,
    );
    setNewName('');
    setNewGoal('');
    setNewSourceZoneId('');
    onChangeCreateModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* 1. Cross-Project Portfolio KPI Strip (Single Flat Container, Hairline Dividers) */}
      <div className="bg-white rounded-xl border border-slate-200/90 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">活跃项目群</div>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-xl font-bold text-slate-950">{portfolioStats.activeCount}</span>
            <span className="text-xs text-slate-400">/ {portfolioStats.totalCount} 总计</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            主导 {portfolioStats.employerCount} · 参与 {portfolioStats.contributorCount}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">任务交付进度</div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold text-slate-950">{portfolioStats.overallPct}%</span>
            <span className="text-xs text-slate-400">
              {portfolioStats.doneTasks}/{portfolioStats.totalTasks} 卡
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            执行中 {portfolioStats.activeTasks} · 待验证 {portfolioStats.reviewTasks}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">协同编制规模</div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold text-slate-950">
              {portfolioStats.uniqueAgentCount}
            </span>
            <span className="text-xs text-slate-400">
              Agents · {portfolioStats.uniqueHumanCount} 位合伙人
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            自建 {portfolioStats.privateInUse} · 外聘 {portfolioStats.externalInUse}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500">累计预算与私有归档</div>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-xl font-bold text-slate-950">
              ${portfolioStats.totalSpent.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">
              / ${portfolioStats.totalBudget.toLocaleString()}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            使用率 {portfolioStats.budgetRatio}% · 归档备份 {portfolioStats.backupEnabledCount} 项
          </div>
        </div>
      </div>

      {/* 2. Compact Analytics Comparison Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Project Delivery Progress Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <BarChart3 className="w-3.5 h-3.5 text-slate-500" />
              <span>各项目群交付进度</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              按任务完成率
            </span>
          </div>
          <div className="mt-3 space-y-2.5">
            {workspaces.slice(0, 5).map((w) => {
              const st = projectStatsById.get(w.id);
              const pct = st?.completionPct || 0;
              const isSelected = selectedProject?.id === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedProjectId(w.id)}
                  className={`w-full text-left rounded-lg px-2 py-1.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">{w.name}</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                      {st?.doneTasks || 0}/{st?.totalTasks || 0} · {pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 80 ? 'bg-emerald-600' : 'bg-slate-900'
                      }`}
                      style={{ width: `${Math.max(pct, st && st.totalTasks > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </button>
              );
            })}
            {workspaces.length === 0 && (
              <p className="text-xs text-slate-400 py-2">暂无项目群数据</p>
            )}
          </div>
        </div>

        {/* Agent Cross-Project Workload Distribution */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Cpu className="w-3.5 h-3.5 text-slate-500" />
              <span>高频参战 Agents 负载</span>
            </div>
            {onJumpToAgents && (
              <button
                type="button"
                onClick={onJumpToAgents}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                查看全部 Agents →
              </button>
            )}
          </div>
          <div className="mt-2 divide-y divide-slate-100">
            {agentWorkloadRows.map(({ agent, projectCount, activeTaskCount, doneTaskCount }) => (
              <div
                key={agent.id}
                className="py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <EntityAvatar
                    kind="agent"
                    code={agent.avatarCode}
                    accent={agent.avatarAccent}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <AgentIdentityName
                      name={agent.name}
                      runtime={agent.runtimeAgent}
                      className="text-xs font-semibold text-slate-900 truncate"
                    />
                    <div className="text-[11px] text-slate-500 truncate">
                      {agent.ownership === 'private' ? '自建 Agent' : '外聘 Agent'} · {agent.title}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums text-[11px] text-slate-600 shrink-0">
                  <div>{projectCount} 个项目</div>
                  <div className="text-slate-400">
                    活跃 {activeTaskCount} · 完成 {doneTaskCount}
                  </div>
                </div>
              </div>
            ))}
            {agentWorkloadRows.length === 0 && (
              <p className="text-xs text-slate-400 py-4 text-center">暂无已编入项目的 Agent</p>
            )}
          </div>
        </div>
      </div>

      {/* 3. Project Group Roster + Inline Management Inspector */}
      {filteredWorkspaces.length === 0 ? (
        <EmptyStateCard
          icon={<FolderKanban className="w-5 h-5" />}
          title="没有符合条件的项目群"
          description="你可以调整状态或角色筛选，或直接新建一个项目群并编组 Agents 与合伙人。"
          action={
            <button
              type="button"
              onClick={() => onChangeCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建项目群</span>
            </button>
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <FolderKanban className="w-3.5 h-3.5 text-slate-500" />
              <span>项目群台账</span>
              <span className="font-mono tabular-nums text-slate-400 font-normal">
                · {filteredWorkspaces.length} 项
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              点击任意项目群展开成员、Agents 编制与归档配置；执行与群聊请在「对话」中进行
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredWorkspaces.map((w) => {
              const st = getLifecycleStatus(w);
              const meta = LIFECYCLE_META[st];
              const pStats = projectStatsById.get(w.id);
              const sourceZone = w.sourceZoneId ? zoneById.get(w.sourceZoneId) : undefined;
              const isSelected = selectedProject?.id === w.id;
              const backupVol = w.backupStorageVolumeId
                ? volumeById.get(w.backupStorageVolumeId)
                : undefined;

              return (
                <div
                  key={w.id}
                  className={`transition-colors ${isSelected ? 'bg-slate-50/80' : 'hover:bg-slate-50/50'}`}
                >
                  {/* Roster Summary Row */}
                  <div
                    onClick={() => setSelectedProjectId(w.id)}
                    className="px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13.5px] font-bold text-slate-950 truncate">
                          {w.name}
                        </span>
                        <span className={`text-[11px] font-semibold ${meta.textCls}`}>
                          {meta.label}
                        </span>
                        <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                        <span className="text-[11px] text-slate-500">
                          {w.role === 'leading' ? '我主导' : '我参与'}
                        </span>
                        {sourceZone && (
                          <>
                            <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                            <span className="text-[11px] text-slate-500 truncate">
                              关联社区：{sourceZone.name}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-1">{w.goal}</p>
                      <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>
                          任务 {pStats?.doneTasks || 0}/{pStats?.totalTasks || 0}（
                          {pStats?.completionPct || 0}%）
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>{w.hiredAgentIds.length} Agents</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>{pStats?.expertIds.length || 0} 合伙人</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>
                          预算 ${w.spentUsd.toLocaleString()} / ${w.budgetCapUsd.toLocaleString()}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className={w.backupArchiveEnabled ? 'text-emerald-700' : 'text-slate-400'}>
                          {w.backupArchiveEnabled
                            ? `私有归档：${backupVol?.name || '已开启'}`
                            : '未开启私有归档'}
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedProjectId(w.id)}
                        className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        <span>{isSelected ? '管理中' : '基础管理'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProjectChat(w.id)}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-900 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <span>进入群聊</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Inline Management Workspace for Selected Project */}
                  {isSelected && selectedProject && selectedStats && (
                    <div className="border-t border-slate-200/80 bg-white px-4 py-4 space-y-4">
                      {/* Lifecycle & Quick Status Strip */}
                      <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <span className="font-semibold text-slate-900">生命周期状态</span>
                          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                            {(
                              [
                                { id: 'active', label: '进行中' },
                                { id: 'completed', label: '已完结' },
                                { id: 'archived', label: '已归档' },
                              ] as const
                            ).map((opt) => {
                              const active = getLifecycleStatus(selectedProject) === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    onUpdateProjectLifecycle(selectedProject.id, opt.id)
                                  }
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-white text-slate-900 shadow-xs'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {selectedReadOnly && (
                          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                            <Archive className="w-3.5 h-3.5 text-slate-400" />
                            <span>已归档项目群为只读状态，切回「进行中」可恢复成员与 Agents 编排</span>
                          </span>
                        )}
                      </div>

                      {/* 3-Column Governance Grid */}
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:divide-x lg:divide-slate-100">
                        {/* Column 1: Agents Roster Management */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                              <Cpu className="w-3.5 h-3.5 text-slate-500" />
                              <span>项目 Agents 编制</span>
                              <span className="font-mono tabular-nums text-slate-400 font-normal">
                                ({selectedProject.hiredAgentIds.length})
                              </span>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {selectedProject.hiredAgentIds.map((agentId) => {
                              const ag = agentById.get(agentId);
                              if (!ag) return null;
                              const agTasks = tasks.filter(
                                (t) => t.sessionId === selectedProject.id && t.assigneeId === agentId,
                              );
                              const canRemove =
                                !selectedReadOnly && selectedProject.hiredAgentIds.length > 1;
                              return (
                                <div
                                  key={agentId}
                                  className="py-2 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <EntityAvatar
                                      kind="agent"
                                      code={ag.avatarCode}
                                      accent={ag.avatarAccent}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <AgentIdentityName
                                        name={ag.name}
                                        runtime={ag.runtimeAgent}
                                        className="text-xs font-semibold text-slate-900 truncate"
                                      />
                                      <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                                        {ag.ownership === 'private' ? '自建' : '外聘'} · 本项目{' '}
                                        {agTasks.length} 卡
                                      </div>
                                    </div>
                                  </div>
                                  {canRemove && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRemoveAgentFromProject(selectedProject.id, agentId)
                                      }
                                      title="从本项目群移除"
                                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {!selectedReadOnly && (
                            <div className="pt-1 flex items-center gap-1.5">
                              <select
                                value={pendingAddAgentId}
                                onChange={(e) => setPendingAddAgentId(e.target.value)}
                                className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                              >
                                <option value="">
                                  {addableAgents.length > 0
                                    ? '选择空间自建或已租用 Agent...'
                                    : '暂无可继续编入的 Agent'}
                                </option>
                                {addableAgents.map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {displayEntityName(a.name)}（
                                    {a.ownership === 'private' ? '自建' : '已租用'}）
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!pendingAddAgentId}
                                onClick={() => {
                                  if (!pendingAddAgentId) return;
                                  onAddAgentToProject(selectedProject.id, pendingAddAgentId);
                                  setPendingAddAgentId('');
                                }}
                                className="h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0"
                              >
                                + 编入
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Column 2: Human Members Management */}
                        <div className="lg:pl-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                              <Users className="w-3.5 h-3.5 text-slate-500" />
                              <span>项目人类合伙人</span>
                              <span className="font-mono tabular-nums text-slate-400 font-normal">
                                ({selectedStats.expertIds.length})
                              </span>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {selectedStats.expertIds.map((expertId) => {
                              const exp = humanById.get(expertId);
                              if (!exp) return null;
                              const roleMeta = PRINCIPAL_ROLE_META[exp.principalType];
                              return (
                                <div
                                  key={expertId}
                                  className="py-2 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <EntityAvatar
                                      kind="human"
                                      code={exp.avatarInitials}
                                      accent={exp.avatarAccent}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-900 truncate">
                                        {exp.name}
                                      </div>
                                      <div className="text-[11px] text-slate-500 truncate">
                                        {roleMeta.label} · {exp.title}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {onOpenHumanDm && !exp.isCurrentUser && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenHumanDm(expertId)}
                                        title="发起私信"
                                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {!selectedReadOnly && !exp.isCurrentUser && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onRemoveExpertFromWorkspace(expertId, selectedProject.id)
                                        }
                                        title="移出本项目群"
                                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                      >
                                        <UserMinus className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                            {selectedStats.expertIds.length === 0 && (
                              <p className="text-xs text-slate-400 py-2">
                                当前仅你本人与 Agents 协同，可从下方编入合伙人
                              </p>
                            )}
                          </div>

                          {!selectedReadOnly && (
                            <div className="pt-1 flex items-center gap-1.5">
                              <select
                                value={pendingAddExpertId}
                                onChange={(e) => setPendingAddExpertId(e.target.value)}
                                className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                              >
                                <option value="">
                                  {addableExperts.length > 0
                                    ? '从空间合伙人中编入...'
                                    : '空间合伙人均已编入'}
                                </option>
                                {addableExperts.map((h) => (
                                  <option key={h.id} value={h.id}>
                                    {h.name}（{PRINCIPAL_ROLE_META[h.principalType].label}）
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!pendingAddExpertId}
                                onClick={() => {
                                  if (!pendingAddExpertId) return;
                                  onAssignExpertToWorkspace(pendingAddExpertId, selectedProject.id);
                                  setPendingAddExpertId('');
                                }}
                                className="h-8 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0"
                              >
                                + 编入
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Column 3: Task Analytics & Private Archive Backup */}
                        <div className="lg:pl-5 space-y-3">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                            <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
                            <span>任务统计与私有归档</span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <div className="text-[10.5px] text-slate-500 font-sans">待执行</div>
                              <div className="text-sm font-bold text-slate-900 mt-0.5">
                                {selectedStats.pendingTasks}
                              </div>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <div className="text-[10.5px] text-slate-500 font-sans">执行中</div>
                              <div className="text-sm font-bold text-blue-700 mt-0.5">
                                {selectedStats.inProgressTasks}
                              </div>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <div className="text-[10.5px] text-slate-500 font-sans">待验证</div>
                              <div className="text-sm font-bold text-amber-700 mt-0.5">
                                {selectedStats.reviewTasks}
                              </div>
                            </div>
                            <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                              <div className="text-[10.5px] text-slate-500 font-sans">已完成</div>
                              <div className="text-sm font-bold text-emerald-700 mt-0.5">
                                {selectedStats.doneTasks}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                                <Database className="w-3.5 h-3.5 text-slate-500" />
                                <span>单向私有归档备份</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateProjectBackupArchive(
                                    selectedProject.id,
                                    !selectedProject.backupArchiveEnabled,
                                    selectedProject.backupStorageVolumeId || storageVolumes[0]?.id,
                                  )
                                }
                                className={`h-6 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                  selectedProject.backupArchiveEnabled
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                {selectedProject.backupArchiveEnabled ? '已开启' : '未开启'}
                              </button>
                            </div>

                            {selectedProject.backupArchiveEnabled && (
                              <select
                                value={selectedProject.backupStorageVolumeId || storageVolumes[0]?.id || ''}
                                onChange={(e) =>
                                  onUpdateProjectBackupArchive(
                                    selectedProject.id,
                                    true,
                                    e.target.value,
                                  )
                                }
                                className="w-full h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
                              >
                                {storageVolumes.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name}（{v.usedGb}/{v.quotaGb} GB）
                                  </option>
                                ))}
                              </select>
                            )}

                            <p className="text-[11px] text-slate-500 leading-relaxed flex items-start gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                              <span>
                                协作默认运行于平台隔离工作区；开启后仅将产物单向归档到本空间存储，外部协作方不可访问。
                              </span>
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Project Group Modal */}
      <ModalShell
        open={createModalOpen}
        onClose={() => onChangeCreateModalOpen(false)}
        title="新建项目群"
        subtitle="创建独立的平台隔离协作项目群，随后可编入自建或外聘 Agents 与人类合伙人。"
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onChangeCreateModalOpen(false)}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              form="space-create-project-form"
              className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              创建项目群
            </button>
          </div>
        }
      >
        <form id="space-create-project-form" onSubmit={handleCreateSubmit} className="space-y-3.5">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">项目群名称 *</span>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="例如：Q2 多模态检索链路重构"
              className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">交付目标与范围</span>
            <textarea
              rows={3}
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              placeholder="简述阶段目标、核心交付物或协作节奏..."
              className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">关联协作社区（可选）</span>
            <select
              value={newSourceZoneId}
              onChange={(e) => setNewSourceZoneId(e.target.value)}
              className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
            >
              <option value="">不绑定社区（个人独立项目群）</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}（{z.typeLabel}）
                </option>
              ))}
            </select>
          </label>
        </form>
      </ModalShell>
    </div>
  );
}
