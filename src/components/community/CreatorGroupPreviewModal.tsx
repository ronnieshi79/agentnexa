import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  KeyRound,
  MessageSquare,
  Send,
  Settings2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityZone,
  EntitySiteConfig,
  HumanExpert,
  SpaceJoinApplication,
} from '../../types/agentnexus';
import {
  buildEntitySiteKey,
  formatFreeDomainUrl,
  sanitizeSiteSlug,
} from '../../utils/entitySite';
import {
  EntitySiteConfigModal,
  type EntitySiteConfigSeed,
} from './EntitySiteConfigModal';
import {
  SiteStorefrontPanel,
  type SiteStorefrontCatalog,
  type SiteStorefrontHandlers,
} from './SiteStorefrontPanel';
import type { SiteMountedOfferingRef } from '../../types/agentnexus';

export interface CreatorPreviewTarget {
  creatorName: string;
  creatorHandle?: string;
  creatorRole?: string;
  creatorTags?: string[];
  expertId?: string;
  zoneId?: string;
  /** When opened from Market Site Finder, optionally focus directly on a personal or community Vibe site */
  initialSiteFocus?: 'personal' | 'community';
}

interface CreatorGroupPreviewModalProps {
  target: CreatorPreviewTarget | null;
  zones: CommunityZone[];
  joinedZoneIds: string[];
  humanExperts: HumanExpert[];
  spaceApplications: SpaceJoinApplication[];
  entitySites?: Record<string, EntitySiteConfig>;
  onSaveSiteConfig?: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
  storefront?: {
    catalog: SiteStorefrontCatalog;
    handlers?: SiteStorefrontHandlers;
    onToggleMount?: (
      entityKey: string,
      ref: SiteMountedOfferingRef,
      mode?: 'toggle' | 'add',
      fallbackMeta?: {
        entityKind: EntitySiteConfig['entityKind'];
        entityId: string;
        ownerName: string;
      },
    ) => void;
  };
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
  entitySites = {},
  onSaveSiteConfig,
  storefront,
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
  const [activeVibeKey, setActiveVibeKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [configSeed, setConfigSeed] = useState<EntitySiteConfigSeed | null>(null);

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

  useEffect(() => {
    if (!target) {
      setActiveVibeKey(null);
      return;
    }
    if (target.initialSiteFocus === 'community' && target.zoneId) {
      const cKey = buildEntitySiteKey('community', target.zoneId);
      const cfg = entitySites[cKey];
      setActiveVibeKey(cfg?.mode === 'vibe' && cfg.customHtml?.trim() ? cKey : null);
      return;
    }
    if (target.initialSiteFocus === 'personal' && resolvedExpert) {
      const pKey = buildEntitySiteKey('personal', resolvedExpert.id);
      const cfg = entitySites[pKey];
      setActiveVibeKey(cfg?.mode === 'vibe' && cfg.customHtml?.trim() ? pKey : null);
      return;
    }
    setActiveVibeKey(null);
  }, [entitySites, resolvedExpert, target]);

  if (!target) return null;

  const personalSiteKey = resolvedExpert ? buildEntitySiteKey('personal', resolvedExpert.id) : null;
  const personalSiteCfg = personalSiteKey ? entitySites[personalSiteKey] : undefined;
  const personalSiteSlug =
    personalSiteCfg?.slug ||
    (resolvedExpert
      ? sanitizeSiteSlug(resolvedExpert.id === 'human_me' ? 'ronnie-opc' : resolvedExpert.id, 'opc')
      : null);
  const personalHasVibe = Boolean(
    personalSiteCfg?.mode === 'vibe' && personalSiteCfg.customHtml?.trim(),
  );
  const isPersonalOwner = Boolean(
    resolvedExpert && (resolvedExpert.isCurrentUser || resolvedExpert.id === 'human_me'),
  );
  const activeVibeCfg = activeVibeKey ? entitySites[activeVibeKey] : undefined;

  const handleCopySiteUrl = (key: string, slug: string) => {
    const url = `https://${formatFreeDomainUrl(slug)}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => undefined);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const displayName = resolvedExpert?.name || target.creatorName;
  const displayRole = resolvedExpert?.title || target.creatorRole || '广场创作者';
  const displayTags =
    resolvedExpert?.serviceTags && resolvedExpert.serviceTags.length > 0
      ? resolvedExpert.serviceTags
      : resolvedExpert?.creatorTags && resolvedExpert.creatorTags.length > 0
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
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        onClick={onClose}
      >
        <div
          className={`w-full ${
            activeVibeCfg?.customHtml ? 'max-w-3xl' : 'max-w-xl'
          } rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden transition-[max-width] duration-200`}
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
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Restrained Personal Free-Domain Site Bar */}
          {resolvedExpert && personalSiteSlug && personalSiteKey && (
            <div className="px-5 py-2 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <div className="flex items-center gap-1.5 min-w-0 text-slate-500">
                <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-mono text-slate-600 truncate">
                  {formatFreeDomainUrl(personalSiteSlug)}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySiteUrl(personalSiteKey, personalSiteSlug)}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 cursor-pointer shrink-0"
                >
                  {copiedKey === personalSiteKey ? (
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
              <div className="flex items-center gap-2.5 shrink-0">
                {personalHasVibe && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveVibeKey((prev) =>
                        prev === personalSiteKey ? null : personalSiteKey,
                      )
                    }
                    className="text-[11.5px] font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    {activeVibeKey === personalSiteKey ? '返回资料' : '打开 Vibe 站点'}
                  </button>
                )}
                {isPersonalOwner && onSaveSiteConfig && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfigSeed({
                        entityKind: 'personal',
                        entityId: resolvedExpert.id,
                        title: `${resolvedExpert.name} · ${resolvedExpert.principalType.toUpperCase()}`,
                        tagline: resolvedExpert.title,
                        summary: resolvedExpert.bio || resolvedExpert.outsourcingDomain || resolvedExpert.title,
                        ownerName: resolvedExpert.name,
                        highlights: resolvedExpert.specialties,
                        defaultSlug: personalSiteSlug,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>配置个人站点</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeVibeCfg?.customHtml ? (
            <div className="bg-white max-h-[76vh] overflow-y-auto">
              <div className="px-5 py-2 border-b border-slate-100 bg-white flex items-center justify-between gap-2 text-xs sticky top-0 z-10">
                <button
                  type="button"
                  onClick={() => setActiveVibeKey(null)}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-950 font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>返回主体资料与社区列表</span>
                </button>
                <span className="font-mono text-[11px] text-slate-400">
                  {formatFreeDomainUrl(activeVibeCfg.slug)}
                </span>
              </div>
              <iframe
                title="主体 Vibe 自由站点"
                srcDoc={activeVibeCfg.customHtml}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                className="w-full h-[46vh] min-h-[320px] border-0 bg-white block"
              />
              {storefront && (
                <SiteStorefrontPanel
                  site={activeVibeCfg}
                  catalog={storefront.catalog}
                  handlers={storefront.handlers}
                  canManage={Boolean(
                    storefront.onToggleMount &&
                      (activeVibeCfg.entityKind === 'personal'
                        ? isPersonalOwner
                        : privateGroups.some(
                            (z) =>
                              z.id === activeVibeCfg.entityId &&
                              (z.createdByMe || z.isCurrentUserPrincipal),
                          )),
                  )}
                  onToggleMount={
                    storefront.onToggleMount
                      ? (ref) => storefront.onToggleMount?.(activeVibeCfg.entityKey, ref, 'toggle')
                      : undefined
                  }
                  compact
                />
              )}
            </div>
          ) : (
            <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
              {resolvedExpert?.bio && (
                <p className="text-[13px] leading-relaxed text-slate-600">{resolvedExpert.bio}</p>
              )}

              {submittedNotice && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{submittedNotice}</span>
                </div>
              )}

              {/* Live Indie Site Storefront for Personal or Primary Community Site */}
              {storefront &&
                (() => {
                  const primarySiteCfg =
                    (personalSiteKey ? entitySites[personalSiteKey] : undefined) ||
                    (privateGroups[0]
                      ? entitySites[buildEntitySiteKey('community', privateGroups[0].id)]
                      : undefined);
                  if (!primarySiteCfg) return null;
                  const canEditPrimary =
                    Boolean(storefront.onToggleMount) &&
                    (primarySiteCfg.entityKind === 'personal'
                      ? isPersonalOwner
                      : Boolean(
                          privateGroups[0]?.createdByMe || privateGroups[0]?.isCurrentUserPrincipal,
                        ));
                  if (
                    (!primarySiteCfg.mountedOfferings ||
                      primarySiteCfg.mountedOfferings.length === 0) &&
                    !canEditPrimary
                  ) {
                    return null;
                  }
                  return (
                    <div className="rounded-xl border border-slate-200/85 overflow-hidden">
                      <SiteStorefrontPanel
                        site={primarySiteCfg}
                        catalog={storefront.catalog}
                        handlers={storefront.handlers}
                        canManage={canEditPrimary}
                        onToggleMount={
                          storefront.onToggleMount
                            ? (ref) =>
                                storefront.onToggleMount?.(primarySiteCfg.entityKey, ref, 'toggle')
                            : undefined
                        }
                        compact
                      />
                    </div>
                  );
                })()}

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
                            {/* Restrained Community Free-Domain Site Row */}
                            {(() => {
                              const cKey = buildEntitySiteKey('community', zone.id);
                              const cCfg = entitySites[cKey];
                              const cSlug =
                                cCfg?.slug || sanitizeSiteSlug(zone.shortCode || zone.id, 'community');
                              const cHasVibe = Boolean(
                                cCfg?.mode === 'vibe' && cCfg.customHtml?.trim(),
                              );
                              const canConfigZone = Boolean(
                                (zone.createdByMe || zone.isCurrentUserPrincipal) && onSaveSiteConfig,
                              );
                              return (
                                <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400">
                                  <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                                    <Globe className="w-3 h-3 text-slate-400" />
                                    {formatFreeDomainUrl(cSlug)}
                                  </span>
                                  {cHasVibe && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveVibeKey(cKey)}
                                      className="font-medium text-blue-700 hover:underline cursor-pointer"
                                    >
                                      查看社区站点 →
                                    </button>
                                  )}
                                  {canConfigZone && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfigSeed({
                                          entityKind: 'community',
                                          entityId: zone.id,
                                          title: zone.name,
                                          tagline: zone.tagline,
                                          summary: zone.recruitment?.recruitmentPitch || zone.tagline,
                                          ownerName: zone.principalName,
                                          highlights: zone.focusDomains,
                                          defaultSlug: cSlug,
                                        })
                                      }
                                      className="inline-flex items-center gap-0.5 font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                                    >
                                      <Settings2 className="w-3 h-3" />
                                      <span>配置站点</span>
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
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
          )}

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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                1v1 私信
              </button>
            )}
          </div>
        </div>
      </div>

      {onSaveSiteConfig && configSeed && (
        <EntitySiteConfigModal
          open={Boolean(configSeed)}
          seed={configSeed}
          existing={entitySites[buildEntitySiteKey(configSeed.entityKind, configSeed.entityId)]}
          onClose={() => setConfigSeed(null)}
          onSave={onSaveSiteConfig}
        />
      )}
    </>
  );
};
