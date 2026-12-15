import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Blocks,
  Bot,
  Check,
  Database,
  LogOut,
  Pencil,
  Plus,
  Server,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  ComputeNode,
  ExpertAgent,
  HumanExpert,
  MarketSkill,
  SpaceMemberRole,
  SpaceShareGroup,
  StorageVolume,
  TeamExpertMembership,
} from '../../types/agentnexus';
import { EntityAvatar } from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';

const SHARE_ACCENT_PALETTE = [
  '#1e40af',
  '#0f766e',
  '#7c3aed',
  '#0f172a',
  '#0284c7',
  '#059669',
  '#d97706',
  '#4338ca',
];

type ShareGroupDetailTab = 'members' | 'nodes' | 'storage' | 'capabilities';

interface SpaceShareZonesPanelProps {
  shareGroups: SpaceShareGroup[];
  computeNodes: ComputeNode[];
  storageVolumes: StorageVolume[];
  availableSkills: MarketSkill[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  teamExperts: TeamExpertMembership[];
  createModalOpen: boolean;
  onChangeCreateModalOpen: (open: boolean) => void;
  onCreateShareGroup: (input: {
    name: string;
    description: string;
    accentColor?: string;
    memberExpertIds?: string[];
    sharedNodeIds?: string[];
    sharedVolumeIds?: string[];
    sharedSkillIds?: string[];
    sharedAgentIds?: string[];
  }) => string;
  onUpdateShareGroupMeta: (
    groupId: string,
    patch: { name?: string; description?: string; accentColor?: string },
  ) => void;
  onDeleteShareGroup: (groupId: string) => void;
  onAddMember: (
    groupId: string,
    input: {
      humanExpertId?: string;
      name: string;
      title: string;
      role: SpaceMemberRole;
      avatarInitials?: string;
      avatarAccent?: string;
    },
  ) => void;
  onUpdateMemberRole: (groupId: string, memberId: string, role: SpaceMemberRole) => void;
  onRemoveMember: (groupId: string, memberId: string) => void;
  onToggleResource: (
    groupId: string,
    resourceKind: 'node' | 'volume' | 'skill' | 'agent',
    resourceId: string,
  ) => void;
  onJumpToAgents: () => void;
  onJumpToInfraNodes: () => void;
  onJumpToInfraStorage: () => void;
}

export function SpaceShareZonesPanel({
  shareGroups,
  computeNodes,
  storageVolumes,
  availableSkills,
  privateAgents,
  humanExperts,
  teamExperts,
  createModalOpen,
  onChangeCreateModalOpen,
  onCreateShareGroup,
  onUpdateShareGroupMeta,
  onDeleteShareGroup,
  onAddMember,
  onUpdateMemberRole,
  onRemoveMember,
  onToggleResource,
  onJumpToAgents,
  onJumpToInfraNodes,
  onJumpToInfraStorage,
}: SpaceShareZonesPanelProps) {
  const ownedGroups = useMemo(
    () => shareGroups.filter((g) => g.ownership === 'owned'),
    [shareGroups],
  );
  const incomingGroups = useMemo(
    () => shareGroups.filter((g) => g.ownership === 'shared_with_me'),
    [shareGroups],
  );

  const [scopeTab, setScopeTab] = useState<'owned' | 'shared_with_me'>('owned');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    () => ownedGroups[0]?.id || incomingGroups[0]?.id || '',
  );
  const [detailTab, setDetailTab] = useState<ShareGroupDetailTab>('members');

  // Create modal form state
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newAccent, setNewAccent] = useState(SHARE_ACCENT_PALETTE[0]);
  const [newMemberIds, setNewMemberIds] = useState<string[]>([]);
  const [newNodeIds, setNewNodeIds] = useState<string[]>([]);
  const [newVolumeIds, setNewVolumeIds] = useState<string[]>([]);

  // Edit modal state
  const [editingGroup, setEditingGroup] = useState<SpaceShareGroup | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAccent, setEditAccent] = useState(SHARE_ACCENT_PALETTE[0]);

  // Invite member modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteMode, setInviteMode] = useState<'partner' | 'manual'>('partner');
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [inviteRole, setInviteRole] = useState<SpaceMemberRole>('member');

  // Confirm delete/leave modal
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<SpaceShareGroup | null>(null);

  const visibleGroups = scopeTab === 'owned' ? ownedGroups : incomingGroups;

  useEffect(() => {
    if (!visibleGroups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(visibleGroups[0]?.id || '');
    }
  }, [selectedGroupId, visibleGroups]);

  const activeGroup = useMemo(
    () => visibleGroups.find((g) => g.id === selectedGroupId) || visibleGroups[0] || null,
    [selectedGroupId, visibleGroups],
  );

  const partnerHumans = useMemo(() => {
    const partnerIds = new Set(teamExperts.map((t) => t.expertId));
    const sorted = humanExperts.filter((h) => !h.isCurrentUser);
    return [
      ...sorted.filter((h) => partnerIds.has(h.id)),
      ...sorted.filter((h) => !partnerIds.has(h.id)),
    ];
  }, [humanExperts, teamExperts]);

  const invitablePartners = useMemo(() => {
    if (!activeGroup) return partnerHumans;
    const existingIds = new Set(
      activeGroup.members.map((m) => m.humanExpertId).filter((id): id is string => Boolean(id)),
    );
    return partnerHumans.filter((h) => !existingIds.has(h.id));
  }, [activeGroup, partnerHumans]);

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const createdId = onCreateShareGroup({
      name: newName.trim(),
      description: newDesc.trim(),
      accentColor: newAccent,
      memberExpertIds: newMemberIds,
      sharedNodeIds: newNodeIds,
      sharedVolumeIds: newVolumeIds,
    });
    if (createdId) {
      setScopeTab('owned');
      setSelectedGroupId(createdId);
      setDetailTab('members');
    }
    setNewName('');
    setNewDesc('');
    setNewAccent(SHARE_ACCENT_PALETTE[0]);
    setNewMemberIds([]);
    setNewNodeIds([]);
    setNewVolumeIds([]);
    onChangeCreateModalOpen(false);
  };

  const handleOpenEdit = (group: SpaceShareGroup) => {
    setEditingGroup(group);
    setEditName(group.name);
    setEditDesc(group.description);
    setEditAccent(group.accentColor);
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingGroup || !editName.trim()) return;
    onUpdateShareGroupMeta(editingGroup.id, {
      name: editName.trim(),
      description: editDesc.trim(),
      accentColor: editAccent,
    });
    setEditingGroup(null);
  };

  const handleOpenInvite = () => {
    setInviteMode(invitablePartners.length > 0 ? 'partner' : 'manual');
    setSelectedPartnerId(invitablePartners[0]?.id || '');
    setManualName('');
    setManualTitle('');
    setInviteRole('member');
    setInviteOpen(true);
  };

  const handleInviteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup || activeGroup.ownership !== 'owned') return;
    if (inviteMode === 'partner') {
      const target = invitablePartners.find((h) => h.id === selectedPartnerId) || invitablePartners[0];
      if (!target) return;
      onAddMember(activeGroup.id, {
        humanExpertId: target.id,
        name: target.name,
        title: target.title,
        role: inviteRole,
        avatarInitials: target.avatarInitials,
        avatarAccent: target.avatarAccent,
      });
    } else {
      if (!manualName.trim()) return;
      onAddMember(activeGroup.id, {
        name: manualName.trim(),
        title: manualTitle.trim() || '共享区协作成员',
        role: inviteRole,
      });
    }
    setInviteOpen(false);
  };

  const activeNodeCount = activeGroup
    ? activeGroup.ownership === 'owned'
      ? activeGroup.sharedNodeIds.length
      : (activeGroup.externalNodes || []).length
    : 0;
  const activeVolumeCount = activeGroup
    ? activeGroup.ownership === 'owned'
      ? activeGroup.sharedVolumeIds.length
      : (activeGroup.externalVolumes || []).length
    : 0;
  const activeSkillCount = activeGroup
    ? activeGroup.ownership === 'owned'
      ? activeGroup.sharedSkillIds.length
      : (activeGroup.externalSkills || []).length
    : 0;
  const activeAgentCount =
    activeGroup && activeGroup.ownership === 'owned' ? activeGroup.sharedAgentIds.length : 0;

  return (
    <div className="space-y-5">
      {/* Top Bar: Perspective Switcher + Group Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setScopeTab('owned')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              scopeTab === 'owned'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            我创建的共享区{' '}
            <span className="font-mono tabular-nums opacity-70">{ownedGroups.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setScopeTab('shared_with_me')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              scopeTab === 'shared_with_me'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            他人共享给我{' '}
            <span className="font-mono tabular-nums opacity-70">{incomingGroups.length}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onChangeCreateModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>新建共享区</span>
        </button>
      </div>

      {/* Share Group Selector Tabs */}
      {visibleGroups.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {visibleGroups.map((group) => {
            const isSelected = activeGroup?.id === group.id;
            const nodeCnt =
              group.ownership === 'owned'
                ? group.sharedNodeIds.length
                : (group.externalNodes || []).length;
            const volCnt =
              group.ownership === 'owned'
                ? group.sharedVolumeIds.length
                : (group.externalVolumes || []).length;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setSelectedGroupId(group.id);
                  setDetailTab('members');
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2 rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-5 h-5 rounded text-[10px] font-bold text-white inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: group.accentColor }}
                >
                  {group.name.slice(0, 1)}
                </span>
                <span className="text-xs font-semibold">{group.name}</span>
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    isSelected ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {group.members.length}人 · {nodeCnt}节点 · {volCnt}存储
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!activeGroup ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">
            {scopeTab === 'owned' ? '暂未创建空间共享区' : '暂无他人共享给你的基础设施'}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {scopeTab === 'owned'
              ? '你可以按协作小圈子新建轻量化共享区（非公司制），定向向受邀成员开放本空间的节点、存储与私有 Skills / MCP。'
              : '当合伙人或协作成员把你加入对方的共享区后，其授权的算力节点、存储与能力将自动出现在此处，并可在自建 Agent 中按需挂载。'}
          </p>
          {scopeTab === 'owned' && (
            <button
              type="button"
              onClick={() => onChangeCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建第一个共享区</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Group Header */}
          <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div
                className="w-10 h-10 rounded-lg text-white text-sm font-bold flex items-center justify-center shrink-0"
                style={{ backgroundColor: activeGroup.accentColor }}
              >
                {activeGroup.name.slice(0, 2)}
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-base font-bold text-slate-900 truncate">{activeGroup.name}</h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {activeGroup.ownership === 'owned'
                      ? '我创建的共享区'
                      : `由 ${activeGroup.ownerName} 授权共享`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>仅受邀成员内部私有协同，不可对外分享或交易</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">创建于 {activeGroup.createdAt}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed pt-0.5">
                  {activeGroup.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeGroup.ownership === 'owned' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(activeGroup)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>编辑信息</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGroup(activeGroup)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>解散</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onJumpToAgents}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>去自建 Agent 挂载节点</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGroup(activeGroup)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>退出</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* 4-Column Flat KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/40">
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-slate-500">共享成员</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {activeGroup.members.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {activeGroup.ownership === 'owned' ? '可信受邀搭子' : `创建者 ${activeGroup.ownerName}`}
              </div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-slate-500">共享节点</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {activeNodeCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {activeGroup.ownership === 'owned'
                  ? `占空间节点 ${computeNodes.length} 台`
                  : '支持自建 Agent 调度'}
              </div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-slate-500">共享存储</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {activeVolumeCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {activeGroup.ownership === 'owned'
                  ? `占空间存储 ${storageVolumes.length} 卷`
                  : '仅本共享区可访问'}
              </div>
            </div>
            <div className="px-5 py-3.5">
              <div className="text-[11px] font-medium text-slate-500">
                {activeGroup.ownership === 'owned' ? '共享 Skills / Agents' : '可用 Skills / MCP'}
              </div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {activeGroup.ownership === 'owned'
                  ? `${activeSkillCount} / ${activeAgentCount}`
                  : activeSkillCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">内部私有协同授权</div>
            </div>
          </div>

          {/* OWNED GROUP: Interactive 4-Tab Management */}
          {activeGroup.ownership === 'owned' ? (
            <>
              <div className="px-6 border-b border-slate-200 flex items-center gap-6 overflow-x-auto bg-white">
                {(
                  [
                    { id: 'members', label: '共享成员', count: activeGroup.members.length, icon: Users },
                    { id: 'nodes', label: '共享节点', count: activeGroup.sharedNodeIds.length, icon: Server },
                    { id: 'storage', label: '共享存储', count: activeGroup.sharedVolumeIds.length, icon: Database },
                    {
                      id: 'capabilities',
                      label: 'Skills / 内部 Agents',
                      count: activeGroup.sharedSkillIds.length + activeGroup.sharedAgentIds.length,
                      icon: Blocks,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = detailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                      <span className="font-mono tabular-nums text-[11px] opacity-70">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Members */}
              {detailTab === 'members' && (
                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">共享区成员名单</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        仅以下受邀成员可使用本共享区勾选的节点、存储与私有能力；移除成员后授权即时失效。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenInvite}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>添加成员</span>
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {activeGroup.members.map((member) => (
                      <div
                        key={member.id}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <EntityAvatar
                            kind="human"
                            code={member.avatarInitials}
                            accent={member.avatarAccent}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {member.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {member.title} · 加入于 {member.joinedAt}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          {member.role === 'owner' ? (
                            <span className="text-xs font-semibold text-slate-700">创建者</span>
                          ) : (
                            <>
                              <select
                                value={member.role}
                                onChange={(e) =>
                                  onUpdateMemberRole(
                                    activeGroup.id,
                                    member.id,
                                    e.target.value as SpaceMemberRole,
                                  )
                                }
                                aria-label={`调整 ${member.name} 的权限`}
                                className="h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-slate-400"
                              >
                                <option value="admin">管理员（可协助管理）</option>
                                <option value="member">成员（可使用资源）</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => onRemoveMember(activeGroup.id, member.id)}
                                className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                              >
                                移除
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 2: Shared Nodes */}
              {detailTab === 'nodes' && (
                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">授权本空间的算力节点</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        直接勾选「基础设施 → 节点」中的既有节点，无需重复部署。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onJumpToInfraNodes}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap"
                    >
                      <span>管理空间节点</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {computeNodes.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                      空间基础设施中暂无节点，请先前往「基础设施 → 节点」接入或租用。
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                      {computeNodes.map((node) => {
                        const shared = activeGroup.sharedNodeIds.includes(node.id);
                        return (
                          <div
                            key={node.id}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {node.name}
                                </span>
                                <span
                                  className={`text-[11px] font-medium ${
                                    node.status === 'online'
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {node.status === 'online' ? '在线' : '待机'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                {node.osVersion} · {node.cpuCores}C / {node.memoryGb}GB
                                {node.gpuSpec ? ` · ${node.gpuSpec}` : ''} · {node.region}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onToggleResource(activeGroup.id, 'node', node.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                shared
                                  ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {shared ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>已共享</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>授权共享</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Shared Storage */}
              {detailTab === 'storage' && (
                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">授权本空间的存储卷</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        勾选后，本共享区成员可读写对应存储卷用于团队文档、代码与产物协同。
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onJumpToInfraStorage}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap"
                    >
                      <span>管理空间存储</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {storageVolumes.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                      空间基础设施中暂无存储卷。
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                      {storageVolumes.map((vol) => {
                        const shared = activeGroup.sharedVolumeIds.includes(vol.id);
                        return (
                          <div
                            key={vol.id}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {vol.name}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                {vol.usedGb} / {vol.quotaGb} GB · {vol.region} · {vol.mountPath}
                                {vol.encrypted ? ' · 加密' : ''}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onToggleResource(activeGroup.id, 'volume', vol.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                shared
                                  ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {shared ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>已共享</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>授权共享</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: Shared Skills / MCP & Internal Agents */}
              {detailTab === 'capabilities' && (
                <div className="p-6 space-y-6">
                  {/* Skills / MCP section */}
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        共享 Skills / MCP 能力包
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        将本空间沉淀的私有规范或已引入的 MCP 配置同步给本共享区成员复用。
                      </p>
                    </div>
                    {availableSkills.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                        空间暂无已添加或自建的 Skills / MCP。
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                        {availableSkills.map((sk) => {
                          const shared = activeGroup.sharedSkillIds.includes(sk.id);
                          return (
                            <div
                              key={sk.id}
                              className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-semibold text-slate-900 truncate">
                                    {sk.name}
                                  </span>
                                  <span className="text-[11px] text-slate-400 font-mono">
                                    {sk.kind.toUpperCase()} · {sk.version} ·{' '}
                                    {sk.origin === 'custom' ? '空间自建' : '平台统一'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {sk.summary}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onToggleResource(activeGroup.id, 'skill', sk.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                  shared
                                    ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {shared ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>已共享</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>授权共享</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Internal Private Agents section */}
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                        <Bot className="w-4 h-4 text-slate-500" />
                        <span>内部共享自建 Agents</span>
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        允许本共享区成员直接调用我方自建 Agent 协同交付（无需上架到外部社区服务市场）。
                      </p>
                    </div>
                    {privateAgents.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                        当前空间暂无自建 Agent。
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                        {privateAgents.map((ag) => {
                          const shared = activeGroup.sharedAgentIds.includes(ag.id);
                          return (
                            <div
                              key={ag.id}
                              className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <EntityAvatar
                                  kind="agent"
                                  code={ag.avatarCode}
                                  accent={ag.avatarAccent}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {ag.name}{' '}
                                    <span className="font-mono text-[11px] font-normal text-slate-400">
                                      {ag.handle}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {ag.title} · {ag.runtimeAgent} / {ag.defaultModel}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onToggleResource(activeGroup.id, 'agent', ag.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                  shared
                                    ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {shared ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>已共享</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>授权共享</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* SHARED WITH ME GROUP: Read-only partner infrastructure inventory */
            <div className="p-6 space-y-6">
              {/* External Shared Nodes */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    对方授权的算力节点 ({(activeGroup.externalNodes || []).length})
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    可在「空间 → 协同 → Agents」中为自建 Agent 选择挂载
                  </span>
                </div>
                {(activeGroup.externalNodes || []).length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    该共享区暂未向你授权算力节点
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {(activeGroup.externalNodes || []).map((node) => (
                      <div
                        key={node.id}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-slate-900">{node.name}</span>
                            <span className="text-[11px] text-emerald-700 font-medium">
                              {node.status === 'online' ? '在线可用' : '待机'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                            {node.cpuCores}C / {node.memoryGb}GB
                            {node.gpuSpec ? ` · ${node.gpuSpec}` : ''} · {node.region} · CLI:{' '}
                            {node.availableRuntimes.join(' / ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onJumpToAgents}
                          className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap cursor-pointer"
                        >
                          装配到自建 Agent →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* External Shared Volumes */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  对方授权的存储卷 ({(activeGroup.externalVolumes || []).length})
                </h4>
                {(activeGroup.externalVolumes || []).length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    该共享区暂未向你授权存储卷
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {(activeGroup.externalVolumes || []).map((vol) => (
                      <div
                        key={vol.id}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">{vol.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                            {vol.usedGb} / {vol.quotaGb} GB · {vol.region} · {vol.mountPath}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-slate-600">
                          {vol.permission === 'read_write' ? '可读写' : '只读访问'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* External Shared Skills */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  对方授权的 Skills / MCP ({(activeGroup.externalSkills || []).length})
                </h4>
                {(activeGroup.externalSkills || []).length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                    该共享区暂未向你授权 Skills / MCP
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {(activeGroup.externalSkills || []).map((sk) => (
                      <div key={sk.id} className="px-4 py-3">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-900">{sk.name}</span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {sk.kind.toUpperCase()} · {sk.version}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{sk.summary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Share Group Modal */}
      <ModalShell
        open={createModalOpen}
        onClose={() => onChangeCreateModalOpen(false)}
        title="新建空间共享区"
        subtitle="为固定搭子或项目小团队建立轻量内部共享区（非公司制），仅向受邀成员开放勾选的基础设施"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">共享区名称 *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="例如：出海增长共创共享区 / 研发核心搭子共享区"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">用途说明</label>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="简要说明该共享区面向哪批协作成员及共享边界..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-500 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">标识色</label>
            <div className="flex items-center gap-2">
              {SHARE_ACCENT_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewAccent(color)}
                  className={`w-6 h-6 rounded-md cursor-pointer transition-transform ${
                    newAccent === color ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`选择标识色 ${color}`}
                />
              ))}
            </div>
          </div>

          {partnerHumans.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                初始邀请成员（可选，来自合伙人）
              </label>
              <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {partnerHumans.slice(0, 6).map((h) => {
                  const checked = newMemberIds.includes(h.id);
                  return (
                    <label
                      key={h.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="truncate text-slate-800">
                        {h.name} <span className="text-slate-400">· {h.title}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setNewMemberIds((prev) => toggleId(prev, h.id))}
                        className="rounded border-slate-300"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">初始共享节点</label>
              <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {computeNodes.map((n) => (
                  <label
                    key={n.id}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="truncate text-slate-700">{n.name}</span>
                    <input
                      type="checkbox"
                      checked={newNodeIds.includes(n.id)}
                      onChange={() => setNewNodeIds((prev) => toggleId(prev, n.id))}
                      className="rounded border-slate-300"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">初始共享存储</label>
              <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {storageVolumes.map((v) => (
                  <label
                    key={v.id}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="truncate text-slate-700">{v.name}</span>
                    <input
                      type="checkbox"
                      checked={newVolumeIds.includes(v.id)}
                      onChange={() => setNewVolumeIds((prev) => toggleId(prev, v.id))}
                      className="rounded border-slate-300"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onChangeCreateModalOpen(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              创建共享区
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Edit Share Group Modal */}
      <ModalShell
        open={Boolean(editingGroup)}
        onClose={() => setEditingGroup(null)}
        title="编辑共享区信息"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">共享区名称 *</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-500"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">用途说明</label>
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-slate-500 resize-none"
            />
          </div>
          <div className="flex items-center gap-2">
            {SHARE_ACCENT_PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setEditAccent(color)}
                className={`w-6 h-6 rounded-md cursor-pointer ${
                  editAccent === color ? 'ring-2 ring-offset-2 ring-slate-900' : ''
                }`}
                style={{ backgroundColor: color }}
                aria-label={`选择标识色 ${color}`}
              />
            ))}
          </div>
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditingGroup(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              保存修改
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Invite Member Modal */}
      <ModalShell
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="添加共享区成员"
        subtitle={activeGroup ? `将可信协作成员加入「${activeGroup.name}」` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setInviteMode('partner')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                inviteMode === 'partner' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              从合伙人选择
            </button>
            <button
              type="button"
              onClick={() => setInviteMode('manual')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                inviteMode === 'manual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              手动输入成员
            </button>
          </div>

          {inviteMode === 'partner' ? (
            invitablePartners.length === 0 ? (
              <div className="text-xs text-slate-500 py-3">
                所有已知合伙人均已在本共享区中，请切换为「手动输入成员」。
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">选择合伙人</label>
                <select
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {invitablePartners.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} · {h.title}
                    </option>
                  ))}
                </select>
              </div>
            )
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">成员姓名 *</label>
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="例如：张明"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">角色 / 头衔</label>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="例如：全栈工程搭子 / 嵌入式测试"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-900"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">权限级别</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as SpaceMemberRole)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
            >
              <option value="member">成员（使用授权的节点、存储与能力）</option>
              <option value="admin">管理员（可协助维护共享区成员）</option>
            </select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={inviteMode === 'partner' && invitablePartners.length === 0}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              确认添加
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Confirm Delete / Leave Modal */}
      <ModalShell
        open={Boolean(confirmDeleteGroup)}
        onClose={() => setConfirmDeleteGroup(null)}
        title={confirmDeleteGroup?.ownership === 'owned' ? '确认解散共享区' : '确认退出共享区'}
        maxWidthClass="max-w-sm"
      >
        {confirmDeleteGroup && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                {confirmDeleteGroup.ownership === 'owned'
                  ? `解散「${confirmDeleteGroup.name}」后，该共享区内所有成员将立即失去对你空间节点、存储与能力的访问授权（不会删除你空间本身的底层资源）。`
                  : `退出「${confirmDeleteGroup.name}」后，你将无法继续使用对方授权的节点与存储，已挂载到该节点的自建 Agent 将自动解绑节点。`}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmDeleteGroup(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteShareGroup(confirmDeleteGroup.id);
                  setConfirmDeleteGroup(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
              >
                {confirmDeleteGroup.ownership === 'owned' ? '确认解散' : '确认退出'}
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
