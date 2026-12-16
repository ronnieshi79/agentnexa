import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  Cpu,
  FileText,
  Globe,
  KeyRound,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  MoreHorizontal,
  Pin,
  PinOff,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Rocket,
  Server,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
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
  PrincipalRoleType,
  SpaceJoinApplication,
  SpaceMemberRole,
  StorageVolume,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  AgentIdentityName,
  DOMAIN_CATEGORY_LABELS,
  EntityAvatar,
  PRINCIPAL_ROLE_META,
} from '../shared/EntityIdentity';
import { ModalShell } from '../shared/UiPrimitives';
import {
  CommunityDynamicTicker,
  type CommunityTickerItem,
} from './CommunityDynamicTicker';
import { CommunityEntitlementsTab } from './CommunityEntitlementsTab';
import { CommunityInfrastructureTab } from './CommunityInfrastructureTab';

const POST_DISTRIBUTION_META: {
  id: CommunityPostType;
  label: string;
  barCls: string;
}[] = [
  { id: 'project', label: '项目', barCls: 'bg-blue-600' },
  { id: 'event', label: '活动', barCls: 'bg-violet-500' },
  { id: 'agn_recommend', label: 'Agents', barCls: 'bg-indigo-500' },
  { id: 'announcement', label: '公告', barCls: 'bg-amber-500' },
  { id: 'discussion', label: '讨论', barCls: 'bg-slate-400' },
];

export type CommunityDetailTab =
  | 'overview'
  | 'members'
  | 'entitlements'
  | 'resources'
  | 'services'
  | 'content';

const ROLE_LABELS: Record<SpaceMemberRole, { label: string; desc: string; cls: string }> = {
  owner: {
    label: '主理层',
    desc: '组织治理、成员分级与资源权益配置',
    cls: 'text-blue-700 bg-blue-50 border-blue-200',
  },
  core: {
    label: '核心成员',
    desc: '按配额使用社区节点/存储/Skills 与协同生产',
    cls: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  member: {
    label: '普通成员',
    desc: '社区交流、服务对接与限额开放能力体验',
    cls: 'text-slate-600 bg-slate-100 border-slate-200',
  },
};

const POST_TYPE_LABELS: Record<CommunityPostType, { label: string; cls: string }> = {
  announcement: { label: '公告', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  project: { label: '项目', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  event: { label: '活动', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  agn_recommend: { label: 'Agents', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  product: { label: '产品推广', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  service_promo: { label: 'FDE/服务', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  discussion: { label: '讨论', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
};

interface CollabSpaceManagePanelProps {
  zone: CommunityZone;
  canManage?: boolean;
  isJoined?: boolean;
  hasPendingApplication?: boolean;
  /** When rendered directly inside an active-community governance modal, omit the duplicate community switcher header */
  directModalMode?: boolean;
  allAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  communityPosts: CommunityPost[];
  zoneProjects?: ZoneProjectOpportunity[];
  communityEvents?: CommunityEvent[];
  spaceApplications: SpaceJoinApplication[];
  computeNodes?: ComputeNode[];
  storageVolumes?: StorageVolume[];
  marketSkills?: MarketSkill[];
  purchasedSkillIds?: string[];
  initialTab?: CommunityDetailTab;
  onClearInitialTab?: () => void;
  onBack?: () => void;
  /** Optional interactive community context-switcher title slot (Scheme 2 merged header) */
  titleSwitcherSlot?: ReactNode;
  moreZonesCount?: number;
  onOpenMoreCommunities?: () => void;
  onOpenCreateCommunity?: () => void;
  onRequestDeleteZone?: (zone: CommunityZone) => void;
  onLeaveZone?: (zoneId: string) => void;
  onToggleJoinZone?: (zoneId: string) => void;
  onApplyToJoinZone?: (zoneId: string, note: string) => void;
  onEnterCommunity: (zoneId: string) => void;
  onEnterMarket?: (zoneId: string) => void;
  onInviteMember: (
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
  onUpdateMemberRole: (zoneId: string, memberId: string, role: SpaceMemberRole) => void;
  onKickMember: (zoneId: string, memberId: string) => void;
  onResolveApplication?: (
    applicationId: string,
    decision: 'approved' | 'rejected',
    assignedRole?: SpaceMemberRole,
  ) => void;
  onUpdateInviteCode?: (zoneId: string, newCode: string) => void;
  onGrantResource?: (
    zoneId: string,
    input: {
      resourceKind: CommunityResourceKind;
      resourceId: string;
      accessLevel: CommunityResourceAccessLevel;
      quotaNote?: string;
    },
  ) => void;
  onUpdateResourceGrant?: (
    zoneId: string,
    grantId: string,
    patch: Partial<Pick<CommunityResourceGrant, 'accessLevel' | 'quotaNote' | 'enabled'>>,
  ) => void;
  onRevokeResourceGrant?: (zoneId: string, grantId: string) => void;
  onUpdateTierEntitlement?: (
    zoneId: string,
    tier: SpaceMemberRole,
    patch: Partial<Omit<CommunityTierEntitlementPolicy, 'tier'>>,
  ) => void;
  onApplyEntitlementPreset?: (zoneId: string, presetCategory: CommunityOrgCategory) => void;
  onToggleSpaceAgentOnline: (zoneId: string, agentId: string) => void;
  onPublishAgentToSpace: (zoneId: string, agentId: string) => void;
  onRemoveAgentFromSpace: (zoneId: string, agentId: string) => void;
  onToggleSpaceExpertOrderStatus?: (zoneId: string, expertId: string) => void;
  onCertifyExpertToSpace?: (zoneId: string, expertId: string) => void;
  onRemoveExpertFromSpaceMarket?: (zoneId: string, expertId: string) => void;
  onToggleFeatureProject?: (projectId: string) => void;
  onToggleFeatureEvent?: (eventId: string) => void;
  onTogglePinPost?: (postId: string, principalName?: string) => void;
  onDeletePost?: (postId: string) => void;
  onCreatePost?: (input: {
    zoneId: string;
    type: Exclude<CommunityPostType, 'project'>;
    title: string;
    content: string;
    tags?: string[];
    pinned?: boolean;
    pinnedBy?: string;
  }) => void;
}

export function CollabSpaceManagePanel({
  zone,
  canManage = true,
  isJoined = true,
  hasPendingApplication = false,
  directModalMode = false,
  allAgents,
  humanExperts,
  communityPosts,
  zoneProjects = [],
  communityEvents = [],
  spaceApplications,
  computeNodes = [],
  storageVolumes = [],
  marketSkills = [],
  purchasedSkillIds = [],
  initialTab,
  onClearInitialTab,
  onBack,
  titleSwitcherSlot,
  moreZonesCount,
  onOpenMoreCommunities,
  onOpenCreateCommunity,
  onRequestDeleteZone,
  onLeaveZone,
  onToggleJoinZone,
  onApplyToJoinZone,
  onEnterCommunity,
  onInviteMember,
  onUpdateMemberRole,
  onKickMember,
  onResolveApplication,
  onUpdateInviteCode,
  onGrantResource,
  onUpdateResourceGrant,
  onRevokeResourceGrant,
  onUpdateTierEntitlement,
  onApplyEntitlementPreset,
  onToggleSpaceAgentOnline,
  onPublishAgentToSpace,
  onRemoveAgentFromSpace,
  onToggleSpaceExpertOrderStatus,
  onCertifyExpertToSpace,
  onRemoveExpertFromSpaceMarket,
  onToggleFeatureProject,
  onToggleFeatureEvent,
  onTogglePinPost,
  onDeletePost,
  onCreatePost,
}: CollabSpaceManagePanelProps) {
  const [activeTab, setActiveTab] = useState<CommunityDetailTab>(initialTab || 'overview');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      onClearInitialTab?.();
    }
  }, [initialTab, onClearInitialTab]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [showJoinBox, setShowJoinBox] = useState(false);
  const [joinMethod, setJoinMethod] = useState<'invite' | 'apply'>('invite');
  const [joinInviteDraft, setJoinInviteDraft] = useState(zone.inviteCode || '');
  const [joinInviteError, setJoinInviteError] = useState<string | null>(null);
  const [joinApplyNote, setJoinApplyNote] = useState('');

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
        setConfirmLeave(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setConfirmLeave(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreMenuOpen]);

  // Invite code edit state
  const [editingCode, setEditingCode] = useState(false);
  const [codeDraft, setCodeDraft] = useState(zone.inviteCode || '');

  // Member invite state
  const [showInviteBox, setShowInviteBox] = useState(false);
  const [quickInviteRole, setQuickInviteRole] = useState<SpaceMemberRole>('core');
  const [customMemberName, setCustomMemberName] = useState('');
  const [customMemberTitle, setCustomMemberTitle] = useState('');
  const [customMemberRole, setCustomMemberRole] = useState<SpaceMemberRole>('core');

  // Service Market management sub-tab & picker states
  const [serviceSubTab, setServiceSubTab] = useState<'agents' | 'experts' | 'curated'>('agents');
  const [agentToPublishId, setAgentToPublishId] = useState<string>('');
  const [expertToCertifyId, setExpertToCertifyId] = useState<string>('');

  // Content Management Announcement composer state
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPinned, setAnnPinned] = useState(true);

  const members = zone.members || [
    {
      id: `mem_owner_${zone.id}`,
      humanExpertId: 'human_me',
      name: zone.principalName,
      title: '社区主理人',
      role: 'owner' as SpaceMemberRole,
      avatarInitials: zone.shortCode,
      avatarAccent: zone.accentColor,
      joinedAt: '今天',
    },
  ];
  const existingExpertIds = new Set(members.map((m) => m.humanExpertId).filter(Boolean));
  const invitableExperts = humanExperts.filter(
    (h) => !h.isCurrentUser && !existingExpertIds.has(h.id),
  );

  const pendingZoneApps = spaceApplications.filter(
    (a) => a.zoneId === zone.id && a.status === 'pending',
  );

  const suspendedSet = new Set(zone.suspendedAgentIds || []);
  const publishedAgents = allAgents.filter((a) => a.listedZoneIds.includes(zone.id));
  const onlineAgentCount = publishedAgents.filter((a) => !suspendedSet.has(a.id)).length;
  const offlineAgentCount = publishedAgents.length - onlineAgentCount;
  const publishableAgents = allAgents.filter((a) => !a.listedZoneIds.includes(zone.id));

  const suspendedExpertSet = new Set(zone.suspendedExpertIds || []);
  const listedZoneExperts = humanExperts.filter((h) => h.zoneIds.includes(zone.id));
  const activeZoneExpertsCount = listedZoneExperts.filter(
    (h) => !suspendedExpertSet.has(h.id),
  ).length;
  const certifiableExperts = humanExperts.filter((h) => !h.zoneIds.includes(zone.id));

  const zoneAllProjects = zoneProjects.filter((p) => p.zoneId === zone.id);
  const zoneAllEvents = communityEvents.filter((ev) => ev.zoneId === zone.id);
  const curatedOpportunitiesCount =
    zoneAllProjects.filter((p) => Boolean(p.featuredInMarket)).length +
    zoneAllEvents.filter((ev) => Boolean(ev.featuredInMarket)).length;

  const zonePosts = communityPosts
    .filter((p) => p.zoneId === zone.id)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  const pinnedPostsCount = zonePosts.filter((p) => Boolean(p.pinned)).length;
  const openProjectsCount = zoneAllProjects.filter((p) => p.status === 'open').length;

  const resourceGrants = zone.resourceGrants || [];
  const enabledResourceGrantsCount = resourceGrants.filter((g) => g.enabled).length;
  const grantedNodeCount = resourceGrants.filter((g) => g.resourceKind === 'node').length;
  const grantedVolumeCount = resourceGrants.filter((g) => g.resourceKind === 'volume').length;
  const grantedSkillCount = resourceGrants.filter((g) => g.resourceKind === 'skill').length;

  const tierMemberCounts = useMemo(() => {
    const counts: Record<SpaceMemberRole, number> = { owner: 0, core: 0, member: 0 };
    members.forEach((m) => {
      counts[m.role] += 1;
    });
    return counts;
  }, [members]);

  const zoneHumans = useMemo(() => {
    const memberExpertIds = new Set(
      (zone.members || []).map((m) => m.humanExpertId).filter(Boolean),
    );
    return humanExperts.filter(
      (h) => h.zoneIds.includes(zone.id) || memberExpertIds.has(h.id),
    );
  }, [humanExperts, zone.id, zone.members]);

  const roleBreakdown = useMemo(() => {
    const counts: Record<PrincipalRoleType, number> = { fde: 0, aibuilder: 0, opc: 0 };
    zoneHumans.forEach((h) => {
      counts[h.principalType] += 1;
    });
    return counts;
  }, [zoneHumans]);

  const totalTypedMembers = roleBreakdown.fde + roleBreakdown.aibuilder + roleBreakdown.opc;

  const postBreakdown = useMemo(() => {
    const counts: Record<CommunityPostType, number> = {
      announcement: 0,
      project: 0,
      event: 0,
      agn_recommend: 0,
      product: 0,
      service_promo: 0,
      discussion: 0,
    };
    zonePosts.forEach((p) => {
      counts[p.type] += 1;
    });
    return counts;
  }, [zonePosts]);

  const onlineAgents = publishedAgents.filter((a) => !suspendedSet.has(a.id));
  const agentCategoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    onlineAgents.forEach((a) => {
      const label = DOMAIN_CATEGORY_LABELS[a.category] || a.category;
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [onlineAgents]);

  const zoneOpenProjects = useMemo(
    () => zoneProjects.filter((p) => p.zoneId === zone.id && p.status === 'open'),
    [zone.id, zoneProjects],
  );

  // Unified multi-dimensional ticker items (governance actions + open projects + skills/MCP + posts + new members)
  const tickerItems = useMemo<CommunityTickerItem[]>(() => {
    const items: CommunityTickerItem[] = [];

    const openCommunityOrJoin = () => {
      if (isJoined && !zone.comingSoon) {
        onEnterCommunity(zone.id);
        return;
      }
      if (!isJoined && !zone.comingSoon && !hasPendingApplication) {
        if (zone.kind === 'official') {
          onToggleJoinZone?.(zone.id);
        } else {
          setShowJoinBox(true);
          setJoinInviteDraft(zone.inviteCode || '');
          setJoinInviteError(null);
        }
      }
    };

    const communityActionLabel = zone.comingSoon
      ? '筹备中'
      : isJoined
        ? '进入社区'
        : hasPendingApplication
          ? '申请审批中'
          : zone.kind === 'official'
            ? '立即加入'
            : '申请加入';

    const canTriggerCommunityAction =
      !zone.comingSoon && (isJoined || !hasPendingApplication);

    // 1. Principal governance & ops alerts (highest priority)
    if (canManage && pendingZoneApps.length > 0) {
      const applicantPreview = pendingZoneApps
        .slice(0, 2)
        .map((a) => a.applicantName)
        .join('、');
      items.push({
        id: `tick_apps_${zone.id}`,
        dimension: 'todo',
        label: '入驻申请',
        title: `有 ${pendingZoneApps.length} 条社区入驻申请待审批`,
        meta: applicantPreview ? `申请人：${applicantPreview}${pendingZoneApps.length > 2 ? ' 等' : ''}` : undefined,
        urgent: true,
        actionLabel: '去审批入驻',
        actionTone: 'amber',
        onAction: () => setActiveTab('members'),
      });
    }

    if (canManage && offlineAgentCount > 0) {
      items.push({
        id: `tick_agent_offline_${zone.id}`,
        dimension: 'todo',
        label: '服务运维',
        title: `${offlineAgentCount} 个社区 Agent 当前处于下线状态`,
        meta: `在线 ${onlineAgentCount} / 共 ${publishedAgents.length}`,
        actionLabel: '管理服务',
        actionTone: 'slate',
        onAction: () => {
          setActiveTab('services');
        },
      });
    }

    // 2. Open commercial projects
    zoneOpenProjects.slice(0, 3).forEach((proj) => {
      items.push({
        id: `tick_proj_${proj.id}`,
        dimension: 'project',
        label: '新项目',
        title: proj.title,
        meta: `${proj.publisher} · 需 ${proj.requiredRoles.slice(0, 2).join(' / ')}`,
        metric: `$${proj.budgetUsd.toLocaleString('en-US')} · ${proj.durationDays}天`,
        actionLabel: communityActionLabel,
        actionTone: isJoined ? 'blue' : 'slate',
        onAction: canTriggerCommunityAction ? openCommunityOrJoin : undefined,
      });
    });

    // 3. Community shares, events, recommendations (includes Skill shares published in community feed)
    zonePosts.slice(0, 3).forEach((post) => {
      items.push({
        id: `tick_post_${post.id}`,
        dimension: 'share',
        label: POST_TYPE_LABELS[post.type].label,
        title: post.title,
        meta: `${post.authorName} · ${post.createdAt}`,
        metric: `${post.likes} 赞 · ${post.comments.length} 评`,
        actionLabel: communityActionLabel,
        actionTone: isJoined ? 'blue' : 'slate',
        onAction: canTriggerCommunityAction ? openCommunityOrJoin : undefined,
      });
    });

    // 5. Recent member joins
    const recentMember =
      members.find((m) => m.role !== 'owner') ||
      (zoneHumans.find((h) => !h.isCurrentUser)
        ? {
            id: zoneHumans.find((h) => !h.isCurrentUser)!.id,
            name: zoneHumans.find((h) => !h.isCurrentUser)!.name,
            title: `${PRINCIPAL_ROLE_META[zoneHumans.find((h) => !h.isCurrentUser)!.principalType].shortLabel} · ${DOMAIN_CATEGORY_LABELS[zoneHumans.find((h) => !h.isCurrentUser)!.category]}`,
            joinedAt: '近期加入',
          }
        : null);
    if (recentMember) {
      items.push({
        id: `tick_mem_${recentMember.id}`,
        dimension: 'member',
        label: '新成员',
        title: `${recentMember.name} 加入社区`,
        meta: recentMember.title,
        metric: recentMember.joinedAt,
        actionLabel: canManage ? '查看成员' : communityActionLabel,
        actionTone: canManage ? 'slate' : isJoined ? 'blue' : 'slate',
        onAction: canManage
          ? () => setActiveTab('members')
          : canTriggerCommunityAction
            ? openCommunityOrJoin
            : undefined,
      });
    }

    return items;
  }, [
    canManage,
    hasPendingApplication,
    isJoined,
    members,
    offlineAgentCount,
    onEnterCommunity,
    onToggleJoinZone,
    onlineAgentCount,
    pendingZoneApps,
    publishedAgents.length,
    zone.comingSoon,
    zone.id,
    zone.inviteCode,
    zone.kind,
    zoneHumans,
    zoneOpenProjects,
    zonePosts,
  ]);

  const principalExpert = useMemo(
    () =>
      humanExperts.find(
        (h) =>
          h.name === zone.principalName ||
          h.id === zone.members?.find((m) => m.role === 'owner')?.humanExpertId,
      ) || null,
    [humanExperts, zone.members, zone.principalName],
  );

  const visibleTabs = useMemo(() => {
    const tabs: {
      id: CommunityDetailTab;
      label: string;
      count?: string;
      alert?: boolean;
      icon: typeof LayoutGrid;
    }[] = [
      {
        id: 'overview',
        label: '社区概要',
        icon: LayoutGrid,
      },
    ];

    if (canManage) {
      tabs.push(
        {
          id: 'members',
          label: '成员与申请',
          count: pendingZoneApps.length > 0 ? `${pendingZoneApps.length} 待审` : `${members.length}`,
          alert: pendingZoneApps.length > 0,
          icon: Users,
        },
        {
          id: 'entitlements',
          label: '权益管理',
          icon: SlidersHorizontal,
        },
        {
          id: 'resources',
          label: '基础设施',
          count: `${enabledResourceGrantsCount}/${resourceGrants.length}`,
          icon: Server,
        },
        {
          id: 'services',
          label: '服务管理',
          count: `${onlineAgentCount + activeZoneExpertsCount}`,
          icon: Cpu,
        },
        {
          id: 'content',
          label: '内容管理',
          count: `${zonePosts.length}`,
          icon: FileText,
        },
      );
    }

    return tabs;
  }, [
    activeZoneExpertsCount,
    canManage,
    enabledResourceGrantsCount,
    members.length,
    onlineAgentCount,
    pendingZoneApps.length,
    resourceGrants.length,
    zonePosts.length,
  ]);

  const effectiveTab: CommunityDetailTab = visibleTabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'overview';

  const renderZoneKindIcon = () => {
    if (zone.kind === 'official') return <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    return <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
  };

  const handleCopyInvite = () => {
    if (!zone.inviteCode) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(zone.inviteCode).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleCopyInviteLink = () => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://agentnexus.ai';
    const inviteUrl = `${origin}/?community=${encodeURIComponent(zone.id)}${
      zone.inviteCode ? `&invite=${encodeURIComponent(zone.inviteCode)}` : ''
    }`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(inviteUrl).catch(() => {});
    }
    setCopiedInviteLink(true);
    setTimeout(() => setCopiedInviteLink(false), 2000);
  };

  const handleSaveInviteCode = () => {
    const clean = codeDraft.trim().toUpperCase();
    if (!clean || !onUpdateInviteCode) return;
    onUpdateInviteCode(zone.id, clean);
    setEditingCode(false);
  };

  const handleRegenerateInviteCode = () => {
    if (!onUpdateInviteCode) return;
    const prefix = (zone.inviteCode?.split('-')[0] || 'AGN').slice(0, 6);
    const nextCode = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    onUpdateInviteCode(zone.id, nextCode);
    setCodeDraft(nextCode);
  };

  const handleCustomInviteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customMemberName.trim()) return;
    onInviteMember(zone.id, {
      name: customMemberName.trim(),
      title: customMemberTitle.trim() || '私有社区成员',
      role: customMemberRole,
    });
    setCustomMemberName('');
    setCustomMemberTitle('');
  };

  const handlePublishSelectedAgent = () => {
    const targetId = agentToPublishId || publishableAgents[0]?.id;
    if (!targetId) return;
    onPublishAgentToSpace(zone.id, targetId);
    setAgentToPublishId('');
  };

  const handleCertifySelectedExpert = () => {
    if (!onCertifyExpertToSpace) return;
    const targetId = expertToCertifyId || certifiableExperts[0]?.id;
    if (!targetId) return;
    onCertifyExpertToSpace(zone.id, targetId);
    setExpertToCertifyId('');
  };

  const handlePublishAnnouncement = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreatePost || !annContent.trim()) return;
    onCreatePost({
      zoneId: zone.id,
      type: 'announcement',
      title: annTitle.trim() || `【社区公告】${annContent.trim().slice(0, 24)}`,
      content: annContent.trim(),
      tags: ['社区公告', '主理发布'],
      pinned: annPinned,
      pinnedBy: zone.principalName,
    });
    setAnnTitle('');
    setAnnContent('');
    setShowAnnouncementForm(false);
  };

  const hasOverflowActions = Boolean(
    !zone.comingSoon ||
      onOpenCreateCommunity ||
      (canManage && zone.createdByMe && onRequestDeleteZone) ||
      (!canManage && isJoined && zone.kind === 'private' && onLeaveZone),
  );

  return (
    <div className={directModalMode ? 'space-y-4 pb-4' : 'space-y-5 pb-10'}>
      {/* Spacious 3-Row Community Header: Hidden when hosted directly inside a dedicated active-community Governance Modal */}
      {!directModalMode && (
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-xs pt-5 pb-4 border-b border-slate-200/80 space-y-3">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 lg:gap-10">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="mt-1 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>返回</span>
              </button>
            )}
            <span
              className="w-12 h-12 rounded-xl text-sm font-bold text-white inline-flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: zone.accentColor }}
            >
              {zone.shortCode}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              {/* Row 1: Prominent Community Switcher Button */}
              <div className="flex items-center">
                {titleSwitcherSlot ? (
                  titleSwitcherSlot
                ) : (
                  <h2 className="text-base font-bold text-slate-950 truncate">{zone.name}</h2>
                )}
              </div>

              {/* Row 2: Community Type, Principal & Region Culture */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  {renderZoneKindIcon()}
                  <span>{zone.typeLabel}</span>
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>
                  {zone.kind === 'official' ? '平台官方运营' : `主理人：${zone.principalName}`}
                </span>
                {zone.regionCulture && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-400">{zone.regionCulture}</span>
                  </>
                )}
              </div>

              {/* Row 3: Concise Community Description */}
              <p className="text-xs text-slate-500 leading-relaxed line-clamp-1 max-w-2xl">
                {zone.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start md:pt-1">
            {onOpenMoreCommunities && (
              <button
                type="button"
                onClick={onOpenMoreCommunities}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-200/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>更多社区</span>
                {typeof moreZonesCount === 'number' && moreZonesCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    +{moreZonesCount}
                  </span>
                )}
              </button>
            )}

            {zone.comingSoon ? (
              <span className="h-8 px-3 rounded-lg bg-slate-100 text-xs font-medium text-slate-400 inline-flex items-center whitespace-nowrap">
                即将开放
              </span>
            ) : isJoined ? (
              <button
                type="button"
                onClick={() => onEnterCommunity(zone.id)}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
              >
                <span>进入社区</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : hasPendingApplication ? (
              <span className="h-8 px-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-700 inline-flex items-center whitespace-nowrap">
                入驻申请待审批
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowJoinBox((prev) => !prev);
                  setJoinInviteDraft(zone.inviteCode || '');
                  setJoinInviteError(null);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{showJoinBox ? '收起申请' : '申请 / 邀请码加入'}</span>
              </button>
            )}

            {hasOverflowActions && (
              <div className="relative" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen((prev) => !prev);
                    setConfirmLeave(false);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={moreMenuOpen}
                  aria-label="更多社区操作"
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {moreMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1.5 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-30 text-xs"
                  >
                    {!zone.comingSoon && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyInviteLink}
                        className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-medium cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          {copiedInviteLink ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className={copiedInviteLink ? 'text-emerald-700 font-semibold' : ''}>
                            {copiedInviteLink ? '已复制邀请链接' : '发送邀请链接'}
                          </span>
                        </span>
                      </button>
                    )}

                    {onOpenCreateCommunity && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onOpenCreateCommunity();
                        }}
                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-medium cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>创建私有社区</span>
                      </button>
                    )}

                    {((canManage && zone.createdByMe && onRequestDeleteZone) ||
                      (!canManage && isJoined && zone.kind === 'private' && onLeaveZone)) && (
                      <div className="my-1 border-t border-slate-100" />
                    )}

                    {canManage && zone.createdByMe && onRequestDeleteZone && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onRequestDeleteZone(zone);
                        }}
                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-red-600 hover:bg-red-50 font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>删除此私有社区</span>
                      </button>
                    )}

                    {!canManage && isJoined && zone.kind === 'private' && onLeaveZone && (
                      confirmLeave ? (
                        <div className="px-3 py-2 space-y-1.5">
                          <div className="text-[11px] text-slate-500">确认退出该私有社区？</div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmLeave(false);
                                setMoreMenuOpen(false);
                                onLeaveZone(zone.id);
                              }}
                              className="flex-1 h-7 rounded-md bg-red-600 hover:bg-red-700 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              确认退出
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmLeave(false)}
                              className="h-7 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-600 cursor-pointer"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => setConfirmLeave(true)}
                          className="w-full px-3 py-2 text-left flex items-center gap-2 text-red-600 hover:bg-red-50 font-medium cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5 shrink-0" />
                          <span>退出该私有社区</span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Inline Join / Apply Panel for Unjoined Communities */}
        {!isJoined && !zone.comingSoon && !hasPendingApplication && showJoinBox && (
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => {
                    setJoinMethod('invite');
                    setJoinInviteError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    joinMethod === 'invite'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  邀请码入驻
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJoinMethod('apply');
                    setJoinInviteError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    joinMethod === 'apply'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  提交申请审批
                </button>
              </div>
              {zone.inviteCode && joinMethod === 'invite' && (
                <span className="text-[11px] font-mono text-slate-500">
                  示例邀请码：{zone.inviteCode}
                </span>
              )}
            </div>

            {joinMethod === 'invite' ? (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={joinInviteDraft}
                    onChange={(e) => {
                      setJoinInviteDraft(e.target.value);
                      setJoinInviteError(null);
                    }}
                    placeholder="输入私有社区邀请码..."
                    className="h-8 w-52 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const expected = (zone.inviteCode || '').trim().toUpperCase();
                      const entered = joinInviteDraft.trim().toUpperCase();
                      if (expected && entered !== expected) {
                        setJoinInviteError(
                          `邀请码不匹配，请输入 ${expected} 或切换至「提交申请审批」`,
                        );
                        return;
                      }
                      onToggleJoinZone?.(zone.id);
                      setShowJoinBox(false);
                    }}
                    className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    验证并加入
                  </button>
                </div>
                {joinInviteError && <p className="text-[11px] text-red-600">{joinInviteError}</p>}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={joinApplyNote}
                  onChange={(e) => setJoinApplyNote(e.target.value)}
                  placeholder="简要说明个人方向或希望参与的社区协作..."
                  className="h-8 flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:border-slate-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    onApplyToJoinZone?.(zone.id, joinApplyNote.trim() || '申请加入社区协同共创');
                    setJoinApplyNote('');
                    setShowJoinBox(false);
                  }}
                  className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  提交申请
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* ================= UNIFIED SINGLE-CONTAINER WORKSPACE PANEL ================= */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        {/* The ONLY horizontal tab bar on the page (auto-hidden when only 1 tab is permitted) */}
        {visibleTabs.length > 1 && (
          <div className="px-5 border-b border-slate-200/80 bg-white flex items-center gap-6 overflow-x-auto clean-scroll">
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const active = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 py-3 border-b-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-slate-900 text-slate-950 font-semibold'
                      : 'border-transparent text-slate-500 hover:text-slate-900 font-medium'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count && (
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        tab.alert
                          ? 'text-amber-700 font-semibold'
                          : active
                            ? 'text-slate-600'
                            : 'text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* ================= TAB 0: COMMUNITY OVERVIEW (AIRY 3-ZONE COMPOSITION) ================= */}
        {effectiveTab === 'overview' ? (
          <div className="p-6 space-y-6">
            {/* Zone 1: 4-Column Headline KPI Summary Strip */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/70">
                <div className="px-5 py-4">
                  <div className="text-[11px] font-medium text-slate-500">社区成员</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-950">
                    {Math.max(zone.memberCount, members.length).toLocaleString('en-US')}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
                    {canManage
                      ? `${tierMemberCounts.owner} 主理 · ${tierMemberCounts.core} 核心 · ${pendingZoneApps.length} 待审`
                      : `${totalTypedMembers} 位活跃 FDE / AIBuilder / OPC`}
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[11px] font-medium text-slate-500">共享基础设施</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-950">
                    {enabledResourceGrantsCount}
                    <span className="text-xs font-normal text-slate-400">
                      /{resourceGrants.length}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
                    {grantedNodeCount} 节点 · {grantedVolumeCount} 存储 · {grantedSkillCount} Skills
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[11px] font-medium text-slate-500">在线 Agents</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-950">
                    {onlineAgentCount}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
                    共 {publishedAgents.length} 个服务 · {openProjectsCount} 开放项目
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[11px] font-medium text-slate-500">社区动态</div>
                  <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-950">
                    {zonePosts.length}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
                    {pinnedPostsCount} 条置顶公告
                  </div>
                </div>
              </div>
            </div>

            {/* Zone 2: Calm 3-Row Paginated Activity & Governance List */}
            {tickerItems.length > 0 && (
              <CommunityDynamicTicker key={zone.id} items={tickerItems} />
            )}

            {/* Zone 3: Re-composed 2-Column Profile & Capability Structure Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left (5 cols): Community Focus, Principal Profile & Member Role Composition */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100 flex flex-col">
                <div className="p-5 space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-500">核心方向</div>
                    <p className="text-xs text-slate-800 leading-relaxed">
                      {zone.focusDomains.join('  ·  ')}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-slate-100 flex items-center gap-3">
                    {principalExpert ? (
                      <EntityAvatar
                        kind="human"
                        code={principalExpert.avatarInitials}
                        accent={principalExpert.avatarAccent}
                        size="sm"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 inline-flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-950 truncate">
                          {zone.kind === 'official' ? 'AgentNexus 官方运营' : zone.principalName}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {principalExpert
                            ? `主理人 · ${PRINCIPAL_ROLE_META[principalExpert.principalType].shortLabel}`
                            : '社区主理'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {principalExpert
                          ? `${DOMAIN_CATEGORY_LABELS[principalExpert.category]} · ${principalExpert.outsourcingDomain || principalExpert.title}`
                          : zone.kind === 'official'
                            ? '官方默认开放社区 · 无需申请自动加入'
                            : `${zone.typeLabel} · 社区运营与准入治理`}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-3.5 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">成员角色构成</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      已统计 {totalTypedMembers} 人
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                    {totalTypedMembers > 0 && (
                      <>
                        {roleBreakdown.fde > 0 && (
                          <div
                            className="bg-indigo-600 h-full"
                            style={{ width: `${(roleBreakdown.fde / totalTypedMembers) * 100}%` }}
                          />
                        )}
                        {roleBreakdown.aibuilder > 0 && (
                          <div
                            className="bg-sky-500 h-full"
                            style={{
                              width: `${(roleBreakdown.aibuilder / totalTypedMembers) * 100}%`,
                            }}
                          />
                        )}
                        {roleBreakdown.opc > 0 && (
                          <div
                            className="bg-emerald-500 h-full"
                            style={{ width: `${(roleBreakdown.opc / totalTypedMembers) * 100}%` }}
                          />
                        )}
                      </>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-4 pt-1">
                    {(
                      [
                        { id: 'fde', label: 'FDE', dotCls: 'bg-indigo-600', count: roleBreakdown.fde },
                        {
                          id: 'aibuilder',
                          label: 'AIBuilder',
                          dotCls: 'bg-sky-500',
                          count: roleBreakdown.aibuilder,
                        },
                        { id: 'opc', label: 'OPC', dotCls: 'bg-emerald-500', count: roleBreakdown.opc },
                      ] as const
                    ).map((item) => {
                      const pct =
                        totalTypedMembers > 0 ? Math.round((item.count / totalTypedMembers) * 100) : 0;
                      return (
                        <div key={item.id} className="space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <span className={`w-2 h-2 rounded-xs shrink-0 ${item.dotCls}`} />
                            <span>{item.label}</span>
                          </div>
                          <div className="text-sm font-bold font-mono tabular-nums text-slate-900 whitespace-nowrap">
                            {item.count}
                            <span className="text-[11px] font-normal text-slate-400 ml-1">
                              ({pct}%)
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right (7 cols): Content Distribution & Agents Capability Breakdown */}
              <div className="lg:col-span-7 rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100 flex flex-col">
                <div className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">社区内容分布</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      共 {zonePosts.length} 篇
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                    {zonePosts.length > 0 &&
                      POST_DISTRIBUTION_META.map((item) => {
                        const cnt = postBreakdown[item.id];
                        if (cnt === 0) return null;
                        return (
                          <div
                            key={item.id}
                            className={`${item.barCls} h-full`}
                            style={{ width: `${(cnt / zonePosts.length) * 100}%` }}
                            title={`${item.label} ${cnt}`}
                          />
                        );
                      })}
                  </div>
                  <div className="grid grid-cols-3 gap-x-6 gap-y-2.5 pt-1">
                    {POST_DISTRIBUTION_META.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${item.barCls}`} />
                          <span>{item.label}</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {postBreakdown[item.id]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-5 space-y-3.5 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">Agents 能力分布</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {onlineAgentCount} 在线 · 共 {publishedAgents.length} 个服务
                    </span>
                  </div>
                  {agentCategoryBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-400">当前暂无在线 Agent 分类统计。</p>
                  ) : (
                    <div className="space-y-3">
                      {agentCategoryBreakdown.slice(0, 4).map(([label, cnt]) => {
                        const pct =
                          onlineAgents.length > 0
                            ? Math.round((cnt / onlineAgents.length) * 100)
                            : 0;
                        return (
                          <div key={label} className="flex items-center gap-4 text-xs">
                            <span className="w-24 text-slate-600 truncate shrink-0">{label}</span>
                            <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-slate-700 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-20 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
                              {cnt} ({pct}%)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {/* ================= TAB 1: 3-TIER MEMBERS & JOIN APPLICATIONS ================= */}
            {canManage && effectiveTab === 'members' && (
        <div className="space-y-4">
          {/* 3-Tier Membership Overview Strip */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
              {(['owner', 'core', 'member'] as SpaceMemberRole[]).map((tier) => {
                const meta = ROLE_LABELS[tier];
                return (
                  <div key={tier} className="px-4 py-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{meta.label}</span>
                        <span className="text-xs font-mono tabular-nums font-semibold text-slate-600">
                          {tierMemberCounts[tier]} 人
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{meta.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="px-4 py-2 border-t border-slate-200/70 bg-white flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>各层级的算力并发、存储配额、Skills 调用上限及共享/接单资格统一在「权益管理」配置。</span>
              <button
                type="button"
                onClick={() => setActiveTab('entitlements')}
                className="text-blue-700 hover:text-blue-900 font-semibold whitespace-nowrap cursor-pointer shrink-0"
              >
                配置成员权益 →
              </button>
            </div>
          </div>

          {/* Pending Join Applications Queue */}
          {pendingZoneApps.length > 0 && onResolveApplication && (
            <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <UserCheck className="w-4 h-4 text-amber-700" />
                  <span>待审批的社区加入申请（{pendingZoneApps.length}）</span>
                </div>
                <span className="text-[11px] text-amber-800/80">
                  审批时可直接授予「核心成员」或「普通成员」身份并自动生效对应资源权益
                </span>
              </div>
              <div className="divide-y divide-amber-200/70 rounded-lg border border-amber-200/80 bg-white">
                {pendingZoneApps.map((app) => (
                  <div
                    key={app.id}
                    className="px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <EntityAvatar
                        kind="human"
                        code={app.avatarInitials}
                        accent={app.avatarAccent}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {app.applicantName}
                          </span>
                          <span className="text-[11px] text-slate-500">{app.applicantTitle}</span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {app.createdAt}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{app.note}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveApplication(app.id, 'approved', 'core')}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>同意（核心）</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveApplication(app.id, 'approved', 'member')}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>同意（普通）</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveApplication(app.id, 'rejected')}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-[11px] font-semibold text-slate-600 cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>拒绝</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invite Code & Access Control Strip (Private Community Admission) */}
          {onUpdateInviteCode && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  <span>社区准入邀请码</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  成员输入邀请码可直接加入本私有社区（默认普通成员，可随时升级为核心成员）；未持有邀请码的外部用户可提交申请由主理层审批。
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {editingCode ? (
                  <>
                    <input
                      type="text"
                      value={codeDraft}
                      onChange={(e) => setCodeDraft(e.target.value)}
                      placeholder="输入新邀请码"
                      className="w-36 h-8 rounded-lg border border-indigo-300 bg-slate-50 px-2.5 text-xs font-mono text-slate-900 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveInviteCode}
                      className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      保存
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCode(false);
                        setCodeDraft(zone.inviteCode || '');
                      }}
                      className="h-8 px-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <>
                    <span className="h-8 px-3 rounded-lg bg-indigo-50 border border-indigo-200 inline-flex items-center text-xs font-mono font-bold text-indigo-800">
                      {zone.inviteCode || '未设置'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCode ? '已复制' : '复制'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRegenerateInviteCode}
                      title="随机重置邀请码"
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>重置</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCodeDraft(zone.inviteCode || '');
                        setEditingCode(true);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      自定义
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              主理层统一管理「{zone.name}」的三层成员结构与准入，随时调整成员层级以匹配组织基础设施使用权益。
            </div>
            <button
              type="button"
              onClick={() => setShowInviteBox(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>邀请成员加入</span>
            </button>
          </div>

          <ModalShell
            open={showInviteBox}
            onClose={() => setShowInviteBox(false)}
            title={`邀请成员加入「${zone.name}」`}
            subtitle="从平台专家快速邀请，或直接录入协作者信息并指定三层成员身份"
            icon={<UserPlus className="w-4 h-4 text-slate-700" />}
            maxWidthClass="max-w-2xl"
          >
            <div className="space-y-4">
              {/* Quick Invite from Platform Experts */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">从平台专家 / 协作者快速邀请</div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                    <span>默认授予层级:</span>
                    <select
                      value={quickInviteRole}
                      onChange={(e) => setQuickInviteRole(e.target.value as SpaceMemberRole)}
                      className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-900 focus:bg-white focus:outline-none"
                    >
                      <option value="core">核心成员（可用组织基建）</option>
                      <option value="member">普通成员（交流与服务）</option>
                      <option value="owner">主理层（协管治理）</option>
                    </select>
                  </div>
                </div>
                {invitableExperts.length === 0 ? (
                  <div className="text-xs text-slate-400">全部已知专家均已加入该社区。</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {invitableExperts.slice(0, 6).map((exp) => (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <EntityAvatar
                            kind="human"
                            code={exp.avatarInitials}
                            accent={exp.avatarAccent}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {exp.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{exp.title}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onInviteMember(zone.id, {
                              humanExpertId: exp.id,
                              name: exp.name,
                              title: exp.title,
                              role: quickInviteRole,
                              avatarInitials: exp.avatarInitials,
                              avatarAccent: exp.avatarAccent,
                            })
                          }
                          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                        >
                          邀请加入
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual Invite Colleague / External Member */}
              <form
                onSubmit={handleCustomInviteSubmit}
                className="pt-3 border-t border-slate-100 space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-900">
                  邀请新成员（搭子 / OPC 合伙人 / 外部专家）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={customMemberName}
                    onChange={(e) => setCustomMemberName(e.target.value)}
                    placeholder="成员姓名 *"
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={customMemberTitle}
                    onChange={(e) => setCustomMemberTitle(e.target.value)}
                    placeholder="岗位 / 职责（如：后端工程师）"
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                  <select
                    value={customMemberRole}
                    onChange={(e) => setCustomMemberRole(e.target.value as SpaceMemberRole)}
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  >
                    <option value="core">层级：核心成员</option>
                    <option value="member">层级：普通成员</option>
                    <option value="owner">层级：主理层（协管）</option>
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowInviteBox(false)}
                    className="h-8 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    关闭
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    发送邀请并加入
                  </button>
                </div>
              </form>
            </div>
          </ModalShell>

          {/* Member Roster Table */}
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {members.map((mem) => {
              const roleMeta = ROLE_LABELS[mem.role];
              const isFounder = mem.humanExpertId === 'human_me' && mem.role === 'owner';
              const memberAgentsCount = mem.humanExpertId
                ? publishedAgents.filter((a) => a.ownerHumanId === mem.humanExpertId).length
                : 0;

              return (
                <div
                  key={mem.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <EntityAvatar
                      kind="human"
                      code={mem.avatarInitials}
                      accent={mem.avatarAccent}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{mem.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${roleMeta.cls}`}
                        >
                          {roleMeta.label}
                        </span>
                        {memberAgentsCount > 0 && (
                          <span className="text-[11px] text-slate-500 font-mono">
                            已上架 {memberAgentsCount} 个 Agent
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {mem.title} · 加入于 {mem.joinedAt}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isFounder ? (
                      <>
                        <div className="inline-flex items-center gap-1">
                          <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <select
                            aria-label={`调整 ${mem.name} 的成员层级`}
                            value={mem.role}
                            onChange={(e) =>
                              onUpdateMemberRole(
                                zone.id,
                                mem.id,
                                e.target.value as SpaceMemberRole,
                              )
                            }
                            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-800 focus:bg-white focus:outline-none cursor-pointer"
                          >
                            <option value="owner">主理层（协管）</option>
                            <option value="core">核心成员</option>
                            <option value="member">普通成员</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => onKickMember(zone.id, mem.id)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-red-200/80 bg-white hover:bg-red-50 text-[11px] font-semibold text-red-600 cursor-pointer"
                        >
                          <UserMinus className="w-3 h-3" />
                          <span>移出社区</span>
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>主理人 · 发起人</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: STANDALONE 3-TIER ENTITLEMENTS ================= */}
      {canManage &&
        effectiveTab === 'entitlements' &&
        onUpdateTierEntitlement &&
        onApplyEntitlementPreset && (
          <CommunityEntitlementsTab
            zone={zone}
            members={members}
            onUpdateTierEntitlement={onUpdateTierEntitlement}
            onApplyEntitlementPreset={onApplyEntitlementPreset}
          />
        )}

      {/* ================= TAB 3: STANDALONE COMMUNITY INFRASTRUCTURE ================= */}
      {canManage &&
        effectiveTab === 'resources' &&
        onGrantResource &&
        onUpdateResourceGrant &&
        onRevokeResourceGrant && (
          <CommunityInfrastructureTab
            zone={zone}
            computeNodes={computeNodes}
            storageVolumes={storageVolumes}
            marketSkills={marketSkills}
            purchasedSkillIds={purchasedSkillIds}
            onGrantResource={onGrantResource}
            onUpdateResourceGrant={onUpdateResourceGrant}
            onRevokeResourceGrant={onRevokeResourceGrant}
            onJumpToEntitlements={() => setActiveTab('entitlements')}
          />
        )}

      {/* ================= TAB 4: COMMUNITY SERVICE MARKET GOVERNANCE (AGENTS / FDE / CURATED) ================= */}
      {canManage && effectiveTab === 'services' && (
        <div className="space-y-4">
          {/* Sub-Tab Switcher matching Front-End Service Market 1:1 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg self-start">
              {(
                [
                  {
                    id: 'agents',
                    label: 'Agents 服务',
                    count: `${onlineAgentCount}/${publishedAgents.length}`,
                    icon: Cpu,
                  },
                  {
                    id: 'experts',
                    label: 'FDE / AIBuilder 接单',
                    count: `${activeZoneExpertsCount}/${listedZoneExperts.length}`,
                    icon: Briefcase,
                  },
                  {
                    id: 'curated',
                    label: '项目与活动精选',
                    count: `${curatedOpportunitiesCount}`,
                    icon: Rocket,
                  },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = serviceSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setServiceSubTab(sub.id)}
                    className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-slate-950 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{sub.label}</span>
                    <span className="font-mono tabular-nums text-[11px] opacity-70">
                      {sub.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] text-slate-400">
              服务管理与社区左侧「服务市场」一一对应，不包含组织内部基础设施
            </span>
          </div>

          {/* Sub-Tab A: Agents Market Governance */}
          {serviceSubTab === 'agents' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-900">Agents 服务市场：</span>
                  管理上架到「{zone.name}」服务市场的专业 Agents。点击「下线停服」可立即暂停在本社区的曝光与租用接单。
                </div>

                {publishableAgents.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={agentToPublishId || publishableAgents[0]?.id || ''}
                      onChange={(e) => setAgentToPublishId(e.target.value)}
                      aria-label="选择要上架到本社区服务市场的 Agent"
                      className="h-8 max-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    >
                      {publishableAgents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.handle} · {a.runtimeAgent} ({a.ownerHumanName || '自建'})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handlePublishSelectedAgent}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>上架到本社区</span>
                    </button>
                  </div>
                )}
              </div>

              {publishedAgents.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 bg-white space-y-2">
                  <p className="text-sm font-medium text-slate-700">
                    当前社区服务市场尚未上架任何 Agent
                  </p>
                  <p className="text-xs text-slate-400">
                    请在上方选择 Agent 上架到本社区，或在个人空间的「Agents」创建自建 Agent 时勾选上架。
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {publishedAgents.map((agent) => {
                    const isSuspended = suspendedSet.has(agent.id);
                    return (
                      <div
                        key={agent.id}
                        className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isSuspended ? 'bg-slate-50/70' : 'hover:bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <EntityAvatar
                            kind="agent"
                            code={agent.avatarCode}
                            accent={agent.avatarAccent}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <AgentIdentityName
                                name={agent.handle}
                                runtime={agent.runtimeAgent}
                                model={agent.defaultModel}
                                showModel
                                className="text-xs font-bold text-slate-900"
                              />
                              <span
                                className={`text-[11px] font-semibold ${
                                  isSuspended ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                · {isSuspended ? '已下线（停服）' : '在线服务中'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              归属：{agent.ownerHumanName || '林致远（我）'} · {agent.title}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleSpaceAgentOnline(zone.id, agent.id)}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                              isSuspended
                                ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
                            }`}
                          >
                            {isSuspended ? (
                              <>
                                <Power className="w-3 h-3" />
                                <span>重新上线</span>
                              </>
                            ) : (
                              <>
                                <PowerOff className="w-3 h-3" />
                                <span>下线停服</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveAgentFromSpace(zone.id, agent.id)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-medium text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>移出市场</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sub-Tab B: FDE / AIBuilder Order-Taking Governance */}
          {serviceSubTab === 'experts' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-900">FDE / AIBuilder 接单认证与挂牌：</span>
                  管理在「{zone.name}」服务市场对外展示、可承接定制交付与项目外包的 FDE / AIBuilder / OPC 专家；暂停接单不会移出其社区成员身份。
                </div>

                {onCertifyExpertToSpace && certifiableExperts.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={expertToCertifyId || certifiableExperts[0]?.id || ''}
                      onChange={(e) => setExpertToCertifyId(e.target.value)}
                      aria-label="选择要认证挂牌接单的 FDE/AIBuilder"
                      className="h-8 max-w-[230px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    >
                      {certifiableExperts.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} · {PRINCIPAL_ROLE_META[h.principalType].shortLabel} ({h.title})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleCertifySelectedExpert}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>认证挂牌接单</span>
                    </button>
                  </div>
                )}
              </div>

              {listedZoneExperts.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 bg-white space-y-2">
                  <p className="text-sm font-medium text-slate-700">
                    当前社区服务市场尚未挂牌 FDE / AIBuilder 接单专家
                  </p>
                  <p className="text-xs text-slate-400">
                    可在上方认证社区成员或合作专家挂牌接单，成员将在「服务市场 → FDE/AIBuilder」中直接发起项目对接。
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {listedZoneExperts.map((expert) => {
                    const isSuspended = suspendedExpertSet.has(expert.id);
                    const roleMeta = PRINCIPAL_ROLE_META[expert.principalType];
                    const expertAgentsInZone = publishedAgents.filter(
                      (a) => a.ownerHumanId === expert.id,
                    ).length;

                    return (
                      <div
                        key={expert.id}
                        className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isSuspended ? 'bg-slate-50/70' : 'hover:bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <EntityAvatar
                            kind="human"
                            code={expert.avatarInitials}
                            accent={expert.avatarAccent}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {expert.name}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500">
                                {roleMeta.shortLabel} · {DOMAIN_CATEGORY_LABELS[expert.category]}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  isSuspended ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                · {isSuspended ? '已暂停接单曝光' : '接单开放中'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 mt-0.5 truncate">
                              {expert.outsourcingDomain || expert.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>名下本社区 Agent：{expertAgentsInZone} 个</span>
                              {expert.outsourcingModes && expert.outsourcingModes.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>合作方式：{expert.outsourcingModes.join(' / ')}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                交付 {expert.completedProjects} 个项目 · 评分 {expert.reputationScore.toFixed(1)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {onToggleSpaceExpertOrderStatus && (
                            <button
                              type="button"
                              onClick={() => onToggleSpaceExpertOrderStatus(zone.id, expert.id)}
                              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                                isSuspended
                                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
                              }`}
                            >
                              {isSuspended ? (
                                <>
                                  <Power className="w-3 h-3" />
                                  <span>恢复接单</span>
                                </>
                              ) : (
                                <>
                                  <PowerOff className="w-3 h-3" />
                                  <span>暂停接单</span>
                                </>
                              )}
                            </button>
                          )}

                          {onRemoveExpertFromSpaceMarket && (
                            <button
                              type="button"
                              onClick={() => onRemoveExpertFromSpaceMarket(zone.id, expert.id)}
                              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-medium text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>取消挂牌</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sub-Tab C: Curated Projects & Events in Service Market */}
          {serviceSubTab === 'curated' && (
            <div className="space-y-4">
              {/* Projects Section */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Rocket className="w-3.5 h-3.5 text-slate-500" />
                    <span>社区项目机会精选（{zoneAllProjects.length}）</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    精选后同步展示在「服务市场 → 项目」供 FDE / AIBuilder 认领
                  </span>
                </div>
                {zoneAllProjects.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    当前社区暂无项目机会。
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {zoneAllProjects.map((proj) => (
                      <div
                        key={proj.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {proj.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              ${proj.budgetUsd.toLocaleString('en-US')} · {proj.durationDays} 天
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                proj.featuredInMarket ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            >
                              · {proj.featuredInMarket ? '已在服务市场精选' : '仅在社区动态'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            发布方：{proj.publisher} · 需求角色：{proj.requiredRoles.join(' / ')}
                          </div>
                        </div>

                        {onToggleFeatureProject && (
                          <button
                            type="button"
                            onClick={() => onToggleFeatureProject(proj.id)}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              proj.featuredInMarket
                                ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Star className="w-3 h-3" />
                            <span>{proj.featuredInMarket ? '移出精选' : '推荐进服务市场'}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Events Section */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
                    <span>社区活动精选（{zoneAllEvents.length}）</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    精选后同步展示在「服务市场 → 活动」吸引跨组织报名参与
                  </span>
                </div>
                {zoneAllEvents.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    当前社区暂无活动记录。
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {zoneAllEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {ev.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              {ev.startTimeLabel} · {ev.location}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                ev.featuredInMarket ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            >
                              · {ev.featuredInMarket ? '已在服务市场精选' : '仅在社区动态'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            主办：{ev.hostName} · 已报名 {ev.registeredCount}
                            {ev.capacity ? `/${ev.capacity}` : ''} 人
                          </div>
                        </div>

                        {onToggleFeatureEvent && (
                          <button
                            type="button"
                            onClick={() => onToggleFeatureEvent(ev.id)}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              ev.featuredInMarket
                                ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Star className="w-3 h-3" />
                            <span>{ev.featuredInMarket ? '移出精选' : '推荐进服务市场'}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 4: COMMUNITY CONTENT GOVERNANCE ================= */}
      {canManage && effectiveTab === 'content' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              主理人可在此统一管理「{zone.name}」的社区动态内容：发布官方置顶公告、置顶优质经验贴或移除违规/过期动态。
            </div>
            {onCreatePost && (
              <button
                type="button"
                onClick={() => setShowAnnouncementForm(true)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>发布社区公告</span>
              </button>
            )}
          </div>

          {onCreatePost && (
            <ModalShell
              open={showAnnouncementForm}
              onClose={() => setShowAnnouncementForm(false)}
              title="发布社区公告"
              subtitle={`以主理人身份发布公告到「${zone.name}」并同步动态流`}
              icon={<Megaphone className="w-4 h-4 text-slate-700" />}
              maxWidthClass="max-w-lg"
              onSubmit={handlePublishAnnouncement}
              footer={
                <>
                  <button
                    type="button"
                    onClick={() => setShowAnnouncementForm(false)}
                    className="h-8 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    发布公告
                  </button>
                </>
              }
            >
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    公告标题 *
                  </label>
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="如：【公告】本周新增专家对接活动与项目协作规则"
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    公告正文 *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={annContent}
                    onChange={(e) => setAnnContent(e.target.value)}
                    placeholder="输入公告正文内容，发布后将同步出现在该社区的交流动态流..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 leading-relaxed focus:bg-white focus:outline-none"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>发布后自动置顶</span>
                </label>
              </div>
            </ModalShell>
          )}

          {zonePosts.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 bg-white space-y-2">
              <p className="text-sm font-medium text-slate-700">当前社区暂无动态内容</p>
              <p className="text-xs text-slate-400">
                可点击右上角「发布社区公告」向社区成员同步规则或最新协作动态。
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
              {zonePosts.map((post) => {
                const typeMeta = POST_TYPE_LABELS[post.type] || POST_TYPE_LABELS.discussion;
                return (
                  <div
                    key={post.id}
                    className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {post.pinned && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-semibold text-blue-700">
                            <Pin className="w-2.5 h-2.5" />
                            <span>已置顶</span>
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${typeMeta.cls}`}
                        >
                          {typeMeta.label}
                        </span>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {post.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {post.content}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono">
                        <span className="font-sans text-slate-500">
                          {post.authorName} ({post.authorRole})
                        </span>
                        <span>·</span>
                        <span>{post.createdAt}</span>
                        <span>·</span>
                        <span>{post.likes} 赞</span>
                        <span>·</span>
                        <span>{post.comments.length} 评论</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onTogglePinPost && (
                        <button
                          type="button"
                          onClick={() => onTogglePinPost(post.id, zone.principalName)}
                          className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                            post.pinned
                              ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {post.pinned ? (
                            <>
                              <PinOff className="w-3 h-3" />
                              <span>取消置顶</span>
                            </>
                          ) : (
                            <>
                              <Pin className="w-3 h-3" />
                              <span>主理置顶</span>
                            </>
                          )}
                        </button>
                      )}
                      {onDeletePost && (
                        <button
                          type="button"
                          onClick={() => onDeletePost(post.id)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-medium text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>移除</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
          </div>
        )}
      </section>
    </div>
  );
}
