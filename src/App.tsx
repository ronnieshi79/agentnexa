import { useCallback, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  AccountAuthModal,
  AccountProfileModal,
  type AccountModalTab,
} from './components/account/AccountPanel';
import { UnifiedChatView } from './components/chat/UnifiedChatView';
import { Sidebar } from './components/layout/Sidebar';
import {
  TopHeader,
  TopbarProjectSelector,
  type BreadcrumbItem,
  type TopbarProjectOption,
} from './components/layout/TopHeader';
import { WORKSPACE_SHELL_MAX_WIDTH } from './components/shared/ViewToolbar';
import { ArtifactsView } from './components/views/ArtifactsView';
import { CommunityHubView } from './components/views/CommunityHubView';
import { MyTeamView } from './components/views/MyTeamView';
import { CollabSpaceManagePanel } from './components/workspace/CollabSpaceManagePanel';
import { useAgentNexusStore } from './hooks/useAgentNexusStore';
import type { TeamSectionTab } from './types/agentnexus';

export default function App() {
  const store = useAgentNexusStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<AccountModalTab | null>(null);
  const [marketSubmitSignal, setMarketSubmitSignal] = useState(0);
  const [feedMountSignal, setFeedMountSignal] = useState(0);

  const [teamBreadcrumbCtx, setTeamBreadcrumbCtx] = useState<{
    section: TeamSectionTab;
    managedZoneName?: string | null;
  }>({ section: 'agents' });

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

  // Unified navigation breadcrumb across all primary views
  const breadcrumbs = useMemo<BreadcrumbItem[]>(() => {
    if (store.activeView === 'team') {
      const sectionLabels: Partial<Record<TeamSectionTab, string>> = {
        projects: '项目',
        groups: '社区',
        agents: 'Agents',
        principals: '合伙人',
        nodes: '节点',
        nodes_purchase: '节点',
        storage: '存储',
        storage_purchase: '存储',
        skills: 'Skills / MCP',
        skills_purchase: 'Skills / MCP',
      };
      const subLabel = sectionLabels[teamBreadcrumbCtx.section];
      return subLabel
        ? [
            {
              label: '空间',
              onClick: () => store.openTeamTab('agents'),
            },
            { label: subLabel },
          ]
        : [{ label: '空间' }];
    }

    if (store.activeView === 'artifacts') {
      return [{ label: 'Artifacts' }];
    }

    if (store.activeView === 'community') {
      if (store.activeCommunityTab === 'market_opp_recruit') {
        return [
          {
            label: '发现',
            onClick: () => store.setActiveCommunityTab('social_all'),
          },
          { label: '招募' },
        ];
      }

      const bazaarSubLabels: Partial<Record<typeof store.activeCommunityTab, string>> = {
        market_bazaar: 'Agents',
        market_services: 'Agents',
        market_srv_agents: 'Agents',
        market_srv_partners: 'FDE 专家',
        market_srv_communities: '社区空间',
        market_opp_crowdfund: '商品',
        market_opp_event: '活动',
        market_opp_offer: '商品',
      };
      const bazaarSubLabel = bazaarSubLabels[store.activeCommunityTab];
      if (bazaarSubLabel) {
        return [
          {
            label: '发现',
            onClick: () => store.setActiveCommunityTab('social_all'),
          },
          {
            label: '集市',
            onClick: () => store.setActiveCommunityTab('market_srv_agents'),
          },
          { label: bazaarSubLabel },
        ];
      }

      const socialTabLabels: Partial<Record<typeof store.activeCommunityTab, string>> = {
        social_following: '我的关注',
        social_mine: '我的发布',
        social_favorites: '收藏点赞',
        social_comments: '我的评论',
      };
      const subLabel = socialTabLabels[store.activeCommunityTab];
      return subLabel
        ? [
            {
              label: '发现',
              onClick: () => store.setActiveCommunityTab('social_all'),
            },
            {
              label: '交流',
              onClick: () => store.setActiveCommunityTab('social_all'),
            },
            { label: subLabel },
          ]
        : [
            { label: '发现' },
            { label: '交流' },
          ];
    }

    // Chat view unified label
    const ch = store.activeChatChannel;
    if (ch.type === 'new_session') {
      return [{ label: '发起任务' }];
    }
    if (ch.type === 'task_session') {
      return [{ label: '任务会话' }];
    }
    if (ch.type === 'ai_group') {
      const groupZone = store.zones.find((z) => z.id === ch.zoneId);
      return groupZone
        ? [{ label: '聊天对话' }, { label: `社区群 · ${groupZone.name}` }]
        : [{ label: '聊天对话' }];
    }
    return [{ label: '聊天对话' }];
  }, [store, teamBreadcrumbCtx.managedZoneName, teamBreadcrumbCtx.section]);

  const projectOptions = useMemo<TopbarProjectOption[]>(
    () =>
      store.workspaces.map((w) => {
        const taskCnt = store.allTasks.filter((t) => t.sessionId === w.id).length;
        const statusLabel =
          w.lifecycleStatus === 'recruiting'
            ? '招募中'
            : w.lifecycleStatus === 'completed'
              ? '已完结'
              : w.lifecycleStatus === 'archived'
                ? '已归档'
                : '实施中';
        return {
          id: w.id,
          label: w.name,
          hint: w.lifecycleStatus === 'recruiting' ? '招募中' : `${taskCnt} 卡`,
          statusLabel,
        };
      }),
    [store.allTasks, store.workspaces],
  );

  // Unified TopHeader center slot: Project dropdown switcher when inside a Project Group Chat or Task Session
  const topHeaderCenterContent = useMemo(() => {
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
  }, [projectOptions, store]);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={store.activeView}
        activeChatChannel={store.activeChatChannel}
        conversationMode={store.conversationMode}
        zones={store.zones}
        joinedZoneIds={store.joinedZoneIds}
        aiGroupMessages={store.aiGroupMessages}
        workspaces={store.workspaces}
        agents={store.agents}
        humanExperts={store.humanExperts}
        allMessages={store.allMessages}
        allTasks={store.allTasks}
        taskSessions={store.taskSessions}
        negotiations={store.negotiations}
        humanDmThreads={store.humanDmThreads}
        assistantMessages={store.assistantMessages}
        projectApplications={store.projectApplications}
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
        onSelectAiGroupChat={store.openAiGroupChat}
        onSelectDm={(agentId) => store.startOrOpenNegotiation(agentId, true)}
        onSelectHumanDm={store.openHumanDm}
        onSelectAssistant={store.openAssistantChat}
        onSelectTaskSession={store.openTaskSession}
        onCreateAndOpenTaskSession={store.createAndOpenTaskSession}
        onCreateProject={(name, goal, sourceZoneId) => {
          store.createSession(name, goal, sourceZoneId);
          store.setActiveView('chat');
        }}
        onCreateCollabZone={store.createCollabZone}
        onOpenNewSessionLauncher={store.openNewSessionLauncher}
        onSwitchConversationMode={store.switchConversationMode}
        onOpenLogin={() => store.setAuthModalOpen(true)}
        onOpenAccount={() => setAccountModalTab('profile')}
        onLogout={store.logoutAccount}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <TopHeader
          breadcrumbs={breadcrumbs}
          centerContent={topHeaderCenterContent}
          alignMaxWidthClass={store.activeView !== 'chat' ? WORKSPACE_SHELL_MAX_WIDTH : undefined}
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
              zones={store.zones}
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
              allSpaceApplications={store.spaceApplications}
              productApplications={store.productApplications}
              onResolveProductApplication={store.resolveProductApplication}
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
              projectApplications={store.projectApplications}
              onAcceptProjectApplication={store.acceptProjectApplication}
              onDeclineProjectApplication={store.declineProjectApplication}
              onUpdateProjectBackupArchive={store.updateProjectBackupArchive}
              onJumpToMarket={() => store.openCommunityService()}
              onJumpToCommunity={() => store.openCommunityDiscover()}
              onOpenMarketReview={() => {
                store.setActiveCommunityTab('market_services');
                store.setActiveView('community');
                setMarketSubmitSignal((n) => n + 1);
              }}
              onOpenFeedPublish={() => {
                store.setActiveCommunityTab('social_all');
                store.setActiveView('community');
                setFeedMountSignal((n) => n + 1);
              }}
              onOpenMarketRecruit={() => {
                store.setActiveCommunityTab('market_opp_recruit');
                store.setActiveView('community');
              }}
              onOpenMarketServices={() => {
                store.setActiveCommunityTab('market_services');
                store.setActiveView('community');
              }}
              onOpenMySite={() => setAccountModalTab('site')}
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
              aiGroupMessages={store.aiGroupMessages}
              communityEvents={store.communityEvents}
              zoneProjects={store.zoneProjects}
              marketSkills={store.marketSkills}
              onSendAiGroupMessage={store.sendAiGroupMessage}
              onPublishAiGroupEvent={store.publishAiGroupEvent}
              onPublishAiGroupProject={store.publishAiGroupProject}
              onPublishAiGroupAgent={store.publishAiGroupAgent}
              onToggleRegisterEvent={store.toggleRegisterCommunityEvent}
              onClaimZoneProject={store.claimZoneProject}
              onOpenHumanDm={store.openHumanDm}
              onOpenManageGroup={(zoneId) => store.openCommunityManage(zoneId, 'overview')}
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
              zones={store.zones}
              activeZone={store.activeZone}
              workspace={store.activeWorkspace}
              workspaces={store.workspaces}
              allAgents={store.agents}
              computeNodes={store.computeNodes}
              storageVolumes={store.storageVolumes}
              humanExperts={store.humanExperts}
              agentLeases={store.agentLeases}
              teamExperts={store.teamExperts}
              hiredAgents={store.hiredAgents}
              privateAgents={store.privateAgents}
              hiredIds={store.hiredIds}
              tasks={store.allTasks}
              artifacts={store.artifacts}
              settlements={store.settlements}
              projectAgentAssignments={store.projectAgentAssignments}
              onEnterProjectChat={store.selectSession}
              onOpenProjectArtifacts={store.openArtifactsForProject}
              onCreateArtifact={store.createProjectArtifact}
              onToggleStarArtifact={store.toggleStarArtifact}
              onShareArtifactToChat={store.shareArtifactToProjectChat}
              onDeleteArtifact={store.deleteProjectArtifact}
              onUpdateProjectLifecycle={store.updateProjectLifecycle}
              onAddProjectAgentAssignment={store.addProjectAgentAssignment}
              onRemoveProjectAgentAssignment={store.removeProjectAgentAssignment}
              onClaimZoneProject={store.claimZoneProject}
              onToggleRegisterEvent={store.toggleRegisterCommunityEvent}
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
              marketSkills={store.marketSkills}
              purchasedSkillIds={store.purchasedSkillIds}
              onAcquireSkill={store.acquireSkill}
              onCreateSpaceSkill={store.createSpaceSkill}
              onToggleAgentSkillBinding={store.toggleAgentSkillBinding}
              joinedZoneIds={store.joinedZoneIds}
              communityPosts={store.communityPosts}
              zoneProjects={store.zoneProjects}
              communityEvents={store.communityEvents}
              spaceApplications={store.spaceApplications}
              managedGroupIdSeed={store.managedSpaceGroupIdSeed}
              onClearManagedGroupIdSeed={store.clearManagedSpaceGroupIdSeed}
              manageTabSeed={store.communityManageTabSeed}
              onClearManageTabSeed={store.clearCommunityManageTabSeed}
              onEnterAiGroupChat={store.openAiGroupChat}
              onCreateCollabZone={store.createCollabZone}
              onDeleteCollabZone={store.deleteCollabZone}
              onToggleJoinZone={store.toggleJoinZone}
              onResolveSpaceApplication={store.resolveSpaceApplication}
              onUpdateZoneInviteCode={store.updateZoneInviteCode}
              onGrantCommunityResource={store.grantCommunityResource}
              onUpdateCommunityResourceGrant={store.updateCommunityResourceGrant}
              onRevokeCommunityResourceGrant={store.revokeCommunityResourceGrant}
              onUpdateCommunityTierEntitlement={store.updateCommunityTierEntitlement}
              onApplyCommunityEntitlementPreset={store.applyCommunityEntitlementPreset}
              onInviteSpaceMember={store.inviteSpaceMember}
              onUpdateSpaceMemberRole={store.updateSpaceMemberRole}
              onKickSpaceMember={store.kickSpaceMember}
              onToggleSpaceAgentOnline={store.toggleSpaceAgentOnline}
              onPublishAgentToSpace={store.publishAgentToSpace}
              onRemoveAgentFromSpace={store.removeAgentFromSpace}
              onToggleSpaceExpertOrderStatus={store.toggleSpaceExpertOrderStatus}
              onCertifyExpertToSpace={store.certifyExpertToSpace}
              onRemoveExpertFromSpaceMarket={store.removeExpertFromSpaceMarket}
              onToggleFeatureProject={store.toggleFeatureProjectInMarket}
              onToggleFeatureEvent={store.toggleFeatureEventInMarket}
              onUpdateOpportunityVisibility={store.updateOpportunityVisibility}
              onTogglePinPost={store.togglePinPost}
              onDeleteCommunityPost={store.deleteCommunityPost}
              onCreatePost={store.createCommunityPost}
              onSendGroupAnnouncement={(zoneId, content) =>
                store.sendAiGroupMessage(zoneId, content, { kind: 'announcement' })
              }
              onJumpToCommunityResources={(zoneId) =>
                store.openCommunityManage(zoneId, 'resources')
              }
              communityProducts={store.communityProducts}
              marketOffers={store.marketOffers}
              onPublishProduct={store.publishCommunityProduct}
              onPublishExpertService={store.publishExpertService}
              onPublishOffer={store.publishMarketOffer}
              onPublishEvent={store.publishCommunityEvent}
              onPublishZoneProject={store.publishZoneProject}
              onApproveAssetToMarket={store.approveAssetToMarket}
              onDeriveProjectFromProduct={store.deriveProjectFromProduct}
              onToggleUpvoteProduct={store.toggleUpvoteProduct}
              onClaimOffer={store.claimMarketOffer}
              onJumpToKanban={store.openKanbanForProject}
              entitySites={store.entitySites}
              onSaveEntitySite={store.saveEntitySite}
              onRestoreEntitySiteVersion={store.restoreEntitySiteVersion}
              onToggleEntitySiteMount={store.toggleEntitySiteMount}
              onOpenMySite={() => setAccountModalTab('site')}
            />
          )}

          {store.activeView === 'community' && (
            <CommunityHubView
              activeTab={store.activeCommunityTab}
              onChangeTab={store.setActiveCommunityTab}
              allZones={store.zones}
              activeZone={store.activeZone}
              joinedZoneIds={store.joinedZoneIds}
              spaceApplications={store.spaceApplications}
              onApplyToJoinZone={store.applyToJoinZone}
              onEnterAiGroupChat={store.openAiGroupChat}
              onOpenHumanDm={store.openHumanDm}
              allAgents={store.agents}
              privateAgents={store.privateAgents}
              humanExperts={store.humanExperts}
              zoneProjects={store.zoneProjects}
              communityEvents={store.communityEvents}
              marketOffers={store.marketOffers}
              communityPosts={store.communityPosts}
              communityProducts={store.communityProducts}
              workspaces={store.workspaces}
              topicSeed={store.communityTopicSeed}
              onClearTopicSeed={store.clearCommunityTopicSeed}
              followedEntityKeys={store.followedEntityKeys}
              zoneSeed={store.discoverZoneSeed}
              onSelectZone={store.setActiveZoneId}
              onStartNegotiation={(agentId) => store.startOrOpenNegotiation(agentId, true)}
              onClearZoneSeed={store.clearDiscoverZoneSeed}
              onToggleJoinZone={store.toggleJoinZone}
              onToggleFollowEntity={store.toggleFollowEntity}
              onToggleMarketListing={store.toggleMarketListing}
              onCreatePost={store.createCommunityPost}
              onPublishProduct={store.publishCommunityProduct}
              onDeriveProjectFromProduct={store.deriveProjectFromProduct}
              onPublishOffer={store.publishMarketOffer}
              onClaimOffer={store.claimMarketOffer}
              onApplyProductOpportunity={store.applyProductOpportunity}
              onPublishExpertService={store.publishExpertService}
              onToggleUpvoteProduct={store.toggleUpvoteProduct}
              onTogglePinPost={store.togglePinPost}
              onToggleLikePost={store.toggleLikePost}
              onToggleBookmarkPost={store.toggleBookmarkPost}
              onAddPostComment={store.addPostComment}
              onPublishZoneProject={store.publishZoneProject}
              onClaimZoneProject={store.claimZoneProject}
              onSubmitProjectApplication={store.submitProjectApplication}
              onOpenProjectChat={store.selectSession}
              onPublishEvent={store.publishCommunityEvent}
              onUpdateOpportunityVisibility={store.updateOpportunityVisibility}
              onPublishCommunityToMarket={store.publishCommunityToMarket}
              onToggleRegisterEvent={store.toggleRegisterCommunityEvent}
              onToggleFeatureProject={store.toggleFeatureProjectInMarket}
              onToggleFeatureEvent={store.toggleFeatureEventInMarket}
              onJumpToKanban={store.openKanbanForProject}
              entitySites={store.entitySites}
              onSaveEntitySite={store.saveEntitySite}
              onToggleEntitySiteMount={store.toggleEntitySiteMount}
              onApproveAssetToMarket={store.approveAssetToMarket}
              openSubmitSignal={marketSubmitSignal}
              openFeedMountSignal={feedMountSignal}
              onOpenMySite={() => setAccountModalTab('site')}
            />
          )}
        </main>
      </div>

      {/* In-Group Community Governance Modal (Managed Directly Inside Chat Community Group) */}
      {store.activeView === 'chat' &&
        store.managedSpaceGroupIdSeed &&
        (() => {
          const managedZone = store.zones.find((z) => z.id === store.managedSpaceGroupIdSeed);
          if (!managedZone) return null;
          const canManage = Boolean(managedZone.createdByMe || managedZone.isCurrentUserPrincipal);
          return (
            <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
              <div className="w-full max-w-4xl h-[86vh] rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl overflow-hidden flex flex-col">
                <div className="shrink-0 h-12 px-5 border-b border-slate-200 bg-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: managedZone.accentColor }}
                    />
                    <span className="text-sm font-bold text-slate-950 truncate">
                      {managedZone.name} · {canManage ? '社群管理' : '社群设置'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      store.clearManagedSpaceGroupIdSeed();
                      store.clearCommunityManageTabSeed();
                    }}
                    aria-label="关闭社群管理"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-5">
                  <CollabSpaceManagePanel
                    zone={managedZone}
                    canManage={canManage}
                    isJoined={store.joinedZoneIds.includes(managedZone.id)}
                    directModalMode
                    allAgents={store.agents}
                    humanExperts={store.humanExperts}
                    communityPosts={store.communityPosts}
                    zoneProjects={store.zoneProjects}
                    communityEvents={store.communityEvents}
                    spaceApplications={store.spaceApplications}
                    computeNodes={store.computeNodes}
                    storageVolumes={store.storageVolumes}
                    marketSkills={store.marketSkills}
                    purchasedSkillIds={store.purchasedSkillIds}
                    initialTab={store.communityManageTabSeed || 'overview'}
                    onClearInitialTab={store.clearCommunityManageTabSeed}
                    onBack={() => {
                      store.clearManagedSpaceGroupIdSeed();
                      store.clearCommunityManageTabSeed();
                    }}
                    onEnterCommunity={(zoneId) => {
                      store.clearManagedSpaceGroupIdSeed();
                      store.openAiGroupChat(zoneId);
                    }}
                    onRequestDeleteZone={(zone) => {
                      store.deleteCollabZone(zone.id);
                      store.clearManagedSpaceGroupIdSeed();
                    }}
                    onLeaveZone={(zoneId) => {
                      store.toggleJoinZone(zoneId);
                      store.clearManagedSpaceGroupIdSeed();
                    }}
                    onToggleJoinZone={store.toggleJoinZone}
                    onResolveApplication={store.resolveSpaceApplication}
                    onUpdateInviteCode={store.updateZoneInviteCode}
                    onGrantResource={store.grantCommunityResource}
                    onUpdateResourceGrant={store.updateCommunityResourceGrant}
                    onRevokeResourceGrant={store.revokeCommunityResourceGrant}
                    onUpdateTierEntitlement={store.updateCommunityTierEntitlement}
                    onApplyEntitlementPreset={store.applyCommunityEntitlementPreset}
                    onInviteMember={store.inviteSpaceMember}
                    onUpdateMemberRole={store.updateSpaceMemberRole}
                    onKickMember={store.kickSpaceMember}
                    onToggleSpaceAgentOnline={store.toggleSpaceAgentOnline}
                    onPublishAgentToSpace={store.publishAgentToSpace}
                    onRemoveAgentFromSpace={store.removeAgentFromSpace}
                    onToggleSpaceExpertOrderStatus={store.toggleSpaceExpertOrderStatus}
                    onCertifyExpertToSpace={store.certifyExpertToSpace}
                    onRemoveExpertFromSpaceMarket={store.removeExpertFromSpaceMarket}
                    onToggleFeatureProject={store.toggleFeatureProjectInMarket}
                    onToggleFeatureEvent={store.toggleFeatureEventInMarket}
                    onTogglePinPost={store.togglePinPost}
                    onDeletePost={store.deleteCommunityPost}
                    onCreatePost={store.createCommunityPost}
                    onSendGroupAnnouncement={(zoneId, content) =>
                      store.sendAiGroupMessage(zoneId, content, { kind: 'announcement' })
                    }
                  />
                </div>
              </div>
            </div>
          );
        })()}

      <AccountAuthModal
        open={store.authModalOpen}
        onClose={() => store.setAuthModalOpen(false)}
        onLogin={store.loginAccount}
      />

      <AccountProfileModal
        open={accountModalTab !== null}
        initialTab={accountModalTab || 'profile'}
        account={store.account}
        expertProfile={
          store.humanExperts.find((h) => h.isCurrentUser || h.id === 'human_me') || null
        }
        entitySites={store.entitySites}
        onSaveEntitySite={store.saveEntitySite}
        onRestoreEntitySiteVersion={store.restoreEntitySiteVersion}
        storefront={{
          catalog: {
            products: store.communityProducts,
            projects: store.zoneProjects,
            events: store.communityEvents,
            offers: store.marketOffers,
            agents: store.agents,
            humanExperts: store.humanExperts,
            zones: store.zones,
          },
          handlers: {
            onClaimOffer: store.claimMarketOffer,
            onToggleRegisterEvent: (eventId) => store.toggleRegisterCommunityEvent(eventId),
            onToggleUpvoteProduct: store.toggleUpvoteProduct,
            onCreateProduct: store.publishCommunityProduct,
            onCreateService: store.publishExpertService,
            onCreateOffer: store.publishMarketOffer,
            onCreateEvent: store.publishCommunityEvent,
            onCreateRecruit: store.publishZoneProject,
            onApproveToMarket: store.approveAssetToMarket,
            onOpenHumanDm: (exp) => {
              setAccountModalTab(null);
              store.openHumanDm(exp.id);
            },
            onStartNegotiation: (ag) => {
              setAccountModalTab(null);
              store.startOrOpenNegotiation(ag.id, true);
            },
            onJumpToFeed: () => {
              setAccountModalTab(null);
              store.setActiveView('community');
              store.setActiveCommunityTab('social_all');
            },
            onJumpToMarket: (sec) => {
              setAccountModalTab(null);
              store.setActiveView('community');
              if (sec === 'recruit') store.setActiveCommunityTab('market_opp_recruit');
              else if (sec === 'crowdfund') store.setActiveCommunityTab('market_opp_crowdfund');
              else if (sec === 'event') store.setActiveCommunityTab('market_opp_event');
              else if (sec === 'offer') store.setActiveCommunityTab('market_opp_offer');
              else store.setActiveCommunityTab('market_services');
            },
          },
          onToggleMount: store.toggleEntitySiteMount,
        }}
        onClose={() => setAccountModalTab(null)}
        onLogout={store.logoutAccount}
      />
    </div>
  );
}

