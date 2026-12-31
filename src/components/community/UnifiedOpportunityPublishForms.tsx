import type {
  CommunityEventFormat,
  CommunityPresenceMode,
  CommunityProductCategory,
  CommunityZone,
  ProductRecruitMode,
  ServiceMode,
} from '../../types/agentnexus';
import {
  RECRUIT_TARGET_ROLES,
  type CrowdfundSourceType,
  type RecruitSourceType,
  type RecruitTargetAudience,
} from '../../services/marketCatalog';

const RECRUIT_SOURCE_TABS: { id: RecruitSourceType; label: string }[] = [
  { id: 'project', label: '项目' },
  { id: 'product', label: '产品' },
  { id: 'community', label: '社区' },
];

const CROWDFUND_SOURCE_TABS: { id: CrowdfundSourceType; label: string }[] = [
  { id: 'product', label: '产品' },
  { id: 'event', label: '活动（满人生效）' },
];

const PRODUCT_CATEGORY_LABELS: Record<CommunityProductCategory, string> = {
  dev_tool: '开发工具',
  agent_platform: 'Agent 平台',
  productivity: '效率工具',
  vertical_ai: '垂直行业 AI',
  open_source: '开源项目',
};

export interface UnifiedRecruitPublishFormProps {
  sourceType: RecruitSourceType;
  onChangeSourceType: (next: RecruitSourceType) => void;
  targetAudiences: RecruitTargetAudience[];
  onToggleTargetAudience: (role: RecruitTargetAudience) => void;

  // Project recruit fields
  projServiceMode: 'any' | ServiceMode;
  onChangeProjServiceMode: (mode: 'any' | ServiceMode) => void;
  projTitle: string;
  onChangeProjTitle: (val: string) => void;
  projSummary: string;
  onChangeProjSummary: (val: string) => void;
  projBudget: string;
  onChangeProjBudget: (val: string) => void;
  projDays: string;
  onChangeProjDays: (val: string) => void;
  projRoles: string;
  onChangeProjRoles: (val: string) => void;

  // Product recruit fields
  prodName: string;
  onChangeProdName: (val: string) => void;
  prodCategory: CommunityProductCategory;
  onChangeProdCategory: (cat: CommunityProductCategory) => void;
  prodTagline: string;
  onChangeProdTagline: (val: string) => void;
  prodSummary: string;
  onChangeProdSummary: (val: string) => void;
  prodRecruitModes: ProductRecruitMode[];
  onToggleProdRecruitMode: (mode: ProductRecruitMode) => void;
  prodRecruitReward: string;
  onChangeProdRecruitReward: (val: string) => void;
  prodRecruitSlots: string;
  onChangeProdRecruitSlots: (val: string) => void;

  // Community recruit fields
  managedPrivateZones: CommunityZone[];
  commZoneId: string;
  onChangeCommZoneId: (id: string) => void;
  commPresence: CommunityPresenceMode;
  onChangeCommPresence: (mode: CommunityPresenceMode) => void;
  commCity: string;
  onChangeCommCity: (val: string) => void;
  commSlots: string;
  onChangeCommSlots: (val: string) => void;
  commPitch: string;
  onChangeCommPitch: (val: string) => void;
}

export function UnifiedRecruitPublishForm({
  sourceType,
  onChangeSourceType,
  targetAudiences,
  onToggleTargetAudience,
  projServiceMode,
  onChangeProjServiceMode,
  projTitle,
  onChangeProjTitle,
  projSummary,
  onChangeProjSummary,
  projBudget,
  onChangeProjBudget,
  projDays,
  onChangeProjDays,
  projRoles,
  onChangeProjRoles,
  prodName,
  onChangeProdName,
  prodCategory,
  onChangeProdCategory,
  prodTagline,
  onChangeProdTagline,
  prodSummary,
  onChangeProdSummary,
  prodRecruitModes,
  onToggleProdRecruitMode,
  prodRecruitReward,
  onChangeProdRecruitReward,
  prodRecruitSlots,
  onChangeProdRecruitSlots,
  managedPrivateZones,
  commZoneId,
  onChangeCommZoneId,
  commPresence,
  onChangeCommPresence,
  commCity,
  onChangeCommCity,
  commSlots,
  onChangeCommSlots,
  commPitch,
  onChangeCommPitch,
}: UnifiedRecruitPublishFormProps) {
  return (
    <div className="space-y-3.5">
      {/* Row 1: 发起主体 + 招募对象 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">发起主体 *</label>
          <div className="grid grid-cols-3 gap-1.5">
            {RECRUIT_SOURCE_TABS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeSourceType(opt.id)}
                className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  sourceType === opt.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            招募对象（可多选）*
          </label>
          <div className="grid grid-cols-4 gap-1">
            {RECRUIT_TARGET_ROLES.map((role) => {
              const active = targetAudiences.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onToggleTargetAudience(role)}
                  className={`h-9 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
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

      {sourceType === 'project' && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">协作方式 *</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'human-agent', label: '项目外包' },
                  { id: 'pure-agent', label: 'Agent 派驻' },
                  { id: 'any', label: '外包 / 共创均可' },
                ] as { id: 'any' | ServiceMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeProjServiceMode(opt.id)}
                  className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    projServiceMode === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">招募标题 *</label>
            <input
              type="text"
              required
              value={projTitle}
              onChange={(e) => onChangeProjTitle(e.target.value)}
              placeholder="例：SaaS 多租户 Stripe 计费与 Webhook 自动对账模块"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              交付范围与验收标准 *
            </label>
            <textarea
              required
              rows={3}
              value={projSummary}
              onChange={(e) => onChangeProjSummary(e.target.value)}
              placeholder="说明项目目标、交付产物、技术栈与验收方式"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                预算（USD）*
              </label>
              <input
                type="number"
                min={0}
                value={projBudget}
                onChange={(e) => onChangeProjBudget(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                预计周期（天）*
              </label>
              <input
                type="number"
                min={1}
                value={projDays}
                onChange={(e) => onChangeProjDays(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                细分角色补充
              </label>
              <input
                type="text"
                value={projRoles}
                onChange={(e) => onChangeProjRoles(e.target.value)}
                placeholder="全栈, QA"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {sourceType === 'product' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">产品名称 *</label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => onChangeProdName(e.target.value)}
                placeholder="例：TraceBench"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">产品方向</label>
              <select
                value={prodCategory}
                onChange={(e) => onChangeProdCategory(e.target.value as CommunityProductCategory)}
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
              >
                {(Object.keys(PRODUCT_CATEGORY_LABELS) as CommunityProductCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {PRODUCT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">合作方式 *</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'co_builder', label: '共创研发 / 联创合伙' },
                  { id: 'distributor', label: '分销推广 / 增长合作' },
                ] as { id: ProductRecruitMode; label: string }[]
              ).map((opt) => {
                const active = prodRecruitModes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onToggleProdRecruitMode(opt.id)}
                    className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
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
              一句话产品定位 *
            </label>
            <input
              type="text"
              required
              value={prodTagline}
              onChange={(e) => onChangeProdTagline(e.target.value)}
              placeholder="例：面向多 Agent 协作链路的回归评测与成本监控面板"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              招募说明与协作目标 *
            </label>
            <textarea
              required
              rows={2}
              value={prodSummary}
              onChange={(e) => onChangeProdSummary(e.target.value)}
              placeholder="说明希望招募的 OPC / FDE / AIBuilder 负责什么模块或渠道增长"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                合作回报 / 分成权益 *
              </label>
              <input
                type="text"
                required
                value={prodRecruitReward}
                onChange={(e) => onChangeProdRecruitReward(e.target.value)}
                placeholder="例：分销 30% 分成 · 共创署名与期权激励"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">开放席位</label>
              <input
                type="number"
                min={1}
                value={prodRecruitSlots}
                onChange={(e) => onChangeProdRecruitSlots(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {sourceType === 'community' && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              发起招募的社区 *
            </label>
            <select
              value={commZoneId}
              onChange={(e) => onChangeCommZoneId(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
            >
              {managedPrivateZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} · 主理人 {z.principalName}（{z.memberCount} 人）
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">空间形态</label>
              <select
                value={commPresence}
                onChange={(e) => onChangeCommPresence(e.target.value as CommunityPresenceMode)}
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="online">纯线上</option>
                <option value="offline">线下实体</option>
                <option value="hybrid">线上线下混合</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">所在城市 *</label>
              <input
                type="text"
                required
                value={commCity}
                onChange={(e) => onChangeCommCity(e.target.value)}
                placeholder="例：上海 · 张江"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">招募席位</label>
              <input
                type="number"
                min={1}
                value={commSlots}
                onChange={(e) => onChangeCommSlots(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              社区招募说明与可提供资源 *
            </label>
            <textarea
              required
              rows={3}
              value={commPitch}
              onChange={(e) => onChangeCommPitch(e.target.value)}
              placeholder="说明社区面向 OPC / FDE / AIBuilder 招募的共建方向，以及提供的工位、算力或订单机会"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export interface UnifiedCrowdfundPublishFormProps {
  sourceType: CrowdfundSourceType;
  onChangeSourceType: (next: CrowdfundSourceType) => void;

  // Product crowdfund fields
  prodName: string;
  onChangeProdName: (val: string) => void;
  prodCategory: CommunityProductCategory;
  onChangeProdCategory: (cat: CommunityProductCategory) => void;
  prodTagline: string;
  onChangeProdTagline: (val: string) => void;
  prodSummary: string;
  onChangeProdSummary: (val: string) => void;
  prodUrl: string;
  onChangeProdUrl: (val: string) => void;
  prodPricing: '开源免费' | 'Freemium' | '商业订阅';
  onChangeProdPricing: (val: '开源免费' | 'Freemium' | '商业订阅') => void;
  prodRecruitReward: string;
  onChangeProdRecruitReward: (val: string) => void;
  prodRecruitSlots: string;
  onChangeProdRecruitSlots: (val: string) => void;

  // Event threshold crowdfund fields
  evTitle: string;
  onChangeEvTitle: (val: string) => void;
  evFormat: CommunityEventFormat;
  onChangeEvFormat: (val: CommunityEventFormat) => void;
  evThreshold: string;
  onChangeEvThreshold: (val: string) => void;
  evCapacity: string;
  onChangeEvCapacity: (val: string) => void;
  evStartTime: string;
  onChangeEvStartTime: (val: string) => void;
  evLocation: string;
  onChangeEvLocation: (val: string) => void;
  evPriceCny: string;
  onChangeEvPriceCny: (val: string) => void;
  evSummary: string;
  onChangeEvSummary: (val: string) => void;
}

export function UnifiedCrowdfundPublishForm({
  sourceType,
  onChangeSourceType,
  prodName,
  onChangeProdName,
  prodCategory,
  onChangeProdCategory,
  prodTagline,
  onChangeProdTagline,
  prodSummary,
  onChangeProdSummary,
  prodUrl,
  onChangeProdUrl,
  prodPricing,
  onChangeProdPricing,
  prodRecruitReward,
  onChangeProdRecruitReward,
  prodRecruitSlots,
  onChangeProdRecruitSlots,
  evTitle,
  onChangeEvTitle,
  evFormat,
  onChangeEvFormat,
  evThreshold,
  onChangeEvThreshold,
  evCapacity,
  onChangeEvCapacity,
  evStartTime,
  onChangeEvStartTime,
  evLocation,
  onChangeEvLocation,
  evPriceCny,
  onChangeEvPriceCny,
  evSummary,
  onChangeEvSummary,
}: UnifiedCrowdfundPublishFormProps) {
  return (
    <div className="space-y-3.5">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">众筹标的 *</label>
        <div className="grid grid-cols-2 gap-1.5">
          {CROWDFUND_SOURCE_TABS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeSourceType(opt.id)}
              className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                sourceType === opt.id
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {sourceType === 'product' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">产品名称 *</label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => onChangeProdName(e.target.value)}
                placeholder="例：TraceBench"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">产品方向</label>
              <select
                value={prodCategory}
                onChange={(e) => onChangeProdCategory(e.target.value as CommunityProductCategory)}
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
              >
                {(Object.keys(PRODUCT_CATEGORY_LABELS) as CommunityProductCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {PRODUCT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">一句话定位 *</label>
            <input
              type="text"
              required
              value={prodTagline}
              onChange={(e) => onChangeProdTagline(e.target.value)}
              placeholder="例：面向多 Agent 协作链路的回归评测与成本监控面板"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                早鸟回报 / 内测权益 *
              </label>
              <input
                type="text"
                required
                value={prodRecruitReward}
                onChange={(e) => onChangeProdRecruitReward(e.target.value)}
                placeholder="例：早鸟终身 Pro 权益 + 优先功能共创"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">目标席位</label>
              <input
                type="number"
                min={5}
                value={prodRecruitSlots}
                onChange={(e) => onChangeProdRecruitSlots(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">定价模式</label>
              <select
                value={prodPricing}
                onChange={(e) =>
                  onChangeProdPricing(e.target.value as '开源免费' | 'Freemium' | '商业订阅')
                }
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="开源免费">开源免费</option>
                <option value="Freemium">Freemium</option>
                <option value="商业订阅">商业订阅</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                产品链接 / Demo（可选）
              </label>
              <input
                type="url"
                value={prodUrl}
                onChange={(e) => onChangeProdUrl(e.target.value)}
                placeholder="https://..."
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              产品介绍与交付计划 *
            </label>
            <textarea
              required
              rows={2}
              value={prodSummary}
              onChange={(e) => onChangeProdSummary(e.target.value)}
              placeholder="说明当前完成度、早鸟版本上线时间与支持者获得的权益"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">活动标题 *</label>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => onChangeEvTitle(e.target.value)}
              placeholder="例：深圳 · 多 Agent 工程交付与企业 FDE 实战工作坊（满 15 人开班）"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                成团生效门槛（人）*
              </label>
              <input
                type="number"
                min={2}
                required
                value={evThreshold}
                onChange={(e) => onChangeEvThreshold(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                人数上限（席）
              </label>
              <input
                type="number"
                min={2}
                value={evCapacity}
                onChange={(e) => onChangeEvCapacity(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                众筹票价（元，0免费）
              </label>
              <input
                type="number"
                min={0}
                value={evPriceCny}
                onChange={(e) => onChangeEvPriceCny(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            达到成团人数门槛后，活动自动生效并确认举办；未达门槛前仅收集意向占位。
          </p>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">活动形式</label>
              <select
                value={evFormat}
                onChange={(e) => onChangeEvFormat(e.target.value as CommunityEventFormat)}
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="workshop_training">实战工作坊</option>
                <option value="offline_meetup">线下交流</option>
                <option value="online_live">线上直播</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">拟定时间 *</label>
              <input
                type="text"
                required
                value={evStartTime}
                onChange={(e) => onChangeEvStartTime(e.target.value)}
                placeholder="例：下周六 14:00 - 17:30"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">拟定地点 *</label>
              <input
                type="text"
                required
                value={evLocation}
                onChange={(e) => onChangeEvLocation(e.target.value)}
                placeholder="例：深圳 · 南山科兴"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              活动内容与成团说明 *
            </label>
            <textarea
              required
              rows={3}
              value={evSummary}
              onChange={(e) => onChangeEvSummary(e.target.value)}
              placeholder="说明分享主题、实战环节与成团条件（达到人数即锁定场地与讲师）"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
