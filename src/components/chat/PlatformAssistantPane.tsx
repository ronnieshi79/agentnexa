import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FilePlus2,
  Globe,
  Package,
  Receipt,
  Rocket,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  PLATFORM_ASSISTANT_SKILL_GROUPS,
  PLATFORM_ASSISTANT_SKILLS,
  type PlatformAssistantSkill,
  type PlatformAssistantSkillAction,
} from '../../services/assistantSkills';
import type {
  AgentNexusAccount,
  AssistantActionCard,
  AssistantMessage,
  AssistantMessageTopic,
  ExpertAgent,
  PlatformAuditLog,
  PlatformServiceCategory,
  ProductCooperationApplication,
  ProductRecruitMode,
  ProjectRecruitmentApplication,
  ProjectWorkspace,
  SettlementRecord,
  SpaceJoinApplication,
} from '../../types/agentnexus';
import { AgentIdentityName, EntityAvatar, displayEntityName } from '../shared/EntityIdentity';
import { ChatChannelHeader } from './ChatChannelHeader';

const PRODUCT_MODE_LABELS: Record<ProductRecruitMode, string> = {
  co_builder: '联创合作',
  distributor: '渠道分销',
  beta_tester: '种子内测',
  crowdfunding: '众筹共建',
};

interface PlatformAssistantPaneProps {
  messages: AssistantMessage[];
  settlements: SettlementRecord[];
  spaceApplications: SpaceJoinApplication[];
  allSpaceApplications?: SpaceJoinApplication[];
  projectApplications?: Record<string, ProjectRecruitmentApplication[]>;
  workspaces?: ProjectWorkspace[];
  productApplications?: ProductCooperationApplication[];
  auditLogs: PlatformAuditLog[];
  agents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  account: AgentNexusAccount | null;
  isBusy: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onSettleRecord: (settlementId: string) => void;
  onSettleAll: () => void;
  onResolveSpaceApplication: (applicationId: string, decision: 'approved' | 'rejected') => void;
  onAcceptProjectApplication?: (workspaceId: string, applicationId: string) => void;
  onDeclineProjectApplication?: (workspaceId: string, applicationId: string) => void;
  onResolveProductApplication?: (applicationId: string, decision: 'accepted' | 'declined') => void;
  onOpenProjectChat?: (projectId: string) => void;
  onOpenDm: (agentId: string) => void;
  onOpenKanban: (projectId?: string) => void;
  onOpenTeam: () => void;
  onOpenMarketReview?: () => void;
  onOpenFeedPublish?: () => void;
  onOpenMarketRecruit?: () => void;
  onOpenMarketServices?: () => void;
  onOpenMySite?: () => void;
}

type AssistantTopicFilter =
  | 'all'
  | 'project'
  | 'community'
  | 'event'
  | 'finance_audit';

const TOPIC_FILTERS: { id: AssistantTopicFilter; label: string }[] = [
  { id: 'all', label: '全部消息' },
  { id: 'project', label: '项目' },
  { id: 'community', label: '社区' },
  { id: 'event', label: '活动' },
  { id: 'finance_audit', label: '结算与审计' },
];

const TOPIC_LABELS: Record<AssistantMessageTopic, { label: string; cls: string }> = {
  project: { label: '项目', cls: 'text-blue-700' },
  product: { label: '项目共创', cls: 'text-emerald-700' },
  community: { label: '社区', cls: 'text-indigo-700' },
  event: { label: '活动', cls: 'text-violet-700' },
  settlement: { label: '结算', cls: 'text-emerald-700' },
  audit: { label: '审计', cls: 'text-amber-700' },
  general: { label: '汇总', cls: 'text-slate-600' },
};

function matchesAssistantTopic(
  filter: AssistantTopicFilter,
  topic?: AssistantMessageTopic,
  category?: PlatformServiceCategory,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'project') {
    return topic === 'project' || topic === 'product';
  }
  if (filter === 'finance_audit') {
    return (
      topic === 'settlement' ||
      topic === 'audit' ||
      (!topic && (category === 'settlement' || category === 'audit'))
    );
  }
  return topic === filter;
}

const CATEGORY_LABELS: Record<PlatformServiceCategory, { label: string; cls: string }> = {
  approval: { label: '待办审批', cls: 'text-indigo-700' },
  settlement: { label: '结算服务', cls: 'text-emerald-700' },
  order: { label: '合作与招募', cls: 'text-blue-700' },
  audit: { label: '审计提醒', cls: 'text-amber-700' },
  general: { label: '助理汇总', cls: 'text-slate-600' },
};

export function PlatformAssistantPane({
  messages,
  settlements,
  spaceApplications,
  allSpaceApplications,
  projectApplications = {},
  workspaces = [],
  productApplications = [],
  auditLogs,
  agents,
  privateAgents,
  account,
  isBusy,
  onSendMessage,
  onSettleRecord,
  onSettleAll,
  onResolveSpaceApplication,
  onAcceptProjectApplication,
  onDeclineProjectApplication,
  onResolveProductApplication,
  onOpenProjectChat,
  onOpenDm,
  onOpenKanban,
  onOpenTeam,
  onOpenMarketReview,
  onOpenFeedPublish,
  onOpenMarketRecruit,
  onOpenMarketServices,
  onOpenMySite,
}: PlatformAssistantPaneProps) {
  const [draft, setDraft] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);
  const [skillsDrawerOpen, setSkillsDrawerOpen] = useState(false);
  const [topicFilter, setTopicFilter] = useState<AssistantTopicFilter>('all');
  const [rightTab, setRightTab] = useState<'skills' | 'approvals' | 'settlement' | 'audit'>(
    'skills',
  );
  const [approvalScope, setApprovalScope] = useState<'incoming' | 'outgoing'>('incoming');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const slashQuery = draft.startsWith('/') ? draft.slice(1).trim().toLowerCase() : null;
  const filteredSlashSkills = useMemo(() => {
    if (slashQuery === null) return PLATFORM_ASSISTANT_SKILLS;
    if (!slashQuery) return PLATFORM_ASSISTANT_SKILLS;
    return PLATFORM_ASSISTANT_SKILLS.filter(
      (s) =>
        s.slashCommand.toLowerCase().includes(slashQuery) ||
        s.name.toLowerCase().includes(slashQuery) ||
        s.summary.toLowerCase().includes(slashQuery),
    );
  }, [slashQuery]);

  const visibleMessages = useMemo(() => {
    if (topicFilter === 'all') return messages;
    return messages.reduce<AssistantMessage[]>((acc, msg) => {
      if (msg.sender === 'user') return acc;
      const matchingCards = msg.cards?.filter((c) =>
        matchesAssistantTopic(topicFilter, c.topic ?? msg.topic, c.category),
      );
      const msgMatches = matchesAssistantTopic(topicFilter, msg.topic, msg.category);
      if (msgMatches || (matchingCards && matchingCards.length > 0)) {
        acc.push({
          ...msg,
          cards: msg.cards ? matchingCards : undefined,
        });
      }
      return acc;
    }, []);
  }, [messages, topicFilter]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isBusy]);

  const currentUserNames = useMemo(() => {
    const names = new Set<string>(['Ronnie', '林致远', '我']);
    if (account?.name) names.add(account.name);
    return names;
  }, [account?.name]);

  const workspaceMap = useMemo(() => {
    const map = new Map<string, ProjectWorkspace>();
    workspaces.forEach((ws) => map.set(ws.id, ws));
    return map;
  }, [workspaces]);

  const { incomingProjectApps, myProjectApps } = useMemo(() => {
    const incoming: { workspace: ProjectWorkspace; app: ProjectRecruitmentApplication }[] = [];
    const outgoing: { workspace: ProjectWorkspace; app: ProjectRecruitmentApplication }[] = [];
    Object.entries(projectApplications).forEach(([wsId, list]) => {
      const ws = workspaceMap.get(wsId);
      if (!ws) return;
      list.forEach((app) => {
        if (app.kind === 'consult') return;
        const isMine = currentUserNames.has(app.applicantName);
        if (isMine) {
          outgoing.push({ workspace: ws, app });
        } else {
          incoming.push({ workspace: ws, app });
        }
      });
    });
    return { incomingProjectApps: incoming, myProjectApps: outgoing };
  }, [projectApplications, workspaceMap, currentUserNames]);

  const myCommunityApps = useMemo(() => {
    const source = allSpaceApplications ?? spaceApplications;
    return source.filter((a) => a.humanExpertId === 'human_me' || currentUserNames.has(a.applicantName));
  }, [allSpaceApplications, spaceApplications, currentUserNames]);

  const incomingProductApps = useMemo(
    () => productApplications.filter((a) => !a.isFromCurrentUser),
    [productApplications],
  );
  const myProductApps = useMemo(
    () => productApplications.filter((a) => a.isFromCurrentUser),
    [productApplications],
  );

  const unsettledRecords = useMemo(
    () => settlements.filter((s) => s.status === 'unsettled'),
    [settlements],
  );
  const unsettledTotal = useMemo(
    () => unsettledRecords.reduce((sum, s) => sum + s.amountUsd, 0),
    [unsettledRecords],
  );
  const settledTotal = useMemo(
    () =>
      settlements
        .filter((s) => s.status === 'settled')
        .reduce((sum, s) => sum + s.amountUsd, 0),
    [settlements],
  );
  const listedPrivateAgents = useMemo(
    () => privateAgents.filter((a) => a.isListedInMarket),
    [privateAgents],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isBusy) return;
    const text = draft.trim();
    setDraft('');
    await onSendMessage(text);
  };

  const executeSkillDirect = (action: PlatformAssistantSkillAction) => {
    setSkillsDrawerOpen(false);
    switch (action) {
      case 'open_market_review':
        onOpenMarketReview?.();
        break;
      case 'open_feed_publish':
        onOpenFeedPublish?.();
        break;
      case 'open_my_site':
        onOpenMySite?.();
        break;
      case 'open_market_recruit':
        onOpenMarketRecruit?.();
        break;
      case 'open_market_services':
        onOpenMarketServices?.();
        break;
      case 'focus_approvals':
        setPanelOpen(true);
        setRightTab('approvals');
        break;
      case 'focus_settlement':
        setPanelOpen(true);
        setRightTab('settlement');
        break;
    }
  };

  const triggerSkillInChat = (skill: PlatformAssistantSkill) => {
    setSkillsDrawerOpen(false);
    setDraft('');
    void onSendMessage(skill.chatPrompt);
  };

  const getSkillIcon = (action: PlatformAssistantSkillAction) => {
    switch (action) {
      case 'open_market_review':
        return ShieldCheck;
      case 'open_feed_publish':
        return FilePlus2;
      case 'open_my_site':
        return Globe;
      case 'open_market_recruit':
        return Rocket;
      case 'open_market_services':
        return Briefcase;
      case 'focus_approvals':
        return UserCheck;
      case 'focus_settlement':
        return Receipt;
    }
  };

  const handleCardAction = (card: AssistantActionCard) => {
    if (!card.actionTarget || card.resolved) return;
    switch (card.actionTarget.type) {
      case 'settle':
        onSettleRecord(card.actionTarget.settlementId);
        break;
      case 'open_dm':
        onOpenDm(card.actionTarget.agentId);
        break;
      case 'open_kanban':
        onOpenKanban(card.actionTarget.projectId);
        break;
      case 'open_team':
        onOpenTeam();
        break;
      case 'space_application':
        onResolveSpaceApplication(card.actionTarget.applicationId, 'approved');
        break;
      case 'project_application':
        onAcceptProjectApplication?.(
          card.actionTarget.workspaceId,
          card.actionTarget.applicationId,
        );
        break;
      case 'product_application':
        onResolveProductApplication?.(card.actionTarget.applicationId, 'accepted');
        break;
      case 'open_project_chat':
        onOpenProjectChat?.(card.actionTarget.projectId);
        break;
      case 'open_market_review':
        onOpenMarketReview?.();
        break;
      case 'open_feed_publish':
        onOpenFeedPublish?.();
        break;
      case 'open_market_recruit':
        onOpenMarketRecruit?.();
        break;
      case 'open_market_services':
        onOpenMarketServices?.();
        break;
      case 'open_my_site':
        onOpenMySite?.();
        break;
    }
  };

  return (
    <div className="h-full flex min-h-0 bg-white relative">
      {/* Center Assistant Chat Stream */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Uniform Top Channel Header */}
        <ChatChannelHeader
          avatar={
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-sky-300 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
          }
          title="Nexa 平台助理"
          tag="Nexa · 业务技能与审批中枢"
          tagClassName="text-blue-700"
          subtitle="支持对话式触发业务上架/AI 审核、交流动态发布、市场接单、待办审批与结算审计"
          panelOpen={panelOpen}
          panelToggleLabel="平台服务台"
          onTogglePanel={() => setPanelOpen((v) => !v)}
        />

        {/* Unified Message Domain Filter Strip */}
        <div className="shrink-0 px-5 sm:px-8 py-2 border-b border-slate-100 bg-white">
          <div className="max-w-3xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {TOPIC_FILTERS.map((item) => {
              const active = topicFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTopicFilter(item.id)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto clean-scroll px-5 sm:px-8 py-6 bg-white">
          <div className="max-w-3xl mx-auto space-y-6">
            {visibleMessages.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-400">
                当前分类暂无消息记录，相关动态与待审批事项发生后会自动汇入此处。
              </div>
            )}
            {visibleMessages.map((msg) => {
              const isUser = msg.sender === 'user';
              const catMeta = msg.category ? CATEGORY_LABELS[msg.category] : CATEGORY_LABELS.general;
              const topicMeta = msg.topic && msg.topic !== 'general' ? TOPIC_LABELS[msg.topic] : null;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1.5">
                    <span className="font-semibold text-slate-800">
                      {isUser ? account?.name || '我' : 'Nexa 平台助理'}
                    </span>
                    {!isUser && (
                      <>
                        {topicMeta && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${topicMeta.cls}`}>
                              {topicMeta.label}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${catMeta.cls}`}>{catMeta.label}</span>
                      </>
                    )}
                    <span className="font-mono tabular-nums text-slate-400">{msg.timestamp}</span>
                  </div>

                  <div
                    className={`text-sm leading-relaxed max-w-[92%] sm:max-w-[88%] ${
                      isUser
                        ? 'rounded-2xl px-4 py-2.5 bg-slate-100/90 text-slate-900'
                        : 'w-full text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {msg.cards && msg.cards.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {msg.cards.map((card) => {
                          const cardCat = CATEGORY_LABELS[card.category] || CATEGORY_LABELS.general;
                          const cardTopic =
                            card.topic && card.topic !== 'general'
                              ? TOPIC_LABELS[card.topic]
                              : null;
                          const target = card.actionTarget;
                          return (
                            <div
                              key={card.id}
                              className="rounded-lg bg-[#FAFAFA] border border-slate-200/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                                  {cardTopic && (
                                    <>
                                      <span className={`font-semibold ${cardTopic.cls}`}>
                                        {cardTopic.label}
                                      </span>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                    </>
                                  )}
                                  <span className={`font-semibold ${cardCat.cls}`}>
                                    {cardCat.label}
                                  </span>
                                  {card.metricLabel && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                                        {card.metricLabel}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <div className="text-xs font-bold text-slate-900 mt-1">
                                  {card.title}
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                  {card.detail}
                                </p>
                              </div>

                              {card.actionLabel && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {target?.type === 'space_application' && !card.resolved && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onResolveSpaceApplication(target.applicationId, 'rejected')
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 whitespace-nowrap cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      <span>拒绝</span>
                                    </button>
                                  )}
                                  {target?.type === 'project_application' &&
                                    !card.resolved &&
                                    onDeclineProjectApplication && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onDeclineProjectApplication(
                                            target.workspaceId,
                                            target.applicationId,
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 whitespace-nowrap cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                        <span>婉拒</span>
                                      </button>
                                    )}
                                  {target?.type === 'product_application' &&
                                    !card.resolved &&
                                    onResolveProductApplication && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onResolveProductApplication(
                                            target.applicationId,
                                            'declined',
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 whitespace-nowrap cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                        <span>婉拒</span>
                                      </button>
                                    )}
                                  <button
                                    type="button"
                                    disabled={card.resolved}
                                    onClick={() => handleCardAction(card)}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                      card.resolved
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                                    }`}
                                  >
                                    {card.resolved ? (
                                      <>
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>{card.resolvedLabel || '已处理'}</span>
                                      </>
                                    ) : (
                                      <>
                                        <span>{card.actionLabel}</span>
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isBusy && (
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Nexa 平台助理正在核对跨项目账单、接单与审计状态...</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        {/* In-Conversation Skills Drawer + Direct Business Entries + Composer */}
        <div className="shrink-0 p-4 border-t border-slate-200 bg-white">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {/* Collapsible Skills & Slash-Command Picker */}
            {(skillsDrawerOpen || slashQuery !== null) && (
              <div className="rounded-xl border border-slate-200 bg-[#FAFAFA] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Zap className="w-3.5 h-3.5 text-blue-600" />
                    <span>
                      {slashQuery !== null
                        ? `匹配 Skills 指令（${filteredSlashSkills.length}）`
                        : 'Nexa 平台助理能力 / Skills 入口'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSkillsDrawerOpen(false);
                      if (slashQuery !== null) setDraft('');
                    }}
                    className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    收起
                  </button>
                </div>

                {filteredSlashSkills.length === 0 ? (
                  <div className="py-3 text-center text-[11px] text-slate-400">
                    未找到匹配的技能指令，可直接输入自然语言下达业务需求
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {filteredSlashSkills.map((skill) => {
                      const SkillIcon = getSkillIcon(skill.directAction);
                      return (
                        <div
                          key={skill.id}
                          className="rounded-lg border border-slate-200/80 bg-white p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 min-w-0">
                                <SkillIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span className="truncate">{skill.name}</span>
                              </div>
                              <span className="font-mono text-[10.5px] font-medium text-slate-400 shrink-0">
                                {skill.slashCommand}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                              {skill.summary}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => triggerSkillInChat(skill)}
                              className="font-medium text-slate-600 hover:text-slate-950 cursor-pointer disabled:opacity-50"
                            >
                              对话调用
                            </button>
                            <button
                              type="button"
                              onClick={() => executeSkillDirect(skill.directAction)}
                              className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                            >
                              <span>{skill.directActionLabel}</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Single-Row Quick Skills & Direct Business Entry Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setSkillsDrawerOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  skillsDrawerOpen
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>Skills ({PLATFORM_ASSISTANT_SKILLS.length})</span>
                {skillsDrawerOpen ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronUp className="w-3 h-3" />
                )}
              </button>

              <span className="h-3.5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

              {PLATFORM_ASSISTANT_SKILLS.filter((s) => s.featuredInToolbar).map((skill) => {
                const SkillIcon = getSkillIcon(skill.directAction);
                const isDirectLaunch =
                  skill.directAction === 'open_market_review' ||
                  skill.directAction === 'open_feed_publish' ||
                  skill.directAction === 'open_market_recruit';
                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={isBusy && !isDirectLaunch}
                    onClick={() =>
                      isDirectLaunch
                        ? executeSkillDirect(skill.directAction)
                        : triggerSkillInChat(skill)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50/80 hover:bg-slate-100 hover:border-slate-300 text-[11.5px] font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                    title={skill.summary}
                  >
                    <SkillIcon className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>{skill.shortLabel}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => executeSkillDirect('open_my_site')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50/80 hover:bg-slate-100 hover:border-slate-300 text-[11.5px] font-medium text-slate-700 hover:text-slate-950 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title="打开我的 Site 创作服务、产品或优惠资产"
              >
                <Globe className="w-3 h-3 text-slate-500 shrink-0" />
                <span>我的 Site</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isBusy}
                placeholder="输入 / 查看全部 Skills，或直接说“帮我上架服务送审”“发一条交流动态”“去市场接单”..."
                className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                disabled={isBusy || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white cursor-pointer disabled:opacity-45 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isBusy ? '发送中...' : '发送'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Right Docked Platform Concierge Service Desk */}
      {panelOpen && (
        <aside className="fixed inset-y-0 right-0 z-30 lg:static lg:z-auto w-[336px] max-w-[88vw] shrink-0 border-l border-slate-200/80 bg-[#FAFAFA] flex flex-col h-full shadow-2xl lg:shadow-none">
          <div className="p-3.5 border-b border-slate-200/80 bg-[#FAFAFA] shrink-0">
            <div className="text-xs font-bold text-slate-900">平台服务台</div>
            <div className="mt-2.5 grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setRightTab('skills')}
                className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  rightTab === 'skills'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                技能
              </button>
              <button
                type="button"
                onClick={() => setRightTab('approvals')}
                className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  rightTab === 'approvals'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                审批
              </button>
              <button
                type="button"
                onClick={() => setRightTab('settlement')}
                className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  rightTab === 'settlement'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                结算
              </button>
              <button
                type="button"
                onClick={() => setRightTab('audit')}
                className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                  rightTab === 'audit'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                审计
              </button>
            </div>
          </div>

          {rightTab === 'skills' ? (
            <div className="flex-1 overflow-y-auto clean-scroll px-3 py-3 space-y-4">
              <div className="px-1.5 text-[11px] text-slate-500 leading-relaxed">
                明确 Nexa 平台助理支持的业务 Skills：可直接点击右侧入口直达，或在左侧对话输入
                <span className="font-mono text-slate-700 mx-1">/指令</span>触发。
              </div>

              {PLATFORM_ASSISTANT_SKILL_GROUPS.map((group) => {
                const items = PLATFORM_ASSISTANT_SKILLS.filter((s) => s.group === group.id);
                return (
                  <section key={group.id} className="space-y-1.5">
                    <div className="px-1.5 pb-1 border-b border-slate-200/80">
                      <div className="text-[11px] font-bold text-slate-800">{group.label}</div>
                      <div className="text-[10.5px] text-slate-400">{group.description}</div>
                    </div>

                    <ul className="divide-y divide-slate-200/70">
                      {items.map((skill) => {
                        const SkillIcon = getSkillIcon(skill.directAction);
                        return (
                          <li key={skill.id} className="py-2.5 px-1.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 min-w-0">
                                <SkillIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span className="truncate">{skill.name}</span>
                              </div>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {skill.slashCommand}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed">
                              {skill.summary}
                            </p>
                            <div className="text-[10.5px] text-slate-400">
                              {skill.capabilityNote}
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => triggerSkillInChat(skill)}
                                className="font-medium text-slate-500 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                              >
                                对话中调用
                              </button>
                              <button
                                type="button"
                                onClick={() => executeSkillDirect(skill.directAction)}
                                className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                              >
                                <span>{skill.directActionLabel}</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : rightTab === 'approvals' ? (
            <div className="flex-1 overflow-y-auto clean-scroll px-3 py-3 space-y-3">
              {/* Two-way scope switch: Incoming vs My Submitted */}
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100/90 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setApprovalScope('incoming')}
                  className={`flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    approvalScope === 'incoming'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  待我处理
                </button>
                <button
                  type="button"
                  onClick={() => setApprovalScope('outgoing')}
                  className={`flex-1 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    approvalScope === 'outgoing'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  我投递的进度
                </button>
              </div>

              {approvalScope === 'incoming' ? (
                <div className="space-y-4">
                  {/* 1. Incoming Project Recruitment Applications */}
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-200/80 text-[11px]">
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                        <span>项目招募申请</span>
                      </span>
                    </div>
                    {incomingProjectApps.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">
                        暂无外部成员投递我的招募项目
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200/70">
                        {incomingProjectApps.map(({ workspace, app }) => (
                          <li key={app.id} className="py-2.5 px-1.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <EntityAvatar
                                  kind="human"
                                  code={app.applicantName.slice(0, 2)}
                                  accent="bg-blue-600"
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {app.applicantName}
                                    <span className="font-normal text-slate-400">
                                      {' '}
                                      · {app.applicantRole}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-blue-700 truncate">
                                    项目：{workspace.name}
                                    {app.quoteUsd ? (
                                      <span className="text-slate-500 font-mono">
                                        {' '}
                                        · ${app.quoteUsd.toLocaleString('en-US')}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {app.timestamp}
                              </span>
                            </div>
                            {app.aiAssessment && (
                              <div className="ml-[34px] rounded-md border border-slate-200/80 bg-white px-2.5 py-1.5 flex items-center justify-between text-[10.5px]">
                                <span className="font-semibold text-emerald-700">
                                  {app.aiAssessment.verdictLabel}
                                </span>
                                <span className="font-mono tabular-nums font-bold text-slate-900">
                                  AI 匹配 {app.aiAssessment.matchScore} 分
                                </span>
                              </div>
                            )}
                            <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2 pl-[34px]">
                              {app.note}
                            </p>
                            <div className="pl-[34px] flex items-center gap-3 text-[11px]">
                              {app.status === 'pending' ? (
                                <>
                                  {onAcceptProjectApplication && (
                                    <button
                                      type="button"
                                      onClick={() => onAcceptProjectApplication(workspace.id, app.id)}
                                      className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>录用进群</span>
                                    </button>
                                  )}
                                  {onDeclineProjectApplication && (
                                    <button
                                      type="button"
                                      onClick={() => onDeclineProjectApplication(workspace.id, app.id)}
                                      className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                      <span>婉拒</span>
                                    </button>
                                  )}
                                </>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    app.status === 'accepted' ? 'text-emerald-700' : 'text-slate-400'
                                  }`}
                                >
                                  {app.status === 'accepted' ? '已录用进群' : '已婉拒'}
                                </span>
                              )}
                              {onOpenProjectChat && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProjectChat(workspace.id)}
                                  className="ml-auto text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
                                >
                                  项目群 →
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* 2. Incoming Community Join Applications */}
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-200/80 text-[11px]">
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                        <span>社区入驻申请</span>
                      </span>
                    </div>

                    {spaceApplications.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">
                        暂无社区入驻申请
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200/70">
                        {spaceApplications.map((app) => (
                          <li key={app.id} className="py-2.5 px-1.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <EntityAvatar
                                  kind="human"
                                  code={app.avatarInitials}
                                  accent={app.avatarAccent}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {app.applicantName}
                                    <span className="font-normal text-slate-400">
                                      {' '}
                                      · {app.applicantTitle}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-indigo-700 truncate">
                                    社区：{app.zoneName}
                                    {app.applicantRole && (
                                      <span className="text-slate-500"> · {app.applicantRole}</span>
                                    )}
                                    {app.needsOfficeSpace && (
                                      <span className="text-emerald-700"> · 需工位</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {app.createdAt}
                              </span>
                            </div>

                            {app.aiAssessment && (
                              <div className="ml-[34px] rounded-md border border-slate-200/80 bg-white px-2.5 py-1.5 space-y-0.5 text-[10.5px]">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`font-semibold ${
                                      app.aiAssessment.verdict === 'recommended'
                                        ? 'text-emerald-700'
                                        : app.aiAssessment.verdict === 'filtered'
                                          ? 'text-amber-700'
                                          : 'text-blue-700'
                                    }`}
                                  >
                                    {app.aiAssessment.verdictLabel}
                                  </span>
                                  <span className="font-mono tabular-nums font-bold text-slate-900">
                                    AI 匹配 {app.aiAssessment.matchScore} 分
                                  </span>
                                </div>
                                {app.aiAssessment.strengths[0] && (
                                  <div className="text-slate-600 truncate">
                                    • {app.aiAssessment.strengths[0]}
                                  </div>
                                )}
                                {app.aiAssessment.risks[0] && (
                                  <div className="text-amber-700 truncate">
                                    ! {app.aiAssessment.risks[0]}
                                  </div>
                                )}
                              </div>
                            )}

                            <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2 pl-[34px]">
                              {app.note}
                            </p>

                            <div className="pl-[34px] flex items-center gap-3 text-[11px]">
                              {app.status === 'pending' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onResolveSpaceApplication(app.id, 'approved')}
                                    className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>同意加入</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onResolveSpaceApplication(app.id, 'rejected')}
                                    className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                    <span>拒绝</span>
                                  </button>
                                </>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    app.status === 'approved' ? 'text-emerald-700' : 'text-slate-400'
                                  }`}
                                >
                                  {app.status === 'approved' ? '已同意加入' : '已拒绝'}
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* 3. Incoming Product Cooperation Applications */}
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-200/80 text-[11px]">
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Package className="w-3.5 h-3.5 text-emerald-600" />
                        <span>项目共创与众筹申请</span>
                      </span>
                    </div>

                    {incomingProductApps.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">
                        暂无项目共创或众筹申请
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200/70">
                        {incomingProductApps.map((app) => (
                          <li key={app.id} className="py-2.5 px-1.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {app.applicantName}
                                  <span className="font-normal text-slate-400">
                                    {' '}
                                    · {app.applicantRole}
                                  </span>
                                </div>
                                <div className="text-[11px] text-emerald-700 truncate">
                                  项目：{app.productName} · {PRODUCT_MODE_LABELS[app.mode]}
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {app.timestamp}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                              {app.note}
                            </p>
                            <div className="flex items-center gap-3 text-[11px]">
                              {app.status === 'pending' ? (
                                <>
                                  {onResolveProductApplication && (
                                    <button
                                      type="button"
                                      onClick={() => onResolveProductApplication(app.id, 'accepted')}
                                      className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>同意合作</span>
                                    </button>
                                  )}
                                  {onResolveProductApplication && (
                                    <button
                                      type="button"
                                      onClick={() => onResolveProductApplication(app.id, 'declined')}
                                      className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                      <span>婉拒</span>
                                    </button>
                                  )}
                                </>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    app.status === 'accepted' ? 'text-emerald-700' : 'text-slate-400'
                                  }`}
                                >
                                  {app.status === 'accepted' ? '已确认合作' : '已婉拒'}
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Outgoing 1: My Submitted Project Applications */}
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-200/80 text-[11px]">
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                        <span>我申请的项目</span>
                      </span>
                    </div>
                    {myProjectApps.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">
                        暂未向外部招募项目提交申请
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200/70">
                        {myProjectApps.map(({ workspace, app }) => (
                          <li key={app.id} className="py-2.5 px-1.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 truncate">
                                {workspace.name}
                              </span>
                              <span
                                className={`text-[11px] font-semibold shrink-0 ${
                                  app.status === 'accepted'
                                    ? 'text-emerald-700'
                                    : app.status === 'declined'
                                      ? 'text-slate-400'
                                      : 'text-amber-700'
                                }`}
                              >
                                {app.status === 'accepted'
                                  ? '已录用'
                                  : app.status === 'declined'
                                    ? '未通过'
                                    : '待发起人确认'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span className="truncate">
                                {app.applicantRole || '协作方'}
                                {app.aiAssessment ? ` · AI 匹配 ${app.aiAssessment.matchScore} 分` : ''}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {app.timestamp}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Outgoing 2: My Submitted Community Applications */}
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-200/80 text-[11px]">
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                        <span>我申请入驻的社区</span>
                      </span>
                    </div>
                    {myCommunityApps.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">
                        暂未提交社区入驻申请
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200/70">
                        {myCommunityApps.map((app) => (
                          <li key={app.id} className="py-2.5 px-1.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 truncate">
                                {app.zoneName}
                              </span>
                              <span
                                className={`text-[11px] font-semibold shrink-0 ${
                                  app.status === 'approved'
                                    ? 'text-emerald-700'
                                    : app.status === 'rejected'
                                      ? 'text-slate-400'
                                      : 'text-amber-700'
                                }`}
                              >
                                {app.status === 'approved'
                                  ? '已入驻'
                                  : app.status === 'rejected'
                                    ? '未通过'
                                    : '待主理人审批'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span className="truncate">
                                {app.applicantRole || '社区成员'}
                                {app.aiAssessment ? ` · AI 匹配 ${app.aiAssessment.matchScore} 分` : ''}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {app.createdAt}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Outgoing 3: My Submitted Product Cooperation Applications */}
                  <section className="space-y-1.5">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-200/80 text-[11px]">
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                        <Package className="w-3.5 h-3.5 text-emerald-600" />
                        <span>我参与的项目共创 / 众筹</span>
                      </span>
                    </div>
                    {myProductApps.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-slate-400">
                        暂未提交项目共创或众筹申请
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200/70">
                        {myProductApps.map((app) => (
                          <li key={app.id} className="py-2.5 px-1.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 truncate">
                                {app.productName}
                              </span>
                              <span
                                className={`text-[11px] font-semibold shrink-0 ${
                                  app.status === 'accepted'
                                    ? 'text-emerald-700'
                                    : app.status === 'declined'
                                      ? 'text-slate-400'
                                      : 'text-amber-700'
                                }`}
                              >
                                {app.status === 'accepted'
                                  ? '已确认合作'
                                  : app.status === 'declined'
                                    ? '已婉拒'
                                    : '待主理人确认'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span className="truncate">
                                {PRODUCT_MODE_LABELS[app.mode]} · {app.creatorName}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {app.timestamp}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              )}
            </div>
          ) : rightTab === 'settlement' ? (
            <div className="flex-1 overflow-y-auto clean-scroll px-3 py-3 space-y-2.5">
              <div className="pb-2.5 px-1.5 border-b border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-500">待核销 </span>
                    <span className="font-bold font-mono tabular-nums text-amber-700">
                      ${Math.round(unsettledTotal).toLocaleString('en-US')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500">已结算 </span>
                    <span className="font-bold font-mono tabular-nums text-emerald-700">
                      ${Math.round(settledTotal).toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
                {unsettledRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={onSettleAll}
                    className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    一键核销全部 {unsettledRecords.length} 笔待结项目款
                  </button>
                )}
              </div>

              <ul className="divide-y divide-slate-200/70">
                {settlements.map((s) => {
                  const matchedAgent = agents.find(
                    (a) =>
                      a.handle === s.agentHandle ||
                      displayEntityName(a.handle) === displayEntityName(s.agentHandle),
                  );
                  return (
                    <li key={s.id} className="py-2.5 px-1.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <AgentIdentityName
                          name={s.agentHandle}
                          runtime={matchedAgent?.runtimeAgent}
                          model={matchedAgent?.defaultModel}
                          className="font-semibold text-slate-900"
                        />
                        <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                          ${Math.round(s.amountUsd).toLocaleString('en-US')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {s.projectName} · {s.milestoneLabel}
                      </div>
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-mono tabular-nums text-slate-400">
                          {s.id} · {s.createdAt}
                        </span>
                        {s.status === 'settled' ? (
                          <span className="text-emerald-700 font-semibold">已结算</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSettleRecord(s.id)}
                            className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-semibold cursor-pointer"
                          >
                            <Receipt className="w-3 h-3" />
                            <span>确认结算</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto clean-scroll px-3 py-3 space-y-2">
              <div className="pb-2 px-1.5 border-b border-slate-200/80 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-600">
                  私有节点 <strong className="font-mono text-slate-900">{privateAgents.length}</strong> · 上架{' '}
                  <strong className="font-mono text-emerald-700">{listedPrivateAgents.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={onOpenTeam}
                  className="font-semibold text-blue-700 hover:text-blue-900 cursor-pointer shrink-0"
                >
                  管理节点 →
                </button>
              </div>

              <ul className="divide-y divide-slate-200/70">
                {auditLogs.map((log) => (
                  <li key={log.id} className="py-2 px-1.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          log.severity === 'warning'
                            ? 'text-amber-700'
                            : log.severity === 'success'
                              ? 'text-emerald-700'
                              : 'text-blue-700'
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>{CATEGORY_LABELS[log.category].label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">{log.timestamp}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-900 leading-snug">
                      {log.title}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                      {log.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
