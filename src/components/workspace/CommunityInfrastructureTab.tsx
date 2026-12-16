import { useMemo, useState } from 'react';
import {
  Blocks,
  Check,
  Database,
  Plus,
  Power,
  PowerOff,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  CommunityResourceAccessLevel,
  CommunityResourceGrant,
  CommunityResourceKind,
  CommunityZone,
  ComputeNode,
  MarketSkill,
  StorageVolume,
} from '../../types/agentnexus';
import { EmptyStateCard, ModalShell } from '../shared/UiPrimitives';

interface CommunityInfrastructureTabProps {
  zone: CommunityZone;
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
  onJumpToEntitlements?: () => void;
}

const ACCESS_LEVEL_OPTIONS: {
  id: CommunityResourceAccessLevel;
  label: string;
}[] = [
  { id: 'owner_only', label: '仅主理层' },
  { id: 'core_and_above', label: '核心成员及以上' },
  { id: 'all_members', label: '全员限额开放' },
];

export function CommunityInfrastructureTab({
  zone,
  computeNodes,
  storageVolumes,
  marketSkills,
  purchasedSkillIds,
  onGrantResource,
  onUpdateResourceGrant,
  onRevokeResourceGrant,
  onJumpToEntitlements,
}: CommunityInfrastructureTabProps) {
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
    let node = 0;
    let volume = 0;
    let skill = 0;
    let enabled = 0;
    grants.forEach((g) => {
      if (g.resourceKind === 'node') node += 1;
      else if (g.resourceKind === 'volume') volume += 1;
      else skill += 1;
      if (g.enabled) enabled += 1;
    });
    return { total: grants.length, node, volume, skill, enabled };
  }, [grants]);

  const displayedGrants = useMemo(
    () =>
      grants.filter((g) =>
        kindFilter === 'all' ? true : g.resourceKind === kindFilter,
      ),
    [grants, kindFilter],
  );

  const availableCandidates = useMemo(() => {
    if (grantKind === 'node') {
      return computeNodes
        .filter((n) => !grantedKeySet.has(`node:${n.id}`))
        .map((n) => ({
          id: n.id,
          title: n.name,
          subtitle: `${n.osVersion} · ${n.cpuCores}C/${n.memoryGb}GB · ${n.region}`,
          defaultNote: '核心成员按权益基线并发调度',
        }));
    }
    if (grantKind === 'volume') {
      return storageVolumes
        .filter((v) => !grantedKeySet.has(`volume:${v.id}`))
        .map((v) => ({
          id: v.id,
          title: v.name,
          subtitle: `${v.usedGb}/${v.quotaGb} GB · ${v.region} · ${v.mountPath}`,
          defaultNote: '按成员层级读写权限挂载访问',
        }));
    }
    return ownedSpaceSkills
      .filter((s) => !grantedKeySet.has(`skill:${s.id}`))
      .map((s) => ({
        id: s.id,
        title: s.name,
        subtitle: `${s.kind.toUpperCase()} · ${s.compatibleRuntimes.join(' / ')}`,
        defaultNote: '社群成员按日调用上限共享使用',
      }));
  }, [computeNodes, grantKind, grantedKeySet, ownedSpaceSkills, storageVolumes]);

  const openGrantModal = (initialKind: CommunityResourceKind = 'node') => {
    setGrantKind(initialKind);
    setSelectedResourceId('');
    setGrantAccessLevel('core_and_above');
    setGrantQuotaNote('');
    setGrantModalOpen(true);
  };

  const handleConfirmGrant = () => {
    const candidate =
      availableCandidates.find((c) => c.id === selectedResourceId) ||
      availableCandidates[0];
    if (!candidate) return;
    onGrantResource(zone.id, {
      resourceKind: grantKind,
      resourceId: candidate.id,
      accessLevel: grantAccessLevel,
      quotaNote: grantQuotaNote.trim() || candidate.defaultNote,
    });
    setGrantModalOpen(false);
    setSelectedResourceId('');
    setGrantQuotaNote('');
  };

  const resolveGrantAsset = (grant: CommunityResourceGrant) => {
    if (grant.resourceKind === 'node') {
      const node = nodeMap.get(grant.resourceId);
      if (node) {
        const cliCount = node.installedClis.filter((c) => c.enabled).length;
        return {
          title: node.name,
          kindLabel: '算力节点',
          spec: `${node.osVersion} · ${node.cpuCores} vCPU / ${node.memoryGb} GB · ${cliCount} 套 CLI`,
          statusText: node.status === 'online' ? '在线' : '离线',
          statusHealthy: node.status === 'online',
          icon: Server,
        };
      }
      return {
        title: `节点 ${grant.resourceId}`,
        kindLabel: '算力节点',
        spec: '社群共享算力节点',
        statusText: '已接入',
        statusHealthy: true,
        icon: Server,
      };
    }
    if (grant.resourceKind === 'volume') {
      const vol = volumeMap.get(grant.resourceId);
      if (vol) {
        return {
          title: vol.name,
          kindLabel: '共享存储',
          spec: `${vol.usedGb}/${vol.quotaGb} GB · ${vol.region} · ${vol.mountPath}`,
          statusText: vol.encrypted ? '加密卷' : '标准卷',
          statusHealthy: true,
          icon: Database,
        };
      }
      return {
        title: `存储卷 ${grant.resourceId}`,
        kindLabel: '共享存储',
        spec: '社群共享存储卷',
        statusText: '已挂载',
        statusHealthy: true,
        icon: Database,
      };
    }
    const skill = skillMap.get(grant.resourceId);
    if (skill) {
      return {
        title: skill.name,
        kindLabel: skill.kind === 'mcp' ? 'MCP 服务' : 'Skill 规范',
        spec: `${skill.compatibleRuntimes.join(' / ')} · ${skill.license}`,
        statusText: skill.origin === 'custom' ? '空间自建' : '平台统一',
        statusHealthy: true,
        icon: Blocks,
      };
    }
    return {
      title: `能力包 ${grant.resourceId}`,
      kindLabel: 'Skills / MCP',
      spec: '社群共享能力包',
      statusText: '已接入',
      statusHealthy: true,
      icon: Blocks,
    };
  };

  return (
    <div className="space-y-4">
      {/* Header & Actions */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-900">社群共享基础设施池</span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              · 共 {kindCounts.total} 项（启用中 {kindCounts.enabled} · 节点 {kindCounts.node} · 存储{' '}
              {kindCounts.volume} · Skills/MCP {kindCounts.skill}）
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            独立配置本社群接入的算力节点、共享存储与 Skills/MCP。每项资产单独设定准入层级与配额说明；所有已加入成员可在社群对话右侧「共享设施」按自身权限查看与使用。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onJumpToEntitlements && (
            <button
              type="button"
              onClick={onJumpToEntitlements}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
            >
              配置成员权益 →
            </button>
          )}
          <button
            type="button"
            onClick={() => openGrantModal('node')}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>接入空间资产</span>
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg">
          {(
            [
              { id: 'all', label: '全部资产', count: kindCounts.total },
              { id: 'node', label: '算力节点', count: kindCounts.node },
              { id: 'volume', label: '共享存储', count: kindCounts.volume },
              { id: 'skill', label: 'Skills / MCP', count: kindCounts.skill },
            ] as const
          ).map((item) => {
            const active = kindFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setKindFilter(item.id)}
                className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-70">{item.count}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
          <span>基础设施仅限本社群内部按权使用，不会向公共社区暴露或售卖</span>
        </span>
      </div>

      {/* Resource Ledger */}
      {displayedGrants.length === 0 ? (
        <EmptyStateCard
          icon={<Server className="w-5 h-5" />}
          title="当前分类下暂无社群基础设施"
          description="可从个人空间的「基础设施」授权节点、共享存储或 Skills/MCP 接入本社群，也可在「权益管理」开放核心成员共同贡献。"
          action={
            <button
              type="button"
              onClick={() => openGrantModal(kindFilter === 'all' ? 'node' : kindFilter)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>接入第一项基础设施</span>
            </button>
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
          {displayedGrants.map((grant) => {
            const asset = resolveGrantAsset(grant);
            const Icon = asset.icon;
            const isEditingNote = editingNoteId === grant.id;

            return (
              <div
                key={grant.id}
                className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                  grant.enabled ? 'hover:bg-slate-50/50' : 'bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 inline-flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-bold text-slate-950 truncate">
                        {asset.title}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {asset.kindLabel}
                      </span>
                      <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          !grant.enabled
                            ? 'text-amber-700'
                            : asset.statusHealthy
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {grant.enabled ? asset.statusText : '已暂停共享'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 font-mono truncate">
                      {asset.spec}
                    </div>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-slate-400">
                      <span>贡献者：{grant.grantedBy}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">接入于 {grant.grantedAt}</span>
                      <span aria-hidden="true">·</span>
                      {isEditingNote ? (
                        <span className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={editingNoteDraft}
                            onChange={(e) => setEditingNoteDraft(e.target.value)}
                            className="h-6 px-2 rounded border border-slate-300 bg-white text-[11px] text-slate-900 w-52"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateResourceGrant(zone.id, grant.id, {
                                quotaNote: editingNoteDraft.trim() || grant.quotaNote,
                              });
                              setEditingNoteId(null);
                            }}
                            className="h-6 px-2 rounded bg-slate-900 text-white text-[11px] font-medium cursor-pointer"
                          >
                            保存
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="h-6 px-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            取消
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(grant.id);
                            setEditingNoteDraft(grant.quotaNote);
                          }}
                          className="text-slate-600 hover:text-slate-950 hover:underline cursor-pointer truncate"
                          title="点击编辑配额说明"
                        >
                          配额备注：{grant.quotaNote || '未填写'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <select
                    value={grant.accessLevel}
                    onChange={(e) =>
                      onUpdateResourceGrant(zone.id, grant.id, {
                        accessLevel: e.target.value as CommunityResourceAccessLevel,
                      })
                    }
                    aria-label="资源准入层级"
                    className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
                  >
                    {ACCESS_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateResourceGrant(zone.id, grant.id, { enabled: !grant.enabled })
                    }
                    className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      grant.enabled
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800'
                        : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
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
                    title="从社群收回此资产授权（不影响个人空间原资产）"
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-red-600 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>收回</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Authorize Personal Space Asset into Community Pool */}
      <ModalShell
        open={grantModalOpen}
        onClose={() => setGrantModalOpen(false)}
        title="接入个人空间基础设施"
        subtitle={`将你个人空间的节点、存储或 Skills/MCP 授权给「${zone.name}」使用，随时可暂停或收回。`}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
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
              className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
            >
              确认接入社群
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Kind Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full">
            {(
              [
                { id: 'node', label: '算力节点' },
                { id: 'volume', label: '共享存储' },
                { id: 'skill', label: 'Skills / MCP' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setGrantKind(opt.id);
                  setSelectedResourceId('');
                }}
                className={`flex-1 h-7 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  grantKind === opt.id
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {availableCandidates.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              该分类下的个人空间资产已全部接入本社群，或空间暂未配置对应资产。
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5 max-h-48 overflow-y-auto clean-scroll">
                {availableCandidates.map((cand, idx) => {
                  const active =
                    selectedResourceId ? selectedResourceId === cand.id : idx === 0;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => setSelectedResourceId(cand.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {cand.title}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                          {cand.subtitle}
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-slate-900 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">准入范围</span>
                <select
                  value={grantAccessLevel}
                  onChange={(e) =>
                    setGrantAccessLevel(e.target.value as CommunityResourceAccessLevel)
                  }
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {ACCESS_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">使用配额说明（可选）</span>
                <input
                  type="text"
                  value={grantQuotaNote}
                  onChange={(e) => setGrantQuotaNote(e.target.value)}
                  placeholder="例如：核心成员限 2 路并发，优先保障社群共创项目"
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                />
              </label>
            </div>
          )}
        </div>
      </ModalShell>
    </div>
  );
}
