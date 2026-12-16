import { useMemo, useState } from 'react';
import {
  Blocks,
  Check,
  Cpu,
  Database,
  Plus,
  Power,
  PowerOff,
  Server,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { buildDefaultTierEntitlements } from '../../data/initialData';
import type {
  CommunityOrgCategory,
  CommunityResourceAccessLevel,
  CommunityResourceGrant,
  CommunityResourceKind,
  CommunityStoragePermission,
  CommunityTierEntitlementPolicy,
  CommunityZone,
  ComputeNode,
  MarketSkill,
  SpaceMember,
  SpaceMemberRole,
  StorageVolume,
} from '../../types/agentnexus';
import { ModalShell } from '../shared/UiPrimitives';

interface CommunityResourcesEntitlementsTabProps {
  zone: CommunityZone;
  members: SpaceMember[];
  computeNodes: ComputeNode[];
  storageVolumes: StorageVolume[];
  marketSkills: MarketSkill[];
  purchasedSkillIds: string[];
  onGrantResource: (
    zoneId: string,
    input: {
      resourceKind: CommunityResourceKind;
      resourceId: string;
      accessLevel: CommunityResourceAccessLevel;
      quotaNote?: string;
    },
  ) => void;
  onUpdateResourceGrant: (
    zoneId: string,
    grantId: string,
    patch: Partial<Pick<CommunityResourceGrant, 'accessLevel' | 'quotaNote' | 'enabled'>>,
  ) => void;
  onRevokeResourceGrant: (zoneId: string, grantId: string) => void;
  onUpdateTierEntitlement: (
    zoneId: string,
    tier: SpaceMemberRole,
    patch: Partial<Omit<CommunityTierEntitlementPolicy, 'tier'>>,
  ) => void;
  onApplyEntitlementPreset: (zoneId: string, presetCategory: CommunityOrgCategory) => void;
}

const TIER_META: Record<
  SpaceMemberRole,
  {
    label: string;
    subtitle: string;
    dotCls: string;
    accentTextCls: string;
  }
> = {
  owner: {
    label: '主理层',
    subtitle: '组织治理 · 资源挂载与全量配额',
    dotCls: 'bg-blue-600',
    accentTextCls: 'text-blue-700',
  },
  core: {
    label: '核心成员',
    subtitle: '协作生产层 · 按配额使用组织基建',
    dotCls: 'bg-indigo-600',
    accentTextCls: 'text-indigo-700',
  },
  member: {
    label: '普通成员',
    subtitle: '交流消费层 · 社区互动与限额开放能力',
    dotCls: 'bg-slate-400',
    accentTextCls: 'text-slate-600',
  },
};

const ACCESS_LEVEL_OPTIONS: {
  id: CommunityResourceAccessLevel;
  label: string;
  shortHint: string;
}[] = [
  { id: 'owner_only', label: '仅主理层', shortHint: '仅发起人与协管可用' },
  { id: 'core_and_above', label: '核心成员及以上', shortHint: '主理层 + 核心生产成员可用' },
  { id: 'all_members', label: '全员限额开放', shortHint: '全体社区成员按层级配额可用' },
];

const STORAGE_PERM_LABELS: Record<CommunityStoragePermission, string> = {
  admin: '完全管理',
  read_write: '可读写',
  read_only: '仅只读',
  none: '无权限',
};

const SANDBOX_LIMIT_OPTIONS = [0, 1, 2, 3, 4, 6, 8, 12, 16];
const STORAGE_QUOTA_OPTIONS = [0, 5, 10, 15, 30, 50, 80, 120, 200, 300, 500];
const SKILL_CALL_OPTIONS = [0, 50, 80, 100, 150, 200, 500, 600, 800, 1200, 2500, 3000, 5000];

export function CommunityResourcesEntitlementsTab({
  zone,
  members,
  computeNodes,
  storageVolumes,
  marketSkills,
  purchasedSkillIds,
  onGrantResource,
  onUpdateResourceGrant,
  onRevokeResourceGrant,
  onUpdateTierEntitlement,
  onApplyEntitlementPreset,
}: CommunityResourcesEntitlementsTabProps) {
  const [kindFilter, setKindFilter] = useState<'all' | CommunityResourceKind>('all');
  const [grantModalOpen, setGrantModalOpen] = useState(false);
  const [grantKind, setGrantKind] = useState<CommunityResourceKind>('node');
  const [selectedResourceId, setSelectedResourceId] = useState<string>('');
  const [grantAccessLevel, setGrantAccessLevel] =
    useState<CommunityResourceAccessLevel>('core_and_above');
  const [grantQuotaNote, setGrantQuotaNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState('');

  const grants = zone.resourceGrants || [];
  const entitlements = useMemo(
    () => zone.tierEntitlements || buildDefaultTierEntitlements(zone.orgCategory),
    [zone.orgCategory, zone.tierEntitlements],
  );

  const tierMemberCounts = useMemo(() => {
    const counts: Record<SpaceMemberRole, number> = { owner: 0, core: 0, member: 0 };
    members.forEach((m) => {
      counts[m.role] += 1;
    });
    return counts;
  }, [members]);

  const nodeMap = useMemo(
    () => new Map(computeNodes.map((n) => [n.id, n])),
    [computeNodes],
  );
  const volumeMap = useMemo(
    () => new Map(storageVolumes.map((v) => [v.id, v])),
    [storageVolumes],
  );
  const skillMap = useMemo(
    () => new Map(marketSkills.map((s) => [s.id, s])),
    [marketSkills],
  );

  const ownedSpaceSkills = useMemo(
    () =>
      marketSkills.filter(
        (s) =>
          s.origin === 'platform' ||
          s.origin === 'custom' ||
          purchasedSkillIds.includes(s.id),
      ),
    [marketSkills, purchasedSkillIds],
  );

  const grantedKeySet = useMemo(
    () => new Set(grants.map((g) => `${g.resourceKind}:${g.resourceId}`)),
    [grants],
  );

  const kindCounts = useMemo(() => {
    const counts: Record<CommunityResourceKind, number> = { node: 0, volume: 0, skill: 0 };
    grants.forEach((g) => {
      counts[g.resourceKind] += 1;
    });
    return counts;
  }, [grants]);

  const displayedGrants = useMemo(
    () =>
      kindFilter === 'all'
        ? grants
        : grants.filter((g) => g.resourceKind === kindFilter),
    [grants, kindFilter],
  );

  const availableCandidates = useMemo(() => {
    if (grantKind === 'node') {
      return computeNodes
        .filter((n) => !grantedKeySet.has(`node:${n.id}`))
        .map((n) => ({
          id: n.id,
          title: n.name,
          meta: `${n.cpuCores}C ${n.memoryGb}G${n.gpuSpec ? ` · ${n.gpuSpec}` : ''} · ${n.region}`,
          statusLabel: n.status === 'online' ? '在线' : '离线',
        }));
    }
    if (grantKind === 'volume') {
      return storageVolumes
        .filter((v) => !grantedKeySet.has(`volume:${v.id}`))
        .map((v) => ({
          id: v.id,
          title: v.name,
          meta: `${v.usedGb}/${v.quotaGb} GB · ${v.tierLabel} · ${v.region}`,
          statusLabel: v.encrypted ? '加密卷' : '标准卷',
        }));
    }
    return ownedSpaceSkills
      .filter((s) => !grantedKeySet.has(`skill:${s.id}`))
      .map((s) => ({
        id: s.id,
        title: s.name,
        meta: `${s.kind === 'mcp' ? 'MCP 服务' : 'Skill 工具'} · ${s.version} · ${s.summary}`,
        statusLabel: s.origin === 'custom' ? '空间自建' : '平台托管',
      }));
  }, [computeNodes, grantKind, grantedKeySet, ownedSpaceSkills, storageVolumes]);

  const handleOpenGrantModal = (initialKind: CommunityResourceKind = 'node') => {
    setGrantKind(initialKind);
    setSelectedResourceId('');
    setGrantAccessLevel(initialKind === 'skill' ? 'all_members' : 'core_and_above');
    setGrantQuotaNote('');
    setGrantModalOpen(true);
  };

  const handleConfirmGrant = () => {
    const targetId = selectedResourceId || availableCandidates[0]?.id;
    if (!targetId) return;
    onGrantResource(zone.id, {
      resourceKind: grantKind,
      resourceId: targetId,
      accessLevel: grantAccessLevel,
      quotaNote: grantQuotaNote.trim() || undefined,
    });
    setGrantModalOpen(false);
    setSelectedResourceId('');
    setGrantQuotaNote('');
  };

  return (
    <div className="space-y-6">
      {/* ================= BLOCK 1: 3-TIER MEMBER ENTITLEMENT MATRIX ================= */}
      <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <h3 className="text-xs font-bold text-slate-950">三层成员资源使用权益基线</h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              比企业审批树更轻量：按「主理层 / 核心成员 / 普通成员」三层定义算力、存储与 Skills/MCP 配额上限，即时生效。
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] text-slate-400 mr-1 hidden sm:inline">快速预设:</span>
            <button
              type="button"
              onClick={() => onApplyEntitlementPreset(zone.id, 'opc_guild')}
              className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer whitespace-nowrap transition-colors"
            >
              开放共创预设
            </button>
            <button
              type="button"
              onClick={() => onApplyEntitlementPreset(zone.id, 'prod_org')}
              className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer whitespace-nowrap transition-colors"
            >
              研发生产预设
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80">
          {(['owner', 'core', 'member'] as SpaceMemberRole[]).map((tier) => {
            const meta = TIER_META[tier];
            const policy = entitlements[tier];
            const isOwnerTier = tier === 'owner';

            return (
              <div key={tier} className="p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotCls}`} />
                      <span className="text-xs font-bold text-slate-950">{meta.label}</span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        · {tierMemberCounts[tier]} 人
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{meta.subtitle}</p>
                  </div>
                  {isOwnerTier && (
                    <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                  {/* 1. Compute Nodes Concurrency */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                      <Server className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">算力沙箱并发</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={policy.canUseComputeNodes}
                          disabled={isOwnerTier}
                          onChange={(e) =>
                            onUpdateTierEntitlement(zone.id, tier, {
                              canUseComputeNodes: e.target.checked,
                              maxConcurrentSandboxes: e.target.checked
                                ? Math.max(1, policy.maxConcurrentSandboxes)
                                : 0,
                            })
                          }
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-900/20 cursor-pointer disabled:opacity-50"
                        />
                        <span>{policy.canUseComputeNodes ? '开放' : '禁用'}</span>
                      </label>
                      {policy.canUseComputeNodes && (
                        <select
                          aria-label={`${meta.label}算力沙箱并发上限`}
                          value={policy.maxConcurrentSandboxes}
                          onChange={(e) =>
                            onUpdateTierEntitlement(zone.id, tier, {
                              maxConcurrentSandboxes: Number(e.target.value),
                            })
                          }
                          className="h-7 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-mono tabular-nums text-slate-900 focus:bg-white focus:outline-none"
                        >
                          {SANDBOX_LIMIT_OPTIONS.filter((v) => v > 0).map((v) => (
                            <option key={v} value={v}>
                              ≤ {v} 并发
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* 2. Storage Access & Quota */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                      <Database className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">共享存储权限</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        aria-label={`${meta.label}存储访问权限`}
                        disabled={isOwnerTier}
                        value={policy.storageAccess}
                        onChange={(e) => {
                          const nextPerm = e.target.value as CommunityStoragePermission;
                          onUpdateTierEntitlement(zone.id, tier, {
                            storageAccess: nextPerm,
                            storageQuotaGb:
                              nextPerm === 'none'
                                ? 0
                                : Math.max(10, policy.storageQuotaGb),
                          });
                        }}
                        className="h-7 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] text-slate-900 focus:bg-white focus:outline-none disabled:opacity-70"
                      >
                        {(['admin', 'read_write', 'read_only', 'none'] as CommunityStoragePermission[]).map(
                          (perm) => (
                            <option key={perm} value={perm}>
                              {STORAGE_PERM_LABELS[perm]}
                            </option>
                          ),
                        )}
                      </select>
                      {policy.storageAccess !== 'none' && (
                        <select
                          aria-label={`${meta.label}存储配额`}
                          value={policy.storageQuotaGb}
                          onChange={(e) =>
                            onUpdateTierEntitlement(zone.id, tier, {
                              storageQuotaGb: Number(e.target.value),
                            })
                          }
                          className="h-7 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-mono tabular-nums text-slate-900 focus:bg-white focus:outline-none"
                        >
                          {STORAGE_QUOTA_OPTIONS.filter((v) => v > 0).map((gb) => (
                            <option key={gb} value={gb}>
                              {gb} GB
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* 3. Skills / MCP Daily Quota */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                      <Blocks className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Skills / MCP</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={policy.canInvokeSkillsMcp}
                          disabled={isOwnerTier}
                          onChange={(e) =>
                            onUpdateTierEntitlement(zone.id, tier, {
                              canInvokeSkillsMcp: e.target.checked,
                              dailySkillCallsLimit: e.target.checked
                                ? Math.max(100, policy.dailySkillCallsLimit)
                                : 0,
                            })
                          }
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-900/20 cursor-pointer disabled:opacity-50"
                        />
                        <span>{policy.canInvokeSkillsMcp ? '开放' : '禁用'}</span>
                      </label>
                      {policy.canInvokeSkillsMcp && (
                        <select
                          aria-label={`${meta.label}Skills与MCP日调用限额`}
                          value={policy.dailySkillCallsLimit}
                          onChange={(e) =>
                            onUpdateTierEntitlement(zone.id, tier, {
                              dailySkillCallsLimit: Number(e.target.value),
                            })
                          }
                          className="h-7 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-mono tabular-nums text-slate-900 focus:bg-white focus:outline-none"
                        >
                          {SKILL_CALL_OPTIONS.filter((v) => v > 0).map((cnt) => (
                            <option key={cnt} value={cnt}>
                              {cnt}/日
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* 4. Publish Agents to Community Service Market */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
                      <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">上架 Agent 服务</span>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 font-medium cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={policy.canPublishAgents}
                        disabled={isOwnerTier}
                        onChange={(e) =>
                          onUpdateTierEntitlement(zone.id, tier, {
                            canPublishAgents: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900/20 cursor-pointer disabled:opacity-50"
                      />
                      <span>{policy.canPublishAgents ? '允许上架' : '需主理审核'}</span>
                    </label>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= BLOCK 2: COMMUNITY SHARED RESOURCE POOL ================= */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
            {(
              [
                { id: 'all', label: '全部资源', count: grants.length },
                { id: 'node', label: '算力节点', count: kindCounts.node },
                { id: 'volume', label: '共享存储', count: kindCounts.volume },
                { id: 'skill', label: 'Skills / MCP', count: kindCounts.skill },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  kindFilter === tab.id
                    ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              handleOpenGrantModal(kindFilter === 'all' ? 'node' : kindFilter)
            }
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>从个人空间授权引入</span>
          </button>
        </div>

        {displayedGrants.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-10 px-6 text-center space-y-2.5">
            <p className="text-xs font-medium text-slate-700">
              当前分类下尚未向「{zone.name}」授权共享资源
            </p>
            <p className="text-[11px] text-slate-400 max-w-md mx-auto">
              可从你的个人空间按需授权算力节点、存储卷或 Skills/MCP 至本社区，并按三层成员权益独立控权，随时可撤销。
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() =>
                  handleOpenGrantModal(kindFilter === 'all' ? 'node' : kindFilter)
                }
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>授权引入第一项资源</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200/90 bg-white divide-y divide-slate-200/80 overflow-hidden">
            {displayedGrants.map((grant) => {
              const node = grant.resourceKind === 'node' ? nodeMap.get(grant.resourceId) : undefined;
              const volume =
                grant.resourceKind === 'volume' ? volumeMap.get(grant.resourceId) : undefined;
              const skill =
                grant.resourceKind === 'skill' ? skillMap.get(grant.resourceId) : undefined;

              const title = node?.name || volume?.name || skill?.name || grant.resourceId;
              const kindLabel =
                grant.resourceKind === 'node'
                  ? '算力节点'
                  : grant.resourceKind === 'volume'
                    ? '共享存储'
                    : skill?.kind === 'mcp'
                      ? 'MCP 服务'
                      : 'Skill 工具';
              const specLine = node
                ? `${node.cpuCores}C ${node.memoryGb}G${node.gpuSpec ? ` · ${node.gpuSpec}` : ''} · ${node.region}`
                : volume
                  ? `${volume.usedGb}/${volume.quotaGb} GB · ${volume.tierLabel} · ${volume.region}`
                  : skill
                    ? `${skill.version} · ${skill.summary}`
                    : '个人空间授权资产';

              const isEditingThisNote = editingNoteId === grant.id;

              return (
                <div
                  key={grant.id}
                  className={`px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                    grant.enabled ? 'bg-white hover:bg-slate-50/50' : 'bg-slate-50/70 opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 inline-flex items-center justify-center shrink-0 mt-0.5">
                      {grant.resourceKind === 'node' ? (
                        <Server className="w-4 h-4" />
                      ) : grant.resourceKind === 'volume' ? (
                        <Database className="w-4 h-4" />
                      ) : (
                        <Blocks className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-xs font-bold text-slate-950 truncate">{title}</span>
                        <span className="text-[11px] text-slate-400">{kindLabel}</span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`text-[11px] font-medium ${
                            grant.enabled ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {grant.enabled ? '社区授权生效中' : '已暂停社区调用'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">{specLine}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                        {isEditingThisNote ? (
                          <div className="flex items-center gap-1.5 w-full max-w-md">
                            <input
                              type="text"
                              value={editingNoteDraft}
                              onChange={(e) => setEditingNoteDraft(e.target.value)}
                              placeholder="填写配额或使用边界说明..."
                              className="flex-1 h-7 rounded-md border border-slate-300 bg-white px-2 text-[11px] text-slate-900 focus:outline-none focus:border-slate-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateResourceGrant(zone.id, grant.id, {
                                  quotaNote: editingNoteDraft.trim() || grant.quotaNote,
                                });
                                setEditingNoteId(null);
                              }}
                              className="h-7 px-2 rounded-md bg-slate-900 text-white text-[11px] font-medium cursor-pointer"
                            >
                              保存
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="h-7 px-1.5 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-slate-600">{grant.quotaNote}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(grant.id);
                                setEditingNoteDraft(grant.quotaNote);
                              }}
                              className="text-[11px] text-blue-600 hover:text-blue-800 cursor-pointer"
                            >
                              修改配额备注
                            </button>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-400">
                              由 {grant.grantedBy} 授权于 {grant.grantedAt}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Per-Resource Entitlement Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <select
                        aria-label={`${title} 开放层级`}
                        value={grant.accessLevel}
                        onChange={(e) =>
                          onUpdateResourceGrant(zone.id, grant.id, {
                            accessLevel: e.target.value as CommunityResourceAccessLevel,
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none cursor-pointer"
                      >
                        {ACCESS_LEVEL_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateResourceGrant(zone.id, grant.id, { enabled: !grant.enabled })
                      }
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                        grant.enabled
                          ? 'border-slate-200 bg-white text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      {grant.enabled ? (
                        <>
                          <PowerOff className="w-3.5 h-3.5" />
                          <span>暂停</span>
                        </>
                      ) : (
                        <>
                          <Power className="w-3.5 h-3.5" />
                          <span>恢复</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRevokeResourceGrant(zone.id, grant.id)}
                      title="撤销社区授权（不影响个人空间原资产）"
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-medium text-slate-500 cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>撤销</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-slate-500 px-1">
          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>
            资产隔离原则：社区共享资源仅对本社区内对应层级的成员生效，不流入服务市场对外交易；外部 Agent 参与项目协作时使用其自带沙箱，默认不可越权访问本社区私有节点与存储。
          </span>
        </div>
      </div>

      {/* ================= MODAL: GRANT INFRASTRUCTURE FROM PERSONAL SPACE ================= */}
      <ModalShell
        open={grantModalOpen}
        onClose={() => setGrantModalOpen(false)}
        title={`授权个人空间资源至「${zone.name}」`}
        subtitle="按需把你的个人节点、存储卷或 Skills/MCP 挂载到本社区，并指定成员开放层级。"
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <span className="text-[11px] text-slate-500">
              原资产归属与账单仍保留在个人空间，可随时撤销授权
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setGrantModalOpen(false)}
                className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                disabled={availableCandidates.length === 0}
                onClick={handleConfirmGrant}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>确认授权引入</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
            {(
              [
                { id: 'node', label: '算力节点', icon: Server },
                { id: 'volume', label: '共享存储', icon: Database },
                { id: 'skill', label: 'Skills / MCP', icon: Blocks },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = grantKind === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setGrantKind(item.id);
                    setSelectedResourceId('');
                    setGrantAccessLevel(item.id === 'skill' ? 'all_members' : 'core_and_above');
                  }}
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">选择要授权的个人空间资产</label>
            {availableCandidates.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-500">
                你个人空间里的该类资产已全部授权给本社区，或暂未在「空间 → 基础设施」中挂载此类资产。
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto clean-scroll rounded-lg border border-slate-200 divide-y divide-slate-100">
                {availableCandidates.map((cand, idx) => {
                  const isSelected =
                    (selectedResourceId || availableCandidates[0]?.id) === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => setSelectedResourceId(cand.id)}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected ? 'bg-slate-900 text-white' : 'bg-white hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{cand.title}</div>
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {cand.meta}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] shrink-0 font-mono ${
                          isSelected ? 'text-slate-200' : 'text-slate-400'
                        }`}
                      >
                        {idx === 0 && !selectedResourceId ? '默认选中 · ' : ''}
                        {cand.statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">社区内成员开放层级</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {ACCESS_LEVEL_OPTIONS.map((opt) => {
                const active = grantAccessLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGrantAccessLevel(opt.id)}
                    className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div
                      className={`text-[10.5px] mt-0.5 ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {opt.shortHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">使用配额与边界说明（选填）</label>
            <input
              type="text"
              value={grantQuotaNote}
              onChange={(e) => setGrantQuotaNote(e.target.value)}
              placeholder="如：核心成员单人 ≤ 4 并发沙箱 / 普通成员仅只读文档库"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-slate-400"
            />
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
