import { useMemo, useState } from 'react';
import {
  Bookmark,
  Bot,
  Briefcase,
  CalendarDays,
  FileText,
  Flame,
  MessageSquare,
  Package,
  Rocket,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityHubTab,
  CommunityPost,
  CommunityPostType,
  CommunityProduct,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  ServiceMarketSection,
  ServiceMode,
  SpaceJoinApplication,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  CreatorGroupPreviewModal,
  type CreatorPreviewTarget,
} from '../community/CreatorGroupPreviewModal';
import {
  PlazaMarketView,
  type MarketPostInteractionTarget,
} from '../community/PlazaMarketView';
import {
  CenteredWorkspaceShell,
  RailNavButton,
  RailSectionLabel,
  WorkspacePrimaryRail,
} from '../shared/ViewToolbar';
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
  topicSeed: 'all' | CommunityPostType | null;
  onClearTopicSeed: () => void;
  followedEntityKeys: string[];
  zoneSeed: string | null;
  onSelectZone: (zoneId: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onClearZoneSeed: () => void;
  onToggleJoinZone: (zoneId: string) => void;
  onToggleFollowEntity: (entityKey: string) => void;
  onToggleMarketListing: (agentId: string) => void;
  openRubricSignal?: number;
  openSubmitSignal?: number;
  onCreatePost: (input: {
    zoneId: string;
    type: Exclude<CommunityPostType, 'project'>;
    title: string;
    content: string;
    tags?: string[];
    creatorTags?: string[];
    pinned?: boolean;
    pinnedBy?: string;
    linkedProjectId?: string;
    linkedEventId?: string;
    linkedAgentId?: string;
    linkedProductId?: string;
    linkedExpertId?: string;
  }) => string | void;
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
    serviceModePref?: 'any' | ServiceMode;
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onToggleFeatureProject: (projectId: string) => void;
  onToggleFeatureEvent: (eventId: string) => void;
  onJumpToKanban: (projectId?: string) => void;
}

const MARKET_TAB_TO_SECTION: Partial<Record<CommunityHubTab, ServiceMarketSection>> = {
  market_projects: 'project',
  market_agents: 'agent',
  market_products: 'product',
  market_fde: 'expert',
  market_events: 'event',
};

const SECTION_TO_MARKET_TAB: Record<ServiceMarketSection, CommunityHubTab> = {
  project: 'market_projects',
  agent: 'market_agents',
  product: 'market_products',
  expert: 'market_fde',
  event: 'market_events',
};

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
  topicSeed,
  onClearTopicSeed,
  followedEntityKeys,
  zoneSeed,
  onSelectZone,
  onStartNegotiation,
  onClearZoneSeed,
  onToggleJoinZone,
  onToggleFollowEntity,
  onToggleMarketListing,
  openRubricSignal,
  openSubmitSignal,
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
  const [localRubricSignal, setLocalRubricSignal] = useState(0);
  const [focusPostSignal, setFocusPostSignal] = useState<{
    postId: string;
    seq: number;
    expandComments?: boolean;
  } | null>(null);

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

  const listedAgentsCount = useMemo(
    () => allAgents.filter((a) => a.isListedInMarket).length,
    [allAgents],
  );
  const fdeExpertsCount = useMemo(
    () => humanExperts.filter((h) => !h.isCurrentUser).length,
    [humanExperts],
  );
  const marketItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Rocket;
  }[] = [
    { id: 'market_projects', label: '项目', count: zoneProjects.length, icon: Rocket },
    { id: 'market_agents', label: 'Agents', count: listedAgentsCount, icon: Bot },
    { id: 'market_products', label: '产品', count: communityProducts.length, icon: Package },
    { id: 'market_fde', label: 'FDE', count: fdeExpertsCount, icon: Briefcase },
    { id: 'market_events', label: '活动', count: communityEvents.length, icon: CalendarDays },
  ];

  const activeMarketSection = MARKET_TAB_TO_SECTION[activeTab];
  const isMarketActive = Boolean(activeMarketSection);

  // Market supply comes from the unified public discovery pool (zone_public), never from private spaces
  const handleListAgentInMarket = (agentId: string, note: string) => {
    const target =
      privateAgents.find((a) => a.id === agentId) || allAgents.find((a) => a.id === agentId);
    if (!target) return;
    if (!target.isListedInMarket) {
      onToggleMarketListing(target.id);
    }
    onCreatePost({
      zoneId: 'zone_public',
      type: 'agn_recommend',
      title: `【服务市场上架】${target.handle} · ${target.title}`,
      content:
        note.trim() ||
        `${target.title}，已通过 @市场准入评审官 AI 自动审核并沉淀至服务市场，支持按项目签约协同。`,
      tags: ['Agents', target.runtimeAgent, 'AI准入已通过'],
      linkedAgentId: target.id,
    });
  };

  // Bidirectional Market <-> Feed sync: likes, bookmarks, and rated comments read/write the same CommunityPost
  const handleInteractMarketPost = (
    action: 'like' | 'bookmark' | 'comment',
    target: MarketPostInteractionTarget,
    commentPayload?: { content: string; rating?: number },
  ) => {
    const existingPost = communityPosts.find((p) => {
      if (target.kind === 'project') return p.linkedProjectId === target.entityId;
      if (target.kind === 'agent') return p.linkedAgentId === target.entityId;
      if (target.kind === 'product') return p.linkedProductId === target.entityId;
      if (target.kind === 'expert') return p.linkedExpertId === target.entityId;
      return p.linkedEventId === target.entityId;
    });

    let postId = existingPost?.id;
    if (!postId) {
      const postType: Exclude<CommunityPostType, 'project'> =
        target.kind === 'agent'
          ? 'agn_recommend'
          : target.kind === 'product'
            ? 'product'
            : target.kind === 'expert'
              ? 'service_promo'
              : target.kind === 'event'
                ? 'event'
                : 'discussion';
      const createdId = onCreatePost({
        zoneId: 'zone_public',
        type: postType,
        title: target.title,
        content: target.summary,
        tags: ['服务市场', 'AI准入已通过'],
        linkedProjectId: target.kind === 'project' ? target.entityId : undefined,
        linkedAgentId: target.kind === 'agent' ? target.entityId : undefined,
        linkedProductId: target.kind === 'product' ? target.entityId : undefined,
        linkedExpertId: target.kind === 'expert' ? target.entityId : undefined,
        linkedEventId: target.kind === 'event' ? target.entityId : undefined,
      });
      if (typeof createdId === 'string') {
        postId = createdId;
      }
    }

    if (!postId) return;
    if (action === 'like') {
      onToggleLikePost(postId);
    } else if (action === 'bookmark') {
      onToggleBookmarkPost(postId);
    } else if (action === 'comment' && commentPayload?.content.trim()) {
      const formatted = commentPayload.rating
        ? `[${commentPayload.rating}星] ${commentPayload.content.trim()}`
        : commentPayload.content.trim();
      onAddPostComment(postId, formatted);
    }
  };

  const handleJumpToPost = (postId: string) => {
    onChangeTab('social_all');
    setFocusPostSignal({ postId, seq: Date.now(), expandComments: true });
  };

  return (
    <CenteredWorkspaceShell>
      {/* LEFT DIRECTORY: Discovery Hub — 交流动态 + 服务市场 (Public Domain, Decoupled from Private Space) */}
      <WorkspacePrimaryRail
        ariaLabel="发现导航"
        widthClass="w-[216px]"
        showBackdrop={false}
      >
        <div className="space-y-0.5">
          <RailSectionLabel>交流动态</RailSectionLabel>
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

        <div className="pt-3 border-t border-slate-200/75 space-y-0.5">
          <RailSectionLabel>服务市场</RailSectionLabel>
          {marketItems.map((item) => {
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
          <button
            type="button"
            onClick={() => {
              if (!isMarketActive) onChangeTab('market_projects');
              setLocalRubricSignal((n) => n + 1);
            }}
            className="w-full text-left mt-2 px-2.5 py-2 rounded-lg border border-slate-200/80 bg-white/80 hover:bg-white hover:border-slate-300 transition-colors flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 cursor-pointer group"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1">
              <span className="block text-slate-700 font-medium">
                AI 评审官自动审核与撮合
              </span>
              <span className="block text-[10.5px] text-slate-400">无人工干预 · 评分透明</span>
              <span className="inline-block text-[10.5px] font-semibold text-emerald-700 group-hover:underline mt-0.5">
                查看准入标准与评审记录 →
              </span>
            </span>
          </button>
        </div>
      </WorkspacePrimaryRail>

      {/* MAIN CONTENT: Public 交流动态 OR Simplified 2-Column 服务市场 */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Compact Narrow-Screen Bar (< 760px) */}
        <div className="@[760px]/shell:hidden shrink-0 border-b border-slate-200/75 bg-transparent py-2 px-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[...socialItems, ...marketItems].map((item) => {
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
          {isMarketActive && activeMarketSection ? (
            <PlazaMarketView
              activeSection={activeMarketSection}
              onChangeSection={(sec) => onChangeTab(SECTION_TO_MARKET_TAB[sec])}
              communityPosts={communityPosts}
              products={communityProducts}
              agents={allAgents}
              privateAgents={privateAgents}
              humanExperts={humanExperts}
              projects={zoneProjects}
              events={communityEvents}
              openRubricSignal={(openRubricSignal ?? 0) + localRubricSignal}
              openSubmitSignal={openSubmitSignal}
              onToggleUpvoteProduct={onToggleUpvoteProduct}
              onPublishProduct={onPublishProduct}
              onPublishZoneProject={onPublishZoneProject}
              onClaimZoneProject={onClaimZoneProject}
              onPublishEvent={onPublishEvent}
              onToggleRegisterEvent={onToggleRegisterEvent}
              onListAgentInMarket={handleListAgentInMarket}
              onStartNegotiation={onStartNegotiation}
              onOpenHumanDm={onOpenHumanDm}
              onInspectCreatorGroup={setPreviewTarget}
              onJumpToKanban={onJumpToKanban}
              onInteractMarketPost={handleInteractMarketPost}
              onJumpToPost={handleJumpToPost}
            />
          ) : (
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
              onJumpToMarketSection={(sec) => onChangeTab(SECTION_TO_MARKET_TAB[sec])}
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
          )}
        </div>
      </div>

      {/* Public Discovery -> Private Creator Community Preview & Join Funnel Modal */}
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
