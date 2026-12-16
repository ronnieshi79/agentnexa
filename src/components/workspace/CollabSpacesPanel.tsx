import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { COMMUNITY_ORG_CATEGORY_META } from '../../data/initialData';
import type {
  CommunityOrgCategory,
  CommunityPost,
  CommunityPostType,
  CommunityZone,
  ExpertAgent,
  ExpertRelationType,
  HumanExpert,
  SpaceJoinApplication,
  SpaceMemberRole,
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
  humanExperts: HumanExpert[];
  spaceApplications: SpaceJoinApplication[];
  searchKeyword: string;
  kindFilter: 'all' | 'official' | 'private';
  roleFilter?: 'all' | 'managed' | 'joined';
  pendingApplicationsCount?: number;
  hideDirectoryTopBar?: boolean;
  /** Keep view strictly on the community directory list (never flip inline into management detail) */
  directoryOnly?: boolean;
  onOpenAssistant?: () => void;
  createDrawerOpen: boolean;
  onChangeCreateDrawerOpen: (open: boolean) => void;
  onCreateZone: (input: {
    name: string;
    shortCode: string;
    visibility: 'public' | 'private';
    orgCategory?: CommunityOrgCategory;
    regionCulture: string;
    tagline: string;
    focusDomains: string[];
    accentColor: string;
    inviteCode?: string;
  }) => string;
  onToggleJoinZone: (zoneId: string) => void;
  onApplyToJoinZone?: (zoneId: string, note: string) => void;
  onResolveSpaceApplication?: (
    applicationId: string,
    decision: 'approved' | 'rejected',
    assignedRole?: SpaceMemberRole,
  ) => void;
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
  teamExperts?: TeamExpertMembership[];
  onOpenHumanDm?: (expertId: string) => void;
  onInviteTeamExpert?: (input: {
    expertId: string;
    relation: ExpertRelationType;
    targetWorkspaceId?: string;
    sourceZoneId?: string;
    outsourcingScope?: string;
  }) => void;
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
  humanExperts,
  spaceApplications,
  searchKeyword,
  kindFilter,
  hideDirectoryTopBar = false,
  directoryOnly = false,
  createDrawerOpen,
  onChangeCreateDrawerOpen,
  onCreateZone,
  onToggleJoinZone,
  onApplyToJoinZone,
  onResolveSpaceApplication,
  onUpdateZoneInviteCode,
  onDeleteZone,
  onEnterZoneCommunity,
  onSwitchToDiscover,
  onOpenSpaceManage,
  onInviteSpaceMember,
  onUpdateSpaceMemberRole,
  onKickSpaceMember,
  onToggleSpaceAgentOnline,
  onPublishAgentToSpace,
  onRemoveAgentFromSpace,
  onTogglePinPost,
  onDeletePost,
  onCreatePost,
}: CollabSpacesPanelProps) {
  // Unified Tab State: either a community zoneId OR '__more__' for the unified directory list
  const [selectedTab, setSelectedTab] = useState<string>(() => {
    if (mode === 'discover') return '__more__';
    return (
      managedZoneId ||
      zones.find((z) => Boolean(z.createdByMe || z.isCurrentUserPrincipal))?.id ||
      activeZoneId ||
      zones[0]?.id ||
      '__more__'
    );
  });

  // Inline filters inside the unified "发现社区" directory
  const [listSearch, setListSearch] = useState('');
  const [listStatusFilter, setListStatusFilter] = useState<'all' | 'joined' | 'unjoined'>('all');
  const [listCategoryFilter, setListCategoryFilter] = useState<'all' | CommunityOrgCategory>('all');
  const [listKindFilter, setListKindFilter] = useState<'all' | 'private' | 'official'>('all');

  // Private community join inline state (invite code OR join application)
  const [joiningZoneId, setJoiningZoneId] = useState<string | null>(null);
  const [joinTab, setJoinTab] = useState<'invite' | 'apply'>('invite');
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState('');
  const [copiedCodeZoneId, setCopiedCodeZoneId] = useState<string | null>(null);

  // Community Context Switcher dropdown state (Scheme A: eliminates dual horizontal tabs)
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const [lastViewedZoneId, setLastViewedZoneId] = useState<string>(
    () =>
      managedZoneId ||
      zones.find((z) => Boolean(z.createdByMe || z.isCurrentUserPrincipal))?.id ||
      activeZoneId ||
      zones[0]?.id ||
      '',
  );

  // Unified row action dropdown & delete confirmation modal state
  const [openActionZoneId, setOpenActionZoneId] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const [confirmDeleteZone, setConfirmDeleteZone] = useState<CommunityZone | null>(null);

  const selectCommunity = (zoneId: string) => {
    setSelectedTab(zoneId);
    setLastViewedZoneId(zoneId);
    setSwitcherOpen(false);
    if (hideDirectoryTopBar) {
      onOpenSpaceManage(zoneId);
    }
  };

  useEffect(() => {
    if (mode === 'manage') {
      if (managedZoneId) {
        setSelectedTab(managedZoneId);
        setLastViewedZoneId(managedZoneId);
      } else {
        const firstManaged = zones.find((z) => Boolean(z.createdByMe || z.isCurrentUserPrincipal));
        if (firstManaged) {
          setSelectedTab(firstManaged.id);
          setLastViewedZoneId(firstManaged.id);
        }
      }
    } else if (mode === 'discover') {
      setSelectedTab('__more__');
    }
  }, [managedZoneId, mode, zones]);

  useEffect(() => {
    if (!switcherOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [switcherOpen]);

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
    setSwitcherOpen(false);
  }, [mode]);

  // Create Community Modal Form State (Organization Category + Access Visibility)
  const [newOrgCategory, setNewOrgCategory] = useState<CommunityOrgCategory>('collab_studio');
  const [newVisibility, setNewVisibility] = useState<'private' | 'public'>('private');
  const [newName, setNewName] = useState('');
  const [newShortCode, setNewShortCode] = useState('');
  const [newRegionCulture, setNewRegionCulture] = useState(
    COMMUNITY_ORG_CATEGORY_META.collab_studio.defaultRegionHint,
  );
  const [newTagline, setNewTagline] = useState('');
  const [newDomainsText, setNewDomainsText] = useState('多 Agent 协同, 全栈交付, 专家对接');
  const [newAccent, setNewAccent] = useState('#0f766e');
  const [newInviteCode, setNewInviteCode] = useState('AGN-2026');

  const isZoneJoined = (z: CommunityZone) =>
    !z.comingSoon && Boolean(z.isPlatformDefault || joinedZoneIds.includes(z.id));

  const joinedList = zones.filter((z) => isZoneJoined(z));
  const discoverableUnjoined = zones.filter((z) => !z.comingSoon && !isZoneJoined(z));
  const comingSoonOfficialZones = zones.filter((z) => Boolean(z.comingSoon));

  const effectiveSearch = (listSearch || searchKeyword).trim().toLowerCase();
  const effectiveKindFilter = listKindFilter !== 'all' ? listKindFilter : kindFilter;

  const matchesListFilters = (z: CommunityZone) => {
    if (effectiveKindFilter === 'official' && z.kind !== 'official') return false;
    if (effectiveKindFilter === 'private' && z.kind !== 'private') return false;
    if (listCategoryFilter !== 'all' && z.orgCategory !== listCategoryFilter) return false;
    if (listStatusFilter === 'joined' && !isZoneJoined(z)) return false;
    if (listStatusFilter === 'unjoined' && isZoneJoined(z)) return false;
    if (!effectiveSearch) return true;
    return (
      z.name.toLowerCase().includes(effectiveSearch) ||
      z.tagline.toLowerCase().includes(effectiveSearch) ||
      z.typeLabel.toLowerCase().includes(effectiveSearch) ||
      (z.regionCulture || '').toLowerCase().includes(effectiveSearch) ||
      z.principalName.toLowerCase().includes(effectiveSearch) ||
      z.focusDomains.some((d) => d.toLowerCase().includes(effectiveSearch))
    );
  };

  const isManagedZone = (z: CommunityZone) =>
    Boolean(z.createdByMe || z.isCurrentUserPrincipal);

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

  // Context selection (single focused community OR full directory)
  const selectedCommunity =
    selectedTab !== '__more__'
      ? unifiedOrderedZones.find((z) => z.id === selectedTab) || null
      : null;
  const fallbackCommunity =
    unifiedOrderedZones.find((z) => z.id === lastViewedZoneId) ||
    unifiedOrderedZones.find((z) => !z.comingSoon) ||
    unifiedOrderedZones[0] ||
    null;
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

    const catMeta = COMMUNITY_ORG_CATEGORY_META[newOrgCategory];
    const defaultRegion = catMeta.defaultRegionHint;
    const defaultTagline =
      newVisibility === 'public'
        ? `${catMeta.shortDesc}，开放目录可自由加入、发帖交流并按层级使用开放资源与服务市场`
        : `${catMeta.shortDesc}，支持邀请码与审批准入，按主理/核心/普通三层管理成员与组织基础设施权益`;

    const newId = onCreateZone({
      name: cleanedName,
      shortCode: derivedShort,
      visibility: newVisibility,
      orgCategory: newOrgCategory,
      regionCulture: newRegionCulture.trim() || defaultRegion,
      tagline: newTagline.trim() || defaultTagline,
      focusDomains: parsedDomains.length > 0 ? parsedDomains : ['多 Agent 协同', '项目交付'],
      accentColor: newAccent,
      inviteCode:
        newVisibility === 'private'
          ? newInviteCode.trim().toUpperCase() || 'AGN-2026'
          : undefined,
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
    return <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
  };

  const getPendingCountForZone = (zoneId: string) =>
    spaceApplications.filter((a) => a.zoneId === zoneId && a.status === 'pending').length;

  const activeCommunity =
    selectedTab === '__more__' ? null : selectedCommunity || fallbackCommunity;

  const otherManagedPendingCount = managedZones.reduce((sum, z) => {
    if (activeCommunity && z.id === activeCommunity.id) return sum;
    return sum + getPendingCountForZone(z.id);
  }, 0);
  const totalManagedPendingCount = managedZones.reduce(
    (sum, z) => sum + getPendingCountForZone(z.id),
    0,
  );
  const moreZonesCount = Math.max(0, unifiedOrderedZones.length - (activeCommunity ? 1 : 0));

  const renderSwitcherDropdown = () => (
    <div
      role="listbox"
      aria-label="切换社区"
      className="absolute left-0 top-full mt-1.5 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden z-30"
    >
      <div className="max-h-80 overflow-y-auto clean-scroll py-1.5">
        {managedZones.length > 0 && (
          <div className="px-2 py-1">
            <div className="px-2 py-1 text-[11px] font-medium text-slate-400">
              我主理的社区
            </div>
            {managedZones.map((zone) => {
              const isSelected = selectedTab !== '__more__' && activeCommunity?.id === zone.id;
              const pending = getPendingCountForZone(zone.id);
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => selectCommunity(zone.id)}
                  className={`w-full px-2 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded text-[10px] font-bold text-white inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: zone.accentColor }}
                    >
                      {zone.shortCode}
                    </span>
                    <span className="truncate">{zone.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pending > 0 && (
                      <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded leading-none">
                        {pending} 待审
                      </span>
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5 text-slate-900" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {joinedNonManagedZones.length > 0 && (
          <div
            className={`px-2 py-1 ${
              managedZones.length > 0 ? 'border-t border-slate-100 mt-1 pt-2' : ''
            }`}
          >
            <div className="px-2 py-1 text-[11px] font-medium text-slate-400">
              已加入的社区
            </div>
            {joinedNonManagedZones.map((zone) => {
              const isSelected = selectedTab !== '__more__' && activeCommunity?.id === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => selectCommunity(zone.id)}
                  className={`w-full px-2 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded text-[10px] font-bold text-white inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: zone.accentColor }}
                    >
                      {zone.shortCode}
                    </span>
                    <span className="truncate">{zone.name}</span>
                    {zone.kind === 'official' && (
                      <span className="text-[10px] text-slate-400 font-normal shrink-0">
                        官方
                      </span>
                    )}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {discoverableUnjoined.length > 0 && (
          <div className="px-2 py-1 border-t border-slate-100 mt-1 pt-2">
            <div className="px-2 py-1 text-[11px] font-medium text-slate-400">
              未加入社区（可预览 / 申请）
            </div>
            {discoverableUnjoined.slice(0, 3).map((zone) => {
              const isSelected = selectedTab !== '__more__' && activeCommunity?.id === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => selectCommunity(zone.id)}
                  className={`w-full px-2 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded text-[10px] font-bold text-white inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: zone.accentColor }}
                    >
                      {zone.shortCode}
                    </span>
                    <span className="truncate">{zone.name}</span>
                  </div>
                  {isSelected ? (
                    <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                  ) : (
                    <span className="text-[10px] text-slate-400 shrink-0">未加入</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 bg-slate-50/70 p-1.5 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => {
            setSelectedTab('__more__');
            setSwitcherOpen(false);
          }}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg hover:bg-white text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>浏览更多社区 ({unifiedOrderedZones.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSwitcherOpen(false);
            onChangeCreateDrawerOpen(true);
          }}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg hover:bg-white text-xs font-semibold text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>创建</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Directory Mode Top Bar (Hidden when hosted inside Community Ecosystem Modal whose header owns mode tabs & create CTA) */}
      {!hideDirectoryTopBar && (selectedTab === '__more__' || !activeCommunity) && (
        <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-xs py-2.5 border-b border-slate-200/80 flex items-center justify-between gap-3">
          <div className="relative min-w-0" ref={switcherRef}>
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={switcherOpen}
              className="inline-flex items-center gap-2 h-8 pl-2 pr-2.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 text-xs transition-colors cursor-pointer max-w-full"
            >
              <Compass className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span className="font-semibold text-slate-950 truncate">全部社区目录</span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                {unifiedOrderedZones.length}
              </span>
              {totalManagedPendingCount > 0 && (
                <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded leading-none shrink-0">
                  {totalManagedPendingCount} 待审
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                  switcherOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {switcherOpen && renderSwitcherDropdown()}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {fallbackCommunity && (
              <button
                type="button"
                onClick={() => selectCommunity(fallbackCommunity.id)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap cursor-pointer transition-colors"
              >
                <span
                  className="w-3.5 h-3.5 rounded text-[8px] font-bold text-white inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: fallbackCommunity.accentColor }}
                >
                  {fallbackCommunity.shortCode}
                </span>
                <span>返回社区</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeCreateDrawerOpen(true)}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>创建社区</span>
            </button>
          </div>
        </div>
      )}

      {/* Active Body: Community Detail (Merged Single-Layer Header) OR Unified Community Directory List */}
      {!directoryOnly && selectedTab !== '__more__' && activeCommunity ? (
        <CollabSpaceManagePanel
          key={activeCommunity.id}
          zone={activeCommunity}
          canManage={isManagedZone(activeCommunity)}
          isJoined={isZoneJoined(activeCommunity)}
          hasPendingApplication={hasMyPendingApplication(activeCommunity.id)}
          titleSwitcherSlot={
            <div className="relative inline-block max-w-full" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={switcherOpen}
                title="点击切换其他社区"
                className="group inline-flex items-center gap-2 px-2.5 py-1 -ml-1 rounded-lg border border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer text-left max-w-full"
              >
                <h2 className="text-[15px] font-bold text-slate-950 whitespace-nowrap truncate">
                  {activeCommunity.name}
                </h2>
                {otherManagedPendingCount > 0 && (
                  <span
                    title="其他我主理的社区有待审批申请"
                    className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded leading-none shrink-0"
                  >
                    +{otherManagedPendingCount}
                  </span>
                )}
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 group-hover:text-slate-900 shrink-0 transition-transform ${
                    switcherOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {switcherOpen && renderSwitcherDropdown()}
            </div>
          }
          moreZonesCount={moreZonesCount}
          onOpenMoreCommunities={() => {
            setSelectedTab('__more__');
            if (hideDirectoryTopBar) {
              onSwitchToDiscover();
            }
          }}
          onOpenCreateCommunity={() => onChangeCreateDrawerOpen(true)}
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
          onToggleSpaceAgentOnline={onToggleSpaceAgentOnline}
          onPublishAgentToSpace={onPublishAgentToSpace}
          onRemoveAgentFromSpace={onRemoveAgentFromSpace}
          onTogglePinPost={onTogglePinPost}
          onDeletePost={onDeletePost}
          onCreatePost={onCreatePost}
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

              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 border border-slate-200/70 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: '全部分类' },
                    { id: 'open_hub', label: '开放广场' },
                    { id: 'opc_guild', label: 'OPC 联盟' },
                    { id: 'collab_studio', label: '共创工坊' },
                    { id: 'prod_org', label: '研发生产组' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setListCategoryFilter(item.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      listCategoryFilter === item.id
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
                    { id: 'all', label: '全部准入' },
                    { id: 'private', label: '私有' },
                    { id: 'official', label: '公开' },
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
                {(listSearch ||
                  listStatusFilter !== 'all' ||
                  listCategoryFilter !== 'all' ||
                  listKindFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setListSearch('');
                      setListStatusFilter('all');
                      setListCategoryFilter('all');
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
                  <span>新建社区</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl bg-white mb-24">
              {/* Desktop Column Header */}
              <div className="hidden @[880px]:grid @[880px]:grid-cols-[minmax(0,1fr)_164px_184px_96px_176px] @[880px]:items-center @[880px]:gap-4 px-5 py-2.5 bg-slate-50/90 border-b border-slate-200 rounded-t-xl text-[11px] font-semibold text-slate-500">
                <div>社区</div>
                <div>分类 / 运营归属</div>
                <div>成员与社区服务</div>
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
                              ) : directoryOnly ? (
                                joined ? (
                                  <button
                                    type="button"
                                    onClick={() => onEnterZoneCommunity(zone.id)}
                                    className="text-sm font-bold text-slate-900 hover:text-blue-700 truncate text-left cursor-pointer transition-colors"
                                  >
                                    {zone.name}
                                  </button>
                                ) : (
                                  <span className="text-sm font-bold text-slate-900 truncate">
                                    {zone.name}
                                  </span>
                                )
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => selectCommunity(zone.id)}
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

                        {/* Col 2: Community Organization Category & Principal */}
                        <div className="min-w-0 space-y-0.5">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            {renderCommunityKindIcon(zone)}
                            <span className="truncate">{zone.typeLabel}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {zone.regionCulture || zone.principalName}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {zone.kind === 'official' ? '公开加入' : '私有准入'} ·{' '}
                            {zone.kind === 'official' ? '官方运营' : `主理：${zone.principalName}`}
                          </div>
                        </div>

                        {/* Col 3: Scale, Shared Infra & Community Services */}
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
                                {(zone.resourceGrants?.length || 0) > 0 && (
                                  <span className="text-slate-400 font-normal">
                                    · {zone.resourceGrants?.length} 共享资源
                                  </span>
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
                              {directoryOnly ? (
                                canManageCommunity && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSpaceManage(zone.id)}
                                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                                  >
                                    <span>管理</span>
                                    {pendingForThisZone > 0 && (
                                      <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1 rounded leading-tight">
                                        {pendingForThisZone}
                                      </span>
                                    )}
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => selectCommunity(zone.id)}
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                                >
                                  <span>{canManageCommunity ? '管理' : '概要'}</span>
                                  {pendingForThisZone > 0 && (
                                    <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-700 bg-amber-100 px-1 rounded leading-tight">
                                      {pendingForThisZone}
                                    </span>
                                  )}
                                </button>
                              )}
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
                              {!directoryOnly && (
                                <button
                                  type="button"
                                  onClick={() => selectCommunity(zone.id)}
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                                >
                                  概要
                                </button>
                              )}
                              <span className="text-xs font-medium text-amber-700 whitespace-nowrap px-1.5">
                                审核中
                              </span>
                            </>
                          ) : (
                            <>
                              {!directoryOnly && (
                                <button
                                  type="button"
                                  onClick={() => selectCommunity(zone.id)}
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                                >
                                  概要
                                </button>
                              )}
                              {zone.kind === 'official' ? (
                                <button
                                  type="button"
                                  onClick={() => onToggleJoinZone(zone.id)}
                                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
                                >
                                  <span>加入社区</span>
                                </button>
                              ) : (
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
                              )}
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

      {/* Modal: Create Community (Organization Category + Access Visibility) */}
      <ModalShell
        open={createDrawerOpen}
        onClose={() => onChangeCreateDrawerOpen(false)}
        icon={<Globe className="w-4 h-4 text-blue-600" />}
        title="新建协作社区"
        subtitle="创建 AI 时代轻量开放型协作组织，在主理台按三层成员权益统一治理成员、共享资源与服务市场。"
        maxWidthClass="max-w-xl"
        onSubmit={handleCreateSubmit}
        footer={
          <>
            <span className="text-[11px] text-slate-500">
              创建后可在「社区管理 → 资源与权益」按主理/核心/普通三层授权算力、存储与 Skills/MCP
            </span>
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
                创建社区并进入主理台
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-4">
          {/* Community Organization Category */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">社区组织分类 *</label>
            <div className="grid grid-cols-2 gap-2">
              {(['collab_studio', 'opc_guild', 'prod_org', 'open_hub'] as CommunityOrgCategory[]).map(
                (catId) => {
                  const meta = COMMUNITY_ORG_CATEGORY_META[catId];
                  const active = newOrgCategory === catId;
                  return (
                    <button
                      key={catId}
                      type="button"
                      onClick={() => {
                        setNewOrgCategory(catId);
                        setNewVisibility(meta.defaultVisibility);
                        setNewRegionCulture(meta.defaultRegionHint);
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors space-y-0.5 ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{meta.label}</div>
                      <p
                        className={`text-[10.5px] leading-snug ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {meta.shortDesc}
                      </p>
                    </button>
                  );
                },
              )}
            </div>
          </div>

          {/* Community Access Visibility */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">准入方式 *</label>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'private',
                    label: '私有准入',
                    desc: '凭邀请码或主理审批加入，适合高信任协作与共享基础设施',
                    icon: Lock,
                  },
                  {
                    id: 'public',
                    label: '公开加入',
                    desc: '目录开放、成员一键加入，默认落普通成员层体验开放能力',
                    icon: Globe,
                  },
                ] as const
              ).map((opt) => {
                const active = newVisibility === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewVisibility(opt.id)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors space-y-0.5 ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{opt.label}</span>
                    </div>
                    <p
                      className={`text-[10.5px] leading-snug ${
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
                  newVisibility === 'private'
                    ? '如：星火研发私有社区 / 深圳湾共创社'
                    : '如：具身智能开发者交流社区'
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
                社区标签 / 区域标识
              </label>
              <input
                type="text"
                value={newRegionCulture}
                onChange={(e) => setNewRegionCulture(e.target.value)}
                placeholder={newVisibility === 'private' ? '如：中文 · 私有共创' : '如：中文 · 公开社区'}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            {newVisibility === 'private' ? (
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
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">准入策略</label>
                <div className="h-9 rounded-lg border border-slate-200/80 bg-slate-50 px-3 flex items-center text-[11px] text-slate-500">
                  公开目录免邀请码，成员可一键加入
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">社区定位简介 *</label>
            <textarea
              rows={3}
              required
              value={newTagline}
              onChange={(e) => setNewTagline(e.target.value)}
              placeholder="描述该社区的服务市场方向、成员准入标准与专家协作规范..."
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
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                确认删除「<strong className="text-slate-900">{confirmDeleteZone.name}</strong>」后，该私有社区及其成员与服务市场配置将从您的社区列表与切换器中永久移除，此操作无法撤销。
              </p>
            </div>
          );
        })()}
      </ModalShell>
    </div>
  );
}
