import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AgentCategory,
  CommunityPost,
  CommunityPostType,
  CommunityZone,
  ComputeNode,
  ExpertAgent,
  ExpertRelationType,
  HumanExpert,
  MarketSkill,
  NodeOsType,
  PrivateCommunityScope,
  SkillKind,
  SpaceJoinApplication,
  SpaceMemberRole,
  SpaceSharedNode,
  TeamExpertMembership,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { ModalShell } from '../shared/UiPrimitives';
import { CollabSpaceManagePanel } from './CollabSpaceManagePanel';

const ZONE_ACCENT_PALETTE = [
  '#0f172a',
  '#0f766e',
  '#1d4ed8',
  '#7c3aed',
  '#0284c7',
  '#059669',
  '#d97706',
  '#4338ca',
];

interface CollabSpacesPanelProps {
  mode: 'my' | 'manage' | 'discover';
  zones: CommunityZone[];
  joinedZoneIds: string[];
  activeZoneId: string;
  managedZoneId: string | null;
  agents: ExpertAgent[];
  communityPosts: CommunityPost[];
  zoneProjects: ZoneProjectOpportunity[];
  sharedNodes: SpaceSharedNode[];
  myComputeNodes: ComputeNode[];
  humanExperts: HumanExpert[];
  spaceApplications: SpaceJoinApplication[];
  searchKeyword: string;
  kindFilter: 'all' | 'official' | 'private';
  roleFilter?: 'all' | 'managed' | 'joined';
  pendingApplicationsCount?: number;
  onOpenAssistant?: () => void;
  createDrawerOpen: boolean;
  onChangeCreateDrawerOpen: (open: boolean) => void;
  onCreateZone: (input: {
    name: string;
    shortCode: string;
    privateScope: PrivateCommunityScope;
    regionCulture: string;
    tagline: string;
    focusDomains: string[];
    accentColor: string;
    inviteCode?: string;
  }) => string;
  onToggleJoinZone: (zoneId: string) => void;
  onApplyToJoinZone?: (zoneId: string, note: string) => void;
  onResolveSpaceApplication?: (applicationId: string, decision: 'approved' | 'rejected') => void;
  onUpdateZoneInviteCode?: (zoneId: string, newCode: string) => void;
  onDeleteZone: (zoneId: string) => void;
  onEnterZoneCommunity: (zoneId: string) => void;
  onEnterZoneMarket: (zoneId: string) => void;
  onSwitchToDiscover: () => void;
  onOpenSpaceManage: (zoneId: string) => void;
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
  onAddSpaceSharedNode: (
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
  onToggleSpaceSharedNodeStatus: (nodeId: string) => void;
  onUpdateSpaceSharedNode: (
    nodeId: string,
    patch: Partial<Pick<SpaceSharedNode, 'sharedSandboxQuota' | 'accessPolicy'>>,
  ) => void;
  onRemoveSpaceSharedNode: (nodeId: string) => void;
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
  teamExperts?: TeamExpertMembership[];
  onOpenHumanDm?: (expertId: string) => void;
  onInviteTeamExpert?: (input: {
    expertId: string;
    relation: ExpertRelationType;
    targetWorkspaceId?: string;
    sourceZoneId?: string;
    outsourcingScope?: string;
  }) => void;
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

export function CollabSpacesPanel({
  mode,
  zones,
  joinedZoneIds,
  activeZoneId,
  managedZoneId,
  agents,
  communityPosts,
  zoneProjects,
  sharedNodes,
  myComputeNodes,
  humanExperts,
  spaceApplications,
  searchKeyword,
  kindFilter,
  roleFilter = 'all',
  pendingApplicationsCount = 0,
  onOpenAssistant,
  createDrawerOpen,
  onChangeCreateDrawerOpen,
  onCreateZone,
  onToggleJoinZone,
  onApplyToJoinZone,
  onResolveSpaceApplication,
  onUpdateZoneInviteCode,
  onDeleteZone,
  onEnterZoneCommunity,
  onEnterZoneMarket,
  onSwitchToDiscover,
  onOpenSpaceManage,
  onInviteSpaceMember,
  onUpdateSpaceMemberRole,
  onKickSpaceMember,
  onAddSpaceSharedNode,
  onToggleSpaceSharedNodeStatus,
  onUpdateSpaceSharedNode,
  onRemoveSpaceSharedNode,
  onToggleSpaceAgentOnline,
  onPublishAgentToSpace,
  onRemoveAgentFromSpace,
  onTogglePinPost,
  onDeletePost,
  onCreatePost,
  marketSkills,
  teamExperts = [],
  onOpenHumanDm,
  onInviteTeamExpert,
  onToggleZoneSkillDistribution,
  onCreateSpaceSkill,
}: CollabSpacesPanelProps) {
  // Unified Tab State: either a community zoneId OR '__more__' for the unified directory list
  const [selectedTab, setSelectedTab] = useState<string>(() => {
    if (mode === 'discover') return '__more__';
    return (
      managedZoneId ||
      zones.find((z) => z.kind === 'private' && Boolean(z.createdByMe || z.isCurrentUserPrincipal))
        ?.id ||
      activeZoneId ||
      zones[0]?.id ||
      '__more__'
    );
  });

  // Inline filters inside the unified "更多社区" list
  const [listSearch, setListSearch] = useState('');
  const [listStatusFilter, setListStatusFilter] = useState<'all' | 'joined' | 'unjoined'>('all');
  const [listKindFilter, setListKindFilter] = useState<'all' | 'private' | 'official'>('all');

  // Private community join inline state (invite code OR join application)
  const [joiningZoneId, setJoiningZoneId] = useState<string | null>(null);
  const [joinTab, setJoinTab] = useState<'invite' | 'apply'>('invite');
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState('');
  const [copiedCodeZoneId, setCopiedCodeZoneId] = useState<string | null>(null);

  // Unified row action dropdown & delete confirmation modal state
  const [openActionZoneId, setOpenActionZoneId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const [confirmDeleteZone, setConfirmDeleteZone] = useState<CommunityZone | null>(null);

  useEffect(() => {
    if (mode === 'manage' && managedZoneId) {
      setSelectedTab(managedZoneId);
    } else if (mode === 'discover') {
      setSelectedTab('__more__');
    }
  }, [managedZoneId, mode]);

  useEffect(() => {
    if (!openActionZoneId) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setOpenActionZoneId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenActionZoneId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openActionZoneId]);

  useEffect(() => {
    setOpenActionZoneId(null);
  }, [mode]);

  // Create Private Community Drawer Form State (Official communities cannot be self-created)
  const [newScope, setNewScope] = useState<PrivateCommunityScope>('opc');
  const [newName, setNewName] = useState('');
  const [newShortCode, setNewShortCode] = useState('');
  const [newRegionCulture, setNewRegionCulture] = useState('中文 · OPC 共创');
  const [newTagline, setNewTagline] = useState('');
  const [newDomainsText, setNewDomainsText] = useState('多 Agent 协同, 全栈交付, Skills 共创');
  const [newAccent, setNewAccent] = useState('#0f766e');
  const [newInviteCode, setNewInviteCode] = useState('AGN-2026');

  const isZoneJoined = (z: CommunityZone) =>
    !z.comingSoon && Boolean(z.isPlatformDefault || joinedZoneIds.includes(z.id));

  const joinedList = zones.filter((z) => isZoneJoined(z));
  const discoverableUnjoined = zones.filter((z) => !z.comingSoon && !isZoneJoined(z));
  const comingSoonOfficialZones = zones.filter((z) => Boolean(z.comingSoon));

  const joinedOfficialCount = joinedList.filter((z) => z.kind === 'official').length;
  const joinedPrivateCount = joinedList.filter((z) => z.kind === 'private').length;

  const effectiveSearch = (listSearch || searchKeyword).trim().toLowerCase();
  const effectiveKindFilter = listKindFilter !== 'all' ? listKindFilter : kindFilter;

  const matchesListFilters = (z: CommunityZone) => {
    if (effectiveKindFilter === 'official' && z.kind !== 'official') return false;
    if (effectiveKindFilter === 'private' && z.kind !== 'private') return false;
    if (listStatusFilter === 'joined' && !isZoneJoined(z)) return false;
    if (listStatusFilter === 'unjoined' && isZoneJoined(z)) return false;
    if (!effectiveSearch) return true;
    return (
      z.name.toLowerCase().includes(effectiveSearch) ||
      z.tagline.toLowerCase().includes(effectiveSearch) ||
      (z.regionCulture || '').toLowerCase().includes(effectiveSearch) ||
      z.principalName.toLowerCase().includes(effectiveSearch) ||
      z.focusDomains.some((d) => d.toLowerCase().includes(effectiveSearch))
    );
  };

  const isManagedZone = (z: CommunityZone) =>
    z.kind === 'private' && Boolean(z.createdByMe || z.isCurrentUserPrincipal);

  const hasMyPendingApplication = (zoneId: string) =>
    spaceApplications.some(
      (a) => a.zoneId === zoneId && a.humanExpertId === 'human_me' && a.status === 'pending',
    );

  // Unified ordering: managed first -> joined -> unjoined active -> coming soon
  const managedZones = zones.filter(isManagedZone);
  const joinedNonManagedZones = joinedList.filter((z) => !isManagedZone(z));
  const unifiedOrderedZones = [
    ...managedZones,
    ...joinedNonManagedZones,
    ...discoverableUnjoined,
    ...comingSoonOfficialZones,
  ];

  // Default 3 community tabs (not restricted to joined-only); if user opens another community from the list, show it cleanly as an extra active tab
  const defaultThreeZones = unifiedOrderedZones.filter((z) => !z.comingSoon).slice(0, 3);
  const selectedCommunity =
    selectedTab !== '__more__'
      ? unifiedOrderedZones.find((z) => z.id === selectedTab) || null
      : null;
  const visibleTabZones =
    selectedCommunity && !defaultThreeZones.some((z) => z.id === selectedCommunity.id)
      ? [...defaultThreeZones, selectedCommunity]
      : defaultThreeZones;

  const remainingZonesCount = Math.max(0, unifiedOrderedZones.length - defaultThreeZones.length);
  const displayedZones = unifiedOrderedZones.filter(matchesListFilters);

  const handleCopyInviteCode = (zone: CommunityZone) => {
    if (!zone.inviteCode) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(zone.inviteCode).catch(() => {});
    }
    setCopiedCodeZoneId(zone.id);
    setTimeout(() => setCopiedCodeZoneId(null), 1600);
  };

  const handleOpenPrivateJoin = (zone: CommunityZone, preferredTab: 'invite' | 'apply' = 'invite') => {
    setJoiningZoneId(zone.id);
    setJoinTab(preferredTab);
    setInviteInput(zone.inviteCode || '');
    setApplyNote('');
    setInviteError(null);
  };

  const handleConfirmInviteJoin = (zone: CommunityZone) => {
    const expected = (zone.inviteCode || '').trim().toUpperCase();
    const entered = inviteInput.trim().toUpperCase();
    if (expected && entered !== expected) {
      setInviteError(`邀请码不匹配，请输入 ${expected} 或切换至「申请加入」由主理人 ${zone.principalName} 审批`);
      return;
    }
    onToggleJoinZone(zone.id);
    setJoiningZoneId(null);
    setInviteInput('');
    setInviteError(null);
  };

  const handleConfirmApplyJoin = (zone: CommunityZone) => {
    if (!onApplyToJoinZone) return;
    onApplyToJoinZone(zone.id, applyNote);
    setJoiningZoneId(null);
    setApplyNote('');
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = newName.trim();
    if (!cleanedName) return;
    const derivedShort = newShortCode.trim().slice(0, 2) || cleanedName.slice(0, 1);
    const parsedDomains = newDomainsText
      .split(/[,，、/]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);

    const defaultRegionByScope: Record<PrivateCommunityScope, string> = {
      enterprise: '企业内部 · 私有隔离',
      opc: '中文 · OPC 社区运营',
      topic: '垂直领域 · 主题共创',
    };
    const defaultTaglineByScope: Record<PrivateCommunityScope, string> = {
      enterprise: '企业内部私有社区，主理人统一治理成员准入、共享节点、专属服务市场与内部公告',
      opc: '由主理人自治运营的 OPC 私有社区，支持邀请码与申请准入，沉淀垂直领域主理人与项目机会',
      topic: '面向特定技术或行业方向的私有社区，聚焦 Skills 沉淀、Agent 协同与专题内容交流',
    };

    const newId = onCreateZone({
      name: cleanedName,
      shortCode: derivedShort,
      privateScope: newScope,
      regionCulture: newRegionCulture.trim() || defaultRegionByScope[newScope],
      tagline: newTagline.trim() || defaultTaglineByScope[newScope],
      focusDomains: parsedDomains.length > 0 ? parsedDomains : ['多 Agent 协同', '项目交付'],
      accentColor: newAccent,
      inviteCode: newInviteCode.trim().toUpperCase() || 'AGN-2026',
    });

    setNewName('');
    setNewShortCode('');
    setNewTagline('');
    onChangeCreateDrawerOpen(false);
    if (newId) {
      setSelectedTab(newId);
      onOpenSpaceManage(newId);
    }
  };

  const renderCommunityKindIcon = (zone: CommunityZone) => {
    if (zone.kind === 'official') return <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    if (zone.privateScope === 'enterprise') {
      return <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    }
    return <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
  };

  const getPendingCountForZone = (zoneId: string) =>
    spaceApplications.filter((a) => a.zoneId === zoneId && a.status === 'pending').length;

  const activeCommunity =
    selectedTab === '__more__'
      ? null
      : selectedCommunity || defaultThreeZones[0] || unifiedOrderedZones[0] || null;

  return (
    <div className="space-y-4">
      {/* Unified Top Bar: 3 Default Community Tabs + More Communities + Create Community */}
      <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-xs pt-3 border-b border-slate-200/80 flex items-center justify-between gap-4">
        <nav
          aria-label="社区切换"
          className="flex items-center gap-5 overflow-x-auto clean-scroll min-w-0"
        >
          {visibleTabZones.map((zone) => {
            const active = selectedTab !== '__more__' && activeCommunity?.id === zone.id;
            const pendingCount = isManagedZone(zone) ? getPendingCountForZone(zone.id) : 0;
            const joined = isZoneJoined(zone);
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedTab(zone.id)}
                className={`inline-flex items-center gap-1.5 py-2.5 border-b-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-slate-900 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-900 font-medium'
                }`}
              >
                <span
                  className="w-4 h-4 rounded text-[9px] font-bold text-white inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: zone.accentColor }}
                >
                  {zone.shortCode}
                </span>
                <span>{zone.name}</span>
                {zone.kind === 'official' && (
                  <span className="text-[10px] text-slate-400 font-normal">官方</span>
                )}
                {!joined && !zone.comingSoon && (
                  <span className="text-[10px] text-slate-400 font-normal">未加入</span>
                )}
                {pendingCount > 0 && (
                  <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded leading-none">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedTab('__more__')}
            className={`inline-flex items-center gap-1.5 py-2.5 border-b-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedTab === '__more__'
                ? 'border-slate-900 text-slate-950 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-900 font-medium'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>更多社区</span>
            {remainingZonesCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                +{remainingZonesCount}
              </span>
            )}
          </button>
        </nav>

        <button
          type="button"
          onClick={() => onChangeCreateDrawerOpen(true)}
          className="inline-flex items-center gap-1 h-8 px-3 mb-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>创建社区</span>
        </button>
      </div>

      {/* Active Body: Community Detail OR Unified Community Directory List */}
      {selectedTab !== '__more__' && activeCommunity ? (
        <CollabSpaceManagePanel
          key={activeCommunity.id}
          zone={activeCommunity}
          canManage={isManagedZone(activeCommunity)}
          isJoined={isZoneJoined(activeCommunity)}
          hasPendingApplication={hasMyPendingApplication(activeCommunity.id)}
          sharedNodes={sharedNodes}
          myComputeNodes={myComputeNodes}
          allAgents={agents}
          humanExperts={humanExperts}
          communityPosts={communityPosts}
          zoneProjects={zoneProjects}
          spaceApplications={spaceApplications}
          onRequestDeleteZone={setConfirmDeleteZone}
          onLeaveZone={onToggleJoinZone}
          onToggleJoinZone={onToggleJoinZone}
          onApplyToJoinZone={onApplyToJoinZone}
          onEnterCommunity={onEnterZoneCommunity}
          onInviteMember={onInviteSpaceMember}
          onUpdateMemberRole={onUpdateSpaceMemberRole}
          onKickMember={onKickSpaceMember}
          onResolveApplication={onResolveSpaceApplication}
          onUpdateInviteCode={onUpdateZoneInviteCode}
          onAddSharedNode={onAddSpaceSharedNode}
          onToggleSharedNodeStatus={onToggleSpaceSharedNodeStatus}
          onUpdateSharedNode={onUpdateSpaceSharedNode}
          onRemoveSharedNode={onRemoveSpaceSharedNode}
          onToggleSpaceAgentOnline={onToggleSpaceAgentOnline}
          onPublishAgentToSpace={onPublishAgentToSpace}
          onRemoveAgentFromSpace={onRemoveAgentFromSpace}
          onTogglePinPost={onTogglePinPost}
          onDeletePost={onDeletePost}
          onCreatePost={onCreatePost}
          marketSkills={marketSkills}
          onToggleZoneSkillDistribution={onToggleZoneSkillDistribution}
          onCreateSpaceSkill={onCreateSpaceSkill}
        />
      ) : (
        <div className="space-y-4">
          {/* Unified Inline Directory Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-[300px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="搜索社区名称、领域或主理人..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                />
              </div>

              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
                {(
                  [
                    { id: 'all', label: '全部' },
                    { id: 'joined', label: '已加入' },
                    { id: 'unjoined', label: '未加入' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setListStatusFilter(item.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      listStatusFilter === item.id
                        ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
                {(
                  [
                    { id: 'all', label: '全部类型' },
                    { id: 'private', label: '私有' },
                    { id: 'official', label: '官方' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setListKindFilter(item.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      listKindFilter === item.id
                        ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
              共 {displayedZones.length} 个社区
            </span>
          </div>

          {/* Unified Bordered Roster List */}
          {displayedZones.length === 0 ? (
            <div className="py-14 text-center rounded-xl border border-dashed border-slate-300 bg-white space-y-3">
              <p className="text-sm font-medium text-slate-700">当前筛选下暂无匹配的社区</p>
              <div className="flex items-center justify-center gap-2">
                {(listSearch || listStatusFilter !== 'all' || listKindFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setListSearch('');
                      setListStatusFilter('all');
                      setListKindFilter('all');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    重置筛选
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeCreateDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>创建私有社区</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl bg-white mb-24">
              {/* Desktop Column Header */}
              <div className="hidden @[880px]:grid @[880px]:grid-cols-[minmax(0,1fr)_164px_184px_96px_176px] @[880px]:items-center @[880px]:gap-4 px-5 py-2.5 bg-slate-50/90 border-b border-slate-200 rounded-t-xl text-[11px] font-semibold text-slate-500">
                <div>社区</div>
                <div>分类 / 运营归属</div>
                <div>成员与社区资源</div>
                <div>状态</div>
                <div className="text-right">操作</div>
              </div>

              <div className="divide-y divide-slate-200">
                {displayedZones.map((zone, rowIndex) => {
                  const isComingSoon = Boolean(zone.comingSoon);
                  const joined = isZoneJoined(zone);
                  const isActive = joined && zone.id === activeZoneId;
                  const suspendedSet = new Set(zone.suspendedAgentIds || []);
                  const listedAgents = agents.filter((a) => a.listedZoneIds.includes(zone.id));
                  const activeAgentCnt = listedAgents.filter((a) => !suspendedSet.has(a.id)).length;
                  const offlineAgentCnt = listedAgents.length - activeAgentCnt;
                  const sharedNodeCnt = sharedNodes.filter((n) => n.zoneId === zone.id).length;
                  const postCnt = communityPosts.filter((p) => p.zoneId === zone.id).length;
                  const openProjCnt = zoneProjects.filter(
                    (p) => p.zoneId === zone.id && p.status === 'open',
                  ).length;
                  const canManageCommunity = isManagedZone(zone);
                  const pendingForThisZone = canManageCommunity
                    ? spaceApplications.filter(
                        (a) => a.zoneId === zone.id && a.status === 'pending',
                      ).length
                    : 0;
                  const myPendingApplied = !joined && hasMyPendingApplication(zone.id);
                  const isJoiningPanelOpen = joiningZoneId === zone.id;
                  const isActionMenuOpen = openActionZoneId === zone.id;
                  const openUpwards =
                    (displayedZones.length === 3 && rowIndex === 2) ||
                    (displayedZones.length >= 4 && rowIndex >= displayedZones.length - 2);

                  return (
                    <div
                      key={zone.id}
                      className={`px-5 py-3.5 transition-colors ${
                        isComingSoon
                          ? 'bg-slate-50/60 opacity-85'
                          : isActive
                            ? 'bg-blue-50/25 hover:bg-blue-50/40'
                            : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="grid grid-cols-1 @[880px]:grid-cols-[minmax(0,1fr)_164px_184px_96px_176px] @[880px]:items-center gap-3 @[880px]:gap-4">
                        {/* Col 1: Community Identity & Tagline */}
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-lg text-xs font-bold text-white inline-flex items-center justify-center shrink-0 mt-0.5"
                            style={{ backgroundColor: zone.accentColor }}
                          >
                            {zone.shortCode}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {isComingSoon ? (
                                <span className="text-sm font-bold text-slate-900 truncate">
                                  {zone.name}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelectedTab(zone.id)}
                                  className="text-sm font-bold text-slate-900 hover:text-blue-700 truncate text-left cursor-pointer transition-colors"
                                >
                                  {zone.name}
                                </button>
                              )}
                              {zone.kind === 'official' && !isComingSoon && (
                                <span className="text-[11px] font-semibold text-sky-700 whitespace-nowrap">
                                  默认加入 · 免申请
                                </span>
                              )}
                              {canManageCommunity && (
                                <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                  我主理
                                </span>
                              )}
                              {canManageCommunity && zone.inviteCode && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyInviteCode(zone)}
                                  title="复制私有社区邀请码"
                                  className="inline-flex items-center gap-1 text-[11px] font-mono text-indigo-700 hover:text-indigo-900 cursor-pointer whitespace-nowrap"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>{zone.inviteCode}</span>
                                  {copiedCodeZoneId === zone.id ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                              {zone.tagline}
                            </p>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {zone.focusDomains.slice(0, 4).join(' · ')}
                            </div>
                          </div>
                        </div>

                        {/* Col 2: Category & Principal / Language Region */}
                        <div className="min-w-0 space-y-0.5">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            {renderCommunityKindIcon(zone)}
                            <span className="truncate">{zone.typeLabel}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {zone.regionCulture || zone.principalName}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {zone.kind === 'official' ? '官方语言区运营' : `主理人：${zone.principalName}`}
                          </div>
                        </div>

                        {/* Col 3: Scale & Community Resources */}
                        <div className="min-w-0 space-y-0.5 text-[11px] font-mono tabular-nums">
                          {isComingSoon ? (
                            <div className="text-slate-400 font-sans">
                              多语言官方社区规划中
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-1.5 text-slate-800 font-semibold">
                                <Users className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{zone.memberCount} 成员</span>
                                {sharedNodeCnt > 0 && (
                                  <>
                                    <span className="text-slate-300" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="text-indigo-700">{sharedNodeCnt} 共享节点</span>
                                  </>
                                )}
                              </div>
                              <div className="text-slate-500 truncate">
                                {activeAgentCnt} 在线 Agent
                                {offlineAgentCnt > 0 ? ` (${offlineAgentCnt} 下线)` : ''}
                              </div>
                              <div className="text-slate-400 truncate">
                                {postCnt} 动态 · {openProjCnt} 项目
                              </div>
                            </>
                          )}
                        </div>

                        {/* Col 4: Membership Status */}
                        <div className="flex items-center">
                          {isComingSoon ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 whitespace-nowrap">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>即将开放</span>
                            </span>
                          ) : joined ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  isActive ? 'bg-blue-600' : 'bg-emerald-500'
                                }`}
                              />
                              <span className={isActive ? 'text-blue-700' : 'text-emerald-700'}>
                                {isActive ? '当前所在' : '已加入'}
                              </span>
                            </span>
                          ) : myPendingApplied ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>待主理审批</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                              <span>未加入</span>
                            </span>
                          )}
                        </div>

                        {/* Col 5: Direct Row Actions (Overview/Manage, Enter, Join/Apply) */}
                        <div className="flex items-center gap-1.5 @[880px]:justify-end shrink-0">
                          {isComingSoon ? (
                            <span className="text-[11px] text-slate-400 whitespace-nowrap">
                              暂未开放
                            </span>
                          ) : joined ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setSelectedTab(zone.id)}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                              >
                                <span>{canManageCommunity ? '管理' : '概要'}</span>
                                {pendingForThisZone > 0 && (
                                  <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1 rounded leading-tight">
                                    {pendingForThisZone}
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEnterZoneCommunity(zone.id)}
                                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                              >
                                <span>进入</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : myPendingApplied ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setSelectedTab(zone.id)}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                              >
                                概要
                              </button>
                              <span className="text-xs font-medium text-amber-700 whitespace-nowrap px-1.5">
                                审核中
                              </span>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setSelectedTab(zone.id)}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                              >
                                概要
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  isJoiningPanelOpen
                                    ? setJoiningZoneId(null)
                                    : handleOpenPrivateJoin(zone, 'invite')
                                }
                                className={`inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                                  isJoiningPanelOpen
                                    ? 'border border-slate-300 bg-slate-100 text-slate-800'
                                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                                }`}
                              >
                                <span>{isJoiningPanelOpen ? '收起' : '加入 / 申请'}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Inline Private Community Join Strip (Invite Code OR Join Application) */}
                      {!joined && !isComingSoon && isJoiningPanelOpen && (
                        <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setJoinTab('invite');
                                  setInviteError(null);
                                }}
                                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                  joinTab === 'invite'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>凭邀请码直接加入</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setJoinTab('apply');
                                  setInviteError(null);
                                }}
                                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                  joinTab === 'apply'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                <Send className="w-3 h-3" />
                                <span>提交申请（主理人审批）</span>
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setJoiningZoneId(null);
                                setInviteError(null);
                              }}
                              className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              取消
                            </button>
                          </div>

                          {joinTab === 'invite' ? (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                                <span className="inline-flex items-center gap-1 font-semibold text-indigo-900">
                                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                                  <span>私有社区邀请码验证</span>
                                </span>
                                {zone.inviteCode && (
                                  <span className="font-mono text-indigo-700">
                                    演示邀请码：{zone.inviteCode}
                                  </span>
                                )}
                                {inviteError && <span className="text-red-600">{inviteError}</span>}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <input
                                  type="text"
                                  value={inviteInput}
                                  onChange={(e) => {
                                    setInviteInput(e.target.value);
                                    setInviteError(null);
                                  }}
                                  placeholder="输入社区邀请码..."
                                  className="w-40 h-7 rounded-md border border-indigo-200 bg-white px-2.5 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleConfirmInviteJoin(zone)}
                                  className="h-7 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                                >
                                  验证并加入
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                              <input
                                type="text"
                                value={applyNote}
                                onChange={(e) => setApplyNote(e.target.value)}
                                placeholder={`向主理人 ${zone.principalName} 说明加入目的、擅长领域或携入 Agent...`}
                                className="flex-1 h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              />
                              <button
                                type="button"
                                onClick={() => handleConfirmApplyJoin(zone)}
                                className="h-8 px-3.5 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                              >
                                提交加入申请
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal: Create Private Agent Community (Official communities are platform-managed) */}
      <ModalShell
        open={createDrawerOpen}
        onClose={() => onChangeCreateDrawerOpen(false)}
        icon={<Globe className="w-4 h-4 text-blue-600" />}
        title="创建私有社区"
        subtitle="创建由你担任主理人的私有社区，支持邀请码与申请审批准入。"
        maxWidthClass="max-w-xl"
        onSubmit={handleCreateSubmit}
        footer={
          <>
            <span className="text-[11px] text-slate-500">官方社区由平台统一运营，私有社区归属主理人</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onChangeCreateDrawerOpen(false)}
                className="h-8 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                创建私有社区并进入主理台
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-4">
          {/* Private Community Positioning */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">私有社区运营形态 *</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'enterprise',
                    label: '企业私有社区',
                    desc: '企业内部隔离研发、共享节点与合规 Agent',
                    defaultRegion: '企业内部 · 私有隔离',
                  },
                  {
                    id: 'opc',
                    label: 'OPC 创业社区',
                    desc: '适合 OPC、FDE 与 AIBuilder 圈层运营',
                    defaultRegion: '中文 · OPC 社区',
                  },
                  {
                    id: 'topic',
                    label: '垂直主题社区',
                    desc: '聚焦垂直行业或专项 AI 方案共创与撮合',
                    defaultRegion: '垂直领域 · 主题共创',
                  },
                ] as {
                  id: PrivateCommunityScope;
                  label: string;
                  desc: string;
                  defaultRegion: string;
                }[]
              ).map((opt) => {
                const active = newScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setNewScope(opt.id);
                      setNewRegionCulture(opt.defaultRegion);
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors space-y-1 ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <p
                      className={`text-[10px] leading-snug ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-700">社区名称 *</label>
              <input
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={
                  newScope === 'enterprise'
                    ? '如：星火研发内部私有社区'
                    : newScope === 'opc'
                      ? '如：深圳湾 OPC 共创社'
                      : '如：具身智能开发者私有社'
                }
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">图标简称</label>
              <input
                type="text"
                maxLength={2}
                value={newShortCode}
                onChange={(e) => setNewShortCode(e.target.value)}
                placeholder="1-2字"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                组织 / 区域标识
              </label>
              <input
                type="text"
                value={newRegionCulture}
                onChange={(e) => setNewRegionCulture(e.target.value)}
                placeholder="如：企业内部 · 私有隔离"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">
                准入邀请码（支持随时修改）
              </label>
              <input
                type="text"
                value={newInviteCode}
                onChange={(e) => setNewInviteCode(e.target.value)}
                placeholder="AGN-2026"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">社区定位简介 *</label>
            <textarea
              rows={3}
              required
              value={newTagline}
              onChange={(e) => setNewTagline(e.target.value)}
              placeholder="描述该私有社区的服务市场方向、成员准入标准、共享算力与项目协作规范..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              聚焦领域（逗号分隔）
            </label>
            <input
              type="text"
              value={newDomainsText}
              onChange={(e) => setNewDomainsText(e.target.value)}
              placeholder="多 Agent 编排, 全栈研发, 跨境支付"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">社区标识色</label>
            <div className="flex flex-wrap items-center gap-2">
              {ZONE_ACCENT_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewAccent(color)}
                  aria-label={`选择颜色 ${color}`}
                  className={`w-7 h-7 rounded-lg cursor-pointer transition-transform ${
                    newAccent === color
                      ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      </ModalShell>

      {/* Modal: Confirm Delete Self-Created Private Community */}
      <ModalShell
        open={Boolean(confirmDeleteZone)}
        onClose={() => setConfirmDeleteZone(null)}
        icon={<AlertTriangle className="w-4 h-4 text-red-600" />}
        title="确认删除私有社区"
        subtitle="删除后不可恢复，请确认是否继续解散该社区。"
        maxWidthClass="max-w-md"
        footer={
          <>
            <span className="text-[11px] text-slate-400">仅自建私有社区支持删除</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDeleteZone(null)}
                className="h-8 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!confirmDeleteZone) return;
                  onDeleteZone(confirmDeleteZone.id);
                  setConfirmDeleteZone(null);
                }}
                className="h-8 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                确认删除
              </button>
            </div>
          </>
        }
      >
        {confirmDeleteZone && (() => {
          const delSharedNodeCnt = sharedNodes.filter(
            (n) => n.zoneId === confirmDeleteZone.id,
          ).length;
          const delAgentCnt = agents.filter((a) =>
            a.listedZoneIds.includes(confirmDeleteZone.id),
          ).length;
          return (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 flex items-center gap-3">
                <span
                  className="w-9 h-9 rounded-lg text-xs font-bold text-white inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: confirmDeleteZone.accentColor }}
                >
                  {confirmDeleteZone.shortCode}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {confirmDeleteZone.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                    {confirmDeleteZone.typeLabel} · {confirmDeleteZone.memberCount} 成员
                    {delAgentCnt > 0 ? ` · ${delAgentCnt} Agent` : ''}
                    {delSharedNodeCnt > 0 ? ` · ${delSharedNodeCnt} 共享节点` : ''}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                确认删除「<strong className="text-slate-900">{confirmDeleteZone.name}</strong>」后，该私有社区及其共享节点配置将从您的社区列表与切换器中永久移除，此操作无法撤销。
              </p>
            </div>
          );
        })()}
      </ModalShell>
    </div>
  );
}
