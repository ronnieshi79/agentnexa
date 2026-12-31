import type {
  CommunityPresenceMode,
  CommunityRecruitRole,
  CommunityZone,
  ExpertAgent,
  PrincipalRoleType,
} from '../../types/agentnexus';
import type { ServiceProviderType } from '../../types/serviceOffering';
import {
  SERVICE_PROVIDER_REGISTRY,
  UNIFIED_SERVICE_TAG_PRESETS,
} from '../../services/serviceCatalog';

const PROVIDER_TYPE_TABS: { id: ServiceProviderType; label: string; hint: string }[] = [
  { id: 'agent', label: 'Agents', hint: '数字员工 / 自动化执行' },
  { id: 'expert', label: 'FDE', hint: 'FDE / OPC / AIBuilder' },
  { id: 'community', label: '社区', hint: '入驻 / 工位 / 算力 / 机会' },
];

const EXPERT_IDENTITY_OPTIONS: { id: PrincipalRoleType; label: string }[] = [
  { id: 'fde', label: 'FDE' },
  { id: 'opc', label: 'OPC' },
  { id: 'aibuilder', label: 'AIBuilder' },
];

const COMMUNITY_RECRUIT_ROLES: CommunityRecruitRole[] = ['OPC', 'FDE', 'AIBuilder', 'Agent 团队'];

export interface UnifiedServicePublishFormProps {
  providerType: ServiceProviderType;
  onChangeProviderType: (next: ServiceProviderType) => void;
  customCategoryLabel: string;
  onChangeCustomCategoryLabel: (val: string) => void;
  serviceTitle: string;
  onChangeServiceTitle: (val: string) => void;
  serviceSummary: string;
  onChangeServiceSummary: (val: string) => void;
  serviceTags: string;
  onChangeServiceTags: (val: string) => void;

  // Agent provider binding
  candidateAgents: ExpertAgent[];
  selectedAgentId: string;
  onSelectAgentId: (id: string) => void;

  // FDE / Expert provider & identity
  providerName: string;
  onChangeProviderName: (val: string) => void;
  expertRole: PrincipalRoleType;
  onChangeExpertRole: (role: PrincipalRoleType) => void;
  expertAvailability: string;
  onChangeExpertAvailability: (val: string) => void;

  // Community provider & extras
  managedPrivateZones: CommunityZone[];
  commZoneId: string;
  onChangeCommZoneId: (id: string) => void;
  commPresence: CommunityPresenceMode;
  onChangeCommPresence: (mode: CommunityPresenceMode) => void;
  commCity: string;
  onChangeCommCity: (val: string) => void;
  commHasOffice: boolean;
  onChangeCommHasOffice: (val: boolean) => void;
  commSupportsReg: boolean;
  onChangeCommSupportsReg: (val: boolean) => void;
  commResourceNote: string;
  onChangeCommResourceNote: (val: string) => void;
  commTargetRoles: CommunityRecruitRole[];
  onToggleCommTargetRole: (role: CommunityRecruitRole) => void;
}

export function UnifiedServicePublishForm({
  providerType,
  onChangeProviderType,
  customCategoryLabel,
  onChangeCustomCategoryLabel,
  serviceTitle,
  onChangeServiceTitle,
  serviceSummary,
  onChangeServiceSummary,
  serviceTags,
  onChangeServiceTags,
  candidateAgents,
  selectedAgentId,
  onSelectAgentId,
  providerName,
  onChangeProviderName,
  expertRole,
  onChangeExpertRole,
  expertAvailability,
  onChangeExpertAvailability,
  managedPrivateZones,
  commZoneId,
  onChangeCommZoneId,
  commPresence,
  onChangeCommPresence,
  commCity,
  onChangeCommCity,
  commHasOffice,
  onChangeCommHasOffice,
  commSupportsReg,
  onChangeCommSupportsReg,
  commResourceNote,
  onChangeCommResourceNote,
  commTargetRoles,
  onToggleCommTargetRole,
}: UnifiedServicePublishFormProps) {
  const selectedAgent = candidateAgents.find((a) => a.id === selectedAgentId) || candidateAgents[0];
  const selectedZone =
    managedPrivateZones.find((z) => z.id === commZoneId) || managedPrivateZones[0];
  const tagPresets = UNIFIED_SERVICE_TAG_PRESETS[providerType];
  const currentTags = serviceTags
    .split(/[,，、/]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const titlePlaceholder =
    providerType === 'agent'
      ? '例：全栈研发与 PR 安全审计自动化 Agent 服务'
      : providerType === 'expert'
        ? '例：企业财务 AI 顾问 · 业财自动化与智能对账落地'
        : '例：张江 AI 模力共创空间 · 工位与算力入驻服务';

  const summaryPlaceholder =
    providerType === 'agent'
      ? '说明该 Agent 适用的业务场景、输入输出规范、执行边界与验收标准'
      : providerType === 'expert'
        ? '说明你提供的业务服务范围、交付物、过往实战案例与协作方式'
        : '说明社区长期方向，以及可提供的成员入驻、工位、算力或项目机会资源';

  const handleToggleTag = (tag: string) => {
    const exists = currentTags.includes(tag);
    const next = exists ? currentTags.filter((t) => t !== tag) : [...currentTags, tag];
    onChangeServiceTags(next.join(', '));
  };

  return (
    <div className="space-y-3.5">
      {/* Row 1: 服务大类（AI 方向固定大类） + 服务类目（发布者自定义） */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">服务大类 *</label>
          <div className="grid grid-cols-3 gap-1.5">
            {PROVIDER_TYPE_TABS.map((opt) => {
              const active = providerType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.hint}
                  onClick={() => onChangeProviderType(opt.id)}
                  className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            服务类目（自定义）*
          </label>
          <input
            type="text"
            required
            value={customCategoryLabel}
            onChange={(e) => onChangeCustomCategoryLabel(e.target.value)}
            placeholder={SERVICE_PROVIDER_REGISTRY[providerType].categoryPlaceholder}
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Row 2: 提供者及其身份 */}
      {providerType === 'agent' && (
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            提供者（绑定 Agent 及其运行身份）*
          </label>
          <select
            value={selectedAgentId}
            onChange={(e) => onSelectAgentId(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
          >
            {candidateAgents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.handle} · {a.name}（{a.runtimeAgent}）
                {a.isListedInMarket ? ' [已在架]' : ' [待上架]'}
              </option>
            ))}
          </select>
          {selectedAgent && (
            <p className="text-[11px] text-slate-400">
              提供者身份：{selectedAgent.handle} · {selectedAgent.runtimeAgent} ·{' '}
              {selectedAgent.defaultModel}
            </p>
          )}
        </div>
      )}

      {providerType === 'expert' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              提供者名称 *
            </label>
            <input
              type="text"
              required
              value={providerName}
              onChange={(e) => onChangeProviderName(e.target.value)}
              placeholder="例：林致远 / 个人工作室名称"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              提供者身份 *
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {EXPERT_IDENTITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeExpertRole(opt.id)}
                  className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    expertRole === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {providerType === 'community' && (
        <div className="space-y-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              提供者（关联社区与主理人身份）*
            </label>
            <select
              value={commZoneId}
              onChange={(e) => onChangeCommZoneId(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
            >
              {managedPrivateZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} · 主理人 {z.principalName}（{z.memberCount} 人
                  {z.recruitment?.listedInMarket ? ' · 已上架可更新' : ''}）
                </option>
              ))}
            </select>
            {selectedZone && (
              <p className="text-[11px] text-slate-400 mt-1">
                提供者身份：{selectedZone.principalName} · 社区主理人
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                空间形态 *
              </label>
              <select
                value={commPresence}
                onChange={(e) => {
                  const next = e.target.value as CommunityPresenceMode;
                  onChangeCommPresence(next);
                  onChangeCommHasOffice(next !== 'online');
                }}
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="online">纯线上社区</option>
                <option value="offline">线下实体空间</option>
                <option value="hybrid">线上线下混合</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                所在城市 / 位置 *
              </label>
              <input
                type="text"
                required
                value={commCity}
                onChange={(e) => onChangeCommCity(e.target.value)}
                placeholder="例：上海 · 张江 / 线上分布式"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Row 3: 服务名称 */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">服务名称 *</label>
        <input
          type="text"
          required
          value={serviceTitle}
          onChange={(e) => onChangeServiceTitle(e.target.value)}
          placeholder={titlePlaceholder}
          className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
        />
      </div>

      {/* Row 4: 服务介绍 */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">服务介绍 *</label>
        <textarea
          required
          rows={3}
          value={serviceSummary}
          onChange={(e) => onChangeServiceSummary(e.target.value)}
          placeholder={summaryPlaceholder}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
        />
      </div>

      {/* Row 5: 服务标签 */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          服务标签（逗号分隔，可自由输入）
        </label>
        <input
          type="text"
          value={serviceTags}
          onChange={(e) => onChangeServiceTags(e.target.value)}
          placeholder="自由输入关键词，或点选下方参考标签"
          className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          {tagPresets.map((tag) => {
            const active = currentTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => handleToggleTag(tag)}
                className={`px-2 py-0.5 rounded-md border text-[11px] cursor-pointer transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 6: Minimal type-specific supplement */}
      {providerType === 'expert' && (
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            当前可承接档期（可选）
          </label>
          <input
            type="text"
            value={expertAvailability}
            onChange={(e) => onChangeExpertAvailability(e.target.value)}
            placeholder="例：本周起可承接 1 个项目"
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
      )}

      {providerType === 'community' && (
        <div className="space-y-2.5 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={commHasOffice}
                onChange={(e) => onChangeCommHasOffice(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>提供线下工位</span>
            </label>
            {commHasOffice && (
              <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={commSupportsReg}
                  onChange={(e) => onChangeCommSupportsReg(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>支持工商注册</span>
              </label>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              算力 / 项目机会配套说明（可选）
            </label>
            <input
              type="text"
              value={commResourceNote}
              onChange={(e) => onChangeCommResourceNote(e.target.value)}
              placeholder="例：共享 API Token 池 + 持续派发企业 Agent 交付单"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              欢迎入驻角色
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COMMUNITY_RECRUIT_ROLES.map((role) => {
                const active = commTargetRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => onToggleCommTargetRole(role)}
                    className={`h-7 px-2.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
