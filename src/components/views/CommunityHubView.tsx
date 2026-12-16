import { useState } from 'react';
import {
  Bookmark,
  FileText,
  Flame,
  MessageSquare,
  UserCheck,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityHubTab,
  CommunityPost,
  CommunityPostType,
  CommunityProduct,
  CommunitySponsoredSlot,
  CommunityZone,
  CreateSponsoredBidInput,
  ExpertAgent,
  HumanExpert,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  SpaceJoinApplication,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  CenteredWorkspaceShell,
  RailNavButton,
  RailSectionLabel,
  WorkspacePrimaryRail,
} from '../shared/ViewToolbar';
import {
  CommunityBiddingRail,
} from '../community/CommunityBiddingRail';
import {
  CreatorGroupPreviewModal,
  type CreatorPreviewTarget,
} from '../community/CreatorGroupPreviewModal';
import { CommunityDiscoverView, type SocialFeedScope } from './CommunityDiscoverView';

interface CommunityHubViewProps {
  activeTab: CommunityHubTab;
  onChangeTab: (tab: CommunityHubTab) => void;
  allZones: CommunityZone[];
  activeZone: CommunityZone;
  joinedZoneIds: string[];
  spaceApplications: SpaceJoinApplication[];
  onApplyToJoinZone: (zoneId: string, note: string) => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
  allAgents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  communityPosts: CommunityPost[];
  communityProducts: CommunityProduct[];
  sponsoredSlots: CommunitySponsoredSlot[];
  onCreateSponsoredBid: (input: CreateSponsoredBidInput) => string;
  topicSeed: 'all' | CommunityPostType | null;
  onClearTopicSeed: () => void;
  followedEntityKeys: string[];
  zoneSeed: string | null;
  onSelectZone: (zoneId: string) => void;
  onStartNegotiation: (agentId: string) => void;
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

export function CommunityHubView({
  activeTab,
  onChangeTab,
  allZones,
  activeZone,
  joinedZoneIds,
  spaceApplications,
  onApplyToJoinZone,
  onEnterAiGroupChat,
  onOpenHumanDm,
  allAgents,
  privateAgents,
  humanExperts,
  zoneProjects,
  communityEvents,
  communityPosts,
  communityProducts,
  sponsoredSlots,
  onCreateSponsoredBid,
  topicSeed,
  onClearTopicSeed,
  followedEntityKeys,
  zoneSeed,
  onSelectZone,
  onStartNegotiation,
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
  const [focusPostSignal, setFocusPostSignal] = useState<{ postId: string; seq: number } | null>(
    null,
  );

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

  const socialItems: {
    id: CommunityHubTab;
    label: string;
    icon: typeof Flame;
  }[] = [
    { id: 'social_all', label: '全部动态', icon: Flame },
    { id: 'social_following', label: '我的关注', icon: UserCheck },
    { id: 'social_mine', label: '我的发布', icon: FileText },
    { id: 'social_favorites', label: '收藏点赞', icon: Bookmark },
    { id: 'social_comments', label: '我的评论', icon: MessageSquare },
  ];

  const handleFocusPostFromRail = (postId: string) => {
    if (activeTab !== 'social_all') {
      onChangeTab('social_all');
    }
    setFocusPostSignal((prev) => ({ postId, seq: (prev?.seq || 0) + 1 }));
  };

  return (
    <CenteredWorkspaceShell>
      {/* LEFT DIRECTORY: Feed Perspectives + Dedicated Bidding Board (Separated from Organic Right Rail) */}
      <WorkspacePrimaryRail
        ariaLabel="公共社区导航与竞价榜"
        widthClass="w-[216px]"
        showBackdrop={false}
      >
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

        <div className="pt-1">
          <CommunityBiddingRail
            allPosts={communityPosts}
            sponsoredSlots={sponsoredSlots}
            onFocusPost={handleFocusPostFromRail}
            onCreateSponsoredBid={onCreateSponsoredBid}
          />
        </div>
      </WorkspacePrimaryRail>

      {/* RIGHT MAIN CONTENT: Minimal Slogan + Category-Filtered Timeline + Pure Organic Right Rail */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Compact Narrow-Screen Bar (< 760px) */}
        <div className="@[760px]/shell:hidden shrink-0 border-b border-slate-200/75 bg-transparent py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {socialItems.map((item) => {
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
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex">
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
            topicSeed={topicSeed}
            onClearTopicSeed={onClearTopicSeed}
            focusPostSignal={focusPostSignal}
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
            onJumpToKanban={onJumpToKanban}
          />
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
