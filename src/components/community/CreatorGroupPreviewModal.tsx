import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  MessageSquare,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { CommunityZone, HumanExpert, SpaceJoinApplication } from '../../types/agentnexus';

export interface CreatorPreviewTarget {
  creatorName: string;
  creatorHandle?: string;
  creatorRole?: string;
  creatorTags?: string[];
  expertId?: string;
  zoneId?: string;
}

interface CreatorGroupPreviewModalProps {
  target: CreatorPreviewTarget | null;
  zones: CommunityZone[];
  joinedZoneIds: string[];
  humanExperts: HumanExpert[];
  spaceApplications: SpaceJoinApplication[];
  onClose: () => void;
  onEnterAiGroupChat: (zoneId: string) => void;
  onToggleJoinZone: (zoneId: string) => void;
  onApplyToJoinZone: (zoneId: string, note: string) => void;
  onOpenHumanDm: (expertId: string) => void;
}

export const CreatorGroupPreviewModal: React.FC<CreatorGroupPreviewModalProps> = ({
  target,
  zones,
  joinedZoneIds,
  humanExperts,
  spaceApplications,
  onClose,
  onEnterAiGroupChat,
  onToggleJoinZone,
  onApplyToJoinZone,
  onOpenHumanDm,
}) => {
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const resolvedExpert = useMemo(() => {
    if (!target) return undefined;
    if (target.expertId) {
      const byId = humanExperts.find((h) => h.id === target.expertId);
      if (byId) return byId;
    }
    const cleanName = target.creatorName.replace(/（.*?）/g, '').trim();
    return humanExperts.find(
      (h) => h.name === target.creatorName || h.name.replace(/（.*?）/g, '').trim() === cleanName,
    );
  }, [humanExperts, target]);

  const privateGroups = useMemo(() => {
    if (!target) return [];
    const list: CommunityZone[] = [];
    const seen = new Set<string>();
    const addZone = (z?: CommunityZone) => {
      if (!z || z.isPlatformDefault || z.comingSoon || seen.has(z.id)) return;
      seen.add(z.id);
      list.push(z);
    };

    if (target.zoneId) {
      addZone(zones.find((z) => z.id === target.zoneId));
    }

    const cleanName = (resolvedExpert?.name || target.creatorName).replace(/（.*?）/g, '').trim();
    zones.forEach((z) => {
      if (z.isPlatformDefault || z.comingSoon) return;
      const principalClean = z.principalName.replace(/（.*?）/g, '').trim();
      if (principalClean === cleanName) {
        addZone(z);
      } else if (
        resolvedExpert &&
        (resolvedExpert.primaryZoneId === z.id ||
          (z.members || []).some((m) => m.humanExpertId === resolvedExpert.id && m.role === 'owner'))
      ) {
        addZone(z);
      }
    });

    return list;
  }, [resolvedExpert, target, zones]);

  if (!target) return null;

  const displayName = resolvedExpert?.name || target.creatorName;
  const displayRole = resolvedExpert?.title || target.creatorRole || '广场创作者';
  const displayTags =
    resolvedExpert?.creatorTags && resolvedExpert.creatorTags.length > 0
      ? resolvedExpert.creatorTags
      : target.creatorTags && target.creatorTags.length > 0
        ? target.creatorTags
        : ['AIBuilder'];

  const handleInviteJoin = (zone: CommunityZone) => {
    const code = inviteInput.trim().toUpperCase();
    if (!code) {
      setInviteError('请输入邀请码');
      return;
    }
    if (zone.inviteCode && code !== zone.inviteCode.toUpperCase()) {
      setInviteError(`邀请码不匹配（演示可用：${zone.inviteCode}）`);
      return;
    }
    setInviteError(null);
    if (!joinedZoneIds.includes(zone.id)) {
      onToggleJoinZone(zone.id);
    }
    setSubmittedNotice(`已通过邀请码加入「${zone.name}」`);
    setInviteInput('');
  };

  const handleSubmitApplication = (zone: CommunityZone) => {
    onApplyToJoinZone(
      zone.id,
      applyNote.trim() || `在广场看到 ${displayName} 的分享，申请加入「${zone.name}」私域社区交流协作。`,
    );
    setApplyNote('');
    setSubmittedNotice(`加入申请已发送给主理人 ${zone.principalName}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: resolvedExpert?.avatarAccent || '#0f172a' }}
            >
              {resolvedExpert?.avatarInitials || displayName.slice(0, 2)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-[15px] font-semibold text-slate-900">{displayName}</h3>
                {target.creatorHandle && (
                  <span className="text-xs text-slate-400">{target.creatorHandle}</span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-500">{displayRole}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                <span>{displayTags.join(' · ')}</span>
                {resolvedExpert && (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="font-mono tabular-nums">
                      信誉 {resolvedExpert.reputationScore} · 交付 {resolvedExpert.completedProjects} 单
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] space-y-4 overflow-y-auto px-5 py-4">
          {resolvedExpert?.bio && (
            <p className="text-[13px] leading-relaxed text-slate-600">{resolvedExpert.bio}</p>
          )}

          {submittedNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{submittedNotice}</span>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                TA 运营的私域 AI 社区
              </span>
              <span className="text-[11px] text-slate-400">
                广场曝光交流 · 私域共享基建与深度合作
              </span>
            </div>

            {privateGroups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
                该创作者暂未公开绑定私域 AI 社区，可直接发起 1v1 私信沟通合作。
              </div>
            ) : (
              <div className="space-y-3">
                {privateGroups.map((zone) => {
                  const isJoined =
                    joinedZoneIds.includes(zone.id) ||
                    Boolean(zone.createdByMe || zone.isCurrentUserPrincipal);
                  const pendingApp = spaceApplications.find(
                    (a) =>
                      a.zoneId === zone.id &&
                      a.humanExpertId === 'human_me' &&
                      a.status === 'pending',
                  );

                  return (
                    <div
                      key={zone.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
                            style={{ backgroundColor: zone.accentColor }}
                          >
                            {zone.shortCode}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-semibold text-slate-900">{zone.name}</h4>
                              <span className="text-[11px] text-slate-500">
                                {zone.typeLabel} · {zone.regionCulture || '私域 AI 社区'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                              {zone.tagline}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Users className="h-3 w-3 text-slate-400" />
                                {zone.memberCount} 成员
                              </span>
                              <span>主理人：{zone.principalName}</span>
                              {zone.focusDomains.length > 0 && (
                                <span>{zone.focusDomains.slice(0, 3).join(' · ')}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3.5 border-t border-slate-200/80 pt-3">
                        {isJoined ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              你已加入该私域 AI 社区
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onEnterAiGroupChat(zone.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                            >
                              进入社区群
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="relative flex-1 min-w-[180px]">
                                <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="text"
                                  value={inviteInput}
                                  onChange={(e) => {
                                    setInviteInput(e.target.value);
                                    setInviteError(null);
                                  }}
                                  placeholder={
                                    zone.inviteCode
                                      ? `输入邀请码直接加入（如 ${zone.inviteCode}）`
                                      : '输入主理人邀请码直接加入'
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleInviteJoin(zone)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                              >
                                邀请码加入
                              </button>
                            </div>
                            {inviteError && (
                              <p className="text-[11px] text-rose-600">{inviteError}</p>
                            )}

                            {pendingApp ? (
                              <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                <span>已提交入群申请，等待主理人 {zone.principalName} 审批</span>
                                <span className="font-mono text-[11px] text-amber-600">待审批</span>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={applyNote}
                                  onChange={(e) => setApplyNote(e.target.value)}
                                  placeholder="填写自我介绍或合作诉求，向主理人申请加入..."
                                  className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSubmitApplication(zone)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                                >
                                  <Send className="h-3 w-3" />
                                  申请加入
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-slate-400" />
            <span>加入私域社区后，将自动出现在你的「聊天对话（社区群）」与「空间 → AI 社区」中</span>
          </div>
          {resolvedExpert && !resolvedExpert.isCurrentUser && (
            <button
              type="button"
              onClick={() => {
                onOpenHumanDm(resolvedExpert.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              1v1 私信
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
