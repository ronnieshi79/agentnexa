import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Flame,
  FolderKanban,
  Globe,
  Heart,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Package,
  Pin,
  PlaySquare,
  PlugZap,
  Plus,
  Reply,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AgentSitePreviewModal } from '../community/AgentSitePreviewModal';
import { CommunityFeedTabBar } from '../community/CommunityFeedTabBar';
import {
  CommunityInlineComposer,
  type MountableCommunityOption,
  type MountableEventOption,
  type MountableOfferOption,
  type MountableProductOption,
  type MountableProjectOption,
  type MountableRecruitOption,
  type MountableServiceOption,
  type MountableSiteOption,
} from '../community/CommunityInlineComposer';
import type { CreatorPreviewTarget } from '../community/CreatorGroupPreviewModal';
import { StarRatingRow } from '../community/MarketCardFooter';
import {
  MyCommentsPanel,
  collectMyCommentInteractions,
  isCommunityCurrentUser,
  type MyCommentsFilter,
} from '../community/MyCommentsPanel';
import { PlatformMcpGuideModal } from '../community/PlatformMcpGuideModal';
import { PostAdminMenu } from '../community/PostAdminMenu';
import { ProductAssetModal } from '../community/ProductAssetModal';
import {
  ProjectShowcaseModal,
  buildShowcaseFromZoneProject,
  type ProjectShowcaseTarget,
} from '../community/ProjectShowcaseModal';
import {
  AgentIdentityName,
  AgentMark,
  EntityAvatar,
  displayEntityName,
  evaluateAgentTierRating,
  getAgentLeasePricing,
} from '../shared/EntityIdentity';
import { EmptyStateCard, ModalShell } from '../shared/UiPrimitives';
import {
  RailNavButton,
  RailSectionLabel,
  WorkspacePrimaryRail,
} from '../shared/ViewToolbar';
import type {
  CommunityEvent,
  CommunityEventFormat,
  CommunityPost,
  CommunityPostFormat,
  CommunityPostMount,
  CommunityPostType,
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  DeriveProjectFromProductInput,
  EntitySiteConfig,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  ProjectWorkspace,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  ServiceMarketSection,
  ServiceMode,
  SiteMountedOfferingRef,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  ENTITY_SITE_KIND_LABELS,
  buildEntitySiteKey,
  sanitizeSiteSlug,
} from '../../utils/entitySite';
import {
  evaluateAgentService,
  evaluateEventService,
  evaluateExpertService,
  evaluateProductService,
  evaluateProjectService,
} from '../../utils/marketEvaluation';

export type SocialFeedScope = 'all' | 'following' | 'mine' | 'favorites' | 'comments';

interface CommunityDiscoverViewProps {
  zones: CommunityZone[];
  activeZone: CommunityZone;
  joinedZoneIds: string[];
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents?: CommunityEvent[];
  communityPosts: CommunityPost[];
  followedEntityKeys: string[];
  allAgents: ExpertAgent[];
  privateAgents?: ExpertAgent[];
  humanExperts: HumanExpert[];
  zoneSeed: string | null;
  onClearZoneSeed: () => void;
  onSelectZone: (zoneId: string) => void;
  onToggleJoinZone: (zoneId: string) => void;
  onToggleFollowEntity: (entityKey: string) => void;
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
    linkedEventId?: string;
    linkedAgentId?: string;
    linkedProductId?: string;
    linkedExpertId?: string;
    agentAuthor?: {
      id: string;
      name: string;
      handle: string;
      role: string;
      accent: string;
      code: string;
    };
  }) => void;
  onTogglePinPost: (postId: string, principalName?: string) => void;
  onToggleLikePost: (postId: string) => void;
  onToggleBookmarkPost?: (postId: string) => void;
  onAddPostComment: (
    postId: string,
    content: string,
    replyTarget?: { commentId?: string; authorName?: string },
  ) => void;
  onPublishZoneProject: (
    input: {
      zoneId: string;
      title: string;
      summary: string;
      budgetUsd: number;
      durationDays: number;
      requiredRoles: string[];
      visibility?: 'public' | 'community_only';
    },
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onClaimZoneProject: (oppId: string) => string;
  onPublishEvent?: (
    input: PublishCommunityEventInput,
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onToggleRegisterEvent?: (eventId: string, note?: string) => void;
  onToggleFeatureProject?: (projectId: string) => void;
  onToggleFeatureEvent?: (eventId: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onJumpToKanban: (projectId?: string) => void;
  onOpenHumanDm?: (expertId: string) => void;
  communityProducts?: CommunityProduct[];
  workspaces?: ProjectWorkspace[];
  onPublishProduct?: (input: PublishCommunityProductInput) => string;
  onDeriveProjectFromProduct?: (input: DeriveProjectFromProductInput) => string;
  onOpenProjectChat?: (workspaceId: string) => void;
  onToggleUpvoteProduct?: (productId: string) => void;
  marketOffers?: MarketOffer[];
  onPublishOffer?: (input: PublishMarketOfferInput) => string;
  onClaimOffer?: (offerId: string) => void;
  onPublishExpertService?: (input: PublishExpertServiceInput) => string;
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
  openMountSignal?: number;
  openAgentPublishSignal?: number;
  onOpenMcpGuide?: () => void;
  topicSeed?: 'all' | CommunityPostType | null;
  onClearTopicSeed?: () => void;
  focusPostSignal?: { postId: string; seq: number; expandComments?: boolean } | null;
  onJumpToMarketSection?: (section: ServiceMarketSection) => void;
  onInspectCreatorGroup?: (target: CreatorPreviewTarget) => void;
  unifiedPublicMode?: boolean;
  embeddedMode?: boolean;
  controlledFeedScope?: SocialFeedScope;
  onChangeFeedScope?: (scope: SocialFeedScope) => void;
  entitySites?: Record<string, EntitySiteConfig>;
  onSaveEntitySite?: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
  onOpenMySite?: () => void;
}

const POST_FORMAT_LABELS: Record<CommunityPostFormat, string> = {
  article: '图文',
  video: '视频演示',
  topic: '话题',
};

function resolvePostFormat(post: CommunityPost): CommunityPostFormat {
  if (post.format) return post.format;
  if (post.type === 'discussion') return 'topic';
  return 'article';
}

const POST_TYPE_META: Record<
  CommunityPostType,
  { label: string; cls: string; badgeCls: string; icon: typeof MessageCircle }
> = {
  discussion: {
    label: '话题讨论',
    cls: 'text-sky-700',
    badgeCls: 'bg-sky-50 text-sky-700 border-sky-200/80',
    icon: MessageCircle,
  },
  product: {
    label: '项目图文',
    cls: 'text-emerald-700',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    icon: Package,
  },
  service_promo: {
    label: 'FDE/服务',
    cls: 'text-amber-700',
    badgeCls: 'bg-amber-50 text-amber-700 border-amber-200/80',
    icon: Briefcase,
  },
  project: {
    label: '项目招募',
    cls: 'text-blue-700',
    badgeCls: 'bg-blue-50 text-blue-700 border-blue-200/80',
    icon: Rocket,
  },
  event: {
    label: '活动',
    cls: 'text-violet-700',
    badgeCls: 'bg-violet-50 text-violet-700 border-violet-200/80',
    icon: CalendarDays,
  },
  agn_recommend: {
    label: 'Agents',
    cls: 'text-indigo-700',
    badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    icon: Sparkles,
  },
  announcement: {
    label: '公告',
    cls: 'text-slate-700',
    badgeCls: 'bg-slate-100 text-slate-700 border-slate-200/80',
    icon: Megaphone,
  },
};

const SERVICE_MODE_LABELS: Record<ServiceMode, string> = {
  'pure-agent': '纯 Agent 租用',
  'human-agent': '人 + Agent 协同',
};

const QUICK_INQUIRY_TEMPLATES = [
  '想咨询具体需求边界与验收标准，方便同步下接口/架构文档吗？',
  '我们可以安排自建研发 + 外雇审查节点协同，想确认下交付排期与里程碑拆分。',
  '想了解下该项目偏好的协作模式与预算弹性空间。',
];

function getHumanFollowKey(name: string): string {
  return `human:${displayEntityName(name).replace(/（我）$/, '').trim()}`;
}

function getAgentFollowKey(handle: string): string {
  return `agent:${displayEntityName(handle)}`;
}

function getPostAuthorFollowKey(post: CommunityPost): string {
  return post.authorEntityType === 'agent'
    ? getAgentFollowKey(post.authorHandle || post.authorName)
    : getHumanFollowKey(post.authorName);
}

function isCurrentUserName(name: string): boolean {
  const clean = displayEntityName(name).replace(/（我）$/, '').trim();
  return clean === '林致远';
}

export function CommunityDiscoverView({
  zones,
  activeZone,
  joinedZoneIds,
  zoneProjects,
  communityEvents = [],
  communityPosts,
  followedEntityKeys,
  allAgents,
  privateAgents = [],
  humanExperts,
  zoneSeed,
  onClearZoneSeed,
  onSelectZone,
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
  onStartNegotiation,
  onJumpToKanban,
  onOpenHumanDm,
  communityProducts = [],
  workspaces = [],
  onPublishProduct,
  onDeriveProjectFromProduct,
  onOpenProjectChat,
  onToggleUpvoteProduct,
  marketOffers = [],
  onPublishOffer,
  onClaimOffer,
  onPublishExpertService,
  onToggleEntitySiteMount,
  openMountSignal = 0,
  openAgentPublishSignal = 0,
  onOpenMcpGuide,
  topicSeed,
  onClearTopicSeed,
  focusPostSignal,
  onJumpToMarketSection,
  onInspectCreatorGroup,
  unifiedPublicMode = true,
  embeddedMode = false,
  controlledFeedScope,
  onChangeFeedScope,
  entitySites,
  onSaveEntitySite,
  onOpenMySite,
}: CommunityDiscoverViewProps) {
  const [internalFeedScope, setInternalFeedScope] = useState<SocialFeedScope>(
    controlledFeedScope || 'all',
  );
  const feedScope = controlledFeedScope ?? internalFeedScope;
  const setFeedScope = (next: SocialFeedScope) => {
    setInternalFeedScope(next);
    onChangeFeedScope?.(next);
  };
  const [formatFilter, setFormatFilter] = useState<'all' | CommunityPostFormat>('all');
  const [localMcpGuideOpen, setLocalMcpGuideOpen] = useState(false);
  const [localAgentPublishSignal, setLocalAgentPublishSignal] = useState(0);
  const [showcaseTarget, setShowcaseTarget] = useState<ProjectShowcaseTarget | null>(null);
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const activeProduct = useMemo(
    () => (activeProductId ? communityProducts.find((p) => p.id === activeProductId) || null : null),
    [activeProductId, communityProducts],
  );
  const [previewAgentSite, setPreviewAgentSite] = useState<ExpertAgent | null>(null);
  const [copiedOfferId, setCopiedOfferId] = useState<string | null>(null);
  const [favoritesSubFilter, setFavoritesSubFilter] = useState<'all' | 'bookmarks' | 'likes'>('all');
  const [commentsSubFilter, setCommentsSubFilter] = useState<MyCommentsFilter>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const [replyTargets, setReplyTargets] = useState<
    Record<string, { commentId: string; authorName: string } | null>
  >({});

  // Project Consultation Modal State
  const [consultProjectId, setConsultProjectId] = useState<string | null>(null);
  const [consultDraft, setConsultDraft] = useState('');
  const [projectInquiryLog, setProjectInquiryLog] = useState<
    Record<string, { id: string; content: string; timestamp: string }[]>
  >({});

  // Publish Modal State
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<CommunityPostType>('discussion');
  const [composerPin, setComposerPin] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [projBudget, setProjBudget] = useState(3200);
  const [projDays, setProjDays] = useState(7);
  const [projRoles, setProjRoles] = useState('架构审查, 全栈研发');
  // Product publish fields
  const [productTagline, setProductTagline] = useState('');
  const [productCategory, setProductCategory] = useState<CommunityProductCategory>('dev_tool');
  const [productPricing, setProductPricing] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [productUrl, setProductUrl] = useState('');
  const [productLinkedZoneId, setProductLinkedZoneId] = useState<string>(
    () => zones.find((z) => !z.isPlatformDefault && (z.createdByMe || z.isCurrentUserPrincipal))?.id || '',
  );
  // Event publish fields
  const [eventFormat, setEventFormat] = useState<CommunityEventFormat>('offline_meetup');
  const [eventStartTime, setEventStartTime] = useState('12月14日 (周日) 14:00 - 17:30');
  const [eventLocation, setEventLocation] = useState('杭州 · 良渚文化村路演厅');
  const [eventIsFree, setEventIsFree] = useState(false);
  const [eventPriceCny, setEventPriceCny] = useState(199);
  const [eventCapacity, setEventCapacity] = useState(30);
  const [eventAgendaText, setEventAgendaText] = useState('');
  const openComposer = (mode: CommunityPostType = 'discussion', draftText?: string) => {
    const allowedMode: CommunityPostType =
      mode === 'service_promo' || mode === 'agn_recommend' ? 'discussion' : mode;
    setComposerMode(allowedMode);
    setComposerPin(allowedMode === 'announcement');
    if (draftText) {
      setPostBody(draftText);
    }
    setIsComposerOpen(true);
  };

  const handleQuickPublishPost = (input: {
    title: string;
    content: string;
    format: CommunityPostFormat;
    mediaCaption?: string;
    mountedResource?: CommunityPostMount;
    tags?: string[];
    pinned?: boolean;
    agentAuthor?: {
      id: string;
      name: string;
      handle: string;
      role: string;
      accent: string;
      code: string;
    };
  }) => {
    onCreatePost({
      zoneId: activeCommunity.id,
      type: 'discussion',
      format: input.format,
      mediaCaption: input.mediaCaption,
      mountedResource: input.mountedResource,
      title: input.title,
      content: input.content,
      tags: input.tags,
      pinned: canManagePrincipal && Boolean(input.pinned),
      pinnedBy: canManagePrincipal && input.pinned ? activeCommunity.principalName : undefined,
      agentAuthor: input.agentAuthor,
    });
    if (feedScope !== 'all' && feedScope !== 'mine') {
      setFeedScope('all');
    }
    if (formatFilter !== 'all' && formatFilter !== input.format) {
      setFormatFilter('all');
    }
  };

  // Comments Expand & Draft Map
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({
    post_pub_1: true,
    post_pub_2: true,
    post_dnx_1: true,
    post_zj_1: true,
    post_robo_1: true,
    post_robo_2: true,
  });
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (zoneSeed) {
      if (zones.some((z) => z.id === zoneSeed)) {
        onSelectZone(zoneSeed);
      }
      onClearZoneSeed();
    }
  }, [onClearZoneSeed, onSelectZone, zoneSeed, zones]);

  useEffect(() => {
    if (topicSeed) {
      setFormatFilter(topicSeed === 'discussion' ? 'topic' : 'all');
      onClearTopicSeed?.();
    }
  }, [onClearTopicSeed, topicSeed]);

  const activeCommunity = activeZone;

  useEffect(() => {
    if (!embeddedMode) {
      setInternalFeedScope('all');
    }
    setFormatFilter('all');
    setFavoritesSubFilter('all');
    setCommentsSubFilter('all');
    setSearchKeyword('');
  }, [activeZone.id, embeddedMode]);

  const isPublicCommunity = unifiedPublicMode || activeCommunity.kind === 'official';
  const hasAccess = unifiedPublicMode || isPublicCommunity || joinedZoneIds.includes(activeCommunity.id);
  // Unified open public AI community does not embed community admin governance menus
  const canManagePrincipal =
    !unifiedPublicMode &&
    activeCommunity.kind === 'private' &&
    Boolean(activeCommunity.isCurrentUserPrincipal || activeCommunity.createdByMe);

  const projectMap = useMemo(() => {
    const map = new Map<string, ZoneProjectOpportunity>();
    zoneProjects.forEach((p) => map.set(p.id, p));
    return map;
  }, [zoneProjects]);

  const productMap = useMemo(() => {
    const map = new Map<string, CommunityProduct>();
    communityProducts.forEach((p) => map.set(p.id, p));
    return map;
  }, [communityProducts]);

  const expertMap = useMemo(() => {
    const map = new Map<string, HumanExpert>();
    humanExperts.forEach((h) => map.set(h.id, h));
    return map;
  }, [humanExperts]);

  const privateZones = useMemo(
    () => zones.filter((z) => !z.isPlatformDefault && !z.comingSoon),
    [zones],
  );

  const agentMap = useMemo(() => {
    const map = new Map<string, ExpertAgent>();
    allAgents.forEach((a) => map.set(a.id, a));
    return map;
  }, [allAgents]);

  const eventMap = useMemo(() => {
    const map = new Map<string, CommunityEvent>();
    communityEvents.forEach((ev) => map.set(ev.id, ev));
    return map;
  }, [communityEvents]);

  const followedSet = useMemo(() => new Set(followedEntityKeys), [followedEntityKeys]);

  const zonePosts = useMemo(
    () =>
      unifiedPublicMode
        ? communityPosts.filter(
            (p) =>
              p.type !== 'agn_recommend' &&
              !(p.type === 'service_promo' && !p.linkedCommunityId),
          )
        : communityPosts.filter((p) => p.zoneId === activeCommunity.id),
    [activeCommunity.id, communityPosts, unifiedPublicMode],
  );

  const followingCountInScope = useMemo(
    () =>
      zonePosts.filter((p) => {
        const primaryKey = getPostAuthorFollowKey(p);
        if (followedSet.has(primaryKey)) return true;
        if (p.authorEntityType === 'agent' && p.authorOwnerName) {
          if (followedSet.has(getHumanFollowKey(p.authorOwnerName))) return true;
        }
        if (followedSet.has(`zone:${p.zoneId}`)) return true;
        if (p.linkedCommunityId && followedSet.has(`zone:${p.linkedCommunityId}`)) return true;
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

  const bookmarkedPostsCount = useMemo(
    () => zonePosts.filter((p) => Boolean(p.bookmarkedByMe)).length,
    [zonePosts],
  );

  const likedPostsCount = useMemo(
    () => zonePosts.filter((p) => Boolean(p.likedByMe)).length,
    [zonePosts],
  );

  const favoritesPostsCount = useMemo(
    () => zonePosts.filter((p) => Boolean(p.bookmarkedByMe || p.likedByMe)).length,
    [zonePosts],
  );

  const myCommentInteractions = useMemo(
    () => collectMyCommentInteractions(zonePosts),
    [zonePosts],
  );

  const repliesToMeCount = useMemo(
    () => myCommentInteractions.filter((item) => item.kind !== 'my_comment').length,
    [myCommentInteractions],
  );

  const sentCommentsCount = useMemo(
    () => myCommentInteractions.filter((item) => item.kind === 'my_comment').length,
    [myCommentInteractions],
  );

  const scopeBasePosts = useMemo(() => {
    return zonePosts.filter((p) => {
      if (feedScope === 'following') {
        const primaryKey = getPostAuthorFollowKey(p);
        const ownerFollowed =
          p.authorEntityType === 'agent' && p.authorOwnerName
            ? followedSet.has(getHumanFollowKey(p.authorOwnerName))
            : false;
        const communityFollowed =
          followedSet.has(`zone:${p.zoneId}`) ||
          Boolean(p.linkedCommunityId && followedSet.has(`zone:${p.linkedCommunityId}`));
        return followedSet.has(primaryKey) || ownerFollowed || communityFollowed;
      }
      if (feedScope === 'mine') {
        return (
          (p.authorEntityType !== 'agent' && isCommunityCurrentUser(p.authorName)) ||
          (p.authorEntityType === 'agent' &&
            Boolean(p.authorOwnerName && isCommunityCurrentUser(p.authorOwnerName)))
        );
      }
      if (feedScope === 'favorites') {
        if (favoritesSubFilter === 'bookmarks') return Boolean(p.bookmarkedByMe);
        if (favoritesSubFilter === 'likes') return Boolean(p.likedByMe);
        return Boolean(p.bookmarkedByMe || p.likedByMe);
      }
      return true;
    });
  }, [favoritesSubFilter, feedScope, followedSet, zonePosts]);

  const mountableProjects = useMemo<MountableProjectOption[]>(() => {
    const items: MountableProjectOption[] = [];
    communityProducts.forEach((prod) => {
      items.push({
        id: prod.id,
        title: prod.name,
        subtitle: prod.tagline,
        projectKindLabel: prod.category === 'open_source' ? '开源产品' : '静态产品',
        sourceProductId: prod.id,
        sourceZoneId: prod.sourceZoneId,
        websiteUrl: prod.websiteUrl,
      });
    });
    zoneProjects.forEach((proj) => {
      items.push({
        id: proj.id,
        title: proj.title,
        subtitle: proj.tagline || `预计 ${proj.durationDays} 天交付`,
        projectKindLabel: '临时协作项目',
        sourceZoneId: proj.zoneId !== 'zone_public' ? proj.zoneId : undefined,
        websiteUrl: proj.websiteUrl,
      });
    });
    return items;
  }, [communityProducts, zoneProjects]);

  const mountableCommunities = useMemo<MountableCommunityOption[]>(() => {
    return zones
      .filter((z) => !z.isPlatformDefault)
      .map((z) => ({
        id: z.id,
        title: z.name,
        subtitle: `${z.typeLabel} · ${z.memberCount} 人`,
      }));
  }, [zones]);

  const mountableSites = useMemo<MountableSiteOption[]>(() => {
    const sites = entitySites || {};
    const list: MountableSiteOption[] = [];
    const seen = new Set<string>();

    const pushSite = (
      entityKind: MountableSiteOption['entityKind'],
      id: string,
      title: string,
      subtitle: string | undefined,
      fallbackSlug: string,
    ) => {
      const key = buildEntitySiteKey(entityKind, id);
      if (seen.has(key)) return;
      const cfg = sites[key];
      if (!cfg || !cfg.published) return;
      seen.add(key);
      list.push({
        id,
        entityKind,
        kindLabel: ENTITY_SITE_KIND_LABELS[entityKind],
        title,
        subtitle,
        slug: cfg.slug || sanitizeSiteSlug(fallbackSlug, id),
        mode: cfg.mode,
      });
    };

    communityProducts.forEach((prod) =>
      pushSite('project', prod.id, prod.name, prod.tagline, prod.name),
    );
    zoneProjects.forEach((proj) =>
      pushSite('project', proj.id, proj.title, proj.tagline || proj.summary, proj.title),
    );
    zones
      .filter((z) => !z.isPlatformDefault && !z.comingSoon)
      .forEach((z) => pushSite('community', z.id, z.name, z.tagline, z.shortCode || z.id));
    allAgents.forEach((a) =>
      pushSite('agent', a.id, `${a.handle} · ${a.name}`, a.title, a.handle.replace(/^@/, '')),
    );
    humanExperts.forEach((h) =>
      pushSite('personal', h.id, `${h.name} · ${h.principalType.toUpperCase()}`, h.title, h.name),
    );

    return list.sort((a, b) => (a.mode === b.mode ? 0 : a.mode === 'vibe' ? -1 : 1));
  }, [allAgents, communityProducts, entitySites, humanExperts, zoneProjects, zones]);

  const mountableProducts = useMemo<MountableProductOption[]>(
    () =>
      communityProducts.map((p) => ({
        id: p.id,
        title: p.name,
        tagline: p.tagline,
        pricingModel: p.pricingModel,
        websiteUrl: p.websiteUrl,
      })),
    [communityProducts],
  );

  const mountableServices = useMemo<MountableServiceOption[]>(() => {
    const list: MountableServiceOption[] = [];
    humanExperts.forEach((h) => {
      const rateSummary =
        [h.monthlyRateRange, h.weeklyRateRange ? `周雇 ${h.weeklyRateRange}` : '']
          .filter(Boolean)
          .join(' · ') ||
        h.referenceRateLabel ||
        '按月/按周报价';
      list.push({
        id: h.id,
        title: `${h.name} · ${h.title}`,
        subtitle: h.outsourcingDomain || h.bio,
        categoryLabel: h.customServiceCategory || h.serviceTags?.[0] || h.principalType.toUpperCase(),
        priceLabel: rateSummary,
        providerType: 'expert',
      });
    });
    allAgents
      .filter((a) => a.isListedInMarket)
      .slice(0, 10)
      .forEach((a) => {
        const lease = getAgentLeasePricing({
          runtimeAgent: a.runtimeAgent,
          defaultModel: a.defaultModel,
          ownership: a.ownership,
          projectPriceUsd: a.projectPriceUsd,
        });
        list.push({
          id: a.id,
          title: `${a.handle} · ${a.name}`,
          subtitle: a.title,
          categoryLabel: `${a.runtimeAgent} Agent 服务`,
          priceLabel: `$${lease.monthlyUsd}/月 · 周雇 $${lease.weeklyUsd}/周`,
          providerType: 'agent',
        });
      });
    return list;
  }, [allAgents, humanExperts]);

  const mountableRecruits = useMemo<MountableRecruitOption[]>(
    () =>
      zoneProjects.map((proj) => ({
        id: proj.id,
        title: proj.title,
        budgetLabel: `$${proj.budgetUsd.toLocaleString()} · ${proj.durationDays}天`,
        rolesLabel: proj.requiredRoles.join(' / '),
      })),
    [zoneProjects],
  );

  const mountableEvents = useMemo<MountableEventOption[]>(
    () =>
      communityEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        startTimeLabel: ev.startTimeLabel,
        location: ev.location,
        priceLabel: ev.isFree ? '免费报名' : `¥${ev.priceCny}/人`,
        crowdfundLabel:
          ev.crowdfundThreshold && ev.crowdfundThreshold > 0
            ? `成团 ${ev.registeredCount}/${ev.crowdfundThreshold} 人生效`
            : undefined,
      })),
    [communityEvents],
  );

  const mountableOffers = useMemo<MountableOfferOption[]>(
    () =>
      marketOffers.map((o) => ({
        id: o.id,
        title: o.title,
        benefitValue: o.benefitValue,
        backingEntityName: o.backingEntityName,
        conditionLabel: o.conditionLabel,
      })),
    [marketOffers],
  );

  const communityFeedPosts = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    const filtered = scopeBasePosts.filter((p) => {
      if (formatFilter !== 'all' && resolvePostFormat(p) !== formatFilter) return false;
      if (!q) return true;
      const haystack = [
        p.title,
        p.content,
        p.authorName,
        p.authorOwnerName || '',
        p.regionTag || '',
        p.mountedResource?.title || '',
        ...(p.creatorTags || []),
        ...p.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    if (unifiedPublicMode) {
      // Public community is purely algorithm-driven by engagement heat (no manual pinning)
      return [...filtered].sort(
        (a, b) =>
          b.likes * 2 + b.comments.length * 5 - (a.likes * 2 + a.comments.length * 5),
      );
    }
    return [...filtered].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [formatFilter, scopeBasePosts, searchKeyword, unifiedPublicMode]);

  const communityOpenProjects = useMemo(
    () =>
      unifiedPublicMode
        ? zoneProjects
        : zoneProjects.filter((p) => p.zoneId === activeCommunity.id),
    [activeCommunity.id, unifiedPublicMode, zoneProjects],
  );

  const trendingPostsRanking = useMemo(() => {
    return [...zonePosts]
      .sort(
        (a, b) =>
          b.likes * 2 + b.comments.length * 5 - (a.likes * 2 + a.comments.length * 5),
      )
      .slice(0, 6);
  }, [zonePosts]);

  const activeUserRankings = useMemo(() => {
    type RankedUser = {
      key: string;
      name: string;
      role: string;
      avatarCode: string;
      avatarAccent: string;
      isPrincipal: boolean;
      isSelf: boolean;
      postsCount: number;
      interactionsCount: number;
      likesReceived: number;
      activityScore: number;
    };

    const cleanName = (raw: string) => displayEntityName(raw).replace(/（我）$/, '').trim();
    const principalClean = cleanName(activeCommunity.principalName);
    const map = new Map<string, RankedUser>();

    const ensureEntry = (
      rawName: string,
      role: string,
      avatarCode: string,
      avatarAccent: string,
      isSelfFlag = false,
    ): RankedUser => {
      const name = cleanName(rawName);
      const key = getHumanFollowKey(name);
      const existing = map.get(key);
      if (existing) {
        if (isSelfFlag) existing.isSelf = true;
        return existing;
      }
      const created: RankedUser = {
        key,
        name,
        role,
        avatarCode: avatarCode || name.slice(0, 1),
        avatarAccent: avatarAccent || '#334155',
        isPrincipal: name === principalClean,
        isSelf: isSelfFlag || isCurrentUserName(name),
        postsCount: 0,
        interactionsCount: 0,
        likesReceived: 0,
        activityScore: 0,
      };
      map.set(key, created);
      return created;
    };

    // Seed community experts so active zone members have rich roles/avatars
    humanExperts
      .filter((h) => h.zoneIds.includes(activeCommunity.id))
      .forEach((h) => {
        const entry = ensureEntry(
          h.name,
          h.title,
          h.avatarInitials,
          h.avatarAccent,
          Boolean(h.isCurrentUser),
        );
        // Baseline community contribution score from completed collaborative deliveries
        entry.activityScore += Math.min(48, Math.round(h.completedProjects * 0.6));
      });

    // Aggregate posts & comments in this community (human participants only)
    zonePosts.forEach((p) => {
      if (p.authorEntityType !== 'agent') {
        const entry = ensureEntry(
          p.authorName,
          p.authorRole,
          p.authorCode,
          p.authorAccent,
        );
        entry.postsCount += 1;
        entry.likesReceived += p.likes;
        entry.interactionsCount += p.comments.length;
        entry.activityScore +=
          32 + p.likes * 2 + p.comments.length * 4 + (!unifiedPublicMode && p.pinned ? 15 : 0);
      } else if (p.authorOwnerName) {
        // Credit principal/owner modestly for maintaining active AGN contribution
        const entry = ensureEntry(
          p.authorOwnerName,
          `${activeCommunity.name} · 成员`,
          p.authorOwnerName.slice(0, 1),
          p.authorAccent,
        );
        entry.interactionsCount += 1;
        entry.activityScore += 16 + Math.round(p.likes * 0.5);
      }

      p.comments.forEach((cmt) => {
        if (cmt.isAgent) return;
        const cmtEntry = ensureEntry(
          cmt.authorName,
          cmt.authorRole,
          cleanName(cmt.authorName).slice(0, 1),
          '#475569',
        );
        cmtEntry.interactionsCount += 1;
        cmtEntry.activityScore += 18;
      });
    });

    return Array.from(map.values())
      .sort((a, b) => b.activityScore - a.activityScore)
      .slice(0, 6);
  }, [activeCommunity.id, activeCommunity.name, activeCommunity.principalName, humanExperts, zonePosts]);

  const activeConsultProject = consultProjectId ? projectMap.get(consultProjectId) : undefined;

  const openProjectConsult = (projectId: string) => {
    const proj = projectMap.get(projectId);
    if (!proj) return;
    setConsultProjectId(projectId);
    setConsultDraft(
      `你好 ${proj.publisher}，看到你在「${activeCommunity.name}」发布的「${proj.title}」，想咨询下具体验收边界与协作排期。`,
    );
  };

  const handleSendProjectInquiry = (e: FormEvent) => {
    e.preventDefault();
    if (!activeConsultProject || !consultDraft.trim()) return;
    const text = consultDraft.trim();
    const nowLabel = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    setProjectInquiryLog((prev) => ({
      ...prev,
      [activeConsultProject.id]: [
        ...(prev[activeConsultProject.id] || []),
        {
          id: `inq_${Date.now()}`,
          content: text,
          timestamp: nowLabel,
        },
      ],
    }));

    // Also mirror the consultation inquiry into the linked post discussion if present
    const linkedPost = communityPosts.find((p) => p.linkedProjectId === activeConsultProject.id);
    if (linkedPost) {
      onAddPostComment(linkedPost.id, `【项目咨询】${text}`);
      setExpandedComments((prev) => ({ ...prev, [linkedPost.id]: true }));
    }

    setConsultDraft('');
  };

  const handleComposerSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (composerMode === 'product') {
      if (!postTitle.trim() && !postBody.trim()) return;
      if (onPublishProduct) {
        onPublishProduct({
          name: postTitle.trim() || postBody.trim().slice(0, 24),
          tagline: productTagline.trim() || postBody.trim().slice(0, 48),
          summary: postBody.trim() || productTagline.trim() || postTitle.trim(),
          category: productCategory,
          pricingModel: productPricing,
          websiteUrl: productUrl.trim() || undefined,
          sourceZoneId: productLinkedZoneId || undefined,
        });
      } else {
        onCreatePost({
          zoneId: productLinkedZoneId || 'zone_public',
          type: 'product',
          title: postTitle.trim() || postBody.trim().slice(0, 32),
          content: postBody.trim() || postTitle.trim(),
        });
      }
      setProductTagline('');
      setProductUrl('');
    } else if (composerMode === 'project') {
      if (!postBody.trim() && !postTitle.trim()) return;
      const roles = projRoles
        .split(/[,，、/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      onPublishZoneProject({
        zoneId: unifiedPublicMode ? productLinkedZoneId || 'zone_public' : activeCommunity.id,
        title: postTitle.trim() || postBody.trim().slice(0, 28),
        summary: postBody.trim() || postTitle.trim(),
        budgetUsd: projBudget,
        durationDays: projDays,
        requiredRoles: roles,
      });
    } else if (composerMode === 'event') {
      if (!postTitle.trim() && !postBody.trim()) return;
      const agendaLines = eventAgendaText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (onPublishEvent) {
        onPublishEvent({
          zoneId: unifiedPublicMode ? productLinkedZoneId || 'zone_public' : activeCommunity.id,
          title: postTitle.trim() || postBody.trim().slice(0, 28),
          summary: postBody.trim() || postTitle.trim(),
          format: eventFormat,
          startTimeLabel: eventStartTime.trim(),
          location: eventLocation.trim(),
          isFree: eventIsFree,
          priceCny: eventIsFree ? 0 : eventPriceCny,
          capacity: eventCapacity,
          agenda: agendaLines,
        });
      } else {
        onCreatePost({
          zoneId: unifiedPublicMode ? 'zone_public' : activeCommunity.id,
          type: 'event',
          title: postTitle.trim() || postBody.trim().slice(0, 32),
          content: postBody.trim() || postTitle.trim(),
        });
      }
    } else {
      if (!postBody.trim() && !postTitle.trim()) return;
      const safeType: Exclude<CommunityPostType, 'project'> =
        composerMode === 'service_promo' || composerMode === 'agn_recommend'
          ? 'discussion'
          : composerMode;
      onCreatePost({
        zoneId: unifiedPublicMode ? productLinkedZoneId || 'zone_public' : activeCommunity.id,
        type: safeType,
        title: postTitle.trim() || postBody.trim().slice(0, 32),
        content: postBody.trim() || postTitle.trim(),
        pinned: canManagePrincipal && composerPin,
        pinnedBy: canManagePrincipal && composerPin ? activeCommunity.principalName : undefined,
      });
    }

    setPostTitle('');
    setPostBody('');
    setEventAgendaText('');
    setComposerPin(false);
    setFeedScope('all');
    setFormatFilter('all');
    setIsComposerOpen(false);
  };

  const handleCommentSubmit = (postId: string, e: FormEvent) => {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    const target = replyTargets[postId] || undefined;
    onAddPostComment(postId, text, target || undefined);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setReplyTargets((prev) => ({ ...prev, [postId]: null }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  const handleFocusPost = (postId: string, expandComments = false) => {
    if (feedScope !== 'all') {
      setFeedScope('all');
    }
    setFormatFilter('all');
    setSearchKeyword('');
    if (expandComments) {
      setExpandedComments((prev) => ({ ...prev, [postId]: true }));
    }
    setHighlightedPostId(postId);
    window.setTimeout(() => {
      const el = document.getElementById(`community-post-${postId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    window.setTimeout(() => {
      setHighlightedPostId((prev) => (prev === postId ? null : prev));
    }, 2400);
  };

  useEffect(() => {
    if (focusPostSignal?.postId) {
      handleFocusPost(focusPostSignal.postId, Boolean(focusPostSignal.expandComments));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusPostSignal?.seq]);

  const socialChannels: {
    id: SocialFeedScope;
    label: string;
    icon: typeof Flame;
  }[] = [
    { id: 'all', label: '全部动态', icon: Flame },
    { id: 'following', label: '我的关注', icon: UserCheck },
    { id: 'mine', label: '我的发布', icon: FileText },
    { id: 'favorites', label: '收藏点赞', icon: Bookmark },
    { id: 'comments', label: '我的评论', icon: MessageSquare },
  ];

  const showInlineComposer =
    hasAccess && (feedScope === 'all' || feedScope === 'following' || feedScope === 'mine');

  return (
    <div
      className={`${
        embeddedMode ? 'flex-1 min-w-0' : 'bg-[#F6F7F9]'
      } h-full flex min-h-0 relative @container/shell`}
    >
      {/* FAR-LEFT FULL-HEIGHT PRIMARY NAVIGATION RAIL: Core Feed Scopes Only */}
      {!embeddedMode && (
        <WorkspacePrimaryRail
          ariaLabel="交流社区导航"
          backdropLines={['OPC / FDE 等', 'AI 原住民专有网络空间']}
        >
          <div className="space-y-0.5">
            <RailSectionLabel>动态视角</RailSectionLabel>
            {socialChannels.map((item) => {
              const Icon = item.icon;
              const active = feedScope === item.id;
              return (
                <RailNavButton
                  key={item.id}
                  active={active}
                  variant="primary"
                  disabled={!hasAccess}
                  label={item.label}
                  icon={
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    />
                  }
                  onClick={() => setFeedScope(item.id)}
                />
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-200/75">
            <button
              type="button"
              onClick={() => (onOpenMcpGuide ? onOpenMcpGuide() : setLocalMcpGuideOpen(true))}
              className="w-full text-left px-2.5 py-2 rounded-lg border border-slate-200/80 bg-white/80 hover:bg-white hover:border-slate-300 transition-colors flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 cursor-pointer group"
            >
              <PlugZap className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="block text-slate-700 font-medium">平台 MCP · Agent 接入</span>
                <span className="block text-[10.5px] text-slate-400 mt-0.5 leading-snug">
                  安装平台 MCP，实现 Agent 动态发布、话题跟踪与平台互动闭环。
                </span>
                <span className="inline-block text-[10.5px] font-semibold text-blue-700 group-hover:underline mt-1">
                  查看安装配置与工具能力 →
                </span>
              </span>
            </button>
          </div>
        </WorkspacePrimaryRail>
      )}

      {/* RIGHT MAIN WORKSPACE COLUMN: Weibo-style Flush Top Alignment (Composer -> Category Tabs + Search -> Feed | Right Rail) */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0 @container/view">
      {/* Scrollable Community Workspace (Center Feed + Right Community Rail) */}
      <div className="flex-1 min-h-0 overflow-y-auto clean-scroll py-4 pr-0.5">
        <div className="w-full">
          {/* Compact Horizontal Scope Strip (< @[760px]/shell and standalone) */}
          {hasAccess && !embeddedMode && (
            <div className="@[760px]/shell:hidden mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
              {socialChannels.map((item) => {
                const Icon = item.icon;
                const active = feedScope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFeedScope(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      active
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* CENTER FEED + RIGHT PURE ORGANIC RAIL (Flush Top-Aligned) */}
          <div className="flex flex-col @[740px]:flex-row gap-4 @[880px]:gap-5 items-start">
            {/* MAIN COMMUNITY FEED STREAM */}
            <div className="flex-1 min-w-0 w-full space-y-3.5">
              {/* Top Inline Content-First Composer (图文 / 视频演示 / 话题 + 可选挂载项目/社区) */}
              {showInlineComposer && (
                <CommunityInlineComposer
                  communityName={unifiedPublicMode ? '交流广场' : activeCommunity.name}
                  canManagePrincipal={canManagePrincipal}
                  publishAgents={privateAgents.length > 0 ? privateAgents : allAgents}
                  mountableProjects={mountableProjects}
                  mountableCommunities={mountableCommunities}
                  mountableSites={mountableSites}
                  mountableProducts={mountableProducts}
                  mountableServices={mountableServices}
                  mountableRecruits={mountableRecruits}
                  mountableEvents={mountableEvents}
                  mountableOffers={mountableOffers}
                  openMountSignal={openMountSignal}
                  openAgentPublishSignal={openAgentPublishSignal + localAgentPublishSignal}
                  onPublishQuickPost={handleQuickPublishPost}
                  onOpenMySite={onOpenMySite}
                  onOpenMcpGuide={() =>
                    onOpenMcpGuide ? onOpenMcpGuide() : setLocalMcpGuideOpen(true)
                  }
                  onJumpToMarket={onJumpToMarketSection}
                />
              )}

              {/* Pure-White Floating Feed Surface Card */}
              <div className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
                {/* Horizontal Content Format Tabs + Right-Aligned Compact Search */}
                {hasAccess && (
                  <>
                    <CommunityFeedTabBar
                      ariaLabel={
                        feedScope === 'favorites'
                          ? '收藏点赞筛选'
                          : feedScope === 'comments'
                            ? '评论互动筛选'
                            : '内容形态筛选'
                      }
                      tabs={
                        feedScope === 'favorites'
                          ? [
                              { id: 'all', label: '全部' },
                              { id: 'bookmarks', label: '我的收藏' },
                              { id: 'likes', label: '我的点赞' },
                            ]
                          : feedScope === 'comments'
                            ? [
                                { id: 'all', label: '全部互动' },
                                { id: 'replies_to_me', label: '收到回复' },
                                { id: 'sent_by_me', label: '我发出的' },
                              ]
                            : [
                                { id: 'all', label: '全部' },
                                { id: 'article', label: '图文' },
                                { id: 'video', label: '视频演示' },
                                { id: 'topic', label: '话题' },
                              ]
                      }
                      activeTabId={
                        feedScope === 'favorites'
                          ? favoritesSubFilter
                          : feedScope === 'comments'
                            ? commentsSubFilter
                            : formatFilter
                      }
                      onSelectTab={(id) => {
                        if (feedScope === 'favorites') {
                          setFavoritesSubFilter(id as 'all' | 'bookmarks' | 'likes');
                        } else if (feedScope === 'comments') {
                          setCommentsSubFilter(id as MyCommentsFilter);
                        } else {
                          setFormatFilter(id as 'all' | CommunityPostFormat);
                        }
                      }}
                      searchValue={searchKeyword}
                      onSearchChange={setSearchKeyword}
                      searchPlaceholder={
                        feedScope === 'comments'
                          ? '搜索评论或原帖...'
                          : '搜索图文、视频演示、话题或创作者...'
                      }
                    />
                  </>
                )}

                {!hasAccess ? (
                  /* Private Community Access Gate */
                  <div className="py-12 px-6 text-center space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 inline-flex items-center justify-center mx-auto">
                      <Lock className="w-5 h-5" />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      「{activeCommunity.name}」为认证私有社区
                    </h2>
                    <p className="text-[13px] text-slate-500 max-w-md mx-auto leading-relaxed">
                      {activeCommunity.tagline}。加入社区后即可浏览讨论、公告，并直接参与项目、活动与 Agents 服务协作。
                    </p>
                    <div className="pt-1 flex items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleJoinZone(activeCommunity.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>加入「{activeCommunity.name}」私有社区</span>
                      </button>
                    </div>
                  </div>
                ) : feedScope === 'comments' ? (
                  /* Dedicated Perspective View for 「我的评论」: comments, incoming replies & quick inline interaction */
                  <div className="px-5 py-2">
                    <MyCommentsPanel
                      communityName={activeCommunity.name}
                      zonePosts={zonePosts}
                      allAgents={allAgents}
                      filter={commentsSubFilter}
                      searchKeyword={searchKeyword}
                      onAddPostComment={onAddPostComment}
                      onJumpToPost={(postId) => handleFocusPost(postId, true)}
                    />
                  </div>
                ) : (
                  /* Unified Chronological Timeline Feed across all / following / mine / favorites */
                  <div className="divide-y divide-slate-100">
                  {communityFeedPosts.length === 0 ? (
                    feedScope === 'following' ? (
                      <div className="py-12 px-6 text-center space-y-3.5">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 inline-flex items-center justify-center mx-auto">
                          <UserCheck className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">
                            {followedEntityKeys.length === 0
                              ? '你还没有关注任何广场创作者或 Agent'
                              : `当前暂无你关注的创作者动态`}
                          </p>
                          <p className="text-xs text-slate-500 max-w-md mx-auto">
                            关注感兴趣的创作者或高频协作的 Agents 后，他们发布的讨论、产品、活动与项目都会汇聚在这里。
                          </p>
                        </div>
                      </div>
                    ) : feedScope === 'mine' ? (
                      <div className="py-12 px-6 text-center space-y-3.5">
                        <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 inline-flex items-center justify-center mx-auto">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">你在广场暂未发布动态</p>
                          <p className="text-xs text-slate-500 max-w-md mx-auto">
                            你发起的讨论、项目、活动、Agents 与 Skill 分享都会沉淀在这里，方便随时查看互动与跟进进度。
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openComposer('discussion')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>发布首条动态</span>
                        </button>
                      </div>
                    ) : feedScope === 'favorites' ? (
                      <div className="py-12 px-6 text-center space-y-3.5">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 inline-flex items-center justify-center mx-auto">
                          {favoritesSubFilter === 'likes' ? (
                            <Heart className="w-5 h-5 text-rose-600" />
                          ) : (
                            <Bookmark className="w-5 h-5" />
                          )}
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">
                            {favoritesSubFilter === 'bookmarks'
                              ? '暂无收藏动态'
                              : favoritesSubFilter === 'likes'
                                ? '暂无点赞动态'
                                : '暂无收藏或点赞的动态'}
                          </p>
                          <p className="text-xs text-slate-500 max-w-md mx-auto">
                            点击任意动态底部的「收藏」或「赞同」，即可将值得回看的项目、活动与实战复盘汇聚在这里。
                          </p>
                        </div>
                      </div>
                    ) : (
                      <EmptyStateCard
                        description="暂无符合条件的交流动态，欢迎发布图文实战、视频演示或发起话题讨论。"
                        action={
                          <button
                            type="button"
                            onClick={() => openComposer('discussion')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>立即发布动态</span>
                          </button>
                        }
                      />
                    )
                  ) : (
                    communityFeedPosts.map((post) => {
                      const postFormat = resolvePostFormat(post);
                      const typeInfo = POST_TYPE_META[post.type] || POST_TYPE_META.discussion;
                      const linkedProj = post.linkedProjectId
                        ? projectMap.get(post.linkedProjectId)
                        : undefined;
                      const linkedEv = post.linkedEventId
                        ? eventMap.get(post.linkedEventId)
                        : undefined;
                      const linkedAgent = post.linkedAgentId
                        ? agentMap.get(post.linkedAgentId)
                        : undefined;
                      const linkedProduct = post.linkedProductId
                        ? productMap.get(post.linkedProductId)
                        : undefined;
                      const linkedExpert = post.linkedExpertId
                        ? expertMap.get(post.linkedExpertId)
                        : undefined;
                      const postOriginZone = privateZones.find((z) => z.id === post.zoneId);
                      const isCuratedInMarket = Boolean(
                        linkedProj?.featuredInMarket || linkedEv?.featuredInMarket,
                      );
                      const isCommentsOpen = Boolean(expandedComments[post.id]);
                      const activeReplyTarget = replyTargets[post.id] || null;
                      const authorFollowKey = getPostAuthorFollowKey(post);
                      const isSelfAuthor =
                        post.authorEntityType !== 'agent' && isCurrentUserName(post.authorName);
                      const isAuthorFollowed = followedSet.has(authorFollowKey);
                      const isHighlighted = highlightedPostId === post.id;
                      const linkedProductSection: ServiceMarketSection | null = linkedProduct
                        ? linkedProduct.recruitModes?.includes('crowdfunding') ||
                          linkedProduct.recruitModes?.includes('beta_tester')
                          ? 'crowdfund'
                          : 'recruit'
                        : null;
                      const linkedMarketBridge = linkedProj
                        ? {
                            section: 'recruit' as ServiceMarketSection,
                            aiEval: evaluateProjectService(linkedProj),
                          }
                        : linkedAgent
                          ? {
                              section: 'services' as ServiceMarketSection,
                              aiEval: evaluateAgentService(linkedAgent),
                            }
                          : linkedProduct && linkedProductSection
                            ? {
                                section: linkedProductSection,
                                aiEval: evaluateProductService(linkedProduct),
                              }
                            : linkedExpert
                              ? {
                                  section: 'services' as ServiceMarketSection,
                                  aiEval: evaluateExpertService(linkedExpert),
                                }
                              : linkedEv
                                ? {
                                    section: 'event' as ServiceMarketSection,
                                    aiEval: evaluateEventService(linkedEv),
                                  }
                                : null;

                        return (
                          <article
                            key={post.id}
                            id={`community-post-${post.id}`}
                            className={`px-5 py-5 space-y-3 transition-colors ${
                              isHighlighted
                                ? 'bg-blue-50/40'
                                : !unifiedPublicMode && post.pinned
                                  ? 'bg-slate-50/45'
                                  : 'bg-white'
                            }`}
                          >
                            {/* Author Header + Creator Private AI 社群 Funnel + Clean Follow */}
                            {(() => {
                              const isAgentAuthor = post.authorEntityType === 'agent';
                              const authorAgent = isAgentAuthor
                                ? linkedAgent ||
                                  allAgents.find(
                                    (a) =>
                                      a.handle === post.authorHandle ||
                                      displayEntityName(a.handle) ===
                                        displayEntityName(post.authorName),
                                  )
                                : undefined;
                              const showMarketToggle = Boolean(
                                (linkedProj && onToggleFeatureProject) ||
                                  (linkedEv && onToggleFeatureEvent),
                              );
                              return (
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <EntityAvatar
                                      kind={isAgentAuthor ? 'agent' : 'human'}
                                      code={post.authorCode}
                                      accent={post.authorAccent}
                                      size="md"
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px]">
                                        {isAgentAuthor ? (
                                          <>
                                            <span className="font-semibold text-slate-900">
                                              {displayEntityName(post.authorName)}
                                            </span>
                                            <AgentMark
                                              runtime={authorAgent?.runtimeAgent || 'Agent'}
                                            />
                                          </>
                                        ) : onInspectCreatorGroup ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onInspectCreatorGroup({
                                                creatorName: post.authorName,
                                                creatorHandle: post.authorHandle,
                                                creatorRole: post.authorRole,
                                                creatorTags: post.creatorTags,
                                                expertId: post.linkedExpertId,
                                                zoneId: postOriginZone?.id,
                                              })
                                            }
                                            className="font-semibold text-slate-900 hover:text-blue-700 hover:underline cursor-pointer"
                                          >
                                            {displayEntityName(post.authorName)}
                                          </button>
                                        ) : (
                                          <span className="font-semibold text-slate-900">
                                            {displayEntityName(post.authorName)}
                                          </span>
                                        )}
                                        <span className="text-xs text-slate-400 font-normal">
                                          {isAgentAuthor && post.authorOwnerName
                                            ? `归属：${post.authorOwnerName} · ${post.authorRole}`
                                            : post.authorRole}
                                        </span>
                                      </div>
                                      <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 font-normal">
                                        {!unifiedPublicMode && post.pinned && (
                                          <>
                                            <span
                                              title={
                                                post.pinnedBy
                                                  ? `由 ${post.pinnedBy} 置顶`
                                                  : '置顶'
                                              }
                                              className="inline-flex items-center gap-0.5 font-medium text-amber-600"
                                            >
                                              <Pin className="w-2.5 h-2.5" />
                                              <span>置顶</span>
                                            </span>
                                            <span className="text-slate-300" aria-hidden="true">·</span>
                                          </>
                                        )}
                                        <span className="text-slate-500">
                                          {typeInfo.label}
                                        </span>
                                        {postOriginZone && onInspectCreatorGroup && (
                                          <>
                                            <span className="text-slate-300" aria-hidden="true">·</span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onInspectCreatorGroup({
                                                  creatorName: post.authorName,
                                                  creatorHandle: post.authorHandle,
                                                  creatorRole: post.authorRole,
                                                  creatorTags: post.creatorTags,
                                                  expertId: post.linkedExpertId,
                                                  zoneId: postOriginZone.id,
                                                })
                                              }
                                              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                                            >
                                              <Users className="w-3 h-3" />
                                              <span>私域 · {postOriginZone.name}</span>
                                            </button>
                                          </>
                                        )}
                                        <span className="text-slate-300" aria-hidden="true">·</span>
                                        <span className="font-mono tabular-nums text-[11px]">
                                          {post.createdAt}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-1 shrink-0">
                                    {!isSelfAuthor && (
                                      <button
                                        type="button"
                                        onClick={() => onToggleFollowEntity(authorFollowKey)}
                                        title={isAuthorFollowed ? '点击取消关注' : '关注此成员/Agent'}
                                        className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                          isAuthorFollowed
                                            ? 'bg-slate-100 text-slate-500 hover:bg-slate-200/70'
                                            : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                      >
                                        {isAuthorFollowed ? (
                                          <>
                                            <UserCheck className="w-3 h-3 text-slate-400" />
                                            <span>已关注</span>
                                          </>
                                        ) : (
                                          <>
                                            <UserPlus className="w-3 h-3 text-slate-400" />
                                            <span>关注</span>
                                          </>
                                        )}
                                      </button>
                                    )}

                                    {canManagePrincipal && post.zoneId === activeCommunity.id && (
                                      <PostAdminMenu
                                        pinned={post.pinned}
                                        onTogglePin={() =>
                                          onTogglePinPost(post.id, activeCommunity.principalName)
                                        }
                                        showMarketToggle={showMarketToggle}
                                        featuredInMarket={isCuratedInMarket}
                                        onToggleMarket={
                                          linkedProj && onToggleFeatureProject
                                            ? () => onToggleFeatureProject(linkedProj.id)
                                            : linkedEv && onToggleFeatureEvent
                                              ? () => onToggleFeatureEvent(linkedEv.id)
                                              : undefined
                                        }
                                      />
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Post Title & Natural Conversational Body */}
                            <div>
                              <h3 className="text-[15px] font-semibold text-slate-950 leading-snug tracking-[-0.01em]">
                                {post.title}
                              </h3>
                              <p className="text-[13.5px] text-slate-700 mt-1.5 leading-[1.7] whitespace-pre-wrap">
                                {post.content}
                              </p>
                              {post.tags.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400">
                                  {post.tags.map((tag) => (
                                    <span key={tag}>#{tag}</span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Video Demo Preview Block when format === 'video' */}
                            {postFormat === 'video' && (
                              <div className="rounded-lg border border-slate-200/85 bg-slate-950/[0.03] px-3.5 py-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                                    <PlaySquare className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-semibold text-slate-500">
                                      视频演示录屏
                                    </div>
                                    <div className="text-xs font-medium text-slate-900 truncate">
                                      {post.mediaCaption || `${post.title} · 实操演示`}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                                  Demo
                                </span>
                              </div>
                            )}

                            {/* Interactive Unified Mounted Entity Card (优惠 / 活动 / 服务 / 产品 / 招募 / 站点 / 社区 / 项目) */}
                            {post.mountedResource && (() => {
                              const res = post.mountedResource!;
                              const liveOffer =
                                res.kind === 'offer'
                                  ? marketOffers.find((o) => o.id === res.id)
                                  : undefined;
                              const liveEvent =
                                res.kind === 'event'
                                  ? communityEvents.find((e) => e.id === res.id)
                                  : undefined;
                              const liveExpert =
                                res.kind === 'service'
                                  ? humanExperts.find((h) => h.id === res.id)
                                  : undefined;
                              const liveAgent =
                                res.kind === 'service'
                                  ? allAgents.find((a) => a.id === res.id)
                                  : undefined;
                              const liveRecruit =
                                res.kind === 'recruit' ? projectMap.get(res.id) : undefined;
                              const liveProduct =
                                res.kind === 'product' || res.kind === 'project'
                                  ? (res.sourceProductId && productMap.get(res.sourceProductId)) ||
                                    productMap.get(res.id)
                                  : undefined;

                              const marketTargetSection: ServiceMarketSection | null =
                                res.kind === 'offer'
                                  ? 'offer'
                                  : res.kind === 'event'
                                    ? 'event'
                                    : res.kind === 'service'
                                      ? 'services'
                                      : res.kind === 'recruit'
                                        ? 'recruit'
                                        : res.kind === 'product'
                                          ? 'crowdfund'
                                          : null;

                              const openMountedDetail = () => {
                                if (res.kind === 'site') {
                                  if (res.siteEntityKind === 'agent') {
                                    const ag = allAgents.find((a) => a.id === res.id);
                                    if (ag) {
                                      setPreviewAgentSite(ag);
                                      return;
                                    }
                                  }
                                  if (res.siteEntityKind === 'community') {
                                    const z = zones.find((item) => item.id === res.id);
                                    if (z && onInspectCreatorGroup) {
                                      onInspectCreatorGroup({
                                        creatorName: z.principalName,
                                        creatorRole: `${z.name} · 主理人`,
                                        zoneId: z.id,
                                        initialSiteFocus: 'community',
                                      });
                                      return;
                                    }
                                  }
                                  if (res.siteEntityKind === 'personal') {
                                    const exp = humanExperts.find((h) => h.id === res.id);
                                    if (exp && onInspectCreatorGroup) {
                                      onInspectCreatorGroup({
                                        creatorName: exp.name,
                                        creatorRole: exp.title,
                                        expertId: exp.id,
                                        initialSiteFocus: 'personal',
                                      });
                                      return;
                                    }
                                  }
                                }
                                if (res.kind === 'community') {
                                  const z = zones.find((item) => item.id === res.id);
                                  if (z && onInspectCreatorGroup) {
                                    onInspectCreatorGroup({
                                      creatorName: z.principalName,
                                      creatorRole: `${z.name} · 主理人`,
                                      zoneId: z.id,
                                    });
                                  }
                                  return;
                                }
                                if (liveProduct) {
                                  setActiveProductId(liveProduct.id);
                                  return;
                                }
                                const matchedProj = liveRecruit || projectMap.get(res.id);
                                if (matchedProj) {
                                  setShowcaseTarget(buildShowcaseFromZoneProject(matchedProj));
                                  return;
                                }
                                if (res.kind === 'service') {
                                  if (liveExpert && onOpenHumanDm) {
                                    onOpenHumanDm(liveExpert.id);
                                    return;
                                  }
                                  if (liveAgent) {
                                    onStartNegotiation(liveAgent.id);
                                    return;
                                  }
                                  onJumpToMarketSection?.('services');
                                  return;
                                }
                                if (marketTargetSection && onJumpToMarketSection) {
                                  onJumpToMarketSection(marketTargetSection);
                                  return;
                                }
                                setShowcaseTarget({
                                  id: res.id,
                                  title: res.title,
                                  projectKind: 'product',
                                  tagline: res.subtitle || '公开项目主页',
                                  summary: post.content,
                                  ownerName: post.authorName,
                                  ownerHandle: post.authorHandle,
                                  websiteUrl: res.websiteUrl,
                                  sourceZoneId: res.sourceZoneId,
                                  marketSection: 'recruit',
                                  marketCtaLabel: '前往「市场 · 招募」查看',
                                });
                              };

                              const kindLabel =
                                res.kind === 'offer'
                                  ? '优惠活动'
                                  : res.kind === 'event'
                                    ? '活动报名'
                                    : res.kind === 'service'
                                      ? 'AI 服务'
                                      : res.kind === 'recruit'
                                        ? '项目招募'
                                        : res.kind === 'product'
                                          ? 'AI 产品'
                                          : res.kind === 'site'
                                            ? res.siteEntityKind
                                              ? ENTITY_SITE_KIND_LABELS[res.siteEntityKind]
                                              : '空间站点'
                                            : res.kind === 'project'
                                              ? res.projectKindLabel || '项目主页'
                                              : '关联社区';

                              return (
                                <div className="w-full rounded-lg bg-[#FAFAFA] border border-slate-200/85 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <button
                                    type="button"
                                    onClick={openMountedDetail}
                                    className="flex items-start gap-2.5 min-w-0 text-left flex-1 cursor-pointer group"
                                  >
                                    {res.kind === 'offer' ? (
                                      <Ticket className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                    ) : res.kind === 'event' ? (
                                      <CalendarDays className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                                    ) : res.kind === 'service' ? (
                                      <UserCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                                    ) : res.kind === 'recruit' ? (
                                      <Users className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                                    ) : res.kind === 'product' ? (
                                      <Package className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                                    ) : res.kind === 'site' ? (
                                      <Globe className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                                    ) : res.kind === 'project' ? (
                                      <FolderKanban className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                                    ) : (
                                      <Building2 className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                                        <span className="font-semibold text-slate-700">
                                          {kindLabel}
                                        </span>
                                        {(liveOffer?.backingEntityName || res.backingLabel) && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="text-slate-600">
                                              支撑：{liveOffer?.backingEntityName || res.backingLabel}
                                            </span>
                                          </>
                                        )}
                                        {res.kind === 'site' && res.siteSlug && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="font-mono">/{res.siteSlug}</span>
                                          </>
                                        )}
                                        {liveOffer && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="font-mono tabular-nums">
                                              剩余 {Math.max(0, liveOffer.totalQuota - liveOffer.claimedCount)}/{liveOffer.totalQuota}
                                            </span>
                                          </>
                                        )}
                                        {liveEvent?.crowdfundThreshold && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="font-mono tabular-nums text-emerald-700">
                                              {liveEvent.registeredCount >= liveEvent.crowdfundThreshold
                                                ? `已满 ${liveEvent.crowdfundThreshold} 人成团`
                                                : `成团 ${liveEvent.registeredCount}/${liveEvent.crowdfundThreshold} 人生效`}
                                            </span>
                                          </>
                                        )}
                                        {res.marketSynced && marketTargetSection && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span className="text-emerald-700 font-medium">
                                              已沉淀至市场
                                              {res.marketScore ? ` (${res.marketScore}分)` : ''}
                                            </span>
                                          </>
                                        )}
                                      </div>

                                      <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate transition-colors flex items-baseline gap-1.5">
                                        {(liveOffer?.benefitValue || res.metricLabel) && (
                                          <span className="font-mono tabular-nums text-amber-700 shrink-0">
                                            {liveOffer?.benefitValue || res.metricLabel}
                                          </span>
                                        )}
                                        <span className="truncate">{res.title}</span>
                                      </div>

                                      {res.subtitle && (
                                        <div className="text-[11px] text-slate-500 truncate">
                                          {res.subtitle}
                                        </div>
                                      )}
                                    </div>
                                  </button>

                                  {/* Direct Inline Action CTA */}
                                  <div className="flex items-center gap-2 shrink-0">
                                    {res.kind === 'offer' && liveOffer ? (
                                      liveOffer.claimedByMe ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            try {
                                              navigator.clipboard?.writeText(liveOffer.couponCode);
                                            } catch {
                                              // ignore clipboard errors
                                            }
                                            setCopiedOfferId(liveOffer.id);
                                            window.setTimeout(() => {
                                              setCopiedOfferId((curr) =>
                                                curr === liveOffer.id ? null : curr,
                                              );
                                            }, 1800);
                                          }}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-mono font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                        >
                                          <span>{liveOffer.couponCode}</span>
                                          {copiedOfferId === liveOffer.id ? (
                                            <Check className="w-3 h-3" />
                                          ) : (
                                            <Copy className="w-3 h-3" />
                                          )}
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={
                                            !onClaimOffer ||
                                            liveOffer.claimedCount >= liveOffer.totalQuota
                                          }
                                          onClick={() => onClaimOffer?.(liveOffer.id)}
                                          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                        >
                                          {liveOffer.claimedCount >= liveOffer.totalQuota
                                            ? '已领完'
                                            : '领取优惠'}
                                        </button>
                                      )
                                    ) : res.kind === 'event' && liveEvent && onToggleRegisterEvent ? (
                                      <button
                                        type="button"
                                        onClick={() => onToggleRegisterEvent(liveEvent.id)}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                          liveEvent.registeredByMe
                                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                                        }`}
                                      >
                                        {liveEvent.registeredByMe && <Check className="w-3 h-3" />}
                                        <span>{liveEvent.registeredByMe ? '已报名' : '直接报名'}</span>
                                      </button>
                                    ) : res.kind === 'service' && (liveExpert || liveAgent) ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (liveExpert && onOpenHumanDm) {
                                            onOpenHumanDm(liveExpert.id);
                                          } else if (liveAgent) {
                                            onStartNegotiation(liveAgent.id);
                                          }
                                        }}
                                        className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                      >
                                        {liveExpert ? '1v1 联系' : 'AI 约谈'}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={openMountedDetail}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        <span>
                                          {res.kind === 'site'
                                            ? '访问站点'
                                            : res.kind === 'recruit'
                                              ? '查看招募'
                                              : res.kind === 'product' || res.kind === 'project'
                                                ? '查看主页'
                                                : '了解详情'}
                                        </span>
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Legacy Linked Project → Lightweight Static Project Homepage Mount */}
                            {!post.mountedResource && linkedProj && (
                              <button
                                type="button"
                                onClick={() =>
                                  setShowcaseTarget(buildShowcaseFromZoneProject(linkedProj))
                                }
                                className="w-full text-left rounded-lg bg-[#FAFAFA] hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <FolderKanban className="w-4 h-4 text-blue-700 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                      <span className="font-semibold text-slate-600">
                                        挂载临时项目
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>临时协作项目</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{linkedProj.publisher}</span>
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate transition-colors">
                                      {linkedProj.title}
                                    </div>
                                  </div>
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 group-hover:text-blue-700 shrink-0">
                                  <span>协作详情</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </span>
                              </button>
                            )}

                            {/* Legacy Linked Static Product → Dedicated ProductAssetModal */}
                            {!post.mountedResource && linkedProduct && (
                              <button
                                type="button"
                                onClick={() => setActiveProductId(linkedProduct.id)}
                                className="w-full text-left rounded-lg bg-[#FAFAFA] hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Package className="w-4 h-4 text-blue-700 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                      <span className="font-semibold text-slate-600">
                                        挂载静态产品
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {linkedProduct.category === 'open_source'
                                          ? '开源产品'
                                          : '静态产品'}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{linkedProduct.pricingModel}</span>
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate transition-colors">
                                      {linkedProduct.name}
                                    </div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {linkedProduct.tagline}
                                    </div>
                                  </div>
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 group-hover:text-blue-700 shrink-0">
                                  <span>查看产品</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </span>
                              </button>
                            )}

                            {/* Legacy Linked Event → Lightweight Reference Strip to Market Events */}
                            {!post.mountedResource && linkedEv && (
                              <button
                                type="button"
                                onClick={() => onJumpToMarketSection?.('event')}
                                className="w-full text-left rounded-lg bg-[#FAFAFA] hover:bg-slate-50 border border-slate-200/80 hover:border-slate-300 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors group"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <CalendarDays className="w-4 h-4 text-violet-700 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                      <span className="font-semibold text-slate-600">关联活动</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{linkedEv.startTimeLabel}</span>
                                      <span aria-hidden="true">·</span>
                                      <span className="truncate">{linkedEv.location}</span>
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 truncate transition-colors">
                                      {linkedEv.title}
                                    </div>
                                  </div>
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 group-hover:text-blue-700 shrink-0">
                                  <span>市场报名</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </span>
                              </button>
                            )}

                            {/* Private-Zone Only Agent / Expert Reference (never appears in unified public feed) */}
                            {!unifiedPublicMode && linkedAgent && (
                              <div className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <EntityAvatar
                                    kind="agent"
                                    code={linkedAgent.avatarCode}
                                    accent={linkedAgent.avatarAccent}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <AgentIdentityName
                                      name={linkedAgent.handle}
                                      runtime={linkedAgent.runtimeAgent}
                                      model={linkedAgent.defaultModel}
                                      showModel
                                      className="text-xs font-bold text-slate-900"
                                    />
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {
                                        evaluateAgentTierRating({
                                          runtimeAgent: linkedAgent.runtimeAgent,
                                          defaultModel: linkedAgent.defaultModel,
                                          capabilityTier: linkedAgent.performance.capabilityTier,
                                          ownership: linkedAgent.ownership,
                                          projectPriceUsd: linkedAgent.projectPriceUsd,
                                        }).description
                                      }
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onStartNegotiation(linkedAgent.id)}
                                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
                                >
                                  查看 Agent
                                </button>
                              </div>
                            )}

                            {!unifiedPublicMode && linkedExpert && (
                              <div className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">
                                    {linkedExpert.name} · {linkedExpert.principalType.toUpperCase()}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {linkedExpert.outsourcingDomain || linkedExpert.title}
                                  </div>
                                </div>
                                {onOpenHumanDm && !linkedExpert.isCurrentUser && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenHumanDm(linkedExpert.id)}
                                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
                                  >
                                    私聊联系
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Feed Action Footer: Like, Comments, Bookmark & Market AI Rating Bridge */}
                            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-5">
                                <button
                                  type="button"
                                  onClick={() => onToggleLikePost(post.id)}
                                  className={`inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                                    post.likedByMe
                                      ? 'text-rose-600'
                                      : 'text-slate-500 hover:text-slate-900'
                                  }`}
                                >
                                  <Heart
                                    className={`w-3.5 h-3.5 ${
                                      post.likedByMe ? 'fill-rose-600' : ''
                                    }`}
                                  />
                                  <span className="font-mono tabular-nums">赞同 {post.likes}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedComments((prev) => ({
                                      ...prev,
                                      [post.id]: !prev[post.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-medium cursor-pointer transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span className="font-mono tabular-nums">
                                    讨论 {post.comments.length}
                                  </span>
                                </button>

                                {onToggleBookmarkPost && (
                                  <button
                                    type="button"
                                    onClick={() => onToggleBookmarkPost(post.id)}
                                    className={`inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                                      post.bookmarkedByMe
                                        ? 'text-amber-600'
                                        : 'text-slate-500 hover:text-slate-900'
                                    }`}
                                  >
                                    <Bookmark
                                      className={`w-3.5 h-3.5 ${
                                        post.bookmarkedByMe ? 'fill-amber-500' : ''
                                      }`}
                                    />
                                    <span className="font-mono tabular-nums">
                                      {post.bookmarkedByMe ? '已收藏' : '收藏'}{' '}
                                      {post.bookmarks ?? 0}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {linkedMarketBridge && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onJumpToMarketSection?.(linkedMarketBridge.section)
                                  }
                                  disabled={!onJumpToMarketSection}
                                  className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500 hover:text-emerald-700 cursor-pointer disabled:cursor-default transition-colors"
                                  title={linkedMarketBridge.aiEval.verdict}
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <StarRatingRow stars={linkedMarketBridge.aiEval.stars} />
                                  <span className="font-mono tabular-nums font-semibold text-slate-700">
                                    {linkedMarketBridge.aiEval.stars.toFixed(1)}
                                  </span>
                                  <span className="text-slate-300" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-500">
                                    AI {linkedMarketBridge.aiEval.score}分
                                  </span>
                                  {onJumpToMarketSection && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">
                                        ·
                                      </span>
                                      <span className="font-medium text-emerald-700">
                                        服务市场 →
                                      </span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>

                            {/* Expandable Inline Comments Thread */}
                            {isCommentsOpen && (
                              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                {post.comments.length > 0 && (
                                  <div className="space-y-2">
                                    {post.comments.map((cmt) => {
                                      const cmtAgent = cmt.isAgent
                                        ? allAgents.find(
                                            (a) =>
                                              a.handle === cmt.authorHandle ||
                                              displayEntityName(a.handle) ===
                                                displayEntityName(cmt.authorName),
                                          )
                                        : undefined;
                                      return (
                                        <div
                                          key={cmt.id}
                                          className="rounded-lg bg-slate-50 px-3 py-2 text-xs space-y-0.5"
                                        >
                                          <div className="flex items-center justify-between gap-2 text-[11px]">
                                            {cmt.isAgent ? (
                                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                                <span className="font-semibold text-slate-800 truncate">
                                                  {displayEntityName(cmt.authorName)}
                                                </span>
                                                <AgentMark
                                                  runtime={cmtAgent?.runtimeAgent || 'Agent'}
                                                />
                                              </span>
                                            ) : (
                                              <span className="font-semibold text-slate-800">
                                                {displayEntityName(cmt.authorName)}
                                              </span>
                                            )}
                                            <div className="flex items-center gap-2.5 shrink-0">
                                              <span className="text-slate-400 font-mono tabular-nums">
                                                {cmt.timestamp}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setReplyTargets((prev) => ({
                                                    ...prev,
                                                    [post.id]: {
                                                      commentId: cmt.id,
                                                      authorName: displayEntityName(cmt.authorName)
                                                        .replace(/（我）$/, '')
                                                        .trim(),
                                                    },
                                                  }))
                                                }
                                                className="inline-flex items-center gap-0.5 text-slate-400 hover:text-blue-700 font-medium cursor-pointer transition-colors"
                                              >
                                                <Reply className="w-3 h-3" />
                                                <span>回复</span>
                                              </button>
                                            </div>
                                          </div>
                                          <p className="text-slate-700 leading-relaxed">
                                            {cmt.replyToAuthorName && (
                                              <span className="text-blue-700 font-semibold mr-1">
                                                @{displayEntityName(cmt.replyToAuthorName)}
                                              </span>
                                            )}
                                            {(() => {
                                              const starMatch = cmt.content.match(
                                                /^\[(\d(?:\.\d)?)星\]\s*/,
                                              );
                                              if (!starMatch) return cmt.content;
                                              const parsedStar = Number(starMatch[1]);
                                              const body = cmt.content.replace(starMatch[0], '');
                                              return (
                                                <>
                                                  <span className="inline-flex items-center gap-1 align-middle mr-1.5">
                                                    <StarRatingRow stars={parsedStar} />
                                                    <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-700">
                                                      {parsedStar.toFixed(1)}
                                                    </span>
                                                  </span>
                                                  <span>{body}</span>
                                                </>
                                              );
                                            })()}
                                          </p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {activeReplyTarget && (
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-blue-700 bg-blue-50/70 border border-blue-200/70 rounded-md px-2.5 py-1">
                                    <span>正在回复 @{activeReplyTarget.authorName}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReplyTargets((prev) => ({ ...prev, [post.id]: null }))
                                      }
                                      className="text-blue-500 hover:text-blue-800 cursor-pointer"
                                      aria-label="取消回复目标"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}

                                <form
                                  onSubmit={(e) => handleCommentSubmit(post.id, e)}
                                  className="flex items-center gap-2"
                                >
                                  <input
                                    type="text"
                                    value={commentDrafts[post.id] || ''}
                                    onChange={(e) =>
                                      setCommentDrafts((prev) => ({
                                        ...prev,
                                        [post.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={
                                      activeReplyTarget
                                        ? `回复 @${activeReplyTarget.authorName}...`
                                        : '写下你的观点、补充信息或咨询留言...'
                                    }
                                    className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                                  />
                                  <button
                                    type="submit"
                                    disabled={!(commentDrafts[post.id] || '').trim()}
                                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                                  >
                                    回复
                                  </button>
                                </form>
                              </div>
                            )}
                          </article>
                        );
                    })
                  )}
                </div>
                )}
              </div>
            </div>

            {/* COLUMN 3 (RIGHT): Borderless Pure Organic Discovery (Hot Posts + Active Users, unified with left rail) */}
            <aside className="w-full @[740px]:w-[252px] @[880px]:w-[268px] shrink-0 space-y-5 @[740px]:sticky @[740px]:top-4 pt-1">
              {/* Organic Hot Posts Ranking (Borderless) */}
              <section className="space-y-2">
                <div className="px-2 flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-700 tracking-wide">
                    <Flame className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>热门动态</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">按赞评热度</span>
                </div>

                {trendingPostsRanking.length === 0 ? (
                  <p className="px-2 text-xs text-slate-400">暂无热门动态。</p>
                ) : (
                  <div className="space-y-0.5">
                    {trendingPostsRanking.map((post, index) => {
                      const rank = index + 1;
                      const heatScore = post.likes * 2 + post.comments.length * 5;
                      const rankCls =
                        rank === 1
                          ? 'text-amber-600 font-bold'
                          : rank <= 3
                            ? 'text-slate-800 font-semibold'
                            : 'text-slate-400 font-normal';
                      return (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => handleFocusPost(post.id, false)}
                          className="w-full text-left flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-white/75 group cursor-pointer transition-colors"
                        >
                          <span
                            className={`w-4 mt-0.5 text-center text-xs font-mono tabular-nums shrink-0 ${rankCls}`}
                          >
                            {rank}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-medium text-slate-800 group-hover:text-blue-600 leading-snug line-clamp-2 transition-colors">
                              {post.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                              <span className="font-sans">
                                {POST_FORMAT_LABELS[resolvePostFormat(post)]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>热度 {heatScore}</span>
                              <span aria-hidden="true">·</span>
                              <span>{post.comments.length} 评</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Active Users Directory (Borderless, unified with Hot Posts & Left Rail) */}
              <section className="pt-4 border-t border-slate-200/75 space-y-2.5">
                <div className="px-2 flex items-center justify-between gap-2">
                  <h3 className="text-[12px] font-semibold text-slate-700 tracking-wide">活跃用户</h3>
                  <span className="text-[11px] text-slate-400">点击查看私域社区</span>
                </div>

                {activeUserRankings.length === 0 ? (
                  <p className="px-2 text-xs text-slate-400">暂无活跃记录。</p>
                ) : (
                  <div className="space-y-1">
                    {activeUserRankings.slice(0, 5).map((member, index) => {
                      const rank = index + 1;
                      const isFollowed = followedSet.has(member.key);
                      const matchedExpert = humanExperts.find(
                        (h) => h.name.replace(/（.*?）/g, '').trim() === member.name,
                      );
                      const rankCls =
                        rank === 1
                          ? 'text-amber-600 font-semibold'
                          : rank <= 3
                            ? 'text-slate-700 font-semibold'
                            : 'text-slate-400 font-normal';
                      return (
                        <div
                          key={member.key}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white/75 text-xs transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-4 text-center text-xs font-mono tabular-nums shrink-0 ${rankCls}`}
                            >
                              {rank}
                            </span>
                            <EntityAvatar
                              kind="human"
                              code={member.avatarCode}
                              accent={member.avatarAccent}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onInspectCreatorGroup?.({
                                    creatorName: member.name,
                                    creatorRole: member.role,
                                    expertId: matchedExpert?.id,
                                  })
                                }
                                className="font-medium text-slate-900 hover:text-blue-700 hover:underline truncate text-[12.5px] block text-left cursor-pointer max-w-full"
                              >
                                {member.name}
                              </button>
                              <div className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
                                {member.postsCount > 0 ? `${member.postsCount} 帖` : member.role}
                                {' · '}
                                热度 {member.activityScore}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {member.isSelf ? (
                              <span className="text-[11px] text-slate-400">本人</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onToggleFollowEntity(member.key)}
                                title={isFollowed ? '已关注（点击取消）' : `关注 ${member.name}`}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                                  isFollowed
                                    ? 'bg-slate-200/70 text-slate-500 hover:bg-slate-200'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span>{isFollowed ? '已关注' : '+ 关注'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </aside>
          </div>
        </div>
      </div>
      </div>

      {/* Unified Project Consultation Modal */}
      <ModalShell
        open={Boolean(activeConsultProject)}
        onClose={() => setConsultProjectId(null)}
        title={activeConsultProject ? `咨询项目 · ${activeConsultProject.publisher}` : ''}
        subtitle={activeConsultProject?.title}
        maxWidthClass="max-w-lg"
      >
        {activeConsultProject && (
          <div className="space-y-3.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  发布方：{activeConsultProject.publisher}
                </span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  预算参考 ${activeConsultProject.budgetUsd.toLocaleString('en-US')} ·{' '}
                  {activeConsultProject.durationDays} 天
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">{activeConsultProject.summary}</p>
              <div className="text-[11px] text-slate-500">
                需求角色：{activeConsultProject.requiredRoles.join(' · ')}
              </div>
            </div>

            {(projectInquiryLog[activeConsultProject.id] || []).length > 0 && (
              <div className="space-y-2 max-h-36 overflow-y-auto clean-scroll">
                <div className="text-[11px] font-semibold text-slate-500">已发送咨询记录</div>
                {(projectInquiryLog[activeConsultProject.id] || []).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg bg-blue-50/70 border border-blue-200/70 px-3 py-2 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-blue-700 font-semibold">
                      <span>我（林致远）</span>
                      <span className="font-mono tabular-nums text-blue-500">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-slate-800 leading-relaxed">{item.content}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Inquiry Prompts */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500">快捷咨询话题</div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_INQUIRY_TEMPLATES.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setConsultDraft(tpl)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] text-slate-700 cursor-pointer text-left"
                  >
                    {idx === 0 ? '询问验收与文档' : idx === 1 ? '沟通交付排期' : '确认协作模式'}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSendProjectInquiry} className="space-y-2.5">
              <textarea
                rows={3}
                value={consultDraft}
                onChange={(e) => setConsultDraft(e.target.value)}
                placeholder={`向 ${activeConsultProject.publisher} 发送咨询留言...`}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                {activeConsultProject.linkedWorkspaceId &&
                (activeConsultProject.direction === 'published_by_me' ||
                  activeConsultProject.status === 'claimed') ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConsultProjectId(null);
                      onJumpToKanban(activeConsultProject.linkedWorkspaceId);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {activeConsultProject.status === 'claimed'
                        ? '已立项实施 · 查看项目'
                        : '进入招募项目群'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConsultProjectId(null);
                      onJumpToMarketSection?.('recruit');
                    }}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    前往「市场 · 机会」向 AI 助理申请 →
                  </button>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConsultProjectId(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    关闭
                  </button>
                  <button
                    type="submit"
                    disabled={!consultDraft.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送咨询</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </ModalShell>

      {/* Publish Post / Project Recruitment Modal */}
      <ModalShell
        open={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
        title="发布广场内容"
        subtitle={
          unifiedPublicMode ? (
            <span>面向全平台开放的交流合作广场，支持产品展示、FDE 服务与项目招募，无竞价公平分发</span>
          ) : (
            <>
              目标社区：
              <strong style={{ color: activeCommunity.accentColor }}>
                {activeCommunity.name}
              </strong>
              （{activeCommunity.typeLabel}）
            </>
          )
        }
        maxWidthClass="max-w-xl"
        onSubmit={handleComposerSubmit}
        footer={
          <>
            <span className="text-[11px] text-slate-500">
              {composerMode === 'product'
                ? '发布后将在「交流动态」与「市场 · 机会 → 产品」同步曝光，招募共创/分销/体验伙伴'
                : composerMode === 'project'
                  ? '发布后将在「交流动态」与「市场 · 机会 → 项目」同步曝光，并自动建立招募中项目群'
                  : composerMode === 'event'
                    ? '发布后将在「活动」分类与「市场 · 机会 → 活动」曝光并开放成员在线报名'
                    : '发布后支持广场用户赞同、收藏与评论互动'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!postBody.trim() && !postTitle.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>发布{POST_TYPE_META[composerMode].label}</span>
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'discussion', label: '讨论' },
                      { id: 'project', label: '项目招募' },
                      { id: 'product', label: '产品推广' },
                      { id: 'event', label: '活动' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setComposerMode(tab.id)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        composerMode === tab.id
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                {onJumpToMarketSection && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsComposerOpen(false);
                      onJumpToMarketSection('agents');
                    }}
                    className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    上架 Agents / 个人服务 → 市场 · 服务
                  </button>
                )}
              </div>

              <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {composerMode === 'product'
                      ? '产品名称'
                      : composerMode === 'event'
                        ? '活动标题'
                        : '标题'}
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder={
                      composerMode === 'product'
                        ? '如：FlowCanvas AI 2.0'
                        : composerMode === 'project'
                          ? '项目标题：如「寻全栈与设计创客 72h 共创开源 Agent 评测工具」'
                          : composerMode === 'event'
                            ? '活动标题：如「杭州 OPC 主理人商业交付实战工作坊」'
                            : '在广场发起讨论、实战复盘或行业观察'
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

              {composerMode === 'product' && (
                <div className="space-y-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80 p-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      一句话产品亮点
                    </label>
                    <input
                      type="text"
                      value={productTagline}
                      onChange={(e) => setProductTagline(e.target.value)}
                      placeholder="清晰说明产品解决的核心痛点..."
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        产品分类
                      </label>
                      <select
                        value={productCategory}
                        onChange={(e) =>
                          setProductCategory(e.target.value as CommunityProductCategory)
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="agent_platform">Agent 平台</option>
                        <option value="dev_tool">开发工具</option>
                        <option value="productivity">效率应用</option>
                        <option value="vertical_ai">垂直行业</option>
                        <option value="open_source">开源框架</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        定价模式
                      </label>
                      <select
                        value={productPricing}
                        onChange={(e) =>
                          setProductPricing(
                            e.target.value as '开源免费' | 'Freemium' | '商业订阅',
                          )
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="开源免费">开源免费</option>
                        <option value="Freemium">Freemium</option>
                        <option value="商业订阅">商业订阅</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        产品链接（选填）
                      </label>
                      <input
                        type="url"
                        value={productUrl}
                        onChange={(e) => setProductUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {unifiedPublicMode && privateZones.some((z) => z.createdByMe || z.isCurrentUserPrincipal) && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    关联我的私域 AI 社区（帖子内附带入群引流入口）
                  </label>
                  <select
                    value={productLinkedZoneId}
                    onChange={(e) => setProductLinkedZoneId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="">不关联私域社区</option>
                    {privateZones
                      .filter((z) => z.createdByMe || z.isCurrentUserPrincipal)
                      .map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}（{z.memberCount} 人）
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {composerMode === 'event' && (
                <div className="space-y-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80 p-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        活动形式
                      </label>
                      <select
                        value={eventFormat}
                        onChange={(e) => {
                          const nextFmt = e.target.value as CommunityEventFormat;
                          setEventFormat(nextFmt);
                          if (nextFmt === 'online_live' && eventLocation.includes('良渚')) {
                            setEventLocation('社区直播间（报名后自动推送入口）');
                          }
                        }}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="offline_meetup">线下交流</option>
                        <option value="online_live">线上直播分享</option>
                        <option value="workshop_training">实战培训</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        收费模式
                      </label>
                      <div className="grid grid-cols-2 gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => setEventIsFree(true)}
                          className={`py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                            eventIsFree
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          免费
                        </button>
                        <button
                          type="button"
                          onClick={() => setEventIsFree(false)}
                          className={`py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                            !eventIsFree
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          收费
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {eventIsFree ? '人数上限（人）' : '门票价格（¥）'}
                      </label>
                      {eventIsFree ? (
                        <input
                          type="number"
                          min={5}
                          max={2000}
                          value={eventCapacity}
                          onChange={(e) => setEventCapacity(Math.max(5, Number(e.target.value) || 30))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                        />
                      ) : (
                        <input
                          type="number"
                          min={1}
                          step={10}
                          value={eventPriceCny}
                          onChange={(e) => setEventPriceCny(Math.max(1, Number(e.target.value) || 99))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        活动时间
                      </label>
                      <input
                        type="text"
                        value={eventStartTime}
                        onChange={(e) => setEventStartTime(e.target.value)}
                        placeholder="例：12月14日 (周日) 14:00 - 17:30"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className={eventIsFree ? 'sm:col-span-2' : ''}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {eventFormat === 'online_live' ? '直播入口 / 会议平台' : '活动地点'}
                      </label>
                      <input
                        type="text"
                        value={eventLocation}
                        onChange={(e) => setEventLocation(e.target.value)}
                        placeholder={
                          eventFormat === 'online_live'
                            ? '例：社区直播间 / 腾讯会议'
                            : '例：杭州 · 良渚大屋顶 2F 路演厅'
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    {!eventIsFree && (
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          人数上限（人）
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={2000}
                          value={eventCapacity}
                          onChange={(e) => setEventCapacity(Math.max(5, Number(e.target.value) || 30))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {composerMode === 'project'
                    ? '项目说明与共创目标'
                    : composerMode === 'event'
                      ? '活动介绍与面向人群'
                      : '内容详情'}
                </label>
                <textarea
                  rows={composerMode === 'event' ? 3 : 4}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder={
                    composerMode === 'project'
                      ? '补充项目背景、交付范围与协作分工（发布后自动进入「市场 · 机会 → 项目」并建立招募项目群）...'
                      : composerMode === 'event'
                        ? '介绍活动亮点、分享内容与适合人群（发布后自动同步至「活动」与「市场 · 机会 → 活动」，开放成员报名）...'
                        : composerMode === 'announcement'
                          ? '撰写广场动态或活动通知...'
                          : '写下你的技术实践、商业洞察、想法或踩坑复盘...'
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                />
              </div>

              {composerMode === 'event' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    活动议程（选填，每行一条）
                  </label>
                  <textarea
                    rows={2}
                    value={eventAgendaText}
                    onChange={(e) => setEventAgendaText(e.target.value)}
                    placeholder={'14:00 - 15:00｜主题分享与实战案例拆解\n15:00 - 17:00｜现场演练与主理人答疑'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                  />
                </div>
              )}

              {composerMode === 'project' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-0.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      项目预算参考（USD）
                    </label>
                    <input
                      type="number"
                      min={500}
                      step={100}
                      value={projBudget}
                      onChange={(e) => setProjBudget(Number(e.target.value) || 1000)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      期望周期（天）
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={projDays}
                      onChange={(e) => setProjDays(Number(e.target.value) || 7)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      需求角色（逗号分隔）
                    </label>
                    <input
                      type="text"
                      value={projRoles}
                      onChange={(e) => setProjRoles(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}

              {composerMode !== 'project' &&
                composerMode !== 'event' &&
                canManagePrincipal && (
                <label className="flex items-center gap-2 pt-0.5 text-xs text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={composerPin}
                    onChange={(e) => setComposerPin(e.target.checked)}
                    className="rounded border-amber-300 text-amber-700 focus:ring-amber-600"
                  />
                  <Pin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span className="font-medium">
                    发布并置顶到社区顶部（社区主理：{activeCommunity.principalName}）
                  </span>
                </label>
              )}
            </div>
      </ModalShell>

      <ProjectShowcaseModal
        target={showcaseTarget}
        zones={zones}
        siteConfig={
          showcaseTarget
            ? entitySites?.[buildEntitySiteKey('project', showcaseTarget.id)]
            : undefined
        }
        onSaveSiteConfig={onSaveEntitySite}
        storefront={{
          catalog: {
            products: communityProducts,
            projects: zoneProjects,
            events: communityEvents,
            offers: marketOffers,
            agents: allAgents,
            humanExperts,
            zones,
          },
          handlers: {
            onClaimOffer,
            onToggleRegisterEvent: (eventId) => onToggleRegisterEvent?.(eventId),
            onToggleUpvoteProduct,
            onOpenHumanDm: (exp) => onOpenHumanDm?.(exp.id),
            onStartNegotiation: (ag) => onStartNegotiation(ag.id),
            onInspectProduct: (prod) => {
              setShowcaseTarget(null);
              setActiveProductId(prod.id);
            },
            onJumpToMarket: (sec) => {
              setShowcaseTarget(null);
              if (sec) onJumpToMarketSection?.(sec);
            },
          },
          onToggleMount: onToggleEntitySiteMount,
        }}
        onClose={() => setShowcaseTarget(null)}
        onOpenProjectChat={onOpenProjectChat}
        onJumpToMarketSection={(sec) => {
          setShowcaseTarget(null);
          onJumpToMarketSection?.(sec);
        }}
        onJumpToKanban={(wsId) => {
          setShowcaseTarget(null);
          onJumpToKanban(wsId);
        }}
        onInspectCommunity={(zoneId) => {
          const z = zones.find((item) => item.id === zoneId);
          setShowcaseTarget(null);
          if (z && onInspectCreatorGroup) {
            onInspectCreatorGroup({
              creatorName: z.principalName,
              creatorRole: `${z.name} · 主理人`,
              zoneId: z.id,
            });
          }
        }}
      />

      <ProductAssetModal
        product={activeProduct}
        zones={zones}
        offers={marketOffers}
        workspaces={workspaces}
        zoneProjects={zoneProjects}
        onClose={() => setActiveProductId(null)}
        onToggleUpvote={onToggleUpvoteProduct}
        onClaimOffer={onClaimOffer}
        onInspectCommunity={(zoneId) => {
          const z = zones.find((item) => item.id === zoneId);
          setActiveProductId(null);
          if (z && onInspectCreatorGroup) {
            onInspectCreatorGroup({
              creatorName: z.principalName,
              creatorRole: `${z.name} · 主理人`,
              zoneId: z.id,
            });
          }
        }}
        onInspectCreator={(prod) => {
          setActiveProductId(null);
          onInspectCreatorGroup?.({
            creatorName: prod.creatorName,
            creatorRole: `${prod.creatorHandle} · 产品维护者`,
            zoneId: prod.sourceZoneId,
          });
        }}
        onDeriveProject={onDeriveProjectFromProduct}
        onOpenProjectChat={onOpenProjectChat}
        onJumpToKanban={onJumpToKanban}
        onJumpToMarketSection={(sec) => {
          setActiveProductId(null);
          onJumpToMarketSection?.(sec);
        }}
      />

      <AgentSitePreviewModal
        agent={previewAgentSite}
        siteConfig={
          previewAgentSite
            ? entitySites?.[buildEntitySiteKey('agent', previewAgentSite.id)]
            : undefined
        }
        onSaveSiteConfig={onSaveEntitySite}
        onClose={() => setPreviewAgentSite(null)}
        onStartNegotiation={onStartNegotiation}
      />

      {!onOpenMcpGuide && (
        <PlatformMcpGuideModal
          open={localMcpGuideOpen}
          onClose={() => setLocalMcpGuideOpen(false)}
          onTryAgentPublish={() => {
            if (feedScope !== 'all' && feedScope !== 'mine') {
              setFeedScope('all');
            }
            setLocalAgentPublishSignal((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
