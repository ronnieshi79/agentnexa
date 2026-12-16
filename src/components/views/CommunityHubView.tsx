import { useCallback, useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  CalendarDays,
  Cpu,
  FileText,
  Flame,
  MessageSquare,
  Package,
  Rocket,
  UserCheck,
} from 'lucide-react';
import type {
  AgentCategory,
  AgentLeaseRecord,
  AgentSliceFirewallPolicy,
  CommunityEvent,
  CommunityHubTab,
  CommunityPost,
  CommunityPostType,
  CommunityProduct,
  CommunityZone,
  DirectMessage,
  ExpertAgent,
  ExpertRelationType,
  HumanExpert,
  LeasePeriod,
  ProjectWorkspace,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  SpaceJoinApplication,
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
  CreatorGroupPreviewModal,
  type CreatorPreviewTarget,
} from '../community/CreatorGroupPreviewModal';
import {
  collectMyCommentInteractions,
  isCommunityCurrentUser,
} from '../community/MyCommentsPanel';
import { MarketOpportunitiesView } from '../market/MarketOpportunitiesView';
import { MarketProductsView } from '../market/MarketProductsView';
import { AgentMarketView, type MarketEntityTab } from './AgentMarketView';
import { CommunityDiscoverView, type SocialFeedScope } from './CommunityDiscoverView';

interface CommunityHubViewProps {
  activeTab: CommunityHubTab;
  onChangeTab: (tab: CommunityHubTab) => void;
  zones: CommunityZone[];
  allZones: CommunityZone[];
  activeZone: CommunityZone;
  joinedZoneIds: string[];
  spaceApplications: SpaceJoinApplication[];
  onApplyToJoinZone: (zoneId: string, note: string) => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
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
  communityProducts: CommunityProduct[];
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
    creatorTags?: string[];
    pinned?: boolean;
    pinnedBy?: string;
    linkedAgentId?: string;
    linkedProductId?: string;
    linkedExpertId?: string;
  }) => void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
  onToggleUpvoteProduct: (productId: string) => void;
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
  zones,
  allZones,
  activeZone,
  joinedZoneIds,
  spaceApplications,
  onApplyToJoinZone,
  onEnterAiGroupChat,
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
  communityProducts,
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
  onPublishProduct,
  onToggleUpvoteProduct,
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
  const [previewTarget, setPreviewTarget] = useState<CreatorPreviewTarget | null>(null);
  const [marketFocusTarget, setMarketFocusTarget] = useState<{
    type: 'agent' | 'human';
    id: string;
  } | null>(null);

  const clearMarketFocusTarget = useCallback(() => {
    setMarketFocusTarget(null);
  }, []);

  const isServiceMode = activeTab === 'service_agents' || activeTab === 'service_humans';
  const isMarketOpportunitiesMode =
    activeTab === 'service_projects' || activeTab === 'service_events';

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

  // Unified Public AI Community counts (platform-wide, no single-community gate)
  const followedSet = useMemo(() => new Set(followedEntityKeys), [followedEntityKeys]);

  const followingPostsCount = useMemo(
    () =>
      communityPosts.filter((p) => {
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
    [communityPosts, followedSet],
  );

  const myPublishedCount = useMemo(
    () =>
      communityPosts.filter(
        (p) => p.authorEntityType !== 'agent' && isCommunityCurrentUser(p.authorName),
      ).length,
    [communityPosts],
  );

  const favoritesPostsCount = useMemo(
    () => communityPosts.filter((p) => Boolean(p.bookmarkedByMe || p.likedByMe)).length,
    [communityPosts],
  );

  const myCommentsCount = useMemo(
    () => collectMyCommentInteractions(communityPosts).length,
    [communityPosts],
  );

  const publicProjectsCount = useMemo(
    () => zoneProjects.filter((p) => p.featuredInMarket !== false).length,
    [zoneProjects],
  );

  const publicEventsCount = useMemo(
    () => communityEvents.filter((ev) => ev.featuredInMarket !== false).length,
    [communityEvents],
  );

  const socialItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Flame;
  }[] = [
    { id: 'social_all', label: '全部动态', count: communityPosts.length, icon: Flame },
    { id: 'social_following', label: '我的关注', count: followingPostsCount, icon: UserCheck },
    { id: 'social_mine', label: '我的发布', count: myPublishedCount, icon: FileText },
    { id: 'social_favorites', label: '收藏点赞', count: favoritesPostsCount, icon: Bookmark },
    { id: 'social_comments', label: '我的评论', count: myCommentsCount, icon: MessageSquare },
  ];

  const serviceItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Cpu;
  }[] = [
    { id: 'service_products', label: '产品推广', count: communityProducts.length, icon: Package },
    { id: 'service_projects', label: '项目招募', count: publicProjectsCount, icon: Rocket },
    { id: 'service_events', label: '活动', count: publicEventsCount, icon: CalendarDays },
    { id: 'service_agents', label: 'Agents', count: marketplaceAgents.length, icon: Cpu },
    { id: 'service_humans', label: 'FDE/AIBuilder', count: humanExperts.length, icon: Briefcase },
  ];

  return (
    <CenteredWorkspaceShell>
      {/* LEFT DIRECTORY: Public Exchange (5) + Open Service Market (5 including 产品推广); No Admin / Infra */}
      <WorkspacePrimaryRail ariaLabel="公共社区导航">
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
      </WorkspacePrimaryRail>

      {/* RIGHT MAIN CONTENT */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Compact Narrow-Screen Bar (< 760px) */}
        <div className="@[760px]/shell:hidden shrink-0 border-b border-slate-200/75 bg-transparent py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[...socialItems, ...serviceItems].map((item) => {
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
                  <span className="text-[10px] font-mono tabular-nums opacity-75">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex">
          {(() => {
            if (activeTab === 'service_products') {
              return (
                <div className="flex-1 min-w-0 overflow-y-auto clean-scroll py-4 pr-0.5">
                  <MarketProductsView
                    products={communityProducts}
                    zones={allZones}
                    onPublishProduct={onPublishProduct}
                    onToggleUpvote={onToggleUpvoteProduct}
                    onInspectCreatorGroup={setPreviewTarget}
                  />
                </div>
              );
            }

            if (isMarketOpportunitiesMode) {
              return (
                <MarketOpportunitiesView
                  mode={activeTab === 'service_events' ? 'events' : 'projects'}
                  unifiedPublicMode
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
                  unifiedPublicMode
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
                unifiedPublicMode
                controlledFeedScope={socialFeedScope}
                onChangeFeedScope={(next) => {
                  if (next === 'following') onChangeTab('social_following');
                  else if (next === 'mine') onChangeTab('social_mine');
                  else if (next === 'favorites') onChangeTab('social_favorites');
                  else if (next === 'comments') onChangeTab('social_comments');
                  else onChangeTab('social_all');
                }}
                zones={allZones}
                activeZone={activeZone}
                joinedZoneIds={joinedZoneIds}
                zoneProjects={zoneProjects}
                communityEvents={communityEvents}
                communityPosts={communityPosts}
                communityProducts={communityProducts}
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
                onPublishProduct={onPublishProduct}
                onToggleUpvoteProduct={onToggleUpvoteProduct}
                onInspectCreatorGroup={setPreviewTarget}
                onOpenHumanDm={onOpenHumanDm}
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
                onJumpToMarketProducts={() => onChangeTab('service_products')}
                onJumpToMarketProjects={() => onChangeTab('service_projects')}
                onJumpToMarketEvents={() => onChangeTab('service_events')}
                onJumpToKanban={onJumpToKanban}
              />
            );
          })()}
        </div>
      </div>

      {/* Public -> Private Creator AI 社群 Preview & Join Funnel Modal */}
      <CreatorGroupPreviewModal
        target={previewTarget}
        zones={allZones}
        joinedZoneIds={joinedZoneIds}
        humanExperts={humanExperts}
        spaceApplications={spaceApplications}
        onClose={() => setPreviewTarget(null)}
        onEnterAiGroupChat={onEnterAiGroupChat}
        onToggleJoinZone={onToggleJoinZone}
        onApplyToJoinZone={onApplyToJoinZone}
        onOpenHumanDm={onOpenHumanDm}
      />
    </CenteredWorkspaceShell>
  );
}
