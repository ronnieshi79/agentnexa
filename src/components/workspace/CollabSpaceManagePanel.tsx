import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  Cpu,
  FileText,
  Globe,
  KeyRound,
  Laptop,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  Minus,
  Monitor,
  MoreHorizontal,
  PauseCircle,
  Pin,
  PinOff,
  PlayCircle,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AgentCategory,
  CommunityPost,
  CommunityPostType,
  CommunityZone,
  ComputeNode,
  ExpertAgent,
  HumanExpert,
  MarketSkill,
  NodeOsType,
  PrincipalRoleType,
  SkillKind,
  SpaceJoinApplication,
  SpaceMemberRole,
  SpaceSharedNode,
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

const POST_DISTRIBUTION_META: {
  id: CommunityPostType;
  label: string;
  barCls: string;
}[] = [
  { id: 'project', label: '项目', barCls: 'bg-blue-600' },
  { id: 'event', label: '活动', barCls: 'bg-violet-500' },
  { id: 'agn_recommend', label: 'Agents', barCls: 'bg-indigo-500' },
  { id: 'skill_share', label: 'Skill', barCls: 'bg-emerald-500' },
  { id: 'announcement', label: '公告', barCls: 'bg-amber-500' },
  { id: 'discussion', label: '讨论', barCls: 'bg-slate-400' },
];

type CommunityDetailTab = 'overview' | 'members' | 'nodes' | 'services' | 'content';
type ServiceSubTab = 'agents' | 'skills';
type AddNodeSource = 'share_mine' | 'mount_private' | 'rent_cloud';

const OS_META: Record<
  NodeOsType,
  { label: string; short: string; defaultVer: string; icon: typeof Server }
> = {
  linux: { label: 'Linux', short: 'Linux', defaultVer: 'Ubuntu 24.04 LTS', icon: Server },
  macos: { label: 'macOS', short: 'macOS', defaultVer: 'macOS Sequoia 15.2', icon: Laptop },
  win11: { label: 'Windows 11', short: 'Win11', defaultVer: 'Windows 11 Pro 24H2', icon: Monitor },
};

const ROLE_LABELS: Record<SpaceMemberRole, { label: string; cls: string }> = {
  owner: { label: '主理人', cls: 'text-blue-700 bg-blue-50 border-blue-200' },
  admin: { label: '管理员', cls: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  member: { label: '成员', cls: 'text-slate-600 bg-slate-100 border-slate-200' },
};

const POST_TYPE_LABELS: Record<CommunityPostType, { label: string; cls: string }> = {
  announcement: { label: '公告', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  project: { label: '项目', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  event: { label: '活动', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  skill_share: { label: 'Skill', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  agn_recommend: { label: 'Agents', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  discussion: { label: '讨论', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const CLI_CHOICES = ['Claude Code', 'Antigravity', 'Codex', 'Gemini CLI', 'Qoder'];

interface CollabSpaceManagePanelProps {
  zone: CommunityZone;
  canManage?: boolean;
  isJoined?: boolean;
  hasPendingApplication?: boolean;
  sharedNodes: SpaceSharedNode[];
  myComputeNodes: ComputeNode[];
  allAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  communityPosts: CommunityPost[];
  zoneProjects?: ZoneProjectOpportunity[];
  spaceApplications: SpaceJoinApplication[];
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
  onResolveApplication?: (applicationId: string, decision: 'approved' | 'rejected') => void;
  onUpdateInviteCode?: (zoneId: string, newCode: string) => void;
  onAddSharedNode: (
    zoneId: string,
    input: {
      name: string;
      os: NodeOsType;
      osVersion: string;
      origin: 'private' | 'cloud';
      region: string;
      cpuCores: number;
      memoryGb: number;
      gpuSpec?: string;
      supportedClis: string[];
      sharedSandboxQuota: number;
      accessPolicy: 'all_members' | 'admins_only';
      monthlyCostUsd: number;
    },
  ) => void;
  onToggleSharedNodeStatus: (nodeId: string) => void;
  onUpdateSharedNode: (
    nodeId: string,
    patch: Partial<Pick<SpaceSharedNode, 'sharedSandboxQuota' | 'accessPolicy'>>,
  ) => void;
  onRemoveSharedNode: (nodeId: string) => void;
  onToggleSpaceAgentOnline: (zoneId: string, agentId: string) => void;
  onPublishAgentToSpace: (zoneId: string, agentId: string) => void;
  onRemoveAgentFromSpace: (zoneId: string, agentId: string) => void;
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
  marketSkills?: MarketSkill[];
  onToggleZoneSkillDistribution?: (zoneId: string, skillId: string) => void;
  onCreateSpaceSkill?: (input: {
    name: string;
    summary: string;
    kind: SkillKind;
    category: AgentCategory;
    priceUsd?: number;
    compatibleRuntimes?: string[];
    zoneIds?: string[];
    bindAgentIds?: string[];
  }) => string;
}

export function CollabSpaceManagePanel({
  zone,
  canManage = true,
  isJoined = true,
  hasPendingApplication = false,
  sharedNodes,
  myComputeNodes,
  allAgents,
  humanExperts,
  communityPosts,
  zoneProjects = [],
  spaceApplications,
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
  onAddSharedNode,
  onToggleSharedNodeStatus,
  onUpdateSharedNode,
  onRemoveSharedNode,
  onToggleSpaceAgentOnline,
  onPublishAgentToSpace,
  onRemoveAgentFromSpace,
  onTogglePinPost,
  onDeletePost,
  onCreatePost,
  marketSkills = [],
  onToggleZoneSkillDistribution,
  onCreateSpaceSkill,
}: CollabSpaceManagePanelProps) {
  const [activeTab, setActiveTab] = useState<CommunityDetailTab>('overview');
  const [serviceSubTab, setServiceSubTab] = useState<ServiceSubTab>('agents');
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
  const [customMemberName, setCustomMemberName] = useState('');
  const [customMemberTitle, setCustomMemberTitle] = useState('');
  const [customMemberRole, setCustomMemberRole] = useState<SpaceMemberRole>('member');

  // Shared node create state
  const [showAddNodeBox, setShowAddNodeBox] = useState(false);
  const [nodeSource, setNodeSource] = useState<AddNodeSource>('share_mine');
  const [pickedMyNodeId, setPickedMyNodeId] = useState<string>(myComputeNodes[0]?.id || '');
  const [newNodeOs, setNewNodeOs] = useState<NodeOsType>('linux');
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeRegion, setNewNodeRegion] = useState('华东-上海企业共享区');
  const [newNodeCpu, setNewNodeCpu] = useState(16);
  const [newNodeMem, setNewNodeMem] = useState(64);
  const [newNodeQuota, setNewNodeQuota] = useState(4);
  const [newNodePolicy, setNewNodePolicy] = useState<'all_members' | 'admins_only'>('all_members');
  const [newNodeClis, setNewNodeClis] = useState<string[]>(['Claude Code', 'Codex']);

  // Publish Agent to Community Market state
  const [agentToPublishId, setAgentToPublishId] = useState<string>('');

  // Content Management Announcement composer state
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPinned, setAnnPinned] = useState(true);

  // Community Skills / MCP custom creation state
  const [showNewSkillForm, setShowNewSkillForm] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillKind, setNewSkillKind] = useState<SkillKind>('skill');
  const [newSkillCategory, setNewSkillCategory] = useState<AgentCategory>('engineering');
  const [newSkillPrice, setNewSkillPrice] = useState(0);
  const [newSkillSummary, setNewSkillSummary] = useState('');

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

  const spaceNodes = sharedNodes.filter((n) => n.zoneId === zone.id);
  const onlineSpaceNodes = spaceNodes.filter((n) => n.status === 'online').length;
  const totalSharedSandboxes = spaceNodes
    .filter((n) => n.status === 'online')
    .reduce((s, n) => s + n.sharedSandboxQuota, 0);

  const suspendedSet = new Set(zone.suspendedAgentIds || []);
  const publishedAgents = allAgents.filter((a) => a.listedZoneIds.includes(zone.id));
  const onlineAgentCount = publishedAgents.filter((a) => !suspendedSet.has(a.id)).length;
  const offlineAgentCount = publishedAgents.length - onlineAgentCount;
  const publishableAgents = allAgents.filter((a) => !a.listedZoneIds.includes(zone.id));

  const zoneSkills = marketSkills.filter((s) => s.zoneIds.includes(zone.id));
  const zonePlatformSkillsCount = zoneSkills.filter((s) => s.origin === 'platform').length;
  const zoneCustomSkillsCount = zoneSkills.length - zonePlatformSkillsCount;
  const importablePlatformSkills = marketSkills.filter(
    (s) => s.origin === 'platform' && !s.zoneIds.includes(zone.id),
  );

  const zonePosts = communityPosts
    .filter((p) => p.zoneId === zone.id)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  const pinnedPostsCount = zonePosts.filter((p) => Boolean(p.pinned)).length;
  const openProjectsCount = zoneProjects.filter(
    (p) => p.zoneId === zone.id && p.status === 'open',
  ).length;

  const zoneHumans = useMemo(
    () => humanExperts.filter((h) => h.zoneIds.includes(zone.id)),
    [humanExperts, zone.id],
  );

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
      skill_share: 0,
      agn_recommend: 0,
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
          setServiceSubTab('agents');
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

    // 3. Skills / MCP releases
    zoneSkills.slice(0, 2).forEach((sk) => {
      items.push({
        id: `tick_skill_${sk.id}`,
        dimension: 'skill',
        label: sk.kind === 'mcp' ? 'MCP 能力' : 'Skill 上新',
        title: sk.name,
        meta: sk.summary,
        metric: `${sk.installs} 安装`,
        actionLabel: canManage ? '管理能力' : communityActionLabel,
        actionTone: canManage ? 'slate' : isJoined ? 'blue' : 'slate',
        onAction: canManage
          ? () => {
              setActiveTab('services');
              setServiceSubTab('skills');
            }
          : canTriggerCommunityAction
            ? openCommunityOrJoin
            : undefined,
      });
    });

    // 4. Community shares, events, recommendations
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
    zoneSkills,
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

  const memberAccessibleNodes = useMemo(
    () =>
      canManage
        ? spaceNodes
        : spaceNodes.filter((n) => n.accessPolicy === 'all_members' && n.status === 'online'),
    [canManage, spaceNodes],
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
      tabs.push({
        id: 'members',
        label: '成员与申请',
        count: pendingZoneApps.length > 0 ? `${pendingZoneApps.length} 待审` : `${members.length}`,
        alert: pendingZoneApps.length > 0,
        icon: Users,
      });
    }

    if (canManage || (isJoined && memberAccessibleNodes.length > 0)) {
      tabs.push({
        id: 'nodes',
        label: '社区资源',
        count: canManage ? `${onlineSpaceNodes}/${spaceNodes.length}` : `${memberAccessibleNodes.length}`,
        icon: Server,
      });
    }

    if (canManage) {
      tabs.push(
        {
          id: 'services',
          label: '服务管理',
          count: `${onlineAgentCount + zoneSkills.length}`,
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
    canManage,
    memberAccessibleNodes.length,
    members.length,
    onlineAgentCount,
    onlineSpaceNodes,
    pendingZoneApps.length,
    spaceNodes.length,
    zonePosts.length,
    zoneSkills.length,
  ]);

  const effectiveTab: CommunityDetailTab = visibleTabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'overview';

  const renderZoneKindIcon = () => {
    if (zone.kind === 'official') return <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    if (zone.privateScope === 'enterprise') {
      return <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    }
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

  const toggleCliChoice = (cliName: string) => {
    setNewNodeClis((prev) =>
      prev.includes(cliName)
        ? prev.length > 1
          ? prev.filter((c) => c !== cliName)
          : prev
        : [...prev, cliName],
    );
  };

  const handleAddNodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (nodeSource === 'share_mine') {
      const picked = myComputeNodes.find((n) => n.id === pickedMyNodeId);
      if (!picked) return;
      const clis =
        picked.installedClis.length > 0
          ? picked.installedClis.map((c) => c.runtimeAgent)
          : ['Claude Code'];
      const totalQuota = Math.max(
        2,
        picked.installedClis.reduce((s, c) => s + c.concurrency, 0) || newNodeQuota,
      );
      onAddSharedNode(zone.id, {
        name: newNodeName.trim() || `${picked.name}（社区共享）`,
        os: picked.os,
        osVersion: picked.osVersion,
        origin: picked.origin,
        region: picked.region,
        cpuCores: picked.cpuCores,
        memoryGb: picked.memoryGb,
        gpuSpec: picked.gpuSpec,
        supportedClis: clis,
        sharedSandboxQuota: totalQuota,
        accessPolicy: newNodePolicy,
        monthlyCostUsd: picked.monthlyCostUsd,
      });
    } else {
      const isCloud = nodeSource === 'rent_cloud';
      onAddSharedNode(zone.id, {
        name:
          newNodeName.trim() ||
          `${zone.shortCode} 共享${OS_META[newNodeOs].short}节点`,
        os: newNodeOs,
        osVersion: OS_META[newNodeOs].defaultVer,
        origin: isCloud ? 'cloud' : 'private',
        region: newNodeRegion.trim() || (isCloud ? '华东-上海云区' : '企业内网共享机房'),
        cpuCores: newNodeCpu,
        memoryGb: newNodeMem,
        supportedClis: newNodeClis,
        sharedSandboxQuota: newNodeQuota,
        accessPolicy: newNodePolicy,
        monthlyCostUsd: isCloud ? Math.round(newNodeCpu * 4.5 + newNodeMem * 0.3) : 0,
      });
    }
    setNewNodeName('');
    setShowAddNodeBox(false);
  };

  const handlePublishSelectedAgent = () => {
    const targetId = agentToPublishId || publishableAgents[0]?.id;
    if (!targetId) return;
    onPublishAgentToSpace(zone.id, targetId);
    setAgentToPublishId('');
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

  const handleCreateCommunitySkill = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateSpaceSkill || !newSkillName.trim() || !newSkillSummary.trim()) return;
    onCreateSpaceSkill({
      name: newSkillName.trim(),
      summary: newSkillSummary.trim(),
      kind: newSkillKind,
      category: newSkillCategory,
      priceUsd: Math.max(0, Math.round(Number(newSkillPrice) || 0)),
      zoneIds: [zone.id],
    });
    setNewSkillName('');
    setNewSkillSummary('');
    setNewSkillPrice(0);
    setShowNewSkillForm(false);
  };

  const hasOverflowActions = Boolean(
    !zone.comingSoon ||
      onOpenCreateCommunity ||
      (canManage && zone.createdByMe && onRequestDeleteZone) ||
      (!canManage && isJoined && zone.kind === 'private' && onLeaveZone),
  );

  return (
    <div className="space-y-4 pb-8">
      {/* Scheme 2 Single-Layer Merged Community Header: Switcher Title + Quiet Meta (Left) | More + Single Primary CTA + Overflow Menu (Right) */}
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-xs pt-3.5 pb-3 border-b border-slate-200/80 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="mt-0.5 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>返回</span>
              </button>
            )}
            <span
              className="w-10 h-10 rounded-lg text-xs font-bold text-white inline-flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: zone.accentColor }}
            >
              {zone.shortCode}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {titleSwitcherSlot ? (
                  titleSwitcherSlot
                ) : (
                  <h2 className="text-base font-bold text-slate-950 truncate">{zone.name}</h2>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                  {renderZoneKindIcon()}
                  <span>{zone.typeLabel}</span>
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-xs text-slate-500">
                  {zone.kind === 'official' ? '平台官方运营' : `主理人：${zone.principalName}`}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-1">
                {zone.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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

        {/* ================= TAB 0: COMMUNITY OVERVIEW (SEAMLESS HAIRLINE-DIVIDED CANVAS) ================= */}
        {effectiveTab === 'overview' ? (
          <div className="divide-y divide-slate-200/80">
            {/* Band 1: Standalone Rotating Activity & Governance Component with Breathing Space */}
            {tickerItems.length > 0 && (
              <div className="px-5 py-4 bg-slate-50/40">
                <CommunityDynamicTicker key={zone.id} items={tickerItems} />
              </div>
            )}

            {/* Band 2: 4-Column Tabular KPI Strip + Core Direction Sub-band */}
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">社区成员</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
                  {Math.max(zone.memberCount, members.length).toLocaleString('en-US')}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  {canManage
                    ? `${members.filter((m) => m.role !== 'member').length} 位管理 · ${pendingZoneApps.length} 待审`
                    : `${totalTypedMembers} 位活跃 FDE / AIBuilder / OPC`}
                </div>
              </div>
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">在线 Agents</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
                  {onlineAgentCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  {zoneSkills.length} Skills / MCP
                </div>
              </div>
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">
                  {spaceNodes.length > 0 ? '共享算力与项目' : '开放项目'}
                </div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
                  {spaceNodes.length > 0 ? `${onlineSpaceNodes}/${spaceNodes.length}` : openProjectsCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  {spaceNodes.length > 0
                    ? `${totalSharedSandboxes} 沙箱 · ${openProjectsCount} 开放项目`
                    : '开放协作撮合'}
                </div>
              </div>
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">社区动态</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
                  {zonePosts.length}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                  {pinnedPostsCount} 条置顶公告
                </div>
              </div>
            </div>
              <div className="px-5 py-2.5 bg-slate-50/60 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-slate-700">核心方向：</span>
                  <span>{zone.focusDomains.join(' · ')}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {zone.regionCulture || (zone.kind === 'official' ? '官方默认社区' : '私有协作社区')}
                </div>
              </div>
            </div>

            {/* Band 3: 2-Column Clean Distributions (Separated by Hairline Divider, Zero Nested Cards) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80">
              {/* Left: Principal Info & Member Role Distribution */}
              <div className="p-5 space-y-5">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">社区主理人</div>
                <div className="flex items-center gap-3">
                  {principalExpert ? (
                    <EntityAvatar
                      kind="human"
                      code={principalExpert.avatarInitials}
                      accent={principalExpert.avatarAccent}
                      size="md"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 inline-flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-slate-950 truncate">
                        {zone.kind === 'official' ? 'AgentNexus 官方运营' : zone.principalName}
                      </span>
                      {principalExpert && (
                        <span className="text-xs font-medium text-slate-500 shrink-0">
                          {PRINCIPAL_ROLE_META[principalExpert.principalType].shortLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {principalExpert
                        ? `${DOMAIN_CATEGORY_LABELS[principalExpert.category]} · ${principalExpert.outsourcingDomain || principalExpert.title}`
                        : zone.kind === 'official'
                          ? '官方默认开放社区 · 无需申请自动加入'
                          : `${zone.typeLabel} · 社区运营与准入治理`}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">成员角色分布</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    公开档案 {totalTypedMembers} 人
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
                          style={{ width: `${(roleBreakdown.aibuilder / totalTypedMembers) * 100}%` }}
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
                <div className="grid grid-cols-3 gap-3 pt-1">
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
                      <div key={item.id} className="space-y-0.5">
                        <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <span className={`w-2 h-2 rounded-xs shrink-0 ${item.dotCls}`} />
                          <span>{item.label}</span>
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {item.count}
                          <span className="text-[11px] font-normal text-slate-400 ml-1">({pct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </div>

              {/* Right: Content & Agent Distribution */}
              <div className="p-5 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">社区内容分布</span>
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
                <div className="grid grid-cols-3 gap-y-2.5 gap-x-3 pt-1">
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

              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">Agents 与能力分布</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {onlineAgentCount} 在线 · {zoneSkills.length} Skills/MCP · {spaceNodes.length} 节点
                  </span>
                </div>
                {agentCategoryBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400">当前暂无在线 Agent 分类统计。</p>
                ) : (
                  <div className="space-y-2">
                    {agentCategoryBreakdown.slice(0, 4).map(([label, cnt]) => {
                      const pct =
                        onlineAgents.length > 0
                          ? Math.round((cnt / onlineAgents.length) * 100)
                          : 0;
                      return (
                        <div key={label} className="flex items-center gap-3 text-xs">
                          <span className="w-24 text-slate-600 truncate shrink-0">{label}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-slate-700 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono tabular-nums text-slate-700 shrink-0">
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
          <div className="p-5 space-y-4">
            {/* ================= TAB 1: MEMBERS & JOIN APPLICATIONS (PRINCIPAL/ADMIN) ================= */}
            {canManage && effectiveTab === 'members' && (
        <div className="space-y-4">
          {/* Pending Join Applications Queue */}
          {pendingZoneApps.length > 0 && onResolveApplication && (
            <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <UserCheck className="w-4 h-4 text-amber-700" />
                  <span>待审批的社区加入申请（{pendingZoneApps.length}）</span>
                </div>
                <span className="text-[11px] text-amber-800/80">
                  同意后自动加入成员列表并同步通知 Nexa 助理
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
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveApplication(app.id, 'approved')}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>同意加入</span>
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              主理人统一管理「{zone.name}」的成员准入与权限，支持审批外部加入申请、主动邀请成员、指定管理员与移出社区。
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
            subtitle="从平台专家快速邀请，或直接录入同事/合伙人信息加入本私有社区"
            icon={<UserPlus className="w-4 h-4 text-slate-700" />}
            maxWidthClass="max-w-2xl"
          >
            <div className="space-y-4">
              {/* Quick Invite from Platform Experts */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900">从平台专家 / 协作者快速邀请</div>
                {invitableExperts.length === 0 ? (
                  <div className="text-xs text-slate-400">全部已知专家均已加入该私有社区。</div>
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
                              role: 'member',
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
                  邀请新成员（同事 / OPC 合伙人）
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
                    <option value="member">角色：普通成员</option>
                    <option value="admin">角色：社区管理员</option>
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
              const isOwner = mem.role === 'owner';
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
                    {!isOwner ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMemberRole(
                              zone.id,
                              mem.id,
                              mem.role === 'admin' ? 'member' : 'admin',
                            )
                          }
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          <Shield className="w-3 h-3 text-indigo-600" />
                          <span>{mem.role === 'admin' ? '降为成员' : '设为管理员'}</span>
                        </button>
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
                        <span>主理人最高权限</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: COMMUNITY RESOURCES (READ-ONLY FOR MEMBERS / MANAGE FOR PRINCIPAL) ================= */}
      {effectiveTab === 'nodes' && !canManage && (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {memberAccessibleNodes.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              当前社区暂无向普通成员开放的共享算力节点。
            </div>
          ) : (
            memberAccessibleNodes.map((node) => {
              const OsIcon = OS_META[node.os].icon;
              return (
                <div
                  key={node.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <OsIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{node.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                        {node.osVersion} · {node.cpuCores}C / {node.memoryGb}GB · {node.region}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        支持 CLI：{node.supportedClis.join(' / ')}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
                    已用 {node.usedSandboxes}/{node.sharedSandboxQuota} 并发沙箱
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {canManage && effectiveTab === 'nodes' && (
        <div className="space-y-4">
          {/* Invite Code & Access Control Strip */}
          {onUpdateInviteCode && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  <span>社区准入邀请码</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  成员输入邀请码可直接加入本私有社区；未持有邀请码的外部用户可提交申请由主理人审批。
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
              为「{zone.name}」配置社区共享算力与 Agent 运行资源，支持共享个人节点、挂载企业内网设备或租用云端节点，并控制并发沙箱配额与成员访问权限。
            </div>
            <button
              type="button"
              onClick={() => setShowAddNodeBox(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>接入社区共享节点</span>
            </button>
          </div>

          <ModalShell
            open={showAddNodeBox}
            onClose={() => setShowAddNodeBox(false)}
            icon={<Server className="w-4 h-4 text-blue-600" />}
            title="接入社区共享节点"
            subtitle={`目标社区：${zone.name} · 支持共享个人节点、挂载私有设备或租用云节点`}
            maxWidthClass="max-w-xl"
            onSubmit={handleAddNodeSubmit}
            footer={
              <>
                <span className="text-[11px] text-slate-500">
                  接入后可在节点列表随时调整并发沙箱配额与成员权限
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowAddNodeBox(false)}
                    className="h-8 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    确认接入共享节点
                  </button>
                </div>
              </>
            }
          >
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'share_mine',
                      label: '共享我的节点',
                      desc: '从空间一键共享',
                    },
                    {
                      id: 'mount_private',
                      label: '挂载企业私有节点',
                      desc: '接入团队 Win11/Linux/Mac',
                    },
                    {
                      id: 'rent_cloud',
                      label: '租用社区云端节点',
                      desc: '社区统一按月租用云主机',
                    },
                  ] as { id: AddNodeSource; label: string; desc: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNodeSource(opt.id)}
                    className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      nodeSource === opt.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50/70 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        nodeSource === opt.id ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>

              {nodeSource === 'share_mine' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={pickedMyNodeId}
                    onChange={(e) => setPickedMyNodeId(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none"
                  >
                    {myComputeNodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name} ({n.cpuCores}C/{n.memoryGb}G)
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newNodeName}
                    onChange={(e) => setNewNodeName(e.target.value)}
                    placeholder="社区内显示名称（可选）"
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                  <select
                    value={newNodePolicy}
                    onChange={(e) =>
                      setNewNodePolicy(e.target.value as 'all_members' | 'admins_only')
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  >
                    <option value="all_members">权限：全体社区成员可用</option>
                    <option value="admins_only">权限：仅管理员可用</option>
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      value={newNodeName}
                      onChange={(e) => setNewNodeName(e.target.value)}
                      placeholder="共享节点名称（如：研发共享 Linux-02）"
                      className="sm:col-span-2 h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    />
                    <select
                      value={newNodeOs}
                      onChange={(e) => setNewNodeOs(e.target.value as NodeOsType)}
                      className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    >
                      <option value="linux">系统：Linux</option>
                      <option value="macos">系统：macOS</option>
                      <option value="win11">系统：Windows 11</option>
                    </select>
                    <input
                      type="text"
                      value={newNodeRegion}
                      onChange={(e) => setNewNodeRegion(e.target.value)}
                      placeholder="区域 / 机房位置"
                      className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <label className="text-[11px] text-slate-600 space-y-1">
                      <span>CPU 核数</span>
                      <input
                        type="number"
                        min={4}
                        max={128}
                        value={newNodeCpu}
                        onChange={(e) => setNewNodeCpu(Number(e.target.value))}
                        className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-mono text-slate-900"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600 space-y-1">
                      <span>内存 (GB)</span>
                      <input
                        type="number"
                        min={8}
                        max={512}
                        value={newNodeMem}
                        onChange={(e) => setNewNodeMem(Number(e.target.value))}
                        className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-mono text-slate-900"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600 space-y-1">
                      <span>共享并发沙箱数</span>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={newNodeQuota}
                        onChange={(e) => setNewNodeQuota(Number(e.target.value))}
                        className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-mono text-slate-900"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600 space-y-1">
                      <span>成员访问权限</span>
                      <select
                        value={newNodePolicy}
                        onChange={(e) =>
                          setNewNodePolicy(e.target.value as 'all_members' | 'admins_only')
                        }
                        className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-900"
                      >
                        <option value="all_members">全体成员可用</option>
                        <option value="admins_only">仅管理员可用</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-600 font-semibold mr-1">预装 Agent CLI：</span>
                    {CLI_CHOICES.map((cli) => {
                      const active = newNodeClis.includes(cli);
                      return (
                        <button
                          key={cli}
                          type="button"
                          onClick={() => toggleCliChoice(cli)}
                          className={`px-2 py-0.5 rounded-md border font-medium cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {cli}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          </ModalShell>

          {spaceNodes.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 bg-white space-y-2.5">
              <p className="text-sm font-medium text-slate-700">
                当前私有社区尚未配置共享节点
              </p>
              <button
                type="button"
                onClick={() => setShowAddNodeBox(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>接入首个共享节点</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 @[920px]:grid-cols-2 gap-4">
              {spaceNodes.map((node) => {
                const osMeta = OS_META[node.os];
                const OsIcon = osMeta.icon;
                const isOnline = node.status === 'online';
                return (
                  <article
                    key={node.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                          <OsIcon className="w-4 h-4 text-blue-600" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                              {node.name}
                            </h3>
                            <span
                              className={`text-[11px] font-semibold ${
                                isOnline ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              · {isOnline ? '在线共享' : '已暂停'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {node.osVersion} · {node.region} ·{' '}
                            {node.origin === 'cloud'
                              ? `云端租用 $${node.monthlyCostUsd}/月`
                              : '自有设备共享'}
                          </div>
                        </div>
                      </div>

                      <select
                        value={node.accessPolicy}
                        onChange={(e) =>
                          onUpdateSharedNode(node.id, {
                            accessPolicy: e.target.value as 'all_members' | 'admins_only',
                          })
                        }
                        aria-label="共享节点访问权限"
                        className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 focus:outline-none"
                      >
                        <option value="all_members">全体成员可用</option>
                        <option value="admins_only">仅管理员可用</option>
                      </select>
                    </div>

                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-mono font-semibold text-slate-800">
                          {node.cpuCores} vCPU · {node.memoryGb} GB RAM
                          {node.gpuSpec ? ` · ${node.gpuSpec}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          支持 CLI：{node.supportedClis.join(' / ')}
                        </div>
                      </div>

                      {/* Shared Sandbox Quota Stepper */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] text-slate-500 mr-0.5">共享沙箱</span>
                        <button
                          type="button"
                          disabled={node.sharedSandboxQuota <= Math.max(1, node.usedSandboxes)}
                          onClick={() =>
                            onUpdateSharedNode(node.id, {
                              sharedSandboxQuota: Math.max(
                                Math.max(1, node.usedSandboxes),
                                node.sharedSandboxQuota - 1,
                              ),
                            })
                          }
                          aria-label="减少共享沙箱配额"
                          className="w-6 h-6 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-[54px] text-center font-mono tabular-nums font-bold text-slate-900">
                          {node.usedSandboxes}/{node.sharedSandboxQuota}
                        </span>
                        <button
                          type="button"
                          disabled={node.sharedSandboxQuota >= 32}
                          onClick={() =>
                            onUpdateSharedNode(node.id, {
                              sharedSandboxQuota: Math.min(32, node.sharedSandboxQuota + 1),
                            })
                          }
                          aria-label="增加共享沙箱配额"
                          className="w-6 h-6 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleSharedNodeStatus(node.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        {isOnline ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>暂停共享</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>恢复上线</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveSharedNode(node.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{node.origin === 'cloud' ? '退租释放' : '移除节点'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: UNIFIED SERVICE MANAGEMENT (AGENTS + SKILLS / MCP) ================= */}
      {canManage && effectiveTab === 'services' && (
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/70">
            <button
              type="button"
              onClick={() => setServiceSubTab('agents')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                serviceSubTab === 'agents'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Agents ({onlineAgentCount}/{publishedAgents.length})
            </button>
            <button
              type="button"
              onClick={() => setServiceSubTab('skills')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                serviceSubTab === 'skills'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Skills / MCP ({zoneSkills.length})
            </button>
          </div>

          {serviceSubTab === 'agents' && (
            <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900">社区服务市场管理：</span>
              管理已上架到「{zone.name}」服务市场的 Agents。点击「下线停服」可立即暂停在本社区服务市场的曝光与接单，随时一键恢复上线或移出本社区。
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
                当前私有社区服务市场尚未上架任何 Agent
              </p>
              <p className="text-xs text-slate-400">
                请在上方选择 Agent 上架到本社区，或在「Agents」创建自建 Agent 时勾选上架本社区。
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
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              isSuspended
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSuspended ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                            />
                            <span>{isSuspended ? '已下线（停服）' : '在线服务中'}</span>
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

          {serviceSubTab === 'skills' && (
            <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900">社区 Skills / MCP 双轨供给：</span>
              可一键引入 <strong className="text-blue-700">平台官方维护</strong> 的高阶 Skill / MCP 在「{zone.name}」进行分销（成员购买后本社区自动获得 <span className="font-mono font-semibold text-emerald-700">20%</span> 渠道分润），也可发布社区自建专属能力包供成员装配。
            </div>
            {onCreateSpaceSkill && (
              <button
                type="button"
                onClick={() => setShowNewSkillForm(true)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新建社区自建 Skill / MCP</span>
              </button>
            )}
          </div>

          {onCreateSpaceSkill && (
            <ModalShell
              open={showNewSkillForm}
              onClose={() => setShowNewSkillForm(false)}
              title="新建社区自建 Skill / MCP"
              subtitle={`创建并上架社区专属能力包到「${zone.name}」`}
              icon={<Sparkles className="w-4 h-4 text-slate-700" />}
              maxWidthClass="max-w-xl"
              onSubmit={handleCreateCommunitySkill}
              footer={
                <>
                  <button
                    type="button"
                    onClick={() => setShowNewSkillForm(false)}
                    className="h-8 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    创建并上架社区市场
                  </button>
                </>
              }
            >
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    能力包名称 *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSkillName}
                    onChange={(e) => setNewSkillName(e.target.value)}
                    placeholder="如：社区合规审计 Skill"
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      能力类型
                    </label>
                    <select
                      value={newSkillKind}
                      onChange={(e) => setNewSkillKind(e.target.value as SkillKind)}
                      className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    >
                      <option value="skill">SKILL 规范包</option>
                      <option value="mcp">MCP 工具服务</option>
                      <option value="workflow">工作流模板包</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      适用类目
                    </label>
                    <select
                      value={newSkillCategory}
                      onChange={(e) => setNewSkillCategory(e.target.value as AgentCategory)}
                      className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                    >
                      <option value="engineering">研发开发</option>
                      <option value="architecture">架构审查</option>
                      <option value="qa">测试质量</option>
                      <option value="product">产品策划</option>
                      <option value="design">设计体验</option>
                      <option value="media">自媒体运营</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    能力简介与适用场景 *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={newSkillSummary}
                    onChange={(e) => setNewSkillSummary(e.target.value)}
                    placeholder="供社区成员识别与装配的能力说明..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    买断价（USD，0 表示免费）
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={newSkillPrice}
                    onChange={(e) => setNewSkillPrice(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </ModalShell>
          )}

          {/* Currently Listed Skills / MCP in This Community */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">
                本社区已上架的 Skills / MCP（{zoneSkills.length}）
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                平台官方分销 {zonePlatformSkillsCount} · 自建/共创 {zoneCustomSkillsCount}
              </span>
            </div>

            {zoneSkills.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-slate-300 bg-white text-xs text-slate-500">
                本社区尚未上架任何 Skill / MCP，可从下方引入平台官方能力包进行分销，或新建自建能力包。
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                {zoneSkills.map((skill) => {
                  const isPlatform = skill.origin === 'platform';
                  const sharePct = skill.distributionSharePct ?? 20;
                  return (
                    <div
                      key={skill.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono font-semibold text-slate-700">
                            {skill.kind === 'mcp'
                              ? 'MCP'
                              : skill.kind === 'workflow'
                                ? 'WORKFLOW'
                                : 'SKILL'}
                          </span>
                          {isPlatform ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-semibold text-blue-700">
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>平台官方分销 · 分润 {sharePct}%</span>
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
                              {skill.origin === 'custom' ? '团队自建' : '社区共创'}
                            </span>
                          )}
                          <span className="text-xs font-bold text-slate-900">{skill.name}</span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {(skill.priceUsd ?? 0) > 0 ? `$${skill.priceUsd}` : '免费'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-1">{skill.summary}</p>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {skill.slug} · {skill.authorName} · {skill.installs} 安装
                        </div>
                      </div>

                      {onToggleZoneSkillDistribution && (
                        <button
                          type="button"
                          onClick={() => onToggleZoneSkillDistribution(zone.id, skill.id)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-[11px] font-semibold text-slate-600 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{isPlatform ? '停止分销' : '下架移出'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Import AGN Platform Official Skills for Community Distribution */}
          {onToggleZoneSkillDistribution && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  从平台官方库引入分销（{importablePlatformSkills.length} 可引入）
                </span>
                <span className="text-[11px] text-blue-700 font-medium">
                  官方统一维护更新 · 社区成交享 20% 渠道分润
                </span>
              </div>

              {importablePlatformSkills.length === 0 ? (
                <div className="py-6 text-center rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                  全部平台官方维护的 Skills / MCP 均已引入本社区分销。
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {importablePlatformSkills.map((skill) => {
                    const sharePct = skill.distributionSharePct ?? 20;
                    const price = skill.priceUsd ?? 0;
                    const estCommission = Math.round((price * sharePct) / 100);
                    return (
                      <div
                        key={skill.id}
                        className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-semibold text-blue-700 shrink-0">
                                平台官方
                              </span>
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {skill.name}
                              </span>
                            </div>
                            <span className="text-xs font-mono font-bold text-slate-900 shrink-0">
                              {price > 0 ? `$${price}` : '免费'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                            {skill.summary}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-emerald-700 font-medium">
                            {price > 0
                              ? `分销每单分润 $${estCommission} (${sharePct}%)`
                              : '官方免费标准包 · 提升社区活跃'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleZoneSkillDistribution(zone.id, skill.id)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            <span>引入本社区分销</span>
                          </button>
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
                    placeholder="如：【公告】本周新增共享算力配额与项目协作规则"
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
                可点击右上角「发布社区公告」向社区成员同步规则或最新资源动态。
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
