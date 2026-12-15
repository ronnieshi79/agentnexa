import { useCallback, useMemo, useState } from 'react';
import { Compass, Settings2, X } from 'lucide-react';
import { AccountAuthModal } from './components/account/AccountPanel';
import { UnifiedChatView } from './components/chat/UnifiedChatView';
import { Sidebar } from './components/layout/Sidebar';
import {
  TopHeader,
  TopbarProjectSelector,
  type BreadcrumbItem,
  type TopbarProjectOption,
} from './components/layout/TopHeader';
import { ZoneSelectorDropdown } from './components/shared/ZoneSelectorDropdown';
import { ArtifactsView } from './components/views/ArtifactsView';
import { CommunityHubView } from './components/views/CommunityHubView';
import { MyTeamView } from './components/views/MyTeamView';
import { useAgentNexusStore } from './hooks/useAgentNexusStore';
import type { CommunityZone, TeamSectionTab } from './types/agentnexus';

export default function App() {
  const store = useAgentNexusStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [teamBreadcrumbCtx, setTeamBreadcrumbCtx] = useState<{
    section: TeamSectionTab;
    managedZoneName?: string | null;
  }>({ section: 'agents' });

  const isActiveZoneManaged = Boolean(
    store.activeZone.createdByMe || store.activeZone.isCurrentUserPrincipal,
  );

  const pendingCountByZoneId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const app of store.spaceApplications) {
      if (app.status !== 'pending') continue;
      counts[app.zoneId] = (counts[app.zoneId] || 0) + 1;
    }
    return counts;
  }, [store.spaceApplications]);

  const activeZonePendingCount = pendingCountByZoneId[store.activeZone.id] || 0;

  const totalArtifactCount = useMemo(() => {
    const existingTaskIds = new Set(store.artifacts.map((a) => a.sourceTaskId).filter(Boolean));
    const derivedCount = store.allTasks.filter(
      (t) => Boolean(t.deliverableArtifact) && !existingTaskIds.has(t.id),
    ).length;
    return store.artifacts.length + derivedCount;
  }, [store.allTasks, store.artifacts]);

  const handleTeamBreadcrumbChange = useCallback(
    (ctx: { section: TeamSectionTab; managedZoneName?: string | null }) => {
      setTeamBreadcrumbCtx((prev) =>
        prev.section === ctx.section && prev.managedZoneName === ctx.managedZoneName ? prev : ctx,
      );
    },
    [],
  );

  // Unified 1st-level navigation breadcrumb across all primary views
  const breadcrumbs = useMemo<BreadcrumbItem[]>(() => {
    if (store.activeView === 'team') {
      return [
        {
          label: '空间',
          onClick:
            teamBreadcrumbCtx.section !== 'agents'
              ? () => store.openTeamTab('agents')
              : undefined,
        },
      ];
    }

    if (store.activeView === 'artifacts') {
      return [{ label: 'Artifacts' }];
    }

    if (store.activeView === 'community') {
      return [
        {
          label: '社区',
          onClick:
            store.activeCommunityTab !== 'social_all'
              ? () => store.setActiveCommunityTab('social_all')
              : undefined,
        },
      ];
    }

    // Chat view unified 1st-level label
    const ch = store.activeChatChannel;
    if (ch.type === 'new_session') {
      return [{ label: '新会话' }];
    }
    if (ch.type === 'task_session') {
      return [{ label: '任务会话' }];
    }
    return [{ label: '聊天对话' }];
  }, [store, teamBreadcrumbCtx.section]);

  const getZoneStat = useCallback(
    (z: CommunityZone) => {
      const suspended = new Set(z.suspendedAgentIds || []);
      const agentCnt = store.agents.filter(
        (a) => a.listedZoneIds.includes(z.id) && !suspended.has(a.id),
      ).length;
      const postCnt = store.communityPosts.filter((p) => p.zoneId === z.id).length;
      return `${agentCnt} Agent · ${postCnt} 动态 · ${z.memberCount} 成员`;
    },
    [store.agents, store.communityPosts],
  );

  const projectOptions = useMemo<TopbarProjectOption[]>(
    () =>
      store.workspaces.map((w) => {
        const taskCnt = store.allTasks.filter((t) => t.sessionId === w.id).length;
        const statusLabel =
          w.lifecycleStatus === 'completed'
            ? '已完结'
            : w.lifecycleStatus === 'archived'
              ? '已归档'
              : '进行中';
        return {
          id: w.id,
          label: w.name,
          hint: `${taskCnt} 卡`,
          statusLabel,
        };
      }),
    [store.allTasks, store.workspaces],
  );

  // Unified TopHeader center slot: shows Community or Project dropdown switcher whenever inside a Community or Project
  const topHeaderCenterContent = useMemo(() => {
    // 1. Inside AGN社区 -> Community Dropdown Switcher
    if (store.activeView === 'community') {
      return (
        <ZoneSelectorDropdown
          variant="topbar"
          zones={store.joinedZones}
          activeZoneId={store.activeZone.id}
          onSelectZone={(zoneId) => {
            store.setActiveZoneId(zoneId);
            store.closeCommunityOverlay();
          }}
          onOpenCommunityManage={
            isActiveZoneManaged ? () => store.openCommunityManage(store.activeZone.id) : undefined
          }
          onOpenCommunityDiscover={store.openCommunityDirectory}
          pendingApplicationsCount={activeZonePendingCount}
          pendingCountByZoneId={pendingCountByZoneId}
          getZoneStat={getZoneStat}
        />
      );
    }

    // 2. Inside 聊天对话 / 任务会话 -> Project Group Chat or Task Session -> Project Dropdown Switcher
    if (store.activeView === 'chat') {
      const ch = store.activeChatChannel;
      if (ch.type === 'group') {
        return (
          <TopbarProjectSelector
            value={store.activeWorkspace.id}
            options={projectOptions}
            onChange={store.selectSession}
            ariaLabel="切换当前项目群"
          />
        );
      }
      if (ch.type === 'task_session') {
        const task = store.allTasks.find((t) => t.id === ch.taskId);
        const taskProjId = task?.sessionId || store.activeWorkspace.id;
        return (
          <TopbarProjectSelector
            value={taskProjId}
            options={projectOptions}
            onChange={store.selectSession}
            ariaLabel="切换所属项目"
          />
        );
      }
    }

    return undefined;
  }, [
    activeZonePendingCount,
    getZoneStat,
    isActiveZoneManaged,
    pendingCountByZoneId,
    projectOptions,
    store,
  ]);

  // Community TopHeader right actions:
  // - "社区管理" is contextual to activeZone and only appears when the user is principal/creator of activeZone
  // - "发现社区" is global and always available to browse, join, or create communities
  const topHeaderRightActions = useMemo(() => {
    if (store.activeView !== 'community') return undefined;
    const isDiscoverOpen = store.communityOverlayMode === 'discover';
    const isManageOpen = store.communityOverlayMode === 'manage' && isActiveZoneManaged;

    return (
      <div className="flex items-center gap-1.5 shrink-0">
        {isActiveZoneManaged && (
          <button
            type="button"
            onClick={() =>
              isManageOpen
                ? store.closeCommunityOverlay()
                : store.openCommunityManage(store.activeZone.id)
            }
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isManageOpen
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-950'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5 shrink-0" />
            <span>社区管理</span>
            {activeZonePendingCount > 0 && (
              <span
                className={`font-mono tabular-nums text-[10.5px] font-semibold leading-none ${
                  isManageOpen ? 'text-amber-300' : 'text-amber-700'
                }`}
              >
                {activeZonePendingCount}待审
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() =>
            isDiscoverOpen ? store.closeCommunityOverlay() : store.openCommunityDirectory()
          }
          className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isDiscoverOpen
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-950'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>发现社区</span>
        </button>
      </div>
    );
  }, [activeZonePendingCount, isActiveZoneManaged, store]);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={store.activeView}
        activeChatChannel={store.activeChatChannel}
        conversationMode={store.conversationMode}
        zones={store.joinedZones}
        workspaces={store.workspaces}
        agents={store.agents}
        humanExperts={store.humanExperts}
        allMessages={store.allMessages}
        allTasks={store.allTasks}
        taskSessions={store.taskSessions}
        negotiations={store.negotiations}
        humanDmThreads={store.humanDmThreads}
        assistantMessages={store.assistantMessages}
        assistantPendingCount={store.assistantPendingCount}
        awaitingTaskSessionCount={store.awaitingTaskSessionCount}
        artifactCount={totalArtifactCount}
        hiredCount={store.hiredAgents.length}
        privateCount={store.privateAgents.length}
        account={store.account}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectView={store.setActiveView}
        onSelectProjectChat={store.selectSession}
        onSelectDm={(agentId) => store.startOrOpenNegotiation(agentId, true)}
        onSelectHumanDm={store.openHumanDm}
        onSelectAssistant={store.openAssistantChat}
        onSelectTaskSession={store.openTaskSession}
        onCreateAndOpenTaskSession={store.createAndOpenTaskSession}
        onCreateProject={(name, goal, sourceZoneId) => {
          store.createSession(name, goal, sourceZoneId);
          store.setActiveView('chat');
        }}
        onOpenNewSessionLauncher={store.openNewSessionLauncher}
        onSwitchConversationMode={store.switchConversationMode}
        onOpenLogin={() => store.setAuthModalOpen(true)}
        onLogout={store.logoutAccount}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <TopHeader
          breadcrumbs={breadcrumbs}
          centerContent={topHeaderCenterContent}
          rightActions={topHeaderRightActions}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((v) => !v)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {store.aiError && (
          <div className="shrink-0 bg-red-50 border-b border-red-200 px-5 py-2.5 text-xs text-red-800 flex items-center justify-between gap-3">
            <span>{store.aiError}</span>
            <button
              type="button"
              onClick={store.clearAiError}
              className="text-red-500 hover:text-red-800 cursor-pointer shrink-0"
              aria-label="关闭错误提示"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 min-h-0 overflow-hidden">
          {store.activeView === 'chat' && (
            <UnifiedChatView
              activeChannel={store.activeChatChannel}
              zones={store.joinedZones}
              workspaces={store.workspaces}
              activeWorkspace={store.activeWorkspace}
              projectPipelines={store.projectPipelines}
              projectAgentAssignments={store.projectAgentAssignments}
              projectTaskTypes={store.projectTaskTypes}
              computeNodes={store.computeNodes}
              storageVolumes={store.storageVolumes}
              teamExperts={store.teamExperts}
              agentLeases={store.agentLeases}
              artifacts={store.artifacts}
              groupKanbanOpenSignal={store.groupKanbanOpenSignal}
              agents={store.agents}
              humanExperts={store.humanExperts}
              hiredAgents={store.hiredAgents}
              privateAgents={store.privateAgents}
              allTasks={store.allTasks}
              sessionMessages={store.sessionMessages}
              sessionTasks={store.sessionTasks}
              taskSessions={store.taskSessions}
              taskSessionBusyId={store.taskSessionBusyId}
              taskSessionError={store.taskSessionError}
              negotiations={store.negotiations}
              humanDmThreads={store.humanDmThreads}
              assistantMessages={store.assistantMessages}
              settlements={store.settlements}
              spaceApplications={store.managedSpaceApplications}
              auditLogs={store.auditLogs}
              account={store.account}
              isGroupBusy={store.isAiBusy}
              isAssistantBusy={store.assistantBusy}
              dmBusyAgentId={store.dmBusyAgentId}
              dmError={store.dmError}
              executingTaskId={store.executingTaskId}
              draftSeed={store.chatDraftSeed}
              onClearDraftSeed={store.clearChatDraftSeed}
              onClearDmError={store.clearDmError}
              onClearTaskSessionError={store.clearTaskSessionError}
              onSelectProjectChat={store.selectSession}
              onOpenTaskSession={store.openTaskSession}
              onOpenAgentTaskSession={store.openAgentTaskSession}
              onCreateAndOpenTaskSession={store.createAndOpenTaskSession}
              onSendTaskSessionTurn={store.sendTaskSessionTurn}
              onSyncTaskSummaryToGroup={store.syncTaskSummaryToGroup}
              onStartNegotiation={(agentId) => store.startOrOpenNegotiation(agentId, true)}
              onSendHumanDm={store.sendHumanDmMessage}
              onSendGroupMessage={store.sendGroupMessage}
              onCreateWorkCard={store.createWorkCard}
              onCreateArtifact={store.createProjectArtifact}
              onRunTask={store.runAutonomousTask}
              onApproveTask={(id) => store.updateTaskStatus(id, 'done')}
              onUpdateTaskStatus={store.updateTaskStatus}
              onSendDm={store.sendDirectMessage}
              onUpdateNegotiationTerms={store.updateNegotiationTerms}
              onConfirmHire={store.confirmHireFromNegotiation}
              onSendAssistantMessage={store.sendAssistantMessage}
              onSettleRecord={store.settleRecord}
              onSettleAll={store.settleAllUnsettled}
              onResolveSpaceApplication={store.resolveSpaceApplication}
              onOpenProjectArtifacts={store.openArtifactsForProject}
              onAddProjectAgentAssignment={store.addProjectAgentAssignment}
              onRemoveProjectAgentAssignment={store.removeProjectAgentAssignment}
              onUpdateProjectAgentAssignment={store.updateProjectAgentAssignment}
              onAssignExpertToWorkspace={store.assignExpertToWorkspace}
              onRemoveExpertFromWorkspace={store.removeExpertFromWorkspace}
              onAddProjectTaskType={store.addProjectTaskType}
              onUpdateProjectTaskType={store.updateProjectTaskType}
              onDeleteProjectTaskType={store.deleteProjectTaskType}
              onApplyTaskTypePresetPack={store.applyTaskTypePresetPack}
              onStartTemplateConversation={store.startTemplateConversation}
              onUpdateProjectLifecycle={store.updateProjectLifecycle}
              onUpdateProjectBackupArchive={store.updateProjectBackupArchive}
              onJumpToMarket={() => store.openCommunityService()}
              onJumpToCommunity={() => store.openCommunityDiscover()}
              onJumpToKanban={store.openKanbanForProject}
              onJumpToTeam={() => store.setActiveView('team')}
              onJumpToMountPrivate={store.jumpToMountPrivateAgent}
              onCreateProjectForLauncher={(name, goal, sourceZoneId) =>
                store.createSession(name, goal, sourceZoneId, undefined, undefined, {
                  stayOnCurrentChannel: true,
                })
              }
              onLaunchNewTaskSession={store.launchNewTaskSessionFromPrompt}
              onReactivateProject={(projectId) =>
                store.updateProjectLifecycle(projectId, 'active')
              }
            />
          )}

          {store.activeView === 'artifacts' && (
            <ArtifactsView
              artifacts={store.artifacts}
              workspaces={store.workspaces}
              allTasks={store.allTasks}
              projectSeed={store.artifactsProjectSeed}
              onClearProjectSeed={store.clearArtifactsProjectSeed}
              onCreateArtifact={store.createProjectArtifact}
              onShareArtifactToChat={store.shareArtifactToProjectChat}
              onToggleStarArtifact={store.toggleStarArtifact}
              onDeleteArtifact={store.deleteProjectArtifact}
              onOpenTaskSession={store.openTaskSession}
              onOpenProjectChat={store.selectSession}
            />
          )}

          {store.activeView === 'team' && (
            <MyTeamView
              zones={store.joinedZones}
              activeZone={store.activeZone}
              workspace={store.activeWorkspace}
              workspaces={store.workspaces}
              allAgents={store.agents}
              computeNodes={store.computeNodes}
              storageVolumes={store.storageVolumes}
              spaceShareGroups={store.spaceShareGroups}
              humanExperts={store.humanExperts}
              agentLeases={store.agentLeases}
              teamExperts={store.teamExperts}
              hiredAgents={store.hiredAgents}
              privateAgents={store.privateAgents}
              hiredIds={store.hiredIds}
              tasks={store.allTasks}
              openMountDrawerSignal={store.openMountDrawerSignal}
              teamSectionSeed={store.teamTabSeed}
              onClearTeamSectionSeed={store.clearTeamTabSeed}
              onBreadcrumbContextChange={handleTeamBreadcrumbChange}
              onHireAgent={store.hireAgent}
              onReleaseAgent={store.releaseAgent}
              onLeaseAgent={store.leaseAgent}
              onUpdateAgentSliceFirewall={store.updateAgentSliceFirewall}
              onInviteTeamExpert={store.inviteTeamExpert}
              onAssignExpertToWorkspace={store.assignExpertToWorkspace}
              onRemoveExpertFromWorkspace={store.removeExpertFromWorkspace}
              onUpdateTeamExpertRelation={store.updateTeamExpertRelation}
              onRemoveTeamExpert={store.removeTeamExpert}
              onOpenHumanDm={store.openHumanDm}
              onStartNegotiation={(agentId) => store.startOrOpenNegotiation(agentId, true)}
              onOpenTaskSession={store.openTaskSession}
              onOpenAgentTaskSession={store.openAgentTaskSession}
              onSavePrivateAgent={store.savePrivateAgent}
              onToggleMarketListing={store.toggleMarketListing}
              onRecruitCategory={store.jumpToMarketWithCategory}
              onJumpToMarket={() => store.openCommunityService()}
              onMountPrivateNode={store.mountPrivateNode}
              onProvisionCloudNode={store.provisionCloudNode}
              onToggleNodeStatus={store.toggleNodeStatus}
              onRemoveComputeNode={store.removeComputeNode}
              onAddNodeCli={store.addNodeCli}
              onUpdateNodeCli={store.updateNodeCli}
              onRemoveNodeCli={store.removeNodeCli}
              onToggleNodeStorageMount={store.toggleNodeStorageMount}
              onCreateStorageVolume={store.createStorageVolume}
              onExpandStorageVolume={store.expandStorageVolume}
              onCreateSpaceShareGroup={store.createSpaceShareGroup}
              onUpdateSpaceShareGroupMeta={store.updateSpaceShareGroupMeta}
              onDeleteSpaceShareGroup={store.deleteSpaceShareGroup}
              onAddShareGroupMember={store.addShareGroupMember}
              onUpdateShareGroupMemberRole={store.updateShareGroupMemberRole}
              onRemoveShareGroupMember={store.removeShareGroupMember}
              onToggleShareGroupResource={store.toggleShareGroupResource}
              marketSkills={store.marketSkills}
              purchasedSkillIds={store.purchasedSkillIds}
              onAcquireSkill={store.acquireSkill}
              onCreateSpaceSkill={store.createSpaceSkill}
              onToggleAgentSkillBinding={store.toggleAgentSkillBinding}
            />
          )}

          {store.activeView === 'community' && (
            <CommunityHubView
              activeTab={store.activeCommunityTab}
              onChangeTab={store.setActiveCommunityTab}
              overlayMode={store.communityOverlayMode}
              onChangeOverlayMode={store.setCommunityOverlayMode}
              zones={store.joinedZones}
              allZones={store.zones}
              activeZone={store.activeZone}
              joinedZoneIds={store.joinedZoneIds}
              spaceApplications={store.spaceApplications}
              onOpenAssistant={store.openAssistantChat}
              onCreateCollabZone={store.createCollabZone}
              onDeleteCollabZone={store.deleteCollabZone}
              onApplyToJoinZone={store.applyToJoinZone}
              onResolveSpaceApplication={store.resolveSpaceApplication}
              onUpdateZoneInviteCode={store.updateZoneInviteCode}
              onInviteSpaceMember={store.inviteSpaceMember}
              onUpdateSpaceMemberRole={store.updateSpaceMemberRole}
              onKickSpaceMember={store.kickSpaceMember}
              onToggleSpaceAgentOnline={store.toggleSpaceAgentOnline}
              onPublishAgentToSpace={store.publishAgentToSpace}
              onRemoveAgentFromSpace={store.removeAgentFromSpace}
              onDeleteCommunityPost={store.deleteCommunityPost}
              onOpenHumanDm={store.openHumanDm}
              workspace={store.activeWorkspace}
              workspaces={store.workspaces}
              allAgents={store.agents}
              marketplaceAgents={store.marketplaceAgents}
              privateAgents={store.privateAgents}
              humanExperts={store.humanExperts}
              agentLeases={store.agentLeases}
              teamExperts={store.teamExperts}
              hiredIds={store.hiredIds}
              dmHistories={store.dmHistories}
              dmBusyAgentId={store.dmBusyAgentId}
              dmError={store.dmError}
              categorySeed={store.marketCategorySeed}
              zoneProjects={store.zoneProjects}
              communityEvents={store.communityEvents}
              communityPosts={store.communityPosts}
              followedEntityKeys={store.followedEntityKeys}
              zoneSeed={store.discoverZoneSeed}
              onSelectZone={store.setActiveZoneId}
              onClearDmError={store.clearDmError}
              onSendDm={store.sendDirectMessage}
              onStartNegotiation={(agentId) => store.startOrOpenNegotiation(agentId, true)}
              onLeaseAgent={store.leaseAgent}
              onInviteTeamExpert={store.inviteTeamExpert}
              onSavePrivateAgent={store.savePrivateAgent}
              onClearCategorySeed={store.clearMarketCategorySeed}
              onHire={store.hireAgent}
              onRelease={store.releaseAgent}
              onJumpToMountPrivate={store.jumpToMountPrivateAgent}
              onClearZoneSeed={store.clearDiscoverZoneSeed}
              onToggleJoinZone={store.toggleJoinZone}
              onToggleFollowEntity={store.toggleFollowEntity}
              onCreatePost={store.createCommunityPost}
              onTogglePinPost={store.togglePinPost}
              onToggleLikePost={store.toggleLikePost}
              onToggleBookmarkPost={store.toggleBookmarkPost}
              onAddPostComment={store.addPostComment}
              onPublishZoneProject={store.publishZoneProject}
              onClaimZoneProject={store.claimZoneProject}
              onPublishEvent={store.publishCommunityEvent}
              onToggleRegisterEvent={store.toggleRegisterCommunityEvent}
              onToggleFeatureProject={store.toggleFeatureProjectInMarket}
              onToggleFeatureEvent={store.toggleFeatureEventInMarket}
              onJumpToKanban={store.openKanbanForProject}
            />
          )}
        </main>
      </div>

      <AccountAuthModal
        open={store.authModalOpen}
        onClose={() => store.setAuthModalOpen(false)}
        onLogin={store.loginAccount}
      />
    </div>
  );
}
