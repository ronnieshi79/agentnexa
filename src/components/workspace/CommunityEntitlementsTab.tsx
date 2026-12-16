import { useMemo } from 'react';
import { ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { buildDefaultTierEntitlements } from '../../data/initialData';
import type {
  CommunityOrgCategory,
  CommunityStoragePermission,
  CommunityTierEntitlementPolicy,
  CommunityZone,
  SpaceMember,
  SpaceMemberRole,
} from '../../types/agentnexus';

interface CommunityEntitlementsTabProps {
  zone: CommunityZone;
  members: SpaceMember[];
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
    accentTextCls: string;
  }
> = {
  owner: {
    label: '主理层',
    subtitle: '组织治理 · 全量基建与服务审核权',
    accentTextCls: 'text-blue-700',
  },
  core: {
    label: '核心成员',
    subtitle: '协作生产层 · 按配额使用与贡献共享基建',
    accentTextCls: 'text-indigo-700',
  },
  member: {
    label: '普通成员',
    subtitle: '交流消费层 · 社区互动与限额开放能力',
    accentTextCls: 'text-slate-600',
  },
};

const STORAGE_PERM_LABELS: Record<CommunityStoragePermission, string> = {
  admin: '完全管理',
  read_write: '可读写',
  read_only: '仅只读',
  none: '无权限',
};

const SANDBOX_LIMIT_OPTIONS = [0, 1, 2, 3, 4, 6, 8, 12, 16];
const STORAGE_QUOTA_OPTIONS = [0, 5, 10, 15, 30, 50, 80, 120, 200, 300, 500];
const SKILL_CALL_OPTIONS = [0, 50, 80, 100, 150, 200, 500, 600, 800, 1200, 2500, 3000, 5000];

export function CommunityEntitlementsTab({
  zone,
  members,
  onUpdateTierEntitlement,
  onApplyEntitlementPreset,
}: CommunityEntitlementsTabProps) {
  const defaultEntitlements = useMemo(
    () => buildDefaultTierEntitlements(zone.orgCategory),
    [zone.orgCategory],
  );
  const entitlements = useMemo(() => {
    const raw = zone.tierEntitlements || defaultEntitlements;
    return {
      owner: { ...defaultEntitlements.owner, ...raw.owner },
      core: { ...defaultEntitlements.core, ...raw.core },
      member: { ...defaultEntitlements.member, ...raw.member },
    };
  }, [defaultEntitlements, zone.tierEntitlements]);

  const tierMemberCounts = useMemo(() => {
    const counts: Record<SpaceMemberRole, number> = { owner: 0, core: 0, member: 0 };
    members.forEach((m) => {
      counts[m.role] += 1;
    });
    return counts;
  }, [members]);

  return (
    <div className="space-y-4">
      {/* Header + Preset Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>三层成员权益规则</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            按「主理层 / 核心成员 / 普通成员」统一设定社区基础设施使用额度、资产共享贡献权，以及在服务市场上架 Agent 与 FDE/AIBuilder 接项目的资格。
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <span className="text-[11px] text-slate-400 mr-0.5">一键套用预设：</span>
          {(
            [
              { id: 'open_hub', label: '开放广场' },
              { id: 'opc_guild', label: 'OPC 联盟' },
              { id: 'collab_studio', label: '共创工坊' },
              { id: 'prod_org', label: '研发生产组' },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyEntitlementPreset(zone.id, preset.id)}
              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 whitespace-nowrap cursor-pointer transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section 1: Infrastructure Quota Baseline */}
      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900">一、基础设施使用配额基线</span>
          <span className="text-[11px] text-slate-400">
            成员实际可用 = 层级配额基线 ∩ 单项基础设施准入级别
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 px-4">成员层级</th>
                <th className="py-2.5 px-3">算力沙箱并发上限</th>
                <th className="py-2.5 px-3">共享存储读写权限</th>
                <th className="py-2.5 px-3">单成员存储配额</th>
                <th className="py-2.5 px-3">Skills / MCP 日调用上限</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {(['owner', 'core', 'member'] as SpaceMemberRole[]).map((tier) => {
                const policy = entitlements[tier];
                const meta = TIER_META[tier];
                const isOwner = tier === 'owner';

                return (
                  <tr key={tier} className="hover:bg-slate-50/40 transition-colors">
                    <td className="py-3 px-4 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-bold ${meta.accentTextCls}`}>{meta.label}</span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          · {tierMemberCounts[tier]} 人
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{meta.subtitle}</div>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <select
                        value={policy.canUseComputeNodes ? policy.maxConcurrentSandboxes : 0}
                        disabled={isOwner}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          onUpdateTierEntitlement(zone.id, tier, {
                            canUseComputeNodes: val > 0,
                            maxConcurrentSandboxes: val,
                          });
                        }}
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-xs font-mono tabular-nums text-slate-900"
                      >
                        {SANDBOX_LIMIT_OPTIONS.map((n) => (
                          <option key={n} value={n}>
                            {n === 0 ? '禁用算力节点' : `${n} 路并发沙箱`}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <select
                        value={policy.storageAccess}
                        disabled={isOwner}
                        onChange={(e) => {
                          const nextPerm = e.target.value as CommunityStoragePermission;
                          onUpdateTierEntitlement(zone.id, tier, {
                            storageAccess: nextPerm,
                            storageQuotaGb:
                              nextPerm === 'none'
                                ? 0
                                : Math.max(5, policy.storageQuotaGb || 15),
                          });
                        }}
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-xs text-slate-900"
                      >
                        {(['admin', 'read_write', 'read_only', 'none'] as CommunityStoragePermission[]).map(
                          (perm) => (
                            <option key={perm} value={perm}>
                              {STORAGE_PERM_LABELS[perm]}
                            </option>
                          ),
                        )}
                      </select>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <select
                        value={policy.storageAccess === 'none' ? 0 : policy.storageQuotaGb}
                        disabled={isOwner || policy.storageAccess === 'none'}
                        onChange={(e) =>
                          onUpdateTierEntitlement(zone.id, tier, {
                            storageQuotaGb: Number(e.target.value),
                          })
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-xs font-mono tabular-nums text-slate-900"
                      >
                        {STORAGE_QUOTA_OPTIONS.map((gb) => (
                          <option key={gb} value={gb}>
                            {gb === 0 ? '0 GB' : `${gb} GB`}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <select
                        value={policy.canInvokeSkillsMcp ? policy.dailySkillCallsLimit : 0}
                        disabled={isOwner}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          onUpdateTierEntitlement(zone.id, tier, {
                            canInvokeSkillsMcp: val > 0,
                            dailySkillCallsLimit: val,
                          });
                        }}
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-xs font-mono tabular-nums text-slate-900"
                      >
                        {SKILL_CALL_OPTIONS.map((cnt) => (
                          <option key={cnt} value={cnt}>
                            {cnt === 0 ? '禁止调用' : `${cnt.toLocaleString()} 次/日`}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Open Collaboration & Service Market Qualification Rights */}
      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900">
            二、基础设施共享权与服务市场接单资格
          </span>
          <span className="text-[11px] text-slate-400">
            控制哪些成员可向社区贡献基础设施，以及谁可在服务市场上架 Agent 或以 FDE/AIBuilder 身份承接项目
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 px-4">成员层级</th>
                <th className="py-2.5 px-3">贡献空间基础设施进社区</th>
                <th className="py-2.5 px-3">服务市场上架 Agent</th>
                <th className="py-2.5 px-3">FDE / AIBuilder 挂牌接项目</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {(['owner', 'core', 'member'] as SpaceMemberRole[]).map((tier) => {
                const policy = entitlements[tier];
                const meta = TIER_META[tier];
                const isOwner = tier === 'owner';
                const canContribute = Boolean(policy.canContributeResources ?? (tier !== 'member'));
                const canAcceptOrders = Boolean(policy.canAcceptProjectOrders ?? (tier !== 'member'));

                return (
                  <tr key={tier} className="hover:bg-slate-50/40 transition-colors">
                    <td className="py-3 px-4">
                      <span className={`font-bold ${meta.accentTextCls}`}>{meta.label}</span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 ml-1.5">
                        · {tierMemberCounts[tier]} 人
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() =>
                          onUpdateTierEntitlement(zone.id, tier, {
                            canContributeResources: !canContribute,
                          })
                        }
                        className={`h-7 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          isOwner ? 'cursor-default opacity-80' : 'cursor-pointer'
                        } ${
                          canContribute
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {canContribute ? '允许共享接入' : '仅使用 · 不可挂载'}
                      </button>
                    </td>

                    <td className="py-3 px-3">
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() =>
                          onUpdateTierEntitlement(zone.id, tier, {
                            canPublishAgents: !policy.canPublishAgents,
                          })
                        }
                        className={`h-7 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          isOwner ? 'cursor-default opacity-80' : 'cursor-pointer'
                        } ${
                          policy.canPublishAgents
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {policy.canPublishAgents ? '允许上架 Agent' : '需主理层代发'}
                      </button>
                    </td>

                    <td className="py-3 px-3">
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() =>
                          onUpdateTierEntitlement(zone.id, tier, {
                            canAcceptProjectOrders: !canAcceptOrders,
                          })
                        }
                        className={`h-7 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          isOwner ? 'cursor-default opacity-80' : 'cursor-pointer'
                        } ${
                          canAcceptOrders
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {canAcceptOrders ? '允许挂牌接项目' : '需主理认证后开放'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 flex items-start gap-2 leading-relaxed">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>
            资产权属保护：核心成员将个人空间节点、存储或 Skills 共享接入本社区后，仍永久保留其资产的随时撤回权与停用权；社区对外服务市场仅暴露认证通过的 Agents、FDE/AIBuilder 与精选项目，绝不对外暴露社区内部基础设施。
          </span>
        </div>
      </div>
    </div>
  );
}
