import { useMemo, useState, type FormEvent } from 'react';
import {
  Blocks,
  Check,
  Cpu,
  Download,
  Lock,
  Plus,
  ReceiptText,
} from 'lucide-react';
import type {
  AgentCategory,
  CommunityResourceAccessLevel,
  CommunityResourceKind,
  CommunityZone,
  ExpertAgent,
  MarketSkill,
  SkillKind,
  SkillOrigin,
} from '../../types/agentnexus';
import {
  formatAgentDisplayName,
  getSkillPurchasePricing,
} from '../shared/EntityIdentity';
import { EmptyStateCard, ModalShell } from '../shared/UiPrimitives';
import { ResourceCommunityGrantsBar } from './ResourceCommunityGrantsBar';

const CATEGORY_LABELS: Record<AgentCategory, string> = {
  engineering: '开发工程',
  product: '产品策划',
  design: '交互与视觉',
  architecture: '架构与安全',
  qa: '测试与验收',
  media: '内容与增长',
};

const KIND_LABELS: Record<SkillKind, { label: string; cls: string }> = {
  skill: { label: 'Skill', cls: 'text-blue-700' },
  mcp: { label: 'MCP', cls: 'text-indigo-700' },
  workflow: { label: '工作流', cls: 'text-emerald-700' },
};

const ORIGIN_LABELS: Record<SkillOrigin, { label: string; cls: string }> = {
  platform: { label: '平台统一', cls: 'text-sky-700' },
  custom: { label: '空间自建', cls: 'text-violet-700' },
};

function resolveSkillOrigin(skill: MarketSkill): SkillOrigin {
  if (skill.origin === 'custom') return 'custom';
  if (skill.authorName.includes('（我）')) return 'custom';
  return 'platform';
}

interface SpaceSkillsPanelProps {
  mode: 'list' | 'purchase';
  skills: MarketSkill[];
  purchasedSkillIds: string[];
  privateAgents: ExpertAgent[];
  searchKeyword: string;
  categoryFilter: 'all' | AgentCategory;
  kindFilter: 'all' | SkillKind;
  originFilter: 'all' | SkillOrigin;
  createDrawerOpen: boolean;
  onChangeCreateDrawerOpen: (open: boolean) => void;
  onOpenPurchasePage: () => void;
  onReturnToList: () => void;
  onAcquireSkill: (skillId: string, skillName?: string) => void;
  onCreateSpaceSkill: (input: {
    name: string;
    summary: string;
    kind: SkillKind;
    category: AgentCategory;
    mcpEndpoint?: string;
    billingNote?: string;
    compatibleRuntimes?: string[];
    bindAgentIds?: string[];
  }) => string;
  onJumpToAgents?: () => void;
  onJumpToCommunityMarket?: () => void;
  zones?: CommunityZone[];
  onGrantToCommunity?: (
    zoneId: string,
    input: {
      resourceKind: CommunityResourceKind;
      resourceId: string;
      accessLevel: CommunityResourceAccessLevel;
      quotaNote?: string;
    },
  ) => void;
  onJumpToCommunityResources?: (zoneId: string) => void;
}

export function SpaceSkillsPanel({
  mode,
  skills,
  purchasedSkillIds,
  privateAgents,
  searchKeyword,
  categoryFilter,
  kindFilter,
  originFilter,
  createDrawerOpen,
  onChangeCreateDrawerOpen,
  onOpenPurchasePage,
  onReturnToList,
  onAcquireSkill,
  onCreateSpaceSkill,
  zones = [],
  onGrantToCommunity,
  onJumpToCommunityResources,
}: SpaceSkillsPanelProps) {
  // Create custom Space Skill/MCP Drawer State (strictly space-private infrastructure)
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<SkillKind>('skill');
  const [newCategory, setNewCategory] = useState<AgentCategory>('engineering');
  const [newSummary, setNewSummary] = useState('');
  const [newMcpEndpoint, setNewMcpEndpoint] = useState('');
  const [newBillingNote, setNewBillingNote] = useState('');

  const importedSet = useMemo(() => new Set(purchasedSkillIds), [purchasedSkillIds]);

  const spaceSkills = useMemo(
    () => skills.filter((s) => importedSet.has(s.id) || resolveSkillOrigin(s) === 'custom'),
    [importedSet, skills],
  );

  // Unified Platform Infrastructure Catalog: platform-maintained skills & MCPs (non-shareable / non-tradable)
  const platformCatalog = useMemo(
    () => skills.filter((s) => !s.isPrivate && resolveSkillOrigin(s) === 'platform'),
    [skills],
  );

  const originStats = useMemo(() => {
    let platform = 0;
    let custom = 0;
    spaceSkills.forEach((s) => {
      if (resolveSkillOrigin(s) === 'custom') custom += 1;
      else platform += 1;
    });
    return { platform, custom };
  }, [spaceSkills]);

  const equippedAgentCount = useMemo(
    () => privateAgents.filter((a) => (a.installedSkillIds || []).length > 0).length,
    [privateAgents],
  );

  const availableToImportCount = useMemo(
    () => platformCatalog.filter((s) => !importedSet.has(s.id)).length,
    [importedSet, platformCatalog],
  );

  const q = searchKeyword.trim().toLowerCase();

  const matchesFilters = (s: MarketSkill, ignoreOriginFilter = false) => {
    if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
    if (kindFilter !== 'all' && s.kind !== kindFilter) return false;
    if (!ignoreOriginFilter && originFilter !== 'all' && resolveSkillOrigin(s) !== originFilter) {
      return false;
    }
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q) ||
      s.authorName.toLowerCase().includes(q) ||
      CATEGORY_LABELS[s.category].toLowerCase().includes(q) ||
      (s.mcpEndpoint || '').toLowerCase().includes(q) ||
      (s.billingNote || '').toLowerCase().includes(q)
    );
  };

  const filteredSpaceSkills = useMemo(
    () => spaceSkills.filter((s) => matchesFilters(s, false)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spaceSkills, categoryFilter, kindFilter, originFilter, q],
  );

  const filteredPlatformCatalog = useMemo(
    () => platformCatalog.filter((s) => matchesFilters(s, true)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [platformCatalog, categoryFilter, kindFilter, q],
  );

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateSpaceSkill({
      name: newName.trim(),
      summary: newSummary.trim(),
      kind: newKind,
      category: newCategory,
      mcpEndpoint: newKind === 'mcp' ? newMcpEndpoint.trim() || undefined : undefined,
      billingNote: newKind === 'mcp' ? newBillingNote.trim() || undefined : undefined,
    });
    setNewName('');
    setNewSummary('');
    setNewMcpEndpoint('');
    setNewBillingNote('');
    onChangeCreateDrawerOpen(false);
  };

  /* ================= SECONDARY PAGE: UNIFIED PLATFORM SKILLS / MCP CATALOG ================= */
  if (mode === 'purchase') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="text-slate-900">平台统一 Skills / MCP 基础设施库</strong>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>
              共 <strong className="font-mono tabular-nums text-slate-900">{platformCatalog.length}</strong> 项（可引入{' '}
              <strong className="font-mono tabular-nums text-blue-700">{availableToImportCount}</strong> 项）
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>平台统一托管，空间免费引入无需购买，不可对外分享/交易；MCP 调用费用由服务自身结算</span>
          </div>
        </div>

        {filteredPlatformCatalog.length === 0 ? (
          <EmptyStateCard
            compact
            description="当前筛选下暂无匹配的平台 Skills / MCP"
          />
        ) : (
          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden mb-16">
            <div className="hidden @[900px]:grid @[900px]:grid-cols-[minmax(300px,380px)_minmax(0,1fr)_188px] @[900px]:items-center @[900px]:gap-6 px-5 py-2.5 bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
              <div>Skill / MCP 概要</div>
              <div>核心能力、适配底座与计费说明</div>
              <div className="text-right">计费与引入</div>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredPlatformCatalog.map((skill) => {
                const origin = resolveSkillOrigin(skill);
                const originMeta = ORIGIN_LABELS[origin];
                const kindMeta = KIND_LABELS[skill.kind];
                const pricing = getSkillPurchasePricing(skill);
                const isImported = importedSet.has(skill.id);

                return (
                  <div
                    key={skill.id}
                    className="px-5 py-4 grid grid-cols-1 @[900px]:grid-cols-[minmax(300px,380px)_minmax(0,1fr)_188px] @[900px]:items-center gap-4 @[900px]:gap-6 hover:bg-slate-50/60 transition-colors"
                  >
                    {/* Left: Skill Summary */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                        <Blocks className="w-4 h-4 text-blue-600" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="text-sm font-bold text-slate-900">{skill.name}</h3>
                          <span className={`text-xs font-semibold ${kindMeta.cls}`}>
                            {kindMeta.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                          <span className={`font-semibold ${originMeta.cls}`}>{originMeta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[skill.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{skill.version}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono truncate">{skill.slug}</span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2 pt-0.5 leading-relaxed">
                          {skill.summary}
                        </p>
                      </div>
                    </div>

                    {/* Middle: Highlights, Compatible Runtimes & Billing Note */}
                    <div className="min-w-0 space-y-1.5 text-xs">
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {skill.highlights.slice(0, 2).map((h, idx) => (
                          <li key={idx} className="leading-snug">
                            {h}
                          </li>
                        ))}
                      </ul>
                      <div className="text-[11px] text-slate-400 font-mono">
                        适配底座：{skill.compatibleRuntimes.join(' / ')}
                        {skill.mcpEndpoint ? ` · ${skill.mcpEndpoint}` : ''}
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                        <ReceiptText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{pricing.licenseLabel}</span>
                      </div>
                    </div>

                    {/* Right: Self-Billing / Free Import CTA */}
                    <div className="flex @[900px]:flex-col @[900px]:items-end items-center justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            pricing.isMcpSelfBilled
                              ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          }`}
                        >
                          {pricing.priceLabel}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {pricing.isMcpSelfBilled ? '空间免费接入 · 按 MCP 结算' : '空间免费引入 · 无需购买'}
                        </div>
                      </div>

                      {isImported ? (
                        <button
                          type="button"
                          onClick={onReturnToList}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>已引入 · 返回空间库</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAcquireSkill(skill.id, skill.name)}
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>引入到空间</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ================= PRIMARY PAGE: MY SPACE SKILLS / MCP UNIFIED LIST ================= */
  return (
    <div className="space-y-4">
      {/* Concise Single-Line Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            空间已引入 <strong className="font-mono tabular-nums text-slate-900">{spaceSkills.length}</strong> 项
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            平台统一 {originStats.platform} · 空间自建 {originStats.custom}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>
            已有 <strong className="font-mono tabular-nums text-slate-900">{equippedAgentCount}/{privateAgents.length}</strong> 位自建 Agent 加载
          </span>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
          共 {filteredSpaceSkills.length} 项能力包
        </span>
      </div>

      {/* Unified Bordered List: Left = Skill Summary, Right = Runtime Spec, Loaded Agents & Billing */}
      {filteredSpaceSkills.length === 0 ? (
        <EmptyStateCard
          title="当前筛选下暂无空间 Skills / MCP"
          description="可新建本空间私有能力包，或从平台统一基础设施库免费引入 Skills / MCP（不可对外分享/交易，MCP 费用由服务自身结算）。"
          action={
            <>
              <button
                type="button"
                onClick={() => onChangeCreateDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>自建 Skill / MCP</span>
              </button>
              <button
                type="button"
                onClick={onOpenPurchasePage}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>引入平台 Skills</span>
              </button>
            </>
          }
        />
      ) : (
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden mb-16">
          {/* Desktop Column Header */}
          <div className="hidden @[900px]:grid @[900px]:grid-cols-[minmax(290px,360px)_minmax(0,1fr)] @[900px]:items-center @[900px]:gap-6 px-5 py-2.5 bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
            <div>Skill / MCP 概要</div>
            <div>适配规格、加载概览与计费说明</div>
          </div>

          <div className="divide-y divide-slate-200">
            {filteredSpaceSkills.map((skill) => {
              const origin = resolveSkillOrigin(skill);
              const originMeta = ORIGIN_LABELS[origin];
              const kindMeta = KIND_LABELS[skill.kind];
              const pricing = getSkillPurchasePricing(skill);
              const boundAgents = privateAgents.filter((a) =>
                (a.installedSkillIds || []).includes(skill.id),
              );
              const isCustom = origin === 'custom';

              return (
                <div
                  key={skill.id}
                  className="px-5 py-4 grid grid-cols-1 @[900px]:grid-cols-[minmax(290px,360px)_minmax(0,1fr)] gap-4 @[900px]:gap-6 hover:bg-slate-50/40 transition-colors"
                >
                  {/* LEFT COLUMN: Skill / MCP Summary */}
                  <div className="min-w-0 flex items-start gap-3 @[900px]:pr-4 @[900px]:border-r @[900px]:border-slate-100">
                    <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                      <Blocks className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{skill.name}</h3>
                        <span className={`text-xs font-semibold ${kindMeta.cls}`}>
                          {kindMeta.label}
                        </span>
                        <span
                          className={`px-1.5 py-[1px] rounded text-[10px] font-semibold border ${
                            pricing.isMcpSelfBilled
                              ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          }`}
                        >
                          {pricing.priceLabel}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className={`font-semibold ${originMeta.cls}`}>{originMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[skill.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{skill.version}</span>
                      </div>

                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {skill.summary}
                      </p>

                      <div className="text-[11px] text-slate-400 font-mono truncate">
                        {skill.slug}
                        {isCustom ? ' · 空间私有基础设施' : ' · 平台统一托管'}
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Spec, Loaded Agents Summary & Billing Note */}
                  <div className="min-w-0 flex flex-col justify-between gap-2.5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="inline-flex items-center gap-1.5 text-xs min-w-0">
                          <Cpu className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="font-semibold text-slate-800 whitespace-nowrap">
                            已加载 Agent（<span className="font-mono tabular-nums">{boundAgents.length}</span>）
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs text-slate-600 truncate">
                            {boundAgents.length > 0
                              ? boundAgents
                                  .map((ag) =>
                                    formatAgentDisplayName(
                                      ag.handle,
                                      ag.runtimeAgent,
                                      ag.defaultModel,
                                    ),
                                  )
                                  .join('、')
                              : '暂未加载到任何自建 Agent'}
                          </span>
                        </div>
                      </div>

                      {/* Highlights, Compatible Runtimes & MCP Self-Billing Info */}
                      <div className="space-y-1 text-xs text-slate-600">
                        {skill.highlights[0] && (
                          <p className="truncate text-slate-600">{skill.highlights[0]}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="font-mono">
                            适配底座：{skill.compatibleRuntimes.join(' / ')}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono truncate">{skill.installCommand}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <ReceiptText className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{pricing.licenseLabel}</span>
                          </span>
                          {skill.mcpEndpoint && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="font-mono text-slate-400 truncate">
                                {skill.mcpEndpoint}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Clean Unboxed Footer Line */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate">
                        {isCustom ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>空间私有基础设施 · 不可对外分享或交易</span>
                          </span>
                        ) : (
                          <span>平台统一托管维护 · 空间免费引入 · 不可二次分享/交易</span>
                        )}
                      </span>
                      <span className="shrink-0">
                        在「协同 → Agents」中可按需加载或卸载
                      </span>
                    </div>
                    <ResourceCommunityGrantsBar
                      resourceKind="skill"
                      resourceId={skill.id}
                      zones={zones}
                      onGrantToCommunity={onGrantToCommunity}
                      onJumpToCommunityResources={onJumpToCommunityResources}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: Create Team Self-Built Skill / MCP */}
      <ModalShell
        open={createDrawerOpen}
        onClose={() => onChangeCreateDrawerOpen(false)}
        icon={<Blocks className="w-4 h-4 text-blue-600" />}
        title="新建自建 Skill / MCP"
        subtitle="封装团队沉淀的规范、工作流或接入自建 MCP 服务，添加后可在「Agents」管理中按需加载。"
        maxWidthClass="max-w-lg"
        onSubmit={handleCreateSubmit}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                onChangeCreateDrawerOpen(false);
                onOpenPurchasePage();
              }}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              从平台能力库引入 →
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onChangeCreateDrawerOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer whitespace-nowrap"
              >
                保存至空间基础设施
              </button>
            </div>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">能力名称 *</span>
            <input
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="如：React 组件性能巡检 Skill / 内部工单 MCP"
              className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">资源形态</span>
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as SkillKind)}
                className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none"
              >
                <option value="skill">Skill（指令/规范）</option>
                <option value="mcp">MCP（工具协议）</option>
                <option value="workflow">工作流套件</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">适配专业类目</span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as AgentCategory)}
                className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none"
              >
                {(Object.keys(CATEGORY_LABELS) as AgentCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {newKind === 'mcp' && (
            <div className="rounded-xl bg-amber-50/60 border border-amber-200/75 p-3 space-y-2.5">
              <div className="text-[11px] font-medium text-amber-900">
                MCP 接入空间无需购买，实际调用产生的 API / Token 费用由该 MCP 服务自身独立结算。
              </div>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-700">
                  MCP Endpoint（选填）
                </span>
                <input
                  type="text"
                  value={newMcpEndpoint}
                  onChange={(e) => setNewMcpEndpoint(e.target.value)}
                  placeholder="例：https://mcp.internal.company/sse"
                  className="mt-1 w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-700">
                  MCP 计费说明（选填）
                </span>
                <input
                  type="text"
                  value={newBillingNote}
                  onChange={(e) => setNewBillingNote(e.target.value)}
                  placeholder="例：空间免费接入，按内部服务或第三方 API Key 自身计费"
                  className="mt-1 w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </label>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">功能说明与交付规范</span>
            <textarea
              rows={3}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="描述该 Skill / MCP 解决什么问题、包含哪些工具或约束规则..."
              className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
            />
          </label>

          <div className="flex items-start gap-2 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              自建 Skill / MCP 属于本空间私有基础设施，仅限空间内 Agent 调用，不支持对外分享或交易。
            </span>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
