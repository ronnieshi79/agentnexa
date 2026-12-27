import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Bot,
  Briefcase,
  Calendar,
  Check,
  Copy,
  Cpu,
  Globe,
  HardDrive,
  KeyRound,
  Megaphone,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Send,
  Settings2,
  Terminal,
  Users,
} from 'lucide-react';
import type {
  AiGroupMessage,
  CommunityEvent,
  CommunityEventFormat,
  CommunityResourceAccessLevel,
  CommunityZone,
  ComputeNode,
  ExpertAgent,
  HumanExpert,
  MarketSkill,
  PublishCommunityEventInput,
  SpaceMemberRole,
  StorageVolume,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import { ModalShell } from '../shared/UiPrimitives';

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

interface AiGroupChatPaneProps {
  zone: CommunityZone;
  messages: AiGroupMessage[];
  events: CommunityEvent[];
  projects: ZoneProjectOpportunity[];
  allAgents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  computeNodes: ComputeNode[];
  storageVolumes: StorageVolume[];
  marketSkills: MarketSkill[];
  onSendMessage: (
    zoneId: string,
    content: string,
    options?: { kind?: AiGroupMessage['kind'] },
  ) => void;
  onPublishEvent: (
    zoneId: string,
    input: Omit<PublishCommunityEventInput, 'zoneId'>,
    promoteToPublic: boolean,
  ) => string;
  onPublishProject: (
    zoneId: string,
    input: {
      title: string;
      summary: string;
      budgetUsd: number;
      durationDays: number;
      requiredRoles: string[];
    },
    promoteToPublic: boolean,
  ) => string;
  onPublishAgent: (
    zoneId: string,
    agentId: string,
    note: string,
    promoteToPublic: boolean,
  ) => string;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onClaimProject?: (oppId: string) => string;
  onJumpToMarket?: () => void;
  onSelectProjectChat: (projectId: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
  onOpenManageGroup?: (zoneId: string) => void;
}

type RightDrawerTab = 'activity' | 'agents' | 'infra' | 'members';

const ROLE_LABELS: Record<SpaceMemberRole, string> = {
  owner: '主理层',
  core: '核心成员',
  member: '普通成员',
};

const ACCESS_LEVEL_LABELS: Record<CommunityResourceAccessLevel, string> = {
  owner_only: '仅主理层',
  core_and_above: '核心及以上',
  all_members: '全体成员可用',
};

const EVENT_FORMAT_LABELS: Record<CommunityEventFormat, string> = {
  offline_meetup: '线下交流',
  online_live: '线上直播',
  workshop_training: '实战工作坊',
};

export function AiGroupChatPane({
  zone,
  messages,
  events,
  projects,
  allAgents,
  privateAgents,
  humanExperts,
  computeNodes,
  storageVolumes,
  marketSkills,
  onSendMessage,
  onPublishEvent,
  onPublishProject,
  onPublishAgent,
  onToggleRegisterEvent,
  onJumpToMarket,
  onSelectProjectChat,
  onStartNegotiation,
  onOpenHumanDm,
  onOpenManageGroup,
}: AiGroupChatPaneProps) {
  const [draft, setDraft] = useState('');
  const [sendAsAnnouncement, setSendAsAnnouncement] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<RightDrawerTab>('activity');
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Publish Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evFormat, setEvFormat] = useState<CommunityEventFormat>('online_live');
  const [evTime, setEvTime] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evIsFree, setEvIsFree] = useState(true);
  const [evPriceCny, setEvPriceCny] = useState('99');
  const [evCapacity, setEvCapacity] = useState('60');
  const [evSummary, setEvSummary] = useState('');
  const [evPromotePublic, setEvPromotePublic] = useState(true);

  // Publish Internal Project Modal
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projBudget, setProjBudget] = useState('3500');
  const [projDays, setProjDays] = useState('10');
  const [projRoles, setProjRoles] = useState('全栈研发, Agent 工程');
  const [projSummary, setProjSummary] = useState('');
  const [projPromotePublic, setProjPromotePublic] = useState(false);

  // Share Agent Modal
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [agentNote, setAgentNote] = useState('');
  const [agentPromotePublic, setAgentPromotePublic] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const isPrincipal = Boolean(zone.createdByMe || zone.isCurrentUserPrincipal);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [zone.id, messages.length]);

  const zoneEvents = useMemo(
    () => events.filter((e) => e.zoneId === zone.id),
    [events, zone.id],
  );
  const zoneProjects = useMemo(
    () => projects.filter((p) => p.zoneId === zone.id),
    [projects, zone.id],
  );
  const zoneAgents = useMemo(
    () => allAgents.filter((a) => a.listedZoneIds.includes(zone.id)),
    [allAgents, zone.id],
  );
  const zoneExperts = useMemo(() => {
    const suspendedSet = new Set(zone.suspendedExpertIds || []);
    return humanExperts.filter(
      (h) => h.zoneIds.includes(zone.id) && !suspendedSet.has(h.id) && !h.isCurrentUser,
    );
  }, [humanExperts, zone.id, zone.suspendedExpertIds]);
  const shareableAgents = useMemo(() => {
    const map = new Map<string, ExpertAgent>();
    privateAgents.forEach((a) => map.set(a.id, a));
    allAgents.forEach((a) => {
      if (!map.has(a.id)) map.set(a.id, a);
    });
    return Array.from(map.values());
  }, [allAgents, privateAgents]);
  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const agentMap = useMemo(() => new Map(allAgents.map((a) => [a.id, a])), [allAgents]);

  const pinnedAnnouncement = useMemo(() => {
    const announcements = messages.filter((m) => m.kind === 'announcement');
    return announcements[announcements.length - 1] || null;
  }, [messages]);

  const sharedInfra = useMemo(() => {
    const grants = (zone.resourceGrants || []).filter((g) => g.enabled);
    return grants
      .map((g) => {
        if (g.resourceKind === 'node') {
          const node = computeNodes.find((n) => n.id === g.resourceId);
          if (!node) return null;
          return {
            grant: g,
            kind: 'node' as const,
            title: node.name,
            subtitle: `${node.cpuCores} vCPU · ${node.memoryGb}GB RAM · ${node.region}`,
            status: node.status === 'online' ? '在线' : '维护中',
            copyCmd: `agn node connect ${node.id} --group ${zone.shortCode}`,
          };
        }
        if (g.resourceKind === 'volume') {
          const vol = storageVolumes.find((v) => v.id === g.resourceId);
          if (!vol) return null;
          return {
            grant: g,
            kind: 'volume' as const,
            title: vol.name,
            subtitle: `${vol.usedGb}/${vol.quotaGb} GB · ${vol.mountPath}`,
            status: '已挂载',
            copyCmd: `agn storage mount ${vol.mountPath}`,
          };
        }
        const skill = marketSkills.find((s) => s.id === g.resourceId);
        if (!skill) return null;
        return {
          grant: g,
          kind: 'skill' as const,
          title: skill.name,
          subtitle: `${skill.kind.toUpperCase()} · v${skill.version}`,
          status: '可调用',
          copyCmd: skill.installCommand,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [computeNodes, marketSkills, storageVolumes, zone.resourceGrants, zone.shortCode]);

  const sortedMembers = useMemo(() => {
    const weight: Record<SpaceMemberRole, number> = { owner: 0, core: 1, member: 2 };
    return [...(zone.members || [])].sort((a, b) => weight[a.role] - weight[b.role]);
  }, [zone.members]);

  const handleCopy = (text: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedText(key);
    window.setTimeout(() => setCopiedText((cur) => (cur === key ? null : cur)), 1800);
  };

  const handleSend = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(zone.id, cleaned, {
      kind: isPrincipal && sendAsAnnouncement ? 'announcement' : 'chat',
    });
    setDraft('');
    setSendAsAnnouncement(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSubmitEvent = (e: FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    onPublishEvent(
      zone.id,
      {
        title: evTitle.trim(),
        summary: evSummary.trim(),
        format: evFormat,
        startTimeLabel: evTime.trim() || '本周六 20:00',
        location: evLocation.trim() || (evFormat === 'online_live' ? '社区直播间' : '杭州 · 线下场地'),
        isFree: evIsFree,
        priceCny: evIsFree ? 0 : Number(evPriceCny) || 99,
        capacity: Number(evCapacity) || 60,
      },
      evPromotePublic,
    );
    setEvTitle('');
    setEvTime('');
    setEvLocation('');
    setEvSummary('');
    setEventModalOpen(false);
  };

  const handleSubmitProject = (e: FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    const roles = projRoles
      .split(/[,，、/]/)
      .map((r) => r.trim())
      .filter(Boolean);
    onPublishProject(
      zone.id,
      {
        title: projTitle.trim(),
        summary: projSummary.trim(),
        budgetUsd: Number(projBudget) || 3500,
        durationDays: Number(projDays) || 10,
        requiredRoles: roles.length > 0 ? roles : ['核心研发', '协作交付'],
      },
      projPromotePublic,
    );
    setProjTitle('');
    setProjSummary('');
    setProjectModalOpen(false);
  };

  const openShareAgentModal = () => {
    setSelectedAgentId(shareableAgents[0]?.id || '');
    setAgentNote('');
    setAgentPromotePublic(false);
    setAgentModalOpen(true);
  };

  const handleSubmitAgent = (e: FormEvent) => {
    e.preventDefault();
    const targetId = selectedAgentId || shareableAgents[0]?.id;
    if (!targetId) return;
    onPublishAgent(zone.id, targetId, agentNote.trim(), agentPromotePublic);
    setAgentNote('');
    setAgentModalOpen(false);
  };

  return (
    <div className="h-full w-full flex overflow-hidden bg-slate-50/40">
      {/* Main Conversation Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full bg-white">
        {/* Top Header */}
        <header className="shrink-0 h-14 px-5 border-b border-slate-200/80 bg-white flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: zone.accentColor }}
            >
              {zone.shortCode}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-bold text-slate-950 truncate">{zone.name}</h2>
                <span className="text-[11px] font-medium text-slate-400 shrink-0">
                  社区群 · 私域
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                <span className="font-mono tabular-nums">{zone.memberCount}</span> 成员 · 主理：
                {zone.principalName}
                {zone.regionCulture ? ` · ${zone.regionCulture}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {zone.inviteCode && (
              <button
                type="button"
                onClick={() => handleCopy(zone.inviteCode!, 'invite')}
                className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 cursor-pointer"
                title="复制私域社区邀请码"
              >
                {copiedText === 'invite' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span className="font-mono text-[11px] font-semibold">{zone.inviteCode}</span>
              </button>
            )}

            {onOpenManageGroup && (
              <button
                type="button"
                onClick={() => onOpenManageGroup(zone.id)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">{isPrincipal ? '社群管理' : '社群设置'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? '收起社区信息面板' : '展开社区信息面板'}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              {drawerOpen ? (
                <PanelRightClose className="w-3.5 h-3.5 text-slate-500" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span className="hidden md:inline">社区信息</span>
            </button>
          </div>
        </header>

        {/* Pinned Announcement Strip */}
        {pinnedAnnouncement && (
          <div className="shrink-0 px-5 py-2.5 bg-amber-50/60 border-b border-amber-200/70 flex items-start gap-2.5">
            <Megaphone className="w-3.5 h-3.5 text-amber-700 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1 text-xs text-amber-950 leading-relaxed">
              <span className="font-semibold mr-1.5">社区群公告</span>
              <span className="text-amber-900/90">{pinnedAnnouncement.content}</span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-amber-700/80 shrink-0">
              {pinnedAnnouncement.timestamp}
            </span>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 min-h-0 overflow-y-auto clean-scroll px-5 py-5 space-y-5 bg-slate-50/35">
          {messages.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-700">欢迎来到「{zone.name}」社区群</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                {zone.tagline}。在这里可以日常交流、发布社区活动与内部合作项目，并直接使用社区共享基础设施。
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const linkedEvent = msg.linkedEventId ? eventMap.get(msg.linkedEventId) : undefined;
              const linkedProject = msg.linkedProjectId
                ? projectMap.get(msg.linkedProjectId)
                : undefined;
              const linkedAgent = msg.linkedAgentId ? agentMap.get(msg.linkedAgentId) : undefined;
              const canDmSender =
                Boolean(msg.senderExpertId) &&
                msg.senderExpertId !== 'human_me' &&
                humanExperts.some((h) => h.id === msg.senderExpertId);

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${msg.isCurrentUser ? 'flex-row-reverse' : ''}`}
                >
                  <button
                    type="button"
                    disabled={!canDmSender}
                    onClick={() => {
                      if (canDmSender && msg.senderExpertId) {
                        onOpenHumanDm(msg.senderExpertId);
                      }
                    }}
                    title={canDmSender ? `与 ${msg.senderName} 发起 1v1 私聊` : msg.senderName}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold text-white shrink-0 mt-0.5 ${
                      canDmSender ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
                    }`}
                    style={{ backgroundColor: msg.senderAccent }}
                  >
                    {msg.senderAvatarCode}
                  </button>

                  <div
                    className={`min-w-0 max-w-[78%] flex flex-col ${
                      msg.isCurrentUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 text-[11px] mb-1 ${
                        msg.isCurrentUser ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span className="font-semibold text-slate-900">{msg.senderName}</span>
                      <span className="text-slate-400">
                        {msg.isPrincipal ? '主理人' : msg.senderRole}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">{msg.timestamp}</span>
                      {msg.promotedToPublic && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-blue-700 font-medium">
                          <Globe className="w-3 h-3" />
                          已同步广场
                        </span>
                      )}
                    </div>

                    {/* Text Bubble */}
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                        msg.kind === 'announcement'
                          ? 'bg-amber-50 border border-amber-200/80 text-amber-950'
                          : msg.isCurrentUser
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200/90 text-slate-800'
                      }`}
                    >
                      {msg.kind === 'announcement' && (
                        <div className="text-[11px] font-semibold text-amber-700 mb-1 flex items-center gap-1">
                          <Megaphone className="w-3 h-3" />
                          群公告
                        </div>
                      )}
                      {msg.content}
                    </div>

                    {/* Embedded Event Card */}
                    {linkedEvent && (
                      <div className="mt-2 w-full max-w-md rounded-xl border border-slate-200 bg-white p-3.5 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>
                                社区活动 · {EVENT_FORMAT_LABELS[linkedEvent.format]} ·{' '}
                                {linkedEvent.isFree ? '免费' : `¥${linkedEvent.priceCny}/人`}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-950 mt-1">
                              {linkedEvent.title}
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                            {linkedEvent.registeredCount}/{linkedEvent.capacity} 人
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                          {linkedEvent.summary}
                        </p>
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="truncate">
                            {linkedEvent.startTimeLabel} · {linkedEvent.location}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleRegisterEvent(linkedEvent.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                              linkedEvent.registeredByMe
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100/70'
                                : 'bg-slate-900 text-white hover:bg-slate-800'
                            }`}
                          >
                            {linkedEvent.registeredByMe ? '已报名' : '立即报名'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Embedded Internal Project Card */}
                    {linkedProject && (
                      <div className="mt-2 w-full max-w-md rounded-xl border border-slate-200 bg-white p-3.5 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                              <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                              <span>内部协作项目</span>
                            </div>
                            <div className="text-xs font-bold text-slate-950 mt-1">
                              {linkedProject.title}
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-bold text-slate-900 shrink-0">
                            {formatUsd(linkedProject.budgetUsd)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                          {linkedProject.summary}
                        </p>
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="truncate">
                            周期 {linkedProject.durationDays} 天 ·{' '}
                            {linkedProject.requiredRoles.slice(0, 2).join(' / ')}
                          </span>
                          {linkedProject.linkedWorkspaceId &&
                          (linkedProject.direction === 'published_by_me' ||
                            linkedProject.status === 'claimed') ? (
                            <button
                              type="button"
                              onClick={() => onSelectProjectChat(linkedProject.linkedWorkspaceId!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 shrink-0 cursor-pointer"
                            >
                              <span>
                                {linkedProject.status === 'claimed'
                                  ? '进入项目群'
                                  : '进入招募项目群'}
                              </span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onJumpToMarket?.()}
                              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white shrink-0 cursor-pointer"
                            >
                              去市场提交 AI 申请
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {/* Embedded Agent Card */}
                    {linkedAgent && (
                      <div className="mt-2 w-full max-w-md rounded-xl border border-slate-200 bg-white p-3.5 text-left">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                              style={{ backgroundColor: linkedAgent.avatarAccent }}
                            >
                              {linkedAgent.avatarCode}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1">
                                <Bot className="w-3.5 h-3.5" />
                                <span>社区挂载 Agent · {linkedAgent.runtimeAgent}</span>
                              </div>
                              <div className="text-xs font-bold text-slate-950 truncate mt-0.5">
                                {linkedAgent.handle} · {linkedAgent.name}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-bold text-slate-900 shrink-0">
                            {formatUsd(linkedAgent.projectPriceUsd)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                          {linkedAgent.title} · {linkedAgent.skills.slice(0, 3).join(' / ')}
                        </p>
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="truncate font-mono">
                            {linkedAgent.defaultModel} · {linkedAgent.isOnlineForOrders ? '在线可调用' : '暂离'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onStartNegotiation(linkedAgent.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white shrink-0 cursor-pointer"
                          >
                            <span>咨询 / 协作</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={feedEndRef} />
        </div>

        {/* Bottom Composer */}
        <div className="shrink-0 border-t border-slate-200/80 bg-white px-5 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setProjectModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5 text-slate-600" />
                <span>发布项目</span>
              </button>
              <button
                type="button"
                onClick={openShareAgentModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5 text-indigo-600" />
                <span>分享 Agent</span>
              </button>
              <button
                type="button"
                onClick={() => setEventModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>发起活动</span>
              </button>
            </div>

            {isPrincipal && (
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendAsAnnouncement}
                  onChange={(e) => setSendAsAnnouncement(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span>作为置顶公告发送</span>
              </label>
            )}
          </div>

          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                sendAsAnnouncement
                  ? `向「${zone.name}」社区群发布置顶公告...`
                  : `在「${zone.name}」社区群内交流，Enter 发送，Shift+Enter 换行...`
              }
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 leading-relaxed"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!draft.trim()}
              className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>发送</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toggleable Right Context Drawer */}
      {drawerOpen && (
        <aside className="hidden xl:flex w-80 shrink-0 border-l border-slate-200/80 bg-white flex-col h-full overflow-hidden">
          <div className="shrink-0 px-3 pt-3 border-b border-slate-200/80 flex items-center gap-3 overflow-x-auto clean-scroll">
            {(
              [
                { id: 'activity', label: '项目活动' },
                { id: 'agents', label: `Agents ${zoneAgents.length}` },
                { id: 'infra', label: `设施 ${sharedInfra.length}` },
                { id: 'members', label: `成员 ${sortedMembers.length || zone.memberCount}` },
              ] as { id: RightDrawerTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDrawerTab(t.id)}
                className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  drawerTab === t.id
                    ? 'border-slate-900 text-slate-950'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto clean-scroll p-4 space-y-5">
            {drawerTab === 'activity' && (
              <>
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">社区活动</h3>
                    <button
                      type="button"
                      onClick={() => setEventModalOpen(true)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      + 发起
                    </button>
                  </div>
                  {zoneEvents.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400 text-center">
                      暂无进行中的社区活动
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {zoneEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-lg border border-slate-200/80 p-3 space-y-1.5"
                        >
                          <div className="text-xs font-semibold text-slate-900 leading-snug">
                            {ev.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ev.startTimeLabel} · {ev.location}
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              {ev.registeredCount}/{ev.capacity} 人 ·{' '}
                              {ev.isFree ? '免费' : `¥${ev.priceCny}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleRegisterEvent(ev.id)}
                              className={`text-[11px] font-semibold cursor-pointer ${
                                ev.registeredByMe
                                  ? 'text-emerald-700'
                                  : 'text-blue-700 hover:underline'
                              }`}
                            >
                              {ev.registeredByMe ? '已报名' : '报名'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">内部协作项目</h3>
                    <button
                      type="button"
                      onClick={() => setProjectModalOpen(true)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      + 发布
                    </button>
                  </div>
                  {zoneProjects.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400 text-center">
                      暂无内部招募项目，认领项目后会自动建立独立项目群
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {zoneProjects.map((proj) => (
                        <div
                          key={proj.id}
                          className="rounded-lg border border-slate-200/80 p-3 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-900 leading-snug">
                              {proj.title}
                            </div>
                            <span className="font-mono tabular-nums text-xs font-bold text-slate-800 shrink-0">
                              {formatUsd(proj.budgetUsd)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {proj.durationDays} 天 · {proj.requiredRoles.slice(0, 2).join(' / ')}
                          </div>
                          <div className="pt-1 flex justify-end">
                            {proj.linkedWorkspaceId &&
                            (proj.direction === 'published_by_me' || proj.status === 'claimed') ? (
                              <button
                                type="button"
                                onClick={() => onSelectProjectChat(proj.linkedWorkspaceId!)}
                                className="text-[11px] font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
                              >
                                {proj.status === 'claimed' ? '进入项目群 →' : '进入招募项目群 →'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onJumpToMarket?.()}
                                className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                              >
                                去市场提交 AI 申请 →
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {drawerTab === 'agents' && (
              <>
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">社区挂载 Agents</h3>
                    <button
                      type="button"
                      onClick={openShareAgentModal}
                      className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      + 分享
                    </button>
                  </div>
                  {zoneAgents.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400 text-center">
                      暂未挂载社区 Agent，点击上方「+ 分享」引入可用 Agent
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {zoneAgents.map((agent) => (
                        <div
                          key={agent.id}
                          className="rounded-lg border border-slate-200/80 p-3 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                style={{ backgroundColor: agent.avatarAccent }}
                              >
                                {agent.avatarCode}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {agent.handle}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {agent.runtimeAgent} · {agent.defaultModel}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[10.5px] font-medium shrink-0 ${
                                agent.isOnlineForOrders ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {agent.isOnlineForOrders ? '在线' : '暂离'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 line-clamp-1">
                            {agent.title}
                          </div>
                          <div className="pt-1 flex items-center justify-between">
                            <span className="font-mono tabular-nums text-[11px] text-slate-500">
                              {formatUsd(agent.projectPriceUsd)}/项
                            </span>
                            <button
                              type="button"
                              onClick={() => onStartNegotiation(agent.id)}
                              className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              咨询合作 →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">接单 FDE / AIBuilder</h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {zoneExperts.length} 位
                    </span>
                  </div>
                  {zoneExperts.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400 text-center">
                      暂无挂牌接单成员
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {zoneExperts.map((exp) => (
                        <div
                          key={exp.id}
                          className="rounded-lg border border-slate-200/80 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {exp.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {exp.title}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenHumanDm(exp.id)}
                            className="text-[11px] font-semibold text-blue-700 hover:underline shrink-0 cursor-pointer"
                          >
                            1v1 私聊
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {drawerTab === 'infra' && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] text-slate-500">
                    本私域社区开放共享的算力、存储与 Skills/MCP 设施
                  </p>
                  {isPrincipal && onOpenManageGroup && (
                    <button
                      type="button"
                      onClick={() => onOpenManageGroup(zone.id)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline shrink-0 cursor-pointer"
                    >
                      配置
                    </button>
                  )}
                </div>

                {sharedInfra.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center space-y-1.5">
                    <div className="text-xs font-medium text-slate-600">暂未开放共享基础设施</div>
                    <p className="text-[11px] text-slate-400">
                      主理人可在「空间 → AI 社区」中授权共享节点或存储卷。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {sharedInfra.map((item) => (
                      <div
                        key={item.grant.id}
                        className="rounded-lg border border-slate-200/80 p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.kind === 'node' ? (
                              <Cpu className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            ) : item.kind === 'volume' ? (
                              <HardDrive className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <Terminal className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {item.title}
                            </span>
                          </div>
                          <span className="text-[10.5px] font-medium text-emerald-700 shrink-0">
                            {item.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">{item.subtitle}</div>
                        <div className="text-[11px] text-slate-500">
                          权限：{ACCESS_LEVEL_LABELS[item.grant.accessLevel]}
                          {item.grant.quotaNote ? ` · ${item.grant.quotaNote}` : ''}
                        </div>
                        <div className="pt-1 flex items-center justify-between gap-2">
                          <code className="text-[10.5px] font-mono text-slate-600 truncate bg-slate-50 px-1.5 py-0.5 rounded">
                            {item.copyCmd}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopy(item.copyCmd, item.grant.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-950 shrink-0 cursor-pointer"
                          >
                            {copiedText === item.grant.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">已复制</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>复制</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {drawerTab === 'members' && (
              <section className="space-y-3">
                {zone.inviteCode && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">私域入群邀请码</div>
                      <div className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                        {zone.inviteCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(zone.inviteCode!, 'drawer_invite')}
                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer shrink-0"
                    >
                      {copiedText === 'drawer_invite' ? '已复制' : '复制邀请码'}
                    </button>
                  </div>
                )}

                <div className="space-y-1">
                  {sortedMembers.length === 0 ? (
                    <div className="text-xs text-slate-400 py-6 text-center flex flex-col items-center gap-1.5">
                      <Users className="w-4 h-4 text-slate-300" />
                      <span>共 {zone.memberCount} 位社区成员</span>
                    </div>
                  ) : (
                    sortedMembers.map((mem) => {
                      const canDm =
                        Boolean(mem.humanExpertId) &&
                        mem.humanExpertId !== 'human_me' &&
                        humanExperts.some((h) => h.id === mem.humanExpertId);
                      return (
                        <div
                          key={mem.id}
                          className="flex items-center justify-between gap-2.5 px-2 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                              style={{ backgroundColor: mem.avatarAccent }}
                            >
                              {mem.avatarInitials}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {mem.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {ROLE_LABELS[mem.role]} · {mem.title}
                              </div>
                            </div>
                          </div>
                          {canDm && (
                            <button
                              type="button"
                              onClick={() => onOpenHumanDm(mem.humanExpertId!)}
                              title={`与 ${mem.name} 私聊`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-200/60 cursor-pointer shrink-0"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            )}
          </div>
        </aside>
      )}

      {/* Modal: Publish Group Event */}
      <ModalShell
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        icon={<Calendar className="w-4 h-4 text-blue-600" />}
        title={`在「${zone.name}」发布社区活动`}
        subtitle="活动卡片将直接推送到社区群对话流，可选同步至广场引流"
        maxWidthClass="max-w-md"
        onSubmit={handleSubmitEvent}
        footer={
          <>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={evPromotePublic}
                onChange={(e) => setEvPromotePublic(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>同步推广至广场</span>
            </label>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                发布活动
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">活动主题 *</label>
            <input
              type="text"
              required
              autoFocus
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="例如：多 Agent 生产落地闭门复盘会"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">活动形式</label>
              <select
                value={evFormat}
                onChange={(e) => setEvFormat(e.target.value as CommunityEventFormat)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs focus:bg-white"
              >
                <option value="online_live">线上直播分享</option>
                <option value="offline_meetup">线下交流沙龙</option>
                <option value="workshop_training">实战工作坊</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">时间</label>
              <input
                type="text"
                value={evTime}
                onChange={(e) => setEvTime(e.target.value)}
                placeholder="本周六 20:00"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:bg-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">地点 / 链接</label>
              <input
                type="text"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="社区直播间 / 线下地址"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">人数上限</label>
              <input
                type="number"
                min={5}
                max={2000}
                value={evCapacity}
                onChange={(e) => setEvCapacity(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-mono focus:bg-white"
              />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={evIsFree}
                onChange={(e) => setEvIsFree(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>免费活动</span>
            </label>
            {!evIsFree && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-600">票价 ¥</span>
                <input
                  type="number"
                  min={1}
                  value={evPriceCny}
                  onChange={(e) => setEvPriceCny(e.target.value)}
                  className="w-24 h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-mono focus:bg-white"
                />
              </div>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">活动简介</label>
            <textarea
              rows={2}
              value={evSummary}
              onChange={(e) => setEvSummary(e.target.value)}
              placeholder="简要介绍分享内容、面向人群与互动环节..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </ModalShell>

      {/* Modal: Publish Internal Project */}
      <ModalShell
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        icon={<Briefcase className="w-4 h-4 text-slate-700" />}
        title={`在「${zone.name}」发布内部协作项目`}
        subtitle="社区成员认领后会自动创建独立的动态项目群用于任务交付"
        maxWidthClass="max-w-md"
        onSubmit={handleSubmitProject}
        footer={
          <>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={projPromotePublic}
                onChange={(e) => setProjPromotePublic(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>同步推广至广场</span>
            </label>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                发布项目
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">项目名称 *</label>
            <input
              type="text"
              required
              autoFocus
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="例如：私域知识库检索 MCP 联合开发"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">项目预算（USD）</label>
              <input
                type="number"
                min={500}
                step={100}
                value={projBudget}
                onChange={(e) => setProjBudget(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-mono focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">预计周期（天）</label>
              <input
                type="number"
                min={1}
                value={projDays}
                onChange={(e) => setProjDays(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-mono focus:bg-white"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">需要角色（逗号分隔）</label>
            <input
              type="text"
              value={projRoles}
              onChange={(e) => setProjRoles(e.target.value)}
              placeholder="全栈研发, Agent 工程"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">需求说明</label>
            <textarea
              rows={2}
              value={projSummary}
              onChange={(e) => setProjSummary(e.target.value)}
              placeholder="说明目标交付物、技术栈或复用社区共享算力要求..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </ModalShell>

      {/* Modal: Share Agent to AI Group */}
      <ModalShell
        open={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
        icon={<Bot className="w-4 h-4 text-indigo-600" />}
        title={`在「${zone.name}」分享社区 Agent`}
        subtitle="将你的自建或推荐 Agent 挂载到本社区群对话流，成员可直接发起咨询或接入项目协作"
        maxWidthClass="max-w-md"
        onSubmit={handleSubmitAgent}
        footer={
          <>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agentPromotePublic}
                onChange={(e) => setAgentPromotePublic(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>同步上架至「市场 · 服务」</span>
            </label>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAgentModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={shareableAgents.length === 0}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
              >
                分享到社区群
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">选择要分享的 Agent *</label>
            <select
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {shareableAgents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.handle} · {agent.name}（{agent.runtimeAgent}）
                  {agent.ownership === 'private' ? ' [自建]' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">推荐说明 / 适用场景（可选）</label>
            <textarea
              rows={3}
              value={agentNote}
              onChange={(e) => setAgentNote(e.target.value)}
              placeholder="例如：已完成社区沙箱压测，适合自动处理 PR Review 与接口契约验收，社区成员优先排期..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
