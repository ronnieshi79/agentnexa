import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  KeyRound,
  Link2,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { COMMUNITY_ORG_CATEGORY_META } from '../../data/initialData';
import type {
  CommunityEvent,
  CommunityOrgCategory,
  CommunityPost,
  CommunityPostType,
  CommunityResourceAccessLevel,
  CommunityResourceGrant,
  CommunityResourceKind,
  CommunityTierEntitlementPolicy,
  CommunityZone,
  ComputeNode,
  ExpertAgent,
  HumanExpert,
  MarketSkill,
  SpaceJoinApplication,
  SpaceMemberRole,
  StorageVolume,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  CollabSpaceManagePanel,
  type CommunityDetailTab,
} from './CollabSpaceManagePanel';

interface SpaceGroupsPanelProps {
  zones: CommunityZone[];
  joinedZoneIds: string[];
  allAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  communityPosts: CommunityPost[];
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  spaceApplications: SpaceJoinApplication[];
  computeNodes: ComputeNode[];
  storageVolumes: StorageVolume[];
  marketSkills: MarketSkill[];
  purchasedSkillIds: string[];
  managedGroupIdSeed?: string | null;
  onClearManagedGroupIdSeed?: () => void;
  manageTabSeed?: CommunityDetailTab | null;
  onClearManageTabSeed?: () => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onCreateCollabZone: (input: {
    name: string;
    shortCode: string;
    visibility: 'public' | 'private';
    orgCategory?: CommunityOrgCategory;
    regionCulture: string;
    tagline: string;
    focusDomains: string[];
    accentColor: string;
    inviteCode?: string;
  }) => string;
  onDeleteCollabZone: (zoneId: string) => void;
  onToggleJoinZone: (zoneId: string) => void;
  onResolveSpaceApplication: (
    applicationId: string,
    decision: 'approved' | 'rejected',
    assignedRole?: SpaceMemberRole,
  ) => void;
  onUpdateZoneInviteCode: (zoneId: string, newCode: string) => void;
  onGrantCommunityResource: (
    zoneId: string,
    input: {
      resourceKind: CommunityResourceKind;
      resourceId: string;
      accessLevel: CommunityResourceAccessLevel;
      quotaNote?: string;
    },
  ) => void;
  onUpdateCommunityResourceGrant: (
    zoneId: string,
    grantId: string,
    patch: Partial<Pick<CommunityResourceGrant, 'accessLevel' | 'quotaNote' | 'enabled'>>,
  ) => void;
  onRevokeCommunityResourceGrant: (zoneId: string, grantId: string) => void;
  onUpdateCommunityTierEntitlement: (
    zoneId: string,
    tier: SpaceMemberRole,
    patch: Partial<Omit<CommunityTierEntitlementPolicy, 'tier'>>,
  ) => void;
  onApplyCommunityEntitlementPreset: (
    zoneId: string,
    presetCategory: CommunityOrgCategory,
  ) => void;
  onInviteSpaceMember: (
    zoneId: string,
    input: {
      humanExpertId?: string;
      name: string;
      title: string;
      role: SpaceMemberRole;
      avatarInitials?: string;
      avatarAccent?: string;
    },
  ) => void;
  onUpdateSpaceMemberRole: (zoneId: string, memberId: string, role: SpaceMemberRole) => void;
  onKickSpaceMember: (zoneId: string, memberId: string) => void;
  onToggleSpaceAgentOnline: (zoneId: string, agentId: string) => void;
  onPublishAgentToSpace: (zoneId: string, agentId: string) => void;
  onRemoveAgentFromSpace: (zoneId: string, agentId: string) => void;
  onToggleSpaceExpertOrderStatus: (zoneId: string, expertId: string) => void;
  onCertifyExpertToSpace: (zoneId: string, expertId: string) => void;
  onRemoveExpertFromSpaceMarket: (zoneId: string, expertId: string) => void;
  onToggleFeatureProject: (projectId: string) => void;
  onToggleFeatureEvent: (eventId: string) => void;
  onTogglePinPost: (postId: string, principalName?: string) => void;
  onDeleteCommunityPost?: (postId: string) => void;
  onCreatePost: (input: {
    zoneId: string;
    type: Exclude<CommunityPostType, 'project'>;
    title: string;
    content: string;
    tags?: string[];
    pinned?: boolean;
    pinnedBy?: string;
    linkedAgentId?: string;
  }) => void;
  onSendGroupAnnouncement?: (zoneId: string, content: string) => void;
}

const ACCENT_PRESETS = ['#1e40af', '#4f46e5', '#0f766e', '#7c3aed', '#0284c7', '#be123c'];

export const SpaceGroupsPanel: React.FC<SpaceGroupsPanelProps> = ({
  zones,
  joinedZoneIds,
  allAgents,
  humanExperts,
  communityPosts,
  zoneProjects,
  communityEvents,
  spaceApplications,
  computeNodes,
  storageVolumes,
  marketSkills,
  purchasedSkillIds,
  managedGroupIdSeed,
  onClearManagedGroupIdSeed,
  manageTabSeed,
  onClearManageTabSeed,
  onEnterAiGroupChat,
  onCreateCollabZone,
  onDeleteCollabZone,
  onToggleJoinZone,
  onResolveSpaceApplication,
  onUpdateZoneInviteCode,
  onGrantCommunityResource,
  onUpdateCommunityResourceGrant,
  onRevokeCommunityResourceGrant,
  onUpdateCommunityTierEntitlement,
  onApplyCommunityEntitlementPreset,
  onInviteSpaceMember,
  onUpdateSpaceMemberRole,
  onKickSpaceMember,
  onToggleSpaceAgentOnline,
  onPublishAgentToSpace,
  onRemoveAgentFromSpace,
  onToggleSpaceExpertOrderStatus,
  onCertifyExpertToSpace,
  onRemoveExpertFromSpaceMarket,
  onToggleFeatureProject,
  onToggleFeatureEvent,
  onTogglePinPost,
  onDeleteCommunityPost,
  onCreatePost,
  onSendGroupAnnouncement,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | 'managed' | 'joined'>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [managingZoneId, setManagingZoneId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create AI 社群 form state
  const [newName, setNewName] = useState('');
  const [newShortCode, setNewShortCode] = useState('');
  const [newOrgCategory, setNewOrgCategory] = useState<CommunityOrgCategory>('opc_guild');
  const [newRegion, setNewRegion] = useState('线上私域 · AI 协作');
  const [newTagline, setNewTagline] = useState('');
  const [newDomains, setNewDomains] = useState('AI 工具共创, 项目合作, 资源共享');
  const [newAccent, setNewAccent] = useState('#1e40af');
  const [newInviteCode, setNewInviteCode] = useState('');

  const myPrivateGroups = useMemo(() => {
    return zones.filter(
      (z) =>
        !z.isPlatformDefault &&
        !z.comingSoon &&
        (Boolean(z.createdByMe || z.isCurrentUserPrincipal) || joinedZoneIds.includes(z.id)),
    );
  }, [joinedZoneIds, zones]);

  const managedGroups = useMemo(
    () => myPrivateGroups.filter((z) => Boolean(z.createdByMe || z.isCurrentUserPrincipal)),
    [myPrivateGroups],
  );

  const participatedGroups = useMemo(
    () => myPrivateGroups.filter((z) => !z.createdByMe && !z.isCurrentUserPrincipal),
    [myPrivateGroups],
  );

  useEffect(() => {
    if (!managedGroupIdSeed) return;
    const match = managedGroups.find((z) => z.id === managedGroupIdSeed);
    if (match) {
      setManagingZoneId(match.id);
    }
    onClearManagedGroupIdSeed?.();
  }, [managedGroupIdSeed, managedGroups, onClearManagedGroupIdSeed]);

  const managingZone = useMemo(
    () => (managingZoneId ? zones.find((z) => z.id === managingZoneId) : undefined),
    [managingZoneId, zones],
  );

  const filteredGroups = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    const base =
      roleFilter === 'managed'
        ? managedGroups
        : roleFilter === 'joined'
          ? participatedGroups
          : myPrivateGroups;
    if (!q) return base;
    return base.filter((z) =>
      [z.name, z.tagline, z.principalName, z.typeLabel, ...(z.focusDomains || [])]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [managedGroups, myPrivateGroups, participatedGroups, roleFilter, searchKeyword]);

  const handleCopyInvite = (zone: CommunityZone) => {
    const text = zone.inviteCode || zone.id;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(zone.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === zone.id ? null : prev)), 1800);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const createdId = onCreateCollabZone({
      name: newName.trim(),
      shortCode: (newShortCode.trim() || newName.trim().slice(0, 1)).slice(0, 2),
      visibility: 'private',
      orgCategory: newOrgCategory,
      regionCulture: newRegion.trim() || COMMUNITY_ORG_CATEGORY_META[newOrgCategory].defaultRegionHint,
      tagline: newTagline.trim() || '面向核心成员的私域 AI 社群，共享基础设施与内部协作机会',
      focusDomains: newDomains
        .split(/[,，、/]/)
        .map((s) => s.trim())
        .filter(Boolean),
      accentColor: newAccent,
      inviteCode: newInviteCode.trim() || undefined,
    });
    setNewName('');
    setNewShortCode('');
    setNewTagline('');
    setNewInviteCode('');
    setCreateOpen(false);
    if (createdId) {
      setManagingZoneId(createdId);
    }
  };

  // Inline 5-tab management console for a managed AI 社群
  if (managingZone && (managingZone.createdByMe || managingZone.isCurrentUserPrincipal)) {
    const pendingCount = spaceApplications.filter(
      (a) => a.zoneId === managingZone.id && a.status === 'pending',
    ).length;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setManagingZoneId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回 AI 社群</span>
            </button>
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: managingZone.accentColor }}
            >
              {managingZone.shortCode}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-slate-950">
                  {managingZone.name}
                </h3>
                <span className="text-xs text-slate-400">· 私域社群管理</span>
                {pendingCount > 0 && (
                  <span className="text-xs font-mono tabular-nums font-medium text-amber-700">
                    · {pendingCount} 待审
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {managingZone.typeLabel} · {managingZone.memberCount} 成员
                {managingZone.inviteCode ? ` · 邀请码 ${managingZone.inviteCode}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEnterAiGroupChat(managingZone.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>进入社群对话</span>
            </button>
            {managingZone.createdByMe && (
              <button
                type="button"
                onClick={() => {
                  onDeleteCollabZone(managingZone.id);
                  setManagingZoneId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>解散</span>
              </button>
            )}
          </div>
        </div>

        <CollabSpaceManagePanel
          key={managingZone.id}
          directModalMode
          initialTab={manageTabSeed || undefined}
          onClearInitialTab={onClearManageTabSeed}
          zone={managingZone}
          canManage
          isJoined
          allAgents={allAgents}
          humanExperts={humanExperts}
          communityPosts={communityPosts}
          zoneProjects={zoneProjects}
          communityEvents={communityEvents}
          spaceApplications={spaceApplications}
          computeNodes={computeNodes}
          storageVolumes={storageVolumes}
          marketSkills={marketSkills}
          purchasedSkillIds={purchasedSkillIds}
          onEnterCommunity={() => onEnterAiGroupChat(managingZone.id)}
          onInviteMember={onInviteSpaceMember}
          onUpdateMemberRole={onUpdateSpaceMemberRole}
          onKickMember={onKickSpaceMember}
          onResolveApplication={onResolveSpaceApplication}
          onUpdateInviteCode={onUpdateZoneInviteCode}
          onGrantResource={onGrantCommunityResource}
          onUpdateResourceGrant={onUpdateCommunityResourceGrant}
          onRevokeResourceGrant={onRevokeCommunityResourceGrant}
          onUpdateTierEntitlement={onUpdateCommunityTierEntitlement}
          onApplyEntitlementPreset={onApplyCommunityEntitlementPreset}
          onToggleSpaceAgentOnline={onToggleSpaceAgentOnline}
          onPublishAgentToSpace={onPublishAgentToSpace}
          onRemoveAgentFromSpace={onRemoveAgentFromSpace}
          onToggleSpaceExpertOrderStatus={onToggleSpaceExpertOrderStatus}
          onCertifyExpertToSpace={onCertifyExpertToSpace}
          onRemoveExpertFromSpaceMarket={onRemoveExpertFromSpaceMarket}
          onToggleFeatureProject={onToggleFeatureProject}
          onToggleFeatureEvent={onToggleFeatureEvent}
          onTogglePinPost={onTogglePinPost}
          onDeletePost={onDeleteCommunityPost}
          onCreatePost={onCreatePost}
          onSendGroupAnnouncement={onSendGroupAnnouncement}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">AI 社群</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            管理你创建的私域 AI 社群（成员准入、三层权益、共享基础设施、活动与内部项目）以及查看你参与的社群
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>创建 AI 社群</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1">
          {[
            { id: 'all' as const, label: '全部社群', count: myPrivateGroups.length },
            { id: 'managed' as const, label: '我管理的', count: managedGroups.length },
            { id: 'joined' as const, label: '我参与的', count: participatedGroups.length },
          ].map((tab) => {
            const active = roleFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="搜索社群名称、主理人或方向..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Flat Group List */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-500">
          暂无符合条件的 AI 社群。你可以创建一个自己的私域 AI 社群，或在公共社区申请加入感兴趣的创作者社群。
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {filteredGroups.map((zone) => {
            const isManaged = Boolean(zone.createdByMe || zone.isCurrentUserPrincipal);
            const pendingCount = isManaged
              ? spaceApplications.filter((a) => a.zoneId === zone.id && a.status === 'pending')
                  .length
              : 0;
            const sharedInfraCount = (zone.resourceGrants || []).filter((g) => g.enabled).length;
            const groupEventsCount = communityEvents.filter((e) => e.zoneId === zone.id).length;
            const groupProjectsCount = zoneProjects.filter((p) => p.zoneId === zone.id).length;

            return (
              <div
                key={zone.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/60 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: zone.accentColor }}
                  >
                    {zone.shortCode}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3 className="text-[14.5px] font-semibold text-slate-900">{zone.name}</h3>
                      <span
                        className={`text-xs font-medium ${
                          isManaged ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {isManaged ? '我管理的' : '我参与的'}
                      </span>
                      <span className="text-xs text-slate-400">· {zone.typeLabel}</span>
                      {pendingCount > 0 && (
                        <span className="text-xs font-mono tabular-nums font-semibold text-amber-700">
                          · {pendingCount} 条入群待审
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-500 line-clamp-2">
                      {zone.tagline}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Users className="h-3 w-3 text-slate-400" />
                        {zone.memberCount} 成员
                      </span>
                      <span>主理：{zone.principalName}</span>
                      <span className="font-mono tabular-nums">
                        共享基建 {sharedInfraCount} · 活动 {groupEventsCount} · 项目 {groupProjectsCount}
                      </span>
                      {zone.inviteCode && (
                        <button
                          type="button"
                          onClick={() => handleCopyInvite(zone)}
                          className="inline-flex items-center gap-1 font-mono text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          {copiedId === zone.id ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <KeyRound className="h-3 w-3 text-slate-400" />
                          )}
                          <span>{copiedId === zone.id ? '已复制邀请码' : zone.inviteCode}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEnterAiGroupChat(zone.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>进入社群对话</span>
                  </button>

                  {isManaged ? (
                    <button
                      type="button"
                      onClick={() => setManagingZoneId(zone.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      <span>管理社群</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleJoinZone(zone.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>退出</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Private AI 社群 Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">创建我的私域 AI 社群</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  创建后自动出现在你的「聊天对话」与「空间 → AI 社群」，并可在公共社区发帖时关联引流
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 px-5 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    社群名称 *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="例如：出海独立开发实战群"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    徽章简称（1-2字）
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={newShortCode}
                    onChange={(e) => setNewShortCode(e.target.value)}
                    placeholder="海"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">社群定位</label>
                  <select
                    value={newOrgCategory}
                    onChange={(e) => setNewOrgCategory(e.target.value as CommunityOrgCategory)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    <option value="opc_guild">OPC 联盟（创客/增长交流）</option>
                    <option value="collab_studio">共创工坊（细分方向协作）</option>
                    <option value="prod_org">研发生产组（高信任交付）</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    邀请码（留空自动生成）
                  </label>
                  <input
                    type="text"
                    value={newInviteCode}
                    onChange={(e) => setNewInviteCode(e.target.value)}
                    placeholder="例如：OPC-2026"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">社群简介</label>
                <textarea
                  rows={2}
                  value={newTagline}
                  onChange={(e) => setNewTagline(e.target.value)}
                  placeholder="说明社群核心主题、共享哪些资源或提供什么内部协作..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    方向标签（逗号分隔）
                  </label>
                  <input
                    type="text"
                    value={newDomains}
                    onChange={(e) => setNewDomains(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">区域/属性</label>
                  <input
                    type="text"
                    value={newRegion}
                    onChange={(e) => setNewRegion(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">主题色</label>
                <div className="flex items-center gap-2">
                  {ACCENT_PRESETS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewAccent(color)}
                      className={`h-6 w-6 rounded-full transition-transform cursor-pointer ${
                        newAccent === color ? 'ring-2 ring-slate-900 ring-offset-2 scale-105' : ''
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={color}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>创建社群</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
