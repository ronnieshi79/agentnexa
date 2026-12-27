import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Bot,
  Briefcase,
  Building2,
  CalendarDays,
  Cpu,
  FileText,
  Flame,
  MessageSquare,
  Package,
  Rocket,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityHubTab,
  CommunityPost,
  CommunityPostType,
  CommunityPresenceMode,
  CommunityProduct,
  CommunityRecruitRole,
  CommunityRecruitmentConfig,
  CommunityResourceProfile,
  CommunityZone,
  ContentVisibility,
  ExpertAgent,
  HumanExpert,
  ProductRecruitMode,
  ProjectApplicationAiAssessment,
  ProjectApplicationKind,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  ServiceMarketMode,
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
    linkedCommunityId?: string;
  }) => string | void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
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
}

const MARKET_TAB_TO_SECTION: Partial<Record<CommunityHubTab, ServiceMarketSection>> = {
  market_opp_project: 'project',
  market_opp_community: 'community',
  market_opp_product: 'product',
  market_opp_event: 'event',
  market_srv_agents: 'agents',
  market_srv_aibuilder: 'aibuilder',
  market_srv_opc: 'opc',
  market_srv_fde: 'fde',
};

const SECTION_TO_MARKET_TAB: Record<ServiceMarketSection, CommunityHubTab> = {
  project: 'market_opp_project',
  community: 'market_opp_community',
  product: 'market_opp_product',
  event: 'market_opp_event',
  agents: 'market_srv_agents',
  aibuilder: 'market_srv_aibuilder',
  opc: 'market_srv_opc',
  fde: 'market_srv_fde',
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

  const [preferredMarketMode, setPreferredMarketMode] =
    useState<ServiceMarketMode>('opportunities');

  const listedAgentsCount = useMemo(
    () => allAgents.filter((a) => a.isListedInMarket).length,
    [allAgents],
  );
  const marketHumanExperts = useMemo(
    () => humanExperts.filter((h) => !h.isCurrentUser || h.listedInMarket),
    [humanExperts],
  );
  const aibuilderCount = useMemo(
    () => marketHumanExperts.filter((h) => h.principalType === 'aibuilder').length,
    [marketHumanExperts],
  );
  const opcCount = useMemo(
    () => marketHumanExperts.filter((h) => h.principalType === 'opc').length,
    [marketHumanExperts],
  );
  const fdeCount = useMemo(
    () => marketHumanExperts.filter((h) => h.principalType === 'fde').length,
    [marketHumanExperts],
  );
  const listedCommunitiesCount = useMemo(
    () => allZones.filter((z) => z.kind === 'private' && !z.comingSoon && z.recruitment?.listedInMarket).length,
    [allZones],
  );

  const opportunityItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Rocket;
  }[] = [
    { id: 'market_opp_project', label: '项目', count: zoneProjects.length, icon: Rocket },
    { id: 'market_opp_community', label: '社区', count: listedCommunitiesCount, icon: Building2 },
    { id: 'market_opp_product', label: '产品', count: communityProducts.length, icon: Package },
    { id: 'market_opp_event', label: '活动', count: communityEvents.length, icon: CalendarDays },
  ];

  const serviceItems: {
    id: CommunityHubTab;
    label: string;
    count: number;
    icon: typeof Bot;
  }[] = [
    { id: 'market_srv_agents', label: 'Agents', count: listedAgentsCount, icon: Bot },
    { id: 'market_srv_aibuilder', label: 'AIBuilder', count: aibuilderCount, icon: Cpu },
    { id: 'market_srv_opc', label: 'OPC', count: opcCount, icon: Sparkles },
    { id: 'market_srv_fde', label: 'FDE', count: fdeCount, icon: Briefcase },
  ];

  const activeMarketSection = MARKET_TAB_TO_SECTION[activeTab];
  const isMarketActive = Boolean(activeMarketSection);
  const activeMarketMode: ServiceMarketMode = activeTab.startsWith('market_srv_')
    ? 'services'
    : activeTab.startsWith('market_opp_')
      ? 'opportunities'
      : preferredMarketMode;
  const visibleMarketItems =
    activeMarketMode === 'services' ? serviceItems : opportunityItems;

  const bottomAiCardMeta = useMemo(() => {
    if (activeTab === 'market_opp_project') {
      return {
        title: 'AI 机会审核 · 经纪人撮合',
        desc: '自动核验预算与交付边界；申请先由 @Nexa 评估匹配度，初筛通过再推入项目群。',
        cta: '查看项目准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_community') {
      return {
        title: 'AI 社区审核 · 入驻撮合',
        desc: '核验线上/线下资源与招募门槛；申请先由 AI 助理初筛评估，避免无效打扰。',
        cta: '查看社区准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_product') {
      return {
        title: 'AI 产品审核 · 合作撮合',
        desc: '核验产品可用性与共创/分销/体验回报；按合作方向撮合共创与推广伙伴。',
        cta: '查看产品准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_opp_event') {
      return {
        title: 'AI 活动审核 · 精准推荐',
        desc: '核验议程质量与时间地点；依据领域兴趣与协作需求推荐高价值活动。',
        cta: '查看活动准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_srv_agents') {
      return {
        title: 'AI 供给审核 · Agent 选型',
        desc: '核验能力边界、交付实绩与定价；仅在市场独立上架，不向交流区发广告。',
        cta: '查看 Agent 准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_srv_aibuilder') {
      return {
        title: 'AI 供给审核 · AIBuilder 选型',
        desc: '核验产品共创履历与技术栈；按项目需求选型匹配合适的产品共创者。',
        cta: '查看服务准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_srv_opc') {
      return {
        title: 'AI 供给审核 · OPC 选型',
        desc: '核验一人公司端到端交付案例与报价；按增长与独立交付诉求精准选型。',
        cta: '查看服务准入标准与评审记录 →',
      };
    }
    if (activeTab === 'market_srv_fde') {
      return {
        title: 'AI 供给审核 · FDE 选型',
        desc: '核验企业落地实绩、私有化经验与档期；按工程复杂度优先匹配实战 FDE。',
        cta: '查看服务准入标准与评审记录 →',
      };
    }
    if (activeMarketMode === 'services') {
      return {
        title: '市场 · 服务 AI 审核与选型',
        desc: 'Agents 与个人服务均由 AI 评审官独立核验上架，不向交流动态推送广告。',
        cta: '查看供给准入标准与评审记录 →',
      };
    }
    return {
      title: '市场 · 机会 AI 审核与撮合',
      desc: '项目、社区、产品与活动由 AI 评审官核验上架，并由 AI 经纪人负责匹配初筛。',
      cta: '查看机会准入标准与评审记录 →',
    };
  }, [activeMarketMode, activeTab]);

  const handleSwitchMarketMode = (mode: ServiceMarketMode) => {
    setPreferredMarketMode(mode);
    if (mode === 'opportunities') {
      if (!activeTab.startsWith('market_opp_')) {
        onChangeTab('market_opp_project');
      }
    } else if (!activeTab.startsWith('market_srv_')) {
      onChangeTab('market_srv_agents');
    }
  };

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
        tags: target.kind === 'community' ? ['社区招募', 'AI准入已通过'] : ['服务市场', 'AI准入已通过'],
        linkedProjectId: target.kind === 'project' ? target.entityId : undefined,
        linkedAgentId: target.kind === 'agent' ? target.entityId : undefined,
        linkedProductId: target.kind === 'product' ? target.entityId : undefined,
        linkedExpertId: target.kind === 'expert' ? target.entityId : undefined,
        linkedEventId: target.kind === 'event' ? target.entityId : undefined,
        linkedCommunityId: target.kind === 'community' ? target.entityId : undefined,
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

        <div className="pt-3 border-t border-slate-200/75 space-y-1">
          {/* Unified Market Mode Header Row (mirrors 聊天对话 / 任务会话 single-icon toggle) */}
          <div className="flex items-center justify-between gap-1.5 px-3 pt-0.5 pb-1">
            <div className="inline-flex items-center gap-1.5 min-w-0 whitespace-nowrap">
              <span className="text-[11px] font-semibold text-slate-500 tracking-wide">
                {activeMarketMode === 'opportunities' ? '市场 · 机会' : '市场 · 服务'}
              </span>
            </div>

            <div className="relative group/tip shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleSwitchMarketMode(
                    activeMarketMode === 'opportunities' ? 'services' : 'opportunities',
                  )
                }
                aria-label={
                  activeMarketMode === 'opportunities'
                    ? '切换至市场 · 服务'
                    : '切换至市场 · 机会'
                }
                className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
              <div className="pointer-events-none opacity-0 group-hover/tip:opacity-100 transition-opacity duration-150 absolute bottom-full mb-1.5 right-0 z-50 px-2 py-1 rounded-md bg-slate-900 text-white text-[11px] font-medium whitespace-nowrap shadow-md">
                {activeMarketMode === 'opportunities'
                  ? '切换至市场 · 服务'
                  : '切换至市场 · 机会'}
              </div>
            </div>
          </div>

          <div className="space-y-0.5">
            {visibleMarketItems.map((item) => {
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

          <button
            type="button"
            onClick={() => {
              if (!isMarketActive) {
                onChangeTab(
                  activeMarketMode === 'services' ? 'market_srv_agents' : 'market_opp_project',
                );
              }
              setLocalRubricSignal((n) => n + 1);
            }}
            className="w-full text-left mt-2 px-2.5 py-2 rounded-lg border border-slate-200/80 bg-white/80 hover:bg-white hover:border-slate-300 transition-colors flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 cursor-pointer group"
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

      {/* MAIN CONTENT: Public 交流动态 OR Two-Sided 市场 (机会 / 服务) */}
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
            <button
              type="button"
              onClick={() =>
                handleSwitchMarketMode(
                  activeMarketMode === 'opportunities' ? 'services' : 'opportunities',
                )
              }
              title={
                activeMarketMode === 'opportunities'
                  ? '切换至市场 · 服务'
                  : '切换至市场 · 机会'
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
            >
              <span>{activeMarketMode === 'opportunities' ? '市场·机会' : '市场·服务'}</span>
              <ArrowLeftRight className="w-3 h-3 shrink-0" />
            </button>
            {visibleMarketItems.map((item) => {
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
              zones={allZones}
              joinedZoneIds={joinedZoneIds}
              spaceApplications={spaceApplications}
              openRubricSignal={(openRubricSignal ?? 0) + localRubricSignal}
              openSubmitSignal={openSubmitSignal}
              onToggleUpvoteProduct={onToggleUpvoteProduct}
              onPublishProduct={onPublishProduct}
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
