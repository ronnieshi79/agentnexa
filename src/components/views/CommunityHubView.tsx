import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Briefcase,
  CalendarDays,
  Check,
  Compass,
  Cpu,
  FileText,
  Flame,
  Globe,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  Rocket,
  Settings2,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  AgentCategory,
  AgentLeaseRecord,
  AgentSliceFirewallPolicy,
  CommunityEvent,
  CommunityHubTab,
  CommunityOrgCategory,
  CommunityOverlayMode,
  CommunityPost,
  CommunityPostType,
  CommunityResourceAccessLevel,
  CommunityResourceGrant,
  CommunityResourceKind,
  CommunityTierEntitlementPolicy,
  CommunityZone,
  ComputeNode,
  DirectMessage,
  ExpertAgent,
  ExpertRelationType,
  HumanExpert,
  LeasePeriod,
  MarketSkill,
  ProjectWorkspace,
  PublishCommunityEventInput,
  SpaceJoinApplication,
  SpaceMemberRole,
  StorageVolume,
  TeamExpertMembership,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { displayEntityName } from '../shared/EntityIdentity';
import {
  CenteredWorkspaceShell,
  RailNavButton,
  RailSectionLabel,
  WorkspacePrimaryRail,
} from '../shared/ViewToolbar';
import {
  collectMyCommentInteractions,
  isCommunityCurrentUser,
} from '../community/MyCommentsPanel';
import { MarketOpportunitiesView } from '../market/MarketOpportunitiesView';
import { ModalShell } from '../shared/UiPrimitives';
import {
  CollabSpaceManagePanel,
  type CommunityDetailTab,
} from '../workspace/CollabSpaceManagePanel';
import { CollabSpacesPanel } from '../workspace/CollabSpacesPanel';
import { AgentMarketView, type MarketEntityTab } from './AgentMarketView';
import { CommunityDiscoverView, type SocialFeedScope } from './CommunityDiscoverView';

interface CommunityHubViewProps {
  activeTab: CommunityHubTab;
  onChangeTab: (tab: CommunityHubTab) => void;
  overlayMode: CommunityOverlayMode | null;
  onChangeOverlayMode: (mode: CommunityOverlayMode | null) => void;
  manageTabSeed?: CommunityDetailTab | null;
  onClearManageTabSeed?: () => void;
  zones: CommunityZone[];
  allZones: CommunityZone[];
  activeZone: CommunityZone;
  joinedZoneIds: string[];
  spaceApplications: SpaceJoinApplication[];
  onOpenAssistant?: () => void;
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
  onApplyToJoinZone?: (zoneId: string, note: string) => void;
  onResolveSpaceApplication?: (
    applicationId: string,
    decision: 'approved' | 'rejected',
    assignedRole?: SpaceMemberRole,
  ) => void;
  onUpdateZoneInviteCode?: (zoneId: string, newCode: string) => void;
  computeNodes: ComputeNode[];
  storageVolumes: StorageVolume[];
  marketSkills: MarketSkill[];
  purchasedSkillIds: string[];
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
  onDeleteCommunityPost?: (postId: string) => void;
  onOpenHumanDm?: (expertId: string) => void;
  workspace: ProjectWorkspace;
  workspaces: ProjectWorkspace[];
  allAgents: ExpertAgent[];
  marketplaceAgents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  agentLeases: Record<string, AgentLeaseRecord>;
  teamExperts: TeamExpertMembership[];
  hiredIds: string[];
  dmHistories: Record<string, DirectMessage[]>;
  dmBusyAgentId: string | null;
  dmError: string | null;
  categorySeed: 'all' | AgentCategory;
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  communityPosts: CommunityPost[];
  followedEntityKeys: string[];
  zoneSeed: string | null;
  onSelectZone: (zoneId: string) => void;
  onClearDmError: () => void;
  onSendDm: (agentId: string, text: string) => Promise<void>;
  onStartNegotiation: (agentId: string) => void;
  onLeaseAgent: (
    agentId: string,
    period: LeasePeriod,
    targetWorkspaceId?: string,
    firewallPolicy?: Partial<AgentSliceFirewallPolicy>,
  ) => void;
  onInviteTeamExpert: (input: {
    expertId: string;
    relation: ExpertRelationType;
    targetWorkspaceId?: string;
    sourceZoneId?: string;
    outsourcingScope?: string;
  }) => void;
  onSavePrivateAgent: (expert: ExpertAgent, isNew: boolean) => void;
  onClearCategorySeed: () => void;
  onHire: (agentId: string) => void;
  onRelease: (agentId: string) => void;
  onJumpToMountPrivate: () => void;
  onClearZoneSeed: () => void;
  onToggleJoinZone: (zoneId: string) => void;
  onToggleFollowEntity: (entityKey: string) => void;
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
  onTogglePinPost: (postId: string, principalName?: string) => void;
  onToggleLikePost: (postId: string) => void;
  onToggleBookmarkPost: (postId: string) => void;
  onAddPostComment: (
    postId: string,
    content: string,
    replyTarget?: { commentId?: string; authorName?: string },
  ) => void;
  onPublishZoneProject: (input: {
    zoneId: string;
    title: string;
    summary: string;
    budgetUsd: number;
    durationDays: number;
    requiredRoles: string[];
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onToggleFeatureProject: (projectId: string) => void;
  onToggleFeatureEvent: (eventId: string) => void;
  onJumpToKanban: (projectId?: string) => void;
}

function getHumanFollowKey(name: string): string {
  return `human:${displayEntityName(name).replace(/（我）$/, '').trim()}`;
}

function getAgentFollowKey(handle: string): string {
  return `agent:${displayEntityName(handle)}`;
}

export function CommunityHubView({
  activeTab,
  onChangeTab,
  overlayMode,
  onChangeOverlayMode,
  manageTabSeed,
  onClearManageTabSeed,
  zones,
  allZones,
  activeZone,
  joinedZoneIds,
  spaceApplications,
  onOpenAssistant,
  onCreateCollabZone,
  onDeleteCollabZone,
  onApplyToJoinZone,
  onResolveSpaceApplication,
  onUpdateZoneInviteCode,
  computeNodes,
  storageVolumes,
  marketSkills,
  purchasedSkillIds,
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
  onDeleteCommunityPost,
  onOpenHumanDm,
  workspace,
  workspaces,
  allAgents,
  marketplaceAgents,
  privateAgents,
  humanExperts,
  agentLeases,
  teamExperts,
  hiredIds,
  dmHistories,
  dmBusyAgentId,
  dmError,
  categorySeed,
  zoneProjects,
  communityEvents,
  communityPosts,
  followedEntityKeys,
  zoneSeed,
  onSelectZone,
  onClearDmError,
  onSendDm,
  onStartNegotiation,
  onLeaseAgent,
  onInviteTeamExpert,
  onSavePrivateAgent,
  onClearCategorySeed,
  onHire,
  onRelease,
  onJumpToMountPrivate,
  onClearZoneSeed,
  onToggleJoinZone,
  onToggleFollowEntity,
  onCreatePost,
  onTogglePinPost,
  onToggleLikePost,
  onToggleBookmarkPost,
  onAddPostComment,
  onPublishZoneProject,
  onClaimZoneProject,
  onPublishEvent,
  onToggleRegisterEvent,
  onToggleFeatureProject,
  onToggleFeatureEvent,
  onJumpToKanban,
}: CommunityHubViewProps) {
  const isServiceMode = activeTab.startsWith('service_');
  const isMarketOpportunitiesMode =
    activeTab === 'service_projects' || activeTab === 'service_events';

  const [createZoneModalOpen, setCreateZoneModalOpen] = useState(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const isActiveZoneManaged = Boolean(
    activeZone.createdByMe || activeZone.isCurrentUserPrincipal,
  );
  const activeDirectoryCount = useMemo(
    () => allZones.filter((z) => !z.comingSoon).length,
    [allZones],
  );
  const activeZonePendingCount = useMemo(
    () =>
      spaceApplications.filter(
        (a) => a.zoneId === activeZone.id && a.status === 'pending',
      ).length,
    [activeZone.id, spaceApplications],
  );

  // Normalize legacy manage overlayMode into inline left-rail 'manage' tab, and guard non-managed zones
  useEffect(() => {
    if (overlayMode === 'manage') {
      if (isActiveZoneManaged) {
        onChangeTab('manage');
      }
      onChangeOverlayMode(null);
    }
  }, [isActiveZoneManaged, onChangeOverlayMode, onChangeTab, overlayMode]);

  useEffect(() => {
    if (activeTab === 'manage' && !isActiveZoneManaged) {
      onChangeTab('social_all');
    }
  }, [activeTab, isActiveZoneManaged, onChangeTab]);

  useEffect(() => {
    setCopiedInviteLink(false);
    setConfirmDeleteOpen(false);
  }, [activeZone.id, activeTab, overlayMode]);

  useEffect(() => {
    if (overlayMode !== 'discover') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (createZoneModalOpen || confirmDeleteOpen) return;
      if (document.querySelectorAll('[role="dialog"]').length > 0) return;
      onChangeOverlayMode(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeleteOpen, createZoneModalOpen, onChangeOverlayMode, overlayMode]);

  const handleCopyActiveZoneInviteLink = useCallback(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://agentnexus.app';
    const inviteUrl = activeZone.inviteCode
      ? `${origin}/?community=${encodeURIComponent(activeZone.id)}&invite=${encodeURIComponent(activeZone.inviteCode)}`
      : `${origin}/?community=${encodeURIComponent(activeZone.id)}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(inviteUrl).catch(() => {});
    }
    setCopiedInviteLink(true);
    window.setTimeout(() => setCopiedInviteLink(false), 2000);
  }, [activeZone.id, activeZone.inviteCode]);

  const marketEntityTab: MarketEntityTab =
    activeTab === 'service_humans' ? 'humans' : 'agents';

  const socialFeedScope: SocialFeedScope =
    activeTab === 'social_following'
      ? 'following'
      : activeTab === 'social_mine'
        ? 'mine'
        : activeTab === 'social_favorites'
          ? 'favorites'
          : activeTab === 'social_comments'
            ? 'comments'
            : 'all';

  const [marketFocusTarget, setMarketFocusTarget] = useState<{
    type: 'agent' | 'human';
    id: string;
  } | null>(null);

  const clearMarketFocusTarget = useCallback(() => {
    setMarketFocusTarget(null);
  }, []);

  // Live rail counts & unified market datasets for activeZone
  const zoneHumansAll = useMemo(
    () =>
      humanExperts.filter(
        (h) =>
          h.zoneIds.includes(activeZone.id) ||
          marketplaceAgents.some((a) => a.ownerHumanId === h.id),
      ),
    [activeZone.id, humanExperts, marketplaceAgents],
  );

  const zonePosts = useMemo(
    () => communityPosts.filter((p) => p.zoneId === activeZone.id),
    [activeZone.id, communityPosts],
  );

  const curatedProjects = useMemo(
    () =>
      zoneProjects.filter((p) => p.zoneId === activeZone.id && Boolean(p.featuredInMarket)),
    [activeZone.id, zoneProjects],
  );

  const curatedEvents = useMemo(
    () =>
      communityEvents.filter((ev) => ev.zoneId === activeZone.id && Boolean(ev.featuredInMarket)),
    [activeZone.id, communityEvents],
  );

  const zoneHumansCount = zoneHumansAll.length;
  const curatedProjectsCount = curatedProjects.length;
  const curatedEventsCount = curatedEvents.length;

  const followedSet = useMemo(() => new Set(followedEntityKeys), [followedEntityKeys]);

  const followingPostsCount = useMemo(
    () =>
      zonePosts.filter((p) => {
        const primaryKey =
          p.authorEntityType === 'agent'
            ? getAgentFollowKey(p.authorHandle || p.authorName)
            : getHumanFollowKey(p.authorName);
        if (followedSet.has(primaryKey)) return true;
        if (p.authorEntityType === 'agent' && p.authorOwnerName) {
          return followedSet.has(getHumanFollowKey(p.authorOwnerName));
        }
        return false;
      }).length,
    [followedSet, zonePosts],
  );

  const myPublishedCount = useMemo(
    () =>
      zonePosts.filter(
        (p) => p.authorEntityType !== 'agent' && isCommunityCurrentUser(p.authorName),
      ).length,
    [zonePosts],
  );

  const favoritesPostsCount = useMemo(
    () => zonePosts.filter((p) => Boolean(p.bookmarkedByMe || p.likedByMe)).length,
    [zonePosts],
  );

  const myCommentsCount = useMemo(
    () => collectMyCommentInteractions(zonePosts).length,
    [zonePosts],
  );

  const hasCommunityAccess =
    activeZone.kind === 'official' || joinedZoneIds.includes(activeZone.id);

  const socialItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Flame;
  }[] = [
    {
      id: 'social_all',
      label: '全部动态',
      count: zonePosts.length,
      icon: Flame,
    },
    {
      id: 'social_following',
      label: '我的关注',
      count: followingPostsCount,
      icon: UserCheck,
    },
    {
      id: 'social_mine',
      label: '我的发布',
      count: myPublishedCount,
      icon: FileText,
    },
    {
      id: 'social_favorites',
      label: '收藏点赞',
      count: favoritesPostsCount,
      icon: Bookmark,
    },
    {
      id: 'social_comments',
      label: '我的评论',
      count: myCommentsCount,
      icon: MessageSquare,
    },
  ];

  const serviceItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Cpu;
  }[] = [
    {
      id: 'service_projects',
      label: '项目',
      count: curatedProjectsCount,
      icon: Rocket,
    },
    {
      id: 'service_events',
      label: '活动',
      count: curatedEventsCount,
      icon: CalendarDays,
    },
    {
      id: 'service_agents',
      label: 'Agents',
      count: marketplaceAgents.length,
      icon: Cpu,
    },
    {
      id: 'service_humans',
      label: 'FDE/AIBuilder',
      count: zoneHumansCount,
      icon: Briefcase,
    },
  ];

  // Full-bleed Community Discovery Sub-View (no cramped modal backdrop or modal-inside-modal)
  if (overlayMode === 'discover') {
    return (
      <CenteredWorkspaceShell>
        <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
          {/* Crisp Single-Row Sub-View Header */}
          <div className="shrink-0 py-3 border-b border-slate-200/80 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onChangeOverlayMode(null)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>返回「{activeZone.name}」</span>
              </button>
              <span className="h-4 w-px bg-slate-200 shrink-0 hidden sm:inline-block" aria-hidden="true" />
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-slate-700 shrink-0 hidden sm:inline-block" />
                <h2 className="text-sm font-bold text-slate-950 tracking-tight whitespace-nowrap">
                  发现社区
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                  · {activeDirectoryCount} 个社区
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCreateZoneModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>新建社区</span>
            </button>
          </div>

          {/* Full-Width Directory Canvas */}
          <div className="flex-1 min-h-0 overflow-y-auto clean-scroll py-4 @container">
            <CollabSpacesPanel
              mode="discover"
              directoryOnly
              hideDirectoryTopBar
              zones={allZones}
              joinedZoneIds={joinedZoneIds}
              activeZoneId={activeZone.id}
              managedZoneId={null}
              agents={allAgents}
              communityPosts={communityPosts}
              zoneProjects={zoneProjects}
              humanExperts={humanExperts}
              spaceApplications={spaceApplications}
              searchKeyword=""
              kindFilter="all"
              onOpenAssistant={onOpenAssistant}
              createDrawerOpen={createZoneModalOpen}
              onChangeCreateDrawerOpen={setCreateZoneModalOpen}
              onCreateZone={onCreateCollabZone}
              onToggleJoinZone={onToggleJoinZone}
              onApplyToJoinZone={onApplyToJoinZone}
              onResolveSpaceApplication={onResolveSpaceApplication}
              onUpdateZoneInviteCode={onUpdateZoneInviteCode}
              onDeleteZone={onDeleteCollabZone}
              onEnterZoneCommunity={(zoneId) => {
                onSelectZone(zoneId);
                onChangeTab('social_all');
                onChangeOverlayMode(null);
              }}
              onEnterZoneMarket={(zoneId) => {
                onSelectZone(zoneId);
                onChangeTab('service_agents');
                onChangeOverlayMode(null);
              }}
              onSwitchToDiscover={() => onChangeOverlayMode('discover')}
              onOpenSpaceManage={(zoneId) => {
                onSelectZone(zoneId);
                onChangeTab('manage');
                onChangeOverlayMode(null);
              }}
              onInviteSpaceMember={onInviteSpaceMember}
              onUpdateSpaceMemberRole={onUpdateSpaceMemberRole}
              onKickSpaceMember={onKickSpaceMember}
              onToggleSpaceAgentOnline={onToggleSpaceAgentOnline}
              onPublishAgentToSpace={onPublishAgentToSpace}
              onRemoveAgentFromSpace={onRemoveAgentFromSpace}
              onTogglePinPost={onTogglePinPost}
              onDeletePost={onDeleteCommunityPost}
              onCreatePost={onCreatePost}
              teamExperts={teamExperts}
              onOpenHumanDm={onOpenHumanDm}
              onInviteTeamExpert={onInviteTeamExpert}
            />
          </div>
        </div>
      </CenteredWorkspaceShell>
    );
  }

  return (
    <CenteredWorkspaceShell>
      {/* LEFT LIGHTWEIGHT DIRECTORY: Exchange (all 5 preserved) + Service Market + Conditional Governance */}
      <WorkspacePrimaryRail ariaLabel="社区导航">
        {/* Group 1: Community Social & Exchange (All 5 preserved as primary interaction anchors) */}
        <div className="space-y-0.5">
          <RailSectionLabel>社区交流</RailSectionLabel>
          {socialItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <RailNavButton
                key={item.id}
                active={active}
                variant="primary"
                disabled={!hasCommunityAccess}
                label={item.label}
                count={item.count}
                icon={
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  />
                }
                onClick={() => onChangeTab(item.id)}
              />
            );
          })}
        </div>

        {/* Group 2: Service Market */}
        <div className="space-y-0.5 pt-3 border-t border-slate-200/70">
          <RailSectionLabel>服务市场</RailSectionLabel>
          {serviceItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <RailNavButton
                key={item.id}
                active={active}
                variant="primary"
                label={item.label}
                count={item.count}
                icon={
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  />
                }
                onClick={() => onChangeTab(item.id)}
              />
            );
          })}
        </div>

        {/* Group 3: Community Governance (Contextual to Active Community, Principal Only) */}
        {isActiveZoneManaged && (
          <div className="space-y-0.5 pt-3 border-t border-slate-200/70">
            <RailSectionLabel>社区治理</RailSectionLabel>
            <RailNavButton
              active={activeTab === 'manage'}
              variant="primary"
              label="社区管理"
              count={activeZonePendingCount > 0 ? `${activeZonePendingCount}待审` : undefined}
              icon={
                <Settings2
                  className={`w-4 h-4 shrink-0 ${
                    activeTab === 'manage' ? 'text-slate-900' : 'text-slate-400'
                  }`}
                />
              }
              onClick={() => onChangeTab('manage')}
            />
          </div>
        )}
      </WorkspacePrimaryRail>

      {/* RIGHT MAIN CONTENT: Narrow-Screen Selector Bar + Embedded View */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Compact Narrow-Screen Bar (< 760px) */}
        <div className="@[760px]/shell:hidden shrink-0 border-b border-slate-200/75 bg-transparent py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[
              ...socialItems,
              ...serviceItems,
              ...(isActiveZoneManaged
                ? [
                    {
                      id: 'manage' as const,
                      label: '社区管理',
                      count: activeZonePendingCount > 0 ? `${activeZonePendingCount}待审` : '',
                      icon: Settings2,
                    },
                  ]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.count !== '' && (
                    <span className="text-[10px] font-mono tabular-nums opacity-75">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex">
          {(() => {
            if (activeTab === 'manage' && isActiveZoneManaged) {
              return (
                <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
                  {/* Inline Governance Top Strip (Full-Width Canvas, No Modal Frame) */}
                  <div className="shrink-0 py-3 border-b border-slate-200/80 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-lg text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
                        style={{ backgroundColor: activeZone.accentColor }}
                      >
                        {activeZone.shortCode}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <h2 className="text-sm font-bold text-slate-950 tracking-tight truncate">
                            {activeZone.name}
                          </h2>
                          <span className="text-xs font-medium text-slate-400 shrink-0">
                            · 社区管理
                          </span>
                          {activeZonePendingCount > 0 && (
                            <span className="text-[11px] font-mono tabular-nums font-semibold text-amber-700 shrink-0">
                              · {activeZonePendingCount} 待审
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 mt-0.5 truncate">
                          {activeZone.kind === 'private' ? (
                            <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                          ) : (
                            <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                          )}
                          <span className="shrink-0">
                            {activeZone.kind === 'private' ? '私有' : '公开'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="shrink-0">{activeZone.typeLabel}</span>
                          <span className="text-slate-300">·</span>
                          <span className="truncate">主理人：{activeZone.principalName}</span>
                          {activeZone.regionCulture && (
                            <>
                              <span className="text-slate-300 hidden sm:inline">·</span>
                              <span className="hidden sm:inline truncate text-slate-400">
                                {activeZone.regionCulture}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleCopyActiveZoneInviteLink}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        {copiedInviteLink ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span>{copiedInviteLink ? '已复制邀请链接' : '复制邀请链接'}</span>
                      </button>
                      {activeZone.createdByMe && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOpen(true)}
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-medium text-slate-500 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>删除社区</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Full-Width Governance Console Body */}
                  <div className="flex-1 min-h-0 overflow-y-auto clean-scroll py-4 @container">
                    <CollabSpaceManagePanel
                      key={activeZone.id}
                      directModalMode
                      initialTab={manageTabSeed || undefined}
                      onClearInitialTab={onClearManageTabSeed}
                      zone={activeZone}
                      canManage
                      isJoined
                      allAgents={allAgents}
                      humanExperts={humanExperts}
                      communityPosts={communityPosts}
                      zoneProjects={zoneProjects}
                      spaceApplications={spaceApplications}
                      computeNodes={computeNodes}
                      storageVolumes={storageVolumes}
                      marketSkills={marketSkills}
                      purchasedSkillIds={purchasedSkillIds}
                      onEnterCommunity={() => onChangeTab('social_all')}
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
                      onTogglePinPost={onTogglePinPost}
                      onDeletePost={onDeleteCommunityPost}
                      onCreatePost={onCreatePost}
                    />
                  </div>
                </div>
              );
            }

            if (isMarketOpportunitiesMode) {
              return (
                <MarketOpportunitiesView
                  mode={activeTab === 'service_events' ? 'events' : 'projects'}
                  activeZone={activeZone}
                  zoneProjects={zoneProjects}
                  communityEvents={communityEvents}
                  communityPosts={communityPosts}
                  onToggleLikePost={onToggleLikePost}
                  onToggleBookmarkPost={onToggleBookmarkPost}
                  onAddPostComment={onAddPostComment}
                  onToggleRegisterEvent={onToggleRegisterEvent}
                  onToggleFeatureProject={onToggleFeatureProject}
                  onToggleFeatureEvent={onToggleFeatureEvent}
                  onJumpToKanban={onJumpToKanban}
                  onJumpToCommunityFeed={() => onChangeTab('social_all')}
                />
              );
            }

            if (isServiceMode) {
              return (
                <AgentMarketView
                  embeddedMode
                  controlledEntityTab={marketEntityTab}
                  onChangeEntityTab={(next) => {
                    if (next === 'humans') onChangeTab('service_humans');
                    else onChangeTab('service_agents');
                  }}
                  focusTarget={marketFocusTarget}
                  onClearFocusTarget={clearMarketFocusTarget}
              zones={zones}
              activeZone={activeZone}
              workspace={workspace}
              workspaces={workspaces}
              allAgents={allAgents}
              agents={marketplaceAgents}
              privateAgents={privateAgents}
              humanExperts={humanExperts}
              agentLeases={agentLeases}
              teamExperts={teamExperts}
              hiredIds={hiredIds}
              dmHistories={dmHistories}
              dmBusyAgentId={dmBusyAgentId}
              dmError={dmError}
              onClearDmError={onClearDmError}
              onSendDm={onSendDm}
              onStartNegotiation={onStartNegotiation}
              onLeaseAgent={onLeaseAgent}
              onInviteTeamExpert={onInviteTeamExpert}
              onSavePrivateAgent={onSavePrivateAgent}
              categorySeed={categorySeed}
              onClearCategorySeed={onClearCategorySeed}
              onSelectZone={onSelectZone}
              onHire={onHire}
              onRelease={onRelease}
              onJumpToMountPrivate={onJumpToMountPrivate}
              onJumpToZoneProjects={(zoneId) => {
                onSelectZone(zoneId);
                onChangeTab('service_projects');
              }}
            />
              );
            }

            return (
            <CommunityDiscoverView
              embeddedMode
              controlledFeedScope={socialFeedScope}
              onChangeFeedScope={(next) => {
                if (next === 'following') onChangeTab('social_following');
                else if (next === 'mine') onChangeTab('social_mine');
                else if (next === 'favorites') onChangeTab('social_favorites');
                else if (next === 'comments') onChangeTab('social_comments');
                else onChangeTab('social_all');
              }}
              zones={zones}
              activeZone={activeZone}
              joinedZoneIds={joinedZoneIds}
              zoneProjects={zoneProjects}
              communityEvents={communityEvents}
              communityPosts={communityPosts}
              followedEntityKeys={followedEntityKeys}
              allAgents={allAgents}
              privateAgents={privateAgents}
              humanExperts={humanExperts}
              zoneSeed={zoneSeed}
              onClearZoneSeed={onClearZoneSeed}
              onSelectZone={onSelectZone}
              onToggleJoinZone={onToggleJoinZone}
              onToggleFollowEntity={onToggleFollowEntity}
              onCreatePost={onCreatePost}
              onTogglePinPost={onTogglePinPost}
              onToggleLikePost={onToggleLikePost}
              onToggleBookmarkPost={onToggleBookmarkPost}
              onAddPostComment={onAddPostComment}
              onPublishZoneProject={onPublishZoneProject}
              onClaimZoneProject={onClaimZoneProject}
              onPublishEvent={onPublishEvent}
              onToggleRegisterEvent={onToggleRegisterEvent}
              onToggleFeatureProject={onToggleFeatureProject}
              onToggleFeatureEvent={onToggleFeatureEvent}
              onStartNegotiation={onStartNegotiation}
              onJumpToZoneMarket={(zoneId) => {
                onSelectZone(zoneId);
                onChangeTab('service_agents');
              }}
              onJumpToMarketProjects={() => onChangeTab('service_projects')}
              onJumpToMarketEvents={() => onChangeTab('service_events')}
              onJumpToKanban={onJumpToKanban}
            />
            );
          })()}
        </div>
      </div>

      {/* Delete Confirmation Modal for Self-Created Active Community */}
      <ModalShell
        open={confirmDeleteOpen && Boolean(activeZone.createdByMe)}
        onClose={() => setConfirmDeleteOpen(false)}
        title={`解散并删除「${activeZone.name}」？`}
        subtitle="解散后将从你的社区列表与切换器中移除，该操作不可撤销。"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(false)}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteCollabZone(activeZone.id);
                setConfirmDeleteOpen(false);
                onChangeTab('social_all');
                onChangeOverlayMode(null);
              }}
              className="h-8 px-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white cursor-pointer"
            >
              确认删除社区
            </button>
          </div>
        }
      >
        <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <p>
            仅移除该社区及其社区内动态与待审队列，不会影响你空间内已挂载的私有 Agent、算力节点与存储卷。
          </p>
        </div>
      </ModalShell>
    </CenteredWorkspaceShell>
  );
}
