import { useMemo, useState } from 'react';
import {
  Bot,
  Briefcase,
  CalendarDays,
  Package,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  CommunityEvent,
  CommunityProduct,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
  PublishCommunityEventInput,
  PublishCommunityProductInput,
  ServiceMarketSection,
  SpaceJoinApplication,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';
import {
  CreatorGroupPreviewModal,
  type CreatorPreviewTarget,
} from '../community/CreatorGroupPreviewModal';
import { PlazaMarketView } from '../community/PlazaMarketView';
import {
  CenteredWorkspaceShell,
  RailNavButton,
  RailSectionLabel,
  WorkspacePrimaryRail,
} from '../shared/ViewToolbar';

interface MarketHubViewProps {
  activeSection: ServiceMarketSection;
  onChangeSection: (section: ServiceMarketSection) => void;
  allZones: CommunityZone[];
  activeZone: CommunityZone;
  joinedZoneIds: string[];
  spaceApplications: SpaceJoinApplication[];
  allAgents: ExpertAgent[];
  privateAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  communityProducts: CommunityProduct[];
  openRubricSignal?: number;
  openSubmitSignal?: number;
  onApplyToJoinZone: (zoneId: string, note: string) => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onOpenHumanDm: (expertId: string) => void;
  onToggleJoinZone: (zoneId: string) => void;
  onStartNegotiation: (agentId: string) => void;
  onToggleUpvoteProduct: (productId: string) => void;
  onPublishProduct: (input: PublishCommunityProductInput) => string;
  onPublishZoneProject: (input: {
    zoneId: string;
    title: string;
    summary: string;
    budgetUsd: number;
    durationDays: number;
    requiredRoles: string[];
  }) => string;
  onClaimZoneProject: (oppId: string) => string;
  onPublishEvent: (input: PublishCommunityEventInput) => string;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onToggleMarketListing: (agentId: string) => void;
  onJumpToKanban: (projectId?: string) => void;
}

export function MarketHubView({
  activeSection,
  onChangeSection,
  allZones,
  activeZone,
  joinedZoneIds,
  spaceApplications,
  allAgents,
  privateAgents,
  humanExperts,
  zoneProjects,
  communityEvents,
  communityProducts,
  openRubricSignal,
  openSubmitSignal,
  onApplyToJoinZone,
  onEnterAiGroupChat,
  onOpenHumanDm,
  onToggleJoinZone,
  onStartNegotiation,
  onToggleUpvoteProduct,
  onPublishProduct,
  onPublishZoneProject,
  onClaimZoneProject,
  onPublishEvent,
  onToggleRegisterEvent,
  onToggleMarketListing,
  onJumpToKanban,
}: MarketHubViewProps) {
  const [previewTarget, setPreviewTarget] = useState<CreatorPreviewTarget | null>(null);

  const listedAgents = useMemo(() => allAgents.filter((a) => a.isListedInMarket), [allAgents]);
  const fdeExperts = useMemo(() => humanExperts.filter((h) => !h.isCurrentUser), [humanExperts]);

  const totalSupplyCount =
    zoneProjects.length +
    listedAgents.length +
    communityProducts.length +
    fdeExperts.length +
    communityEvents.length;

  const navItems: {
    id: ServiceMarketSection;
    label: string;
    count?: number;
    icon: typeof Sparkles;
  }[] = [
    { id: 'recommended', label: '精选推荐', count: totalSupplyCount, icon: Sparkles },
    { id: 'project', label: '项目', count: zoneProjects.length, icon: Rocket },
    { id: 'agent', label: 'Agents', count: listedAgents.length, icon: Bot },
    { id: 'product', label: '产品', count: communityProducts.length, icon: Package },
    { id: 'expert', label: 'FDE / 服务', count: fdeExperts.length, icon: Briefcase },
    { id: 'event', label: '活动', count: communityEvents.length, icon: CalendarDays },
  ];

  const handleListAgentInMarket = (agentId: string, _note: string) => {
    const target =
      privateAgents.find((a) => a.id === agentId) || allAgents.find((a) => a.id === agentId);
    if (!target) return;
    if (!target.isListedInMarket) {
      onToggleMarketListing(target.id);
    }
  };

  return (
    <CenteredWorkspaceShell>
      {/* LEFT RAIL: Simplified Market Category Navigation */}
      <WorkspacePrimaryRail
        ariaLabel="服务市场分类导航"
        widthClass="w-[216px]"
        showBackdrop={false}
      >
        <div className="space-y-0.5">
          <RailSectionLabel>服务市场</RailSectionLabel>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <RailNavButton
                key={item.id}
                active={active}
                variant="primary"
                label={item.label}
                count={item.count}
                icon={
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  />
                }
                onClick={() => onChangeSection(item.id)}
              />
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-200/75 px-2.5 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>AI 自治评审</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            零人工运营 · 上架由 AI 评审官自动准入，按信誉与匹配度自然排序。
          </p>
        </div>
      </WorkspacePrimaryRail>

      {/* MAIN CONTENT: Simplified Single-Column Market Feed (No 3rd Column, Header Moved to Topbar) */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Compact Narrow-Screen Bar (< 760px) */}
        <div className="@[760px]/shell:hidden shrink-0 border-b border-slate-200/75 bg-transparent py-2 px-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeSection(item.id)}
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
          <PlazaMarketView
            activeSection={activeSection}
            onChangeSection={onChangeSection}
            zones={allZones}
            activeZone={activeZone}
            products={communityProducts}
            agents={allAgents}
            privateAgents={privateAgents}
            humanExperts={humanExperts}
            projects={zoneProjects}
            events={communityEvents}
            openRubricSignal={openRubricSignal}
            openSubmitSignal={openSubmitSignal}
            onToggleUpvoteProduct={onToggleUpvoteProduct}
            onPublishProduct={onPublishProduct}
            onPublishZoneProject={onPublishZoneProject}
            onClaimZoneProject={onClaimZoneProject}
            onPublishEvent={onPublishEvent}
            onToggleRegisterEvent={onToggleRegisterEvent}
            onListAgentInMarket={handleListAgentInMarket}
            onStartNegotiation={onStartNegotiation}
            onOpenHumanDm={onOpenHumanDm}
            onInspectCreatorGroup={setPreviewTarget}
            onJumpToKanban={onJumpToKanban}
          />
        </div>
      </div>

      {/* Private Creator Community Preview Modal */}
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
