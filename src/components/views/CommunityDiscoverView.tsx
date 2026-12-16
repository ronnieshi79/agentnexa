import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Heart,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Package,
  Pin,
  Plus,
  Reply,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CommunityEventInlineCard } from '../community/CommunityEventsPanel';
import { CommunityFeedTabBar } from '../community/CommunityFeedTabBar';
import { CommunityInlineComposer } from '../community/CommunityInlineComposer';
import type { CreatorPreviewTarget } from '../community/CreatorGroupPreviewModal';
import {
  MyCommentsPanel,
  collectMyCommentInteractions,
  isCommunityCurrentUser,
  type MyCommentsFilter,
} from '../community/MyCommentsPanel';
import { PostAdminMenu } from '../community/PostAdminMenu';
import {
  AgentIdentityName,
  AgentMark,
  EntityAvatar,
  displayEntityName,
  evaluateAgentTierRating,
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
  CommunityPostType,
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  ServiceMode,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';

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
  }) => void;
  onTogglePinPost: (postId: string, principalName?: string) => void;
  onToggleLikePost: (postId: string) => void;
  onToggleBookmarkPost?: (postId: string) => void;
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
  onPublishEvent?: (input: PublishCommunityEventInput) => string;
  onToggleRegisterEvent?: (eventId: string, note?: string) => void;
  onToggleFeatureProject?: (projectId: string) => void;
  onToggleFeatureEvent?: (eventId: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onJumpToZoneMarket: (zoneId: string) => void;
  onJumpToMarketProducts?: () => void;
  onJumpToMarketProjects?: () => void;
  onJumpToMarketEvents?: () => void;
  onJumpToKanban: (projectId?: string) => void;
  onOpenHumanDm?: (expertId: string) => void;
  communityProducts?: CommunityProduct[];
  onPublishProduct?: (input: PublishCommunityProductInput) => string;
  onToggleUpvoteProduct?: (productId: string) => void;
  onInspectCreatorGroup?: (target: CreatorPreviewTarget) => void;
  unifiedPublicMode?: boolean;
  embeddedMode?: boolean;
  controlledFeedScope?: SocialFeedScope;
  onChangeFeedScope?: (scope: SocialFeedScope) => void;
}

const POST_TYPE_META: Record<
  CommunityPostType,
  { label: string; cls: string; badgeCls: string; icon: typeof MessageCircle }
> = {
  discussion: {
    label: '讨论',
    cls: 'text-sky-700',
    badgeCls: 'bg-sky-50 text-sky-700 border-sky-200/80',
    icon: MessageCircle,
  },
  product: {
    label: '产品推广',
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

const CREATOR_TAG_FILTERS = ['全部', 'AIBuilder', 'FDE 专家', 'OPC 主理人', 'AI 媒体', '社群主理人'];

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
  onJumpToMarketProducts,
  onJumpToMarketProjects,
  onJumpToMarketEvents,
  onJumpToKanban,
  onOpenHumanDm,
  communityProducts = [],
  onPublishProduct,
  onToggleUpvoteProduct,
  onInspectCreatorGroup,
  unifiedPublicMode = true,
  embeddedMode = false,
  controlledFeedScope,
  onChangeFeedScope,
}: CommunityDiscoverViewProps) {
  const [internalFeedScope, setInternalFeedScope] = useState<SocialFeedScope>(
    controlledFeedScope || 'all',
  );
  const feedScope = controlledFeedScope ?? internalFeedScope;
  const setFeedScope = (next: SocialFeedScope) => {
    setInternalFeedScope(next);
    onChangeFeedScope?.(next);
  };
  const [topicFilter, setTopicFilter] = useState<'all' | CommunityPostType>('all');
  const [creatorTagFilter, setCreatorTagFilter] = useState<string>('全部');
  const [favoritesSubFilter, setFavoritesSubFilter] = useState<'all' | 'bookmarks' | 'likes'>('all');
  const [commentsSubFilter, setCommentsSubFilter] = useState<MyCommentsFilter>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [rankingTab, setRankingTab] = useState<'posts' | 'users'>('posts');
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
  // Expert Agent publish field
  const [selectedPublishAgentId, setSelectedPublishAgentId] = useState<string>(
    privateAgents[0]?.id || '',
  );

  const openComposer = (mode: CommunityPostType = 'discussion', draftText?: string) => {
    setComposerMode(mode);
    setComposerPin(mode === 'announcement');
    if (draftText) {
      setPostBody(draftText);
    }
    if (mode === 'agn_recommend' && !selectedPublishAgentId && privateAgents[0]?.id) {
      setSelectedPublishAgentId(privateAgents[0].id);
    }
    setIsComposerOpen(true);
  };

  const handleQuickPublishPost = (input: {
    title: string;
    content: string;
    tags?: string[];
    pinned?: boolean;
  }) => {
    onCreatePost({
      zoneId: activeCommunity.id,
      type: 'discussion',
      title: input.title,
      content: input.content,
      tags: input.tags,
      pinned: canManagePrincipal && Boolean(input.pinned),
      pinnedBy: canManagePrincipal && input.pinned ? activeCommunity.principalName : undefined,
    });
    if (feedScope !== 'all' && feedScope !== 'mine') {
      setFeedScope('all');
    }
    if (topicFilter !== 'all' && topicFilter !== 'discussion') {
      setTopicFilter('all');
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

  const activeCommunity = activeZone;

  useEffect(() => {
    if (!embeddedMode) {
      setInternalFeedScope('all');
    }
    setTopicFilter('all');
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
        ? communityPosts
        : communityPosts.filter((p) => p.zoneId === activeCommunity.id),
    [activeCommunity.id, communityPosts, unifiedPublicMode],
  );

  const followingCountInScope = useMemo(
    () =>
      zonePosts.filter((p) => {
        const primaryKey = getPostAuthorFollowKey(p);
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
        return followedSet.has(primaryKey) || ownerFollowed;
      }
      if (feedScope === 'mine') {
        return p.authorEntityType !== 'agent' && isCommunityCurrentUser(p.authorName);
      }
      if (feedScope === 'favorites') {
        if (favoritesSubFilter === 'bookmarks') return Boolean(p.bookmarkedByMe);
        if (favoritesSubFilter === 'likes') return Boolean(p.likedByMe);
        return Boolean(p.bookmarkedByMe || p.likedByMe);
      }
      return true;
    });
  }, [favoritesSubFilter, feedScope, followedSet, zonePosts]);

  const communityFeedPosts = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    const filtered = scopeBasePosts.filter((p) => {
      if (topicFilter !== 'all' && p.type !== topicFilter) return false;
      if (creatorTagFilter !== '全部') {
        const postTags = [...(p.creatorTags || []), p.authorRole || '', ...p.tags];
        const matched = postTags.some((t) =>
          t.toLowerCase().includes(creatorTagFilter.replace(' 专家', '').replace(' 主理人', '').toLowerCase()),
        );
        if (!matched) return false;
      }
      if (!q) return true;
      const haystack = [
        p.title,
        p.content,
        p.authorName,
        p.authorOwnerName || '',
        p.regionTag || '',
        ...(p.creatorTags || []),
        ...p.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    return [...filtered].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [creatorTagFilter, scopeBasePosts, searchKeyword, topicFilter]);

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

  const zoneMarketServiceCount = useMemo(() => {
    if (unifiedPublicMode) {
      return (
        communityProducts.length +
        allAgents.filter((a) => a.isListedInMarket).length +
        humanExperts.length
      );
    }
    const agentCnt = allAgents.filter(
      (a) => a.isListedInMarket && a.listedZoneIds.includes(activeCommunity.id),
    ).length;
    const projCnt = zoneProjects.filter(
      (p) => p.zoneId === activeCommunity.id && Boolean(p.featuredInMarket),
    ).length;
    const eventCnt = communityEvents.filter(
      (ev) => ev.zoneId === activeCommunity.id && Boolean(ev.featuredInMarket),
    ).length;
    return agentCnt + projCnt + eventCnt;
  }, [
    activeCommunity.id,
    allAgents,
    communityEvents,
    communityProducts.length,
    humanExperts.length,
    unifiedPublicMode,
    zoneProjects,
  ]);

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
        entry.activityScore += 32 + p.likes * 2 + p.comments.length * 4 + (p.pinned ? 15 : 0);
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
    } else if (composerMode === 'service_promo') {
      if (!postBody.trim() && !postTitle.trim()) return;
      onCreatePost({
        zoneId: productLinkedZoneId || 'zone_public',
        type: 'service_promo',
        title: postTitle.trim() || postBody.trim().slice(0, 32),
        content: postBody.trim() || postTitle.trim(),
        tags: ['FDE/AIBuilder 服务', '项目承接'],
        creatorTags: ['AIBuilder', '社群主理人'],
        linkedExpertId: 'human_me',
      });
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
      onCreatePost({
        zoneId: unifiedPublicMode ? productLinkedZoneId || 'zone_public' : activeCommunity.id,
        type: composerMode,
        title: postTitle.trim() || postBody.trim().slice(0, 32),
        content: postBody.trim() || postTitle.trim(),
        pinned: canManagePrincipal && composerPin,
        pinnedBy: canManagePrincipal && composerPin ? activeCommunity.principalName : undefined,
        linkedAgentId:
          composerMode === 'agn_recommend' && selectedPublishAgentId
            ? selectedPublishAgentId
            : undefined,
      });
    }

    setPostTitle('');
    setPostBody('');
    setEventAgendaText('');
    setComposerPin(false);
    setFeedScope('all');
    setTopicFilter('all');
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
    setTopicFilter('all');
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

  const socialChannels: {
    id: SocialFeedScope;
    label: string;
    icon: typeof Flame;
    count: number;
  }[] = [
    { id: 'all', label: '全部动态', icon: Flame, count: zonePosts.length },
    { id: 'following', label: '我的关注', icon: UserCheck, count: followingCountInScope },
    { id: 'mine', label: '我的发布', icon: FileText, count: myPublishedCount },
    { id: 'favorites', label: '收藏点赞', icon: Bookmark, count: favoritesPostsCount },
    { id: 'comments', label: '我的评论', icon: MessageSquare, count: myCommentInteractions.length },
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
        <WorkspacePrimaryRail ariaLabel="交流社区导航">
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
                  count={item.count}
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
                    <span className="text-[10px] font-mono tabular-nums opacity-75">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* CENTER FEED + RIGHT COMMUNITY OVERVIEW/RANKING RAIL (Flush Top-Aligned) */}
          <div className="flex flex-col @[740px]:flex-row gap-4 @[880px]:gap-5 items-start">
            {/* MAIN COMMUNITY FEED STREAM */}
            <div className="flex-1 min-w-0 w-full space-y-3.5">
              {/* Top Inline Weibo-Style Composer */}
              {showInlineComposer && (
                <CommunityInlineComposer
                  communityName={unifiedPublicMode ? '公共 AI 社区' : activeCommunity.name}
                  canManagePrincipal={canManagePrincipal}
                  onPublishQuickPost={handleQuickPublishPost}
                  onOpenStructuredComposer={openComposer}
                />
              )}

              {/* Pure-White Floating Feed Surface Card */}
              <div className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
                {/* Horizontal Category Tabs + Right-Aligned Compact Search */}
                {hasAccess && (
                  <>
                    <CommunityFeedTabBar
                      ariaLabel={
                        feedScope === 'favorites'
                          ? '收藏点赞筛选'
                          : feedScope === 'comments'
                            ? '评论互动筛选'
                            : '内容分类筛选'
                      }
                      tabs={
                        feedScope === 'favorites'
                          ? [
                              { id: 'all', label: '全部', count: favoritesPostsCount },
                              { id: 'bookmarks', label: '我的收藏', count: bookmarkedPostsCount },
                              { id: 'likes', label: '我的点赞', count: likedPostsCount },
                            ]
                          : feedScope === 'comments'
                            ? [
                                { id: 'all', label: '全部互动', count: myCommentInteractions.length },
                                { id: 'replies_to_me', label: '收到回复', count: repliesToMeCount },
                                { id: 'sent_by_me', label: '我发出的', count: sentCommentsCount },
                              ]
                            : [
                                { id: 'all', label: '全部' },
                                { id: 'product', label: '产品' },
                                { id: 'service_promo', label: 'FDE/服务' },
                                { id: 'agn_recommend', label: 'Agents' },
                                { id: 'project', label: '项目' },
                                { id: 'event', label: '活动' },
                                { id: 'discussion', label: '讨论' },
                              ]
                      }
                      activeTabId={
                        feedScope === 'favorites'
                          ? favoritesSubFilter
                          : feedScope === 'comments'
                            ? commentsSubFilter
                            : topicFilter
                      }
                      onSelectTab={(id) => {
                        if (feedScope === 'favorites') {
                          setFavoritesSubFilter(id as 'all' | 'bookmarks' | 'likes');
                        } else if (feedScope === 'comments') {
                          setCommentsSubFilter(id as MyCommentsFilter);
                        } else {
                          setTopicFilter(id as 'all' | CommunityPostType);
                        }
                      }}
                      searchValue={searchKeyword}
                      onSearchChange={setSearchKeyword}
                      searchPlaceholder={
                        feedScope === 'comments' ? '搜索评论或原帖...' : '搜索动态、产品、创作者...'
                      }
                    />
                    {unifiedPublicMode && feedScope !== 'comments' && (
                      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/40 px-5 py-2 text-[11px]">
                        <span className="shrink-0 text-slate-400">创作者身份：</span>
                        {CREATOR_TAG_FILTERS.map((tag) => {
                          const active = creatorTagFilter === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setCreatorTagFilter(tag)}
                              className={`shrink-0 rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'bg-slate-900 text-white'
                                  : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    )}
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
                              ? '你还没有关注任何社区成员或 Agent'
                              : `「${activeCommunity.name}」当前暂无你关注的成员动态`}
                          </p>
                          <p className="text-xs text-slate-500 max-w-md mx-auto">
                            关注感兴趣的社区成员或高频协作的 Agents 后，他们发布的讨论、活动与项目都会汇聚在这里。
                          </p>
                        </div>
                      </div>
                    ) : feedScope === 'mine' ? (
                      <div className="py-12 px-6 text-center space-y-3.5">
                        <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 inline-flex items-center justify-center mx-auto">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">你在本社区暂未发布动态</p>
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
                        description="暂无符合条件的社区动态，欢迎发起讨论、项目或活动。"
                        action={
                          <button
                            type="button"
                            onClick={() =>
                              openComposer(topicFilter === 'all' ? 'discussion' : topicFilter)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>立即发帖</span>
                          </button>
                        }
                      />
                    )
                  ) : (
                    communityFeedPosts.map((post) => {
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
                      const projInquiries = linkedProj
                        ? projectInquiryLog[linkedProj.id] || []
                        : [];
                      const authorFollowKey = getPostAuthorFollowKey(post);
                      const isSelfAuthor =
                        post.authorEntityType !== 'agent' && isCurrentUserName(post.authorName);
                      const isAuthorFollowed = followedSet.has(authorFollowKey);
                      const isHighlighted = highlightedPostId === post.id;

                        return (
                          <article
                            key={post.id}
                            id={`community-post-${post.id}`}
                            className={`px-5 py-5 space-y-3 transition-colors ${
                              isHighlighted
                                ? 'bg-blue-50/40'
                                : post.pinned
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
                                        {post.pinned && (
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

                            {/* Embedded Project Recruitment Card — Unified "咨询" Action */}
                            {linkedProj && (
                              <div className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3.5 space-y-2.5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                      <Briefcase className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                      <span className="font-semibold text-blue-700">
                                        {linkedProj.direction === 'published_by_me'
                                          ? '我发起的项目'
                                          : linkedProj.status === 'claimed'
                                            ? '已立项协同'
                                            : '招募中'}
                                      </span>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums text-slate-500 inline-flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        {linkedProj.durationDays} 天交付
                                      </span>
                                      {projInquiries.length > 0 && (
                                        <>
                                          <span className="text-slate-300" aria-hidden="true">·</span>
                                          <span className="text-emerald-700 font-medium">
                                            已发送 {projInquiries.length} 条咨询
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 mt-1">
                                      {linkedProj.title}
                                    </div>
                                  </div>

                                  <div className="text-left sm:text-right shrink-0">
                                    <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                                      ${linkedProj.budgetUsd.toLocaleString('en-US')} / 预算参考
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {linkedProj.serviceModePref === 'any'
                                        ? '纯 Agent / 人+Agent 皆可'
                                        : SERVICE_MODE_LABELS[linkedProj.serviceModePref]}
                                    </div>
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                  <div className="text-slate-600 truncate">
                                    <span className="text-slate-400 mr-1.5">需求角色</span>
                                    <span className="font-medium text-slate-800">
                                      {linkedProj.requiredRoles.join(' · ')}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {linkedProj.featuredInMarket && onJumpToMarketProjects && (
                                      <button
                                        type="button"
                                        onClick={onJumpToMarketProjects}
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-xs font-semibold text-indigo-700 cursor-pointer whitespace-nowrap"
                                      >
                                        <span>市场详情</span>
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {(linkedProj.direction === 'published_by_me' ||
                                      linkedProj.status === 'claimed') && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onJumpToKanban(linkedProj.linkedWorkspaceId)
                                        }
                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>进看板</span>
                                      </button>
                                    )}
                                    {linkedProj.direction !== 'published_by_me' && (
                                      <button
                                        type="button"
                                        onClick={() => openProjectConsult(linkedProj.id)}
                                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5" />
                                        <span>咨询</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Embedded AGN Recommendation Card — Unified "咨询" Action */}
                            {linkedAgent &&
                              (() => {
                                const rating = evaluateAgentTierRating({
                                  runtimeAgent: linkedAgent.runtimeAgent,
                                  defaultModel: linkedAgent.defaultModel,
                                  capabilityTier: linkedAgent.performance.capabilityTier,
                                  ownership: linkedAgent.ownership,
                                  projectPriceUsd: linkedAgent.projectPriceUsd,
                                });
                                return (
                                  <div className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <EntityAvatar
                                        kind="agent"
                                        code={linkedAgent.avatarCode}
                                        accent={linkedAgent.avatarAccent}
                                        size="md"
                                      />
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <AgentIdentityName
                                            name={linkedAgent.handle}
                                            runtime={linkedAgent.runtimeAgent}
                                            model={linkedAgent.defaultModel}
                                            showModel
                                            className="text-xs font-bold text-slate-900"
                                          />
                                          <span className="px-1.5 py-[1px] rounded text-[10px] font-mono font-bold bg-slate-900 text-white shrink-0">
                                            {rating.code}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                          {linkedAgent.ownerHumanName
                                            ? `归属 ${linkedAgent.ownerHumanName} · `
                                            : ''}
                                          {rating.description} · 信誉{' '}
                                          <span className="font-mono tabular-nums">
                                            {linkedAgent.performance.reputationScore}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onStartNegotiation(linkedAgent.id)}
                                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      <span>咨询</span>
                                    </button>
                                  </div>
                                );
                              })()}

                            {/* Embedded AI Product Promotion Card */}
                            {linkedProduct && (
                              <div className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <Package className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="font-bold text-slate-900">
                                      {linkedProduct.name}
                                    </span>
                                    <span className="text-slate-400">·</span>
                                    <span className="text-slate-500">
                                      {linkedProduct.pricingModel}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-600">{linkedProduct.tagline}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {onToggleUpvoteProduct && (
                                    <button
                                      type="button"
                                      onClick={() => onToggleUpvoteProduct(linkedProduct.id)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                                        linkedProduct.upvotedByMe
                                          ? 'border-slate-900 bg-slate-900 text-white'
                                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                      }`}
                                    >
                                      <span>▲</span>
                                      <span className="font-mono tabular-nums">
                                        {linkedProduct.upvotes}
                                      </span>
                                    </button>
                                  )}
                                  {onJumpToMarketProducts && (
                                    <button
                                      type="button"
                                      onClick={onJumpToMarketProducts}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                                    >
                                      <span>产品详情</span>
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Embedded FDE / AIBuilder Service Promo Card */}
                            {linkedExpert && (
                              <div className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <Briefcase className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span className="font-bold text-slate-900">
                                      {linkedExpert.name} · {linkedExpert.principalType.toUpperCase()}
                                    </span>
                                    <span className="text-slate-400">·</span>
                                    <span className="font-mono tabular-nums text-slate-500">
                                      信誉 {linkedExpert.reputationScore} · 交付 {linkedExpert.completedProjects} 单
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-600">
                                    {linkedExpert.outsourcingDomain || linkedExpert.title}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {onInspectCreatorGroup && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onInspectCreatorGroup({
                                          creatorName: linkedExpert.name,
                                          creatorRole: linkedExpert.title,
                                          creatorTags: linkedExpert.creatorTags,
                                          expertId: linkedExpert.id,
                                          zoneId: postOriginZone?.id,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                                    >
                                      <Users className="w-3.5 h-3.5" />
                                      <span>私域社群</span>
                                    </button>
                                  )}
                                  {onOpenHumanDm && !linkedExpert.isCurrentUser && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenHumanDm(linkedExpert.id)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      <span>咨询服务</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Embedded Themed Event Card when post links a community event */}
                            {linkedEv && (
                              <CommunityEventInlineCard
                                event={linkedEv}
                                onToggleRegisterEvent={(eventId) =>
                                  onToggleRegisterEvent?.(eventId)
                                }
                                onJumpToMarketEvents={onJumpToMarketEvents}
                              />
                            )}

                            {/* Feed Action Footer: Like, Comments & Bookmark */}
                            <div className="pt-2.5 border-t border-slate-100 flex items-center gap-5 text-xs">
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
                                            {cmt.content}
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

            {/* COLUMN 3 (RIGHT): Unified Public AI Community Overview & Creator Private AI 社群 Funnel */}
            <aside className="w-full @[740px]:w-[256px] @[880px]:w-[276px] shrink-0 space-y-3.5 @[740px]:sticky @[740px]:top-4">
              <section className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg text-xs font-semibold text-white inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: unifiedPublicMode ? '#0f172a' : activeCommunity.accentColor }}
                    >
                      {unifiedPublicMode ? 'AI' : activeCommunity.shortCode}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-slate-950 truncate">
                        {unifiedPublicMode ? 'AgentNexus 公共社区' : activeCommunity.name}
                      </h2>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5">
                        <span>{unifiedPublicMode ? '开放公域广场' : activeCommunity.typeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {unifiedPublicMode ? '3,860+' : activeCommunity.memberCount}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {unifiedPublicMode
                    ? '开放的 AI 原生公域广场：自由发布产品推广、Agents、FDE/AIBuilder 服务与项目招募；点击创作者可直达其私域 AI 社群深度协作。'
                    : activeCommunity.tagline}
                </p>

                <div className="grid grid-cols-3 divide-x divide-slate-100 pt-3 border-t border-slate-100 text-center">
                  <div className="px-1">
                    <div className="text-[14px] font-semibold font-mono tabular-nums text-slate-900">
                      {zonePosts.length}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">动态</div>
                  </div>
                  <div className="px-1">
                    <div className="text-[14px] font-semibold font-mono tabular-nums text-slate-900">
                      {communityProducts.length}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">产品</div>
                  </div>
                  <div className="px-1">
                    <div className="text-[14px] font-semibold font-mono tabular-nums text-slate-900">
                      {zoneMarketServiceCount}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">服务</div>
                  </div>
                </div>

                {unifiedPublicMode && onInspectCreatorGroup && privateZones.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500">
                      主理人私域 AI 社群推荐
                    </div>
                    <div className="space-y-1.5">
                      {privateZones.slice(0, 4).map((pz) => (
                        <button
                          key={pz.id}
                          type="button"
                          onClick={() =>
                            onInspectCreatorGroup({
                              creatorName: pz.principalName,
                              zoneId: pz.id,
                            })
                          }
                          className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-6 h-6 rounded-md text-[10px] font-bold text-white inline-flex items-center justify-center shrink-0"
                              style={{ backgroundColor: pz.accentColor }}
                            >
                              {pz.shortCode}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-800 truncate">
                                {pz.name}
                              </div>
                              <div className="text-[10.5px] text-slate-400 truncate">
                                主理：{pz.principalName} · {pz.memberCount}人
                              </div>
                            </div>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Invariant Activity Leaderboard: Trending Posts & Active Members */}
              <section className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-slate-900 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-slate-400" />
                    <span>活跃排行</span>
                  </h3>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setRankingTab('posts')}
                      className={`px-2 py-0.5 rounded-md font-medium cursor-pointer transition-colors ${
                        rankingTab === 'posts'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      热帖
                    </button>
                    <button
                      type="button"
                      onClick={() => setRankingTab('users')}
                      className={`px-2 py-0.5 rounded-md font-medium cursor-pointer transition-colors ${
                        rankingTab === 'users'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      成员
                    </button>
                  </div>
                </div>

                {rankingTab === 'users' ? (
                  activeUserRankings.length === 0 ? (
                    <p className="text-xs text-slate-400">暂无活跃记录。</p>
                  ) : (
                    <div className="space-y-3">
                      {activeUserRankings.map((member, index) => {
                        const rank = index + 1;
                        const isFollowed = followedSet.has(member.key);
                        const rankCls =
                          rank === 1
                            ? 'text-amber-600 font-semibold'
                            : rank <= 3
                              ? 'text-slate-700 font-semibold'
                              : 'text-slate-400 font-normal';
                        return (
                          <div
                            key={member.key}
                            className="flex items-center justify-between gap-2 text-xs"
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
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="font-medium text-slate-900 truncate text-[13px]">
                                    {member.name}
                                  </span>
                                  {member.isPrincipal && (
                                    <span className="text-slate-400 text-[10px] shrink-0">
                                      · 主理
                                    </span>
                                  )}
                                </div>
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
                                      ? 'bg-slate-100 text-slate-500 hover:bg-slate-200/70'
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
                  )
                ) : trendingPostsRanking.length === 0 ? (
                  <p className="text-xs text-slate-400">暂无热门动态。</p>
                ) : (
                  <div className="space-y-3">
                    {trendingPostsRanking.map((p, index) => {
                      const rank = index + 1;
                      const rankCls =
                        rank === 1
                          ? 'text-amber-600 font-semibold'
                          : rank <= 3
                            ? 'text-slate-700 font-semibold'
                            : 'text-slate-400 font-normal';
                      const typeInfo = POST_TYPE_META[p.type] || POST_TYPE_META.discussion;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleFocusPost(p.id, false)}
                          className="w-full text-left flex items-start gap-2 text-xs group cursor-pointer"
                        >
                          <span
                            className={`w-4 mt-0.5 text-center text-xs font-mono tabular-nums shrink-0 ${rankCls}`}
                          >
                            {rank}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-medium text-slate-800 group-hover:text-blue-600 leading-snug line-clamp-2 transition-colors">
                              {p.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                              <span className="font-sans">{typeInfo.label}</span>
                              <span>·</span>
                              <span>{p.likes} 赞</span>
                              <span>·</span>
                              <span>{p.comments.length} 评</span>
                            </div>
                          </div>
                        </button>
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
                {activeConsultProject.status === 'claimed' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConsultProjectId(null);
                      onJumpToKanban(activeConsultProject.linkedWorkspaceId);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>已建立项目看板 · 去查看</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClaimZoneProject(activeConsultProject.id);
                      setConsultProjectId(null);
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    确认合作并同步项目看板 →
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
        title="发布社区内容"
        subtitle={
          unifiedPublicMode ? (
            <span>面向全平台开放的公共 AI 社区，支持产品推广、FDE 服务与项目招募</span>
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
                ? '发布后同步上架「服务市场 → 产品推广」并在动态流曝光'
                : composerMode === 'service_promo'
                  ? '发布后附带你的 FDE/AIBuilder 服务名片与私域 AI 社群引流入口'
                  : composerMode === 'project'
                    ? '发布后进入公共社区动态流与「服务市场 → 项目招募」'
                    : composerMode === 'event'
                      ? '发布后开放成员报名并同步至「服务市场 → 活动」'
                      : composerMode === 'agn_recommend' && selectedPublishAgentId
                        ? '发布后关联 Agent 将同步上架至「服务市场 → Agents」'
                        : '发布后支持公共社区成员赞同、收藏与评论互动'}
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
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'discussion', label: '讨论' },
                    { id: 'product', label: '产品推广' },
                    { id: 'service_promo', label: 'FDE/服务' },
                    { id: 'agn_recommend', label: 'Agents' },
                    { id: 'project', label: '项目招募' },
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
                        : composerMode === 'service_promo'
                          ? '如：【FDE 服务】12月开放 2 个多 Agent 架构落地与交付档期'
                          : composerMode === 'project'
                            ? '项目标题：如「寻全栈与设计创客 72h 共创开源 Agent 评测工具」'
                            : composerMode === 'event'
                              ? '活动标题：如「杭州 OPC 主理人商业交付实战工作坊」'
                              : composerMode === 'agn_recommend'
                                ? 'Agent 标题：如「发布自建 Claude Code 全栈研发特工，支持按周租赁」'
                                : '在公共 AI 社区发起讨论、实战复盘或行业观察'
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
                    关联我的私域 AI 社群（帖子内附带入群引流入口）
                  </label>
                  <select
                    value={productLinkedZoneId}
                    onChange={(e) => setProductLinkedZoneId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="">不关联私域社群</option>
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

              {composerMode === 'agn_recommend' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    关联上架到「{activeCommunity.name} · 服务市场 → Agents」的 Agent
                  </label>
                  <select
                    value={selectedPublishAgentId}
                    onChange={(e) => setSelectedPublishAgentId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="">不关联具体节点（仅文字分享）</option>
                    {privateAgents.length > 0 && (
                      <optgroup label="我的自建 Agent（同步上架社区服务市场）">
                        {privateAgents.map((a) => (
                          <option key={a.id} value={a.id}>
                            {displayEntityName(a.handle)} · {a.runtimeAgent} ({a.defaultModel})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="社区已有认证 Agent">
                      {allAgents
                        .filter((a) => a.ownership === 'marketplace')
                        .slice(0, 12)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {displayEntityName(a.handle)} · {a.runtimeAgent}
                          </option>
                        ))}
                    </optgroup>
                  </select>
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
                      ? '补充项目背景、交付范围与协作分工（发布后自动进入「项目」并同步建立项目群聊）...'
                      : composerMode === 'event'
                        ? '介绍活动亮点、分享内容与适合人群（发布后自动同步至「活动」与「全部动态」，开放成员报名）...'
                        : composerMode === 'agn_recommend'
                          ? '介绍该 Agent 的擅长场景、实测案例与协作方式（关联后将自动同步至本社区「服务市场 → Agents」）...'
                          : composerMode === 'announcement'
                            ? '撰写社区公告、规则更新或活动通知...'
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
    </div>
  );
}
