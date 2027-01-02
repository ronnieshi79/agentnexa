import { useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  CalendarDays,
  FileText,
  Flame,
  MessageSquare,
  Package,
  Rocket,
  ShieldCheck,
  Tag,
  UserCheck,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityHubTab,
  CommunityPost,
  CommunityPostFormat,
  CommunityPostMount,
  CommunityPostType,
  CommunityPresenceMode,
  CommunityProduct,
  CommunityRecruitRole,
  CommunityRecruitmentConfig,
  CommunityResourceProfile,
  CommunityZone,
  ContentVisibility,
  DeriveProjectFromProductInput,
  EntitySiteConfig,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  ProductRecruitMode,
  ProjectApplicationAiAssessment,
  ProjectApplicationKind,
  ProjectWorkspace,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  ServiceMarketSection,
  ServiceMode,
  SiteAssetMarketKind,
  SiteMountedOfferingRef,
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
import { ProductAssetModal } from '../community/ProductAssetModal';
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
  onApplyToJoinZone: (
    zoneId: string,
    note: string,
    options?: {
      applicantRole?: CommunityRecruitRole;
      needsOfficeSpace?: boolean;
      agentId?: string;
      aiAssessment?: ProjectApplicationAiAssessment;
    },
  ) => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
  allAgents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  marketOffers?: MarketOffer[];
  communityPosts: CommunityPost[];
  communityProducts: CommunityProduct[];
  workspaces?: ProjectWorkspace[];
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
    format?: CommunityPostFormat;
    mediaCaption?: string;
    mountedResource?: CommunityPostMount;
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
    linkedCommunityId?: string;
    linkedOfferId?: string;
  }) => string | void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
  onDeriveProjectFromProduct?: (input: DeriveProjectFromProductInput) => string;
  onPublishOffer?: (input: PublishMarketOfferInput) => string;
  onClaimOffer?: (offerId: string) => void;
  onApplyProductOpportunity?: (productId: string, mode: ProductRecruitMode, note: string) => void;
  onPublishExpertService?: (input: PublishExpertServiceInput) => string;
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
    visibility?: ContentVisibility;
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onSubmitProjectApplication?: (input: {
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
  }) => string;
  onOpenProjectChat?: (projectId: string) => void;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
  onUpdateOpportunityVisibility?: (
    kind: 'project' | 'event' | 'product',
    id: string,
    visibility: ContentVisibility,
  ) => void;
  onPublishCommunityToMarket?: (input: {
    zoneId: string;
    presenceMode: CommunityPresenceMode;
    resourceProfile: CommunityResourceProfile;
    recruitment: CommunityRecruitmentConfig;
    tagline?: string;
  }) => void;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onToggleFeatureProject: (projectId: string) => void;
  onToggleFeatureEvent: (eventId: string) => void;
  onJumpToKanban: (projectId?: string) => void;
  entitySites?: Record<string, EntitySiteConfig>;
  onSaveEntitySite?: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
  onToggleEntitySiteMount?: (
    entityKey: string,
    ref: SiteMountedOfferingRef,
    mode?: 'toggle' | 'add',
    fallbackMeta?: {
      entityKind: EntitySiteConfig['entityKind'];
      entityId: string;
      ownerName: string;
    },
  ) => void;
  onApproveAssetToMarket?: (
    kind: SiteAssetMarketKind,
    entityId: string,
    reviewNote?: string,
  ) => void;
  onOpenMySite?: () => void;
}

const MARKET_TAB_TO_SECTION: Partial<Record<CommunityHubTab, ServiceMarketSection>> = {
  market_services: 'services',
  market_opp_recruit: 'recruit',
  market_opp_crowdfund: 'crowdfund',
  market_opp_event: 'event',
  market_opp_offer: 'offer',
  // Legacy tab aliases map cleanly to unified services view
  market_srv_communities: 'services',
  market_srv_agents: 'services',
  market_srv_partners: 'services',
};

const SECTION_TO_MARKET_TAB: Record<ServiceMarketSection, CommunityHubTab> = {
  services: 'market_services',
  recruit: 'market_opp_recruit',
  crowdfund: 'market_opp_crowdfund',
  event: 'market_opp_event',
  offer: 'market_opp_offer',
  communities: 'market_services',
  agents: 'market_services',
  partners: 'market_services',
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
  marketOffers = [],
  communityPosts,
  communityProducts,
  workspaces = [],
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
  onDeriveProjectFromProduct,
  onPublishOffer,
  onClaimOffer,
  onApplyProductOpportunity,
  onPublishExpertService,
  onToggleUpvoteProduct,
  onTogglePinPost,
  onToggleLikePost,
  onToggleBookmarkPost,
  onAddPostComment,
  onPublishZoneProject,
  onClaimZoneProject,
  onSubmitProjectApplication,
  onOpenProjectChat,
  onPublishEvent,
  onUpdateOpportunityVisibility,
  onPublishCommunityToMarket,
  onToggleRegisterEvent,
  onToggleFeatureProject,
  onToggleFeatureEvent,
  onJumpToKanban,
  entitySites,
  onSaveEntitySite,
  onToggleEntitySiteMount,
  onApproveAssetToMarket,
  onOpenMySite,
}: CommunityHubViewProps) {
  const [previewTarget, setPreviewTarget] = useState<CreatorPreviewTarget | null>(null);
  const [previewProductId, setPreviewProductId] = useState<string | null>(null);
  const previewProduct = useMemo(
    () =>
      previewProductId
        ? communityProducts.find((p) => p.id === previewProductId) || null
        : null,
    [communityProducts, previewProductId],
  );
  const [localRubricSignal, setLocalRubricSignal] = useState(0);
  const [feedMountSignal, setFeedMountSignal] = useState(0);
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

  const marketItems: {
    id: CommunityHubTab;
    label: string;
    icon: typeof Rocket;
  }[] = [
    { id: 'market_services', label: '服务', icon: Briefcase },
    { id: 'market_opp_recruit', label: '招募', icon: Rocket },
    { id: 'market_opp_crowdfund', label: '众筹', icon: Package },
    { id: 'market_opp_event', label: '活动', icon: CalendarDays },
    { id: 'market_opp_offer', label: '优惠', icon: Tag },
  ];

  const activeMarketSection = MARKET_TAB_TO_SECTION[activeTab];
  const isMarketActive = Boolean(activeMarketSection);
  const isServicesTabActive = activeMarketSection === 'services';

  const bottomAiCardMeta = useMemo(() => {
    if (isServicesTabActive) {
      return {
        title: 'AI 评审 · 服务',
        desc: '核验 Agent、专家（FDE/OPC/AIBuilder）与社区服务的类目、提供者身份与交付边界；带 Site 主页优先展示。',
        cta: '查看准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_recruit') {
      return {
        title: 'AI 评审 · 招募',
        desc: '支持项目、产品与社区统一发布招募，面向 OPC / FDE / AIBuilder / Agents，由 @Nexa 初筛并汇入审批队列。',
        cta: '查看准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_crowdfund') {
      return {
        title: 'AI 评审 · 众筹',
        desc: '支持产品早鸟众筹与活动成团机制（满设定人数自动生效），透明追踪达标进度与回报节点。',
        cta: '查看准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_event') {
      return {
        title: 'AI 评审 · 活动',
        desc: '核验议程质量、时间地点与主办方信息，报名凭证自动同步至 @Nexa。',
        cta: '查看准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_offer') {
      return {
        title: 'AI 评审 · 优惠',
        desc: '核验折扣、抵扣与 Token 积分是否绑定真实产品、项目或服务支撑，杜绝空壳广告券。',
        cta: '查看准入标准与评审记录 →',
      };
    }
    return {
      title: '市场 AI 准入评审',
      desc: '统一核验服务、招募、众筹、活动与优惠五类市场标的。',
      cta: '查看准入标准与评审记录 →',
    };
  }, [activeTab, isServicesTabActive]);

  // Supply listings (Agents / FDE / OPC / AIBuilder) stay exclusively in 服务市场 → 协作,
  // never spamming supply ads into the public 交流动态 feed.
  const handleListAgentInMarket = (agentId: string, _note: string) => {
    const target =
      privateAgents.find((a) => a.id === agentId) || allAgents.find((a) => a.id === agentId);
    if (!target) return;
    if (!target.isListedInMarket) {
      onToggleMarketListing(target.id);
    }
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
      if (target.kind === 'community') return p.linkedCommunityId === target.entityId;
      if (target.kind === 'offer') return p.linkedOfferId === target.entityId;
      return p.linkedEventId === target.entityId;
    });

    let postId = existingPost?.id;
    if (!postId) {
      const postType: Exclude<CommunityPostType, 'project'> =
        target.kind === 'agent'
          ? 'agn_recommend'
          : target.kind === 'product' || target.kind === 'offer'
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
        tags:
          target.kind === 'community'
            ? ['社区招募', 'AI准入已通过']
            : target.kind === 'offer'
              ? ['优惠权益', 'AI准入已通过']
              : ['服务市场', 'AI准入已通过'],
        linkedProjectId: target.kind === 'project' ? target.entityId : undefined,
        linkedAgentId: target.kind === 'agent' ? target.entityId : undefined,
        linkedProductId: target.kind === 'product' ? target.entityId : undefined,
        linkedExpertId: target.kind === 'expert' ? target.entityId : undefined,
        linkedEventId: target.kind === 'event' ? target.entityId : undefined,
        linkedCommunityId: target.kind === 'community' ? target.entityId : undefined,
        linkedOfferId: target.kind === 'offer' ? target.entityId : undefined,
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
          <RailSectionLabel>交流</RailSectionLabel>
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
          <RailSectionLabel>市场</RailSectionLabel>
          {marketItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id ||
              (item.id === 'market_services' && isServicesTabActive);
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

          <button
            type="button"
            onClick={() => {
              if (!isMarketActive) {
                onChangeTab('market_services');
              }
              setLocalRubricSignal((n) => n + 1);
            }}
            className="w-full text-left mt-2.5 px-2.5 py-2 rounded-lg border border-slate-200/80 bg-white/80 hover:bg-white hover:border-slate-300 transition-colors flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 cursor-pointer group"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1">
              <span className="block text-slate-700 font-medium">{bottomAiCardMeta.title}</span>
              <span className="block text-[10.5px] text-slate-400 mt-0.5 leading-snug">
                {bottomAiCardMeta.desc}
              </span>
              <span className="inline-block text-[10.5px] font-semibold text-emerald-700 group-hover:underline mt-1">
                {bottomAiCardMeta.cta}
              </span>
            </span>
          </button>
        </div>
      </WorkspacePrimaryRail>

      {/* MAIN CONTENT: Public 交流动态 OR Unified 市场 */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Compact Narrow-Screen Bar (< 760px) */}
        <div className="@[760px]/shell:hidden shrink-0 border-b border-slate-200/75 bg-transparent py-2 px-3">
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
            <span className="h-4 w-px bg-slate-200 shrink-0 mx-0.5" aria-hidden="true" />
            {marketItems.map((item) => {
              const Icon = item.icon;
              const active =
                activeTab === item.id ||
                (item.id === 'market_services' && isServicesTabActive);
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
              workspaces={workspaces}
              agents={allAgents}
              privateAgents={privateAgents}
              humanExperts={humanExperts}
              projects={zoneProjects}
              events={communityEvents}
              offers={marketOffers}
              zones={allZones}
              joinedZoneIds={joinedZoneIds}
              spaceApplications={spaceApplications}
              openRubricSignal={(openRubricSignal ?? 0) + localRubricSignal}
              openSubmitSignal={openSubmitSignal}
              onToggleUpvoteProduct={onToggleUpvoteProduct}
              onPublishProduct={onPublishProduct}
              onDeriveProjectFromProduct={onDeriveProjectFromProduct}
              onPublishOffer={onPublishOffer}
              onClaimOffer={onClaimOffer}
              onApplyProductOpportunity={onApplyProductOpportunity}
              onPublishExpertService={onPublishExpertService}
              onPublishZoneProject={onPublishZoneProject}
              onClaimZoneProject={onClaimZoneProject}
              onSubmitProjectApplication={onSubmitProjectApplication}
              onOpenProjectChat={onOpenProjectChat}
              onPublishEvent={onPublishEvent}
              onUpdateOpportunityVisibility={onUpdateOpportunityVisibility}
              onPublishCommunityToMarket={onPublishCommunityToMarket}
              onApplyToJoinZone={onApplyToJoinZone}
              onEnterAiGroupChat={onEnterAiGroupChat}
              onToggleRegisterEvent={onToggleRegisterEvent}
              onListAgentInMarket={handleListAgentInMarket}
              onStartNegotiation={onStartNegotiation}
              onOpenHumanDm={onOpenHumanDm}
              onInspectCreatorGroup={setPreviewTarget}
              onJumpToKanban={onJumpToKanban}
              onInteractMarketPost={handleInteractMarketPost}
              onJumpToPost={handleJumpToPost}
              entitySites={entitySites}
              onSaveEntitySite={onSaveEntitySite}
              onApproveAssetToMarket={onApproveAssetToMarket}
              onGoPublishInFeed={() => {
                onChangeTab('social_all');
                setFeedMountSignal((n) => n + 1);
              }}
              onOpenMySite={onOpenMySite}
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
              workspaces={workspaces}
              marketOffers={marketOffers}
              onPublishOffer={onPublishOffer}
              onClaimOffer={onClaimOffer}
              onPublishExpertService={onPublishExpertService}
              onToggleEntitySiteMount={onToggleEntitySiteMount}
              openMountSignal={feedMountSignal}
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
              onDeriveProjectFromProduct={onDeriveProjectFromProduct}
              onOpenProjectChat={onOpenProjectChat}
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
              entitySites={entitySites}
              onSaveEntitySite={onSaveEntitySite}
              onOpenMySite={onOpenMySite}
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
        entitySites={entitySites}
        onSaveSiteConfig={onSaveEntitySite}
        storefront={{
          catalog: {
            products: communityProducts,
            projects: zoneProjects,
            events: communityEvents,
            offers: marketOffers || [],
            agents: allAgents,
            humanExperts,
            zones: allZones,
          },
          handlers: {
            onClaimOffer,
            onToggleRegisterEvent: (eventId) => onToggleRegisterEvent(eventId),
            onToggleUpvoteProduct,
            onOpenHumanDm: (exp) => onOpenHumanDm(exp.id),
            onStartNegotiation: (ag) => onStartNegotiation(ag.id),
            onInspectProduct: (prod) => {
              setPreviewTarget(null);
              setPreviewProductId(prod.id);
            },
            onCreateProduct: onPublishProduct,
            onCreateService: onPublishExpertService,
            onCreateOffer: onPublishOffer,
            onCreateEvent: onPublishEvent,
            onCreateRecruit: onPublishZoneProject,
            onApproveToMarket: onApproveAssetToMarket,
            onDeriveProject: (prod) => {
              setPreviewTarget(null);
              setPreviewProductId(prod.id);
            },
            onJumpToMarket: (sec) => {
              setPreviewTarget(null);
              if (sec) onChangeTab(SECTION_TO_MARKET_TAB[sec]);
            },
          },
          onToggleMount: onToggleEntitySiteMount,
        }}
        onClose={() => setPreviewTarget(null)}
        onEnterAiGroupChat={onEnterAiGroupChat}
        onToggleJoinZone={onToggleJoinZone}
        onApplyToJoinZone={onApplyToJoinZone}
        onOpenHumanDm={onOpenHumanDm}
      />

      <ProductAssetModal
        product={previewProduct}
        zones={allZones}
        offers={marketOffers}
        workspaces={workspaces}
        zoneProjects={zoneProjects}
        onClose={() => setPreviewProductId(null)}
        onToggleUpvote={onToggleUpvoteProduct}
        onClaimOffer={onClaimOffer}
        onDeriveProject={onDeriveProjectFromProduct}
        onOpenProjectChat={onOpenProjectChat}
        onJumpToKanban={onJumpToKanban}
        onJumpToMarketSection={(sec) => {
          setPreviewProductId(null);
          onChangeTab(SECTION_TO_MARKET_TAB[sec]);
        }}
      />
    </CenteredWorkspaceShell>
  );
}
