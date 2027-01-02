import type {
  CommunityPresenceMode,
  CommunityProductCategory,
  CommunityZone,
  MarketOfferKind,
  OfferBackingType,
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

const PRODUCT_SHELF_TABS: { id: CrowdfundSourceType; label: string }[] = [
  { id: 'crowdfunding', label: '早鸟众筹' },
  { id: 'direct_buy', label: '现货购买' },
  { id: 'free', label: '开源 / 免费' },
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
  prodPriceLabel: string;
  onChangeProdPriceLabel: (val: string) => void;
  prodRecruitReward: string;
  onChangeProdRecruitReward: (val: string) => void;
  prodRecruitSlots: string;
  onChangeProdRecruitSlots: (val: string) => void;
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
  prodPriceLabel,
  onChangeProdPriceLabel,
  prodRecruitReward,
  onChangeProdRecruitReward,
  prodRecruitSlots,
  onChangeProdRecruitSlots,
}: UnifiedCrowdfundPublishFormProps) {
  return (
    <div className="space-y-3.5">
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          产品上架形式（虚拟产品 / AI 产品）*
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {PRODUCT_SHELF_TABS.map((opt) => (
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

        {sourceType === 'crowdfunding' ? (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                早鸟众筹价 *
              </label>
              <input
                type="text"
                required
                value={prodPriceLabel}
                onChange={(e) => onChangeProdPriceLabel(e.target.value)}
                placeholder="例：$19/月 早鸟"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                早鸟回报 / 权益 *
              </label>
              <input
                type="text"
                required
                value={prodRecruitReward}
                onChange={(e) => onChangeProdRecruitReward(e.target.value)}
                placeholder="例：终身 Pro 折扣"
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
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {sourceType === 'free' ? '授权说明' : '售价 / 订阅报价 *'}
              </label>
              <input
                type="text"
                required={sourceType === 'direct_buy'}
                value={sourceType === 'free' ? '开源免费' : prodPriceLabel}
                disabled={sourceType === 'free'}
                onChange={(e) => onChangeProdPriceLabel(e.target.value)}
                placeholder="例：$99 买断 / ¥299/月"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">定价模式</label>
              <select
                value={sourceType === 'free' ? '开源免费' : prodPricing}
                disabled={sourceType === 'free'}
                onChange={(e) =>
                  onChangeProdPricing(e.target.value as '开源免费' | 'Freemium' | '商业订阅')
                }
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 bg-white disabled:bg-slate-50 disabled:text-slate-500 focus:border-slate-400 focus:outline-none"
              >
                <option value="商业订阅">商业订阅 / 买断</option>
                <option value="Freemium">Freemium</option>
                <option value="开源免费">开源免费</option>
              </select>
            </div>
          </div>
        )}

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

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            产品介绍与交付说明 *
          </label>
          <textarea
            required
            rows={2}
            value={prodSummary}
            onChange={(e) => onChangeProdSummary(e.target.value)}
            placeholder={
              sourceType === 'crowdfunding'
                ? '说明当前完成度、早鸟版本上线时间与支持者获得的权益'
                : '说明产品核心能力、交付形式（SaaS / SDK / 私有化部署）与包含权益'
            }
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}

export interface OfferBackingCandidate {
  id: string;
  name: string;
  subtitle?: string;
  url?: string;
}

const OFFER_BACKING_TABS: { id: OfferBackingType; label: string }[] = [
  { id: 'product', label: '产品' },
  { id: 'project', label: '项目' },
  { id: 'service', label: '服务' },
];

const OFFER_KIND_TABS: { id: MarketOfferKind; label: string; placeholder: string }[] = [
  { id: 'discount', label: '折扣', placeholder: '例：年付 7 折 / 首月 5 折' },
  { id: 'deduction', label: '抵扣', placeholder: '例：立减 $30 / 抵扣 ¥200' },
  { id: 'token_credit', label: 'Token 积分', placeholder: '例：赠 500 万 Token / 2000 积分' },
];

export interface UnifiedOfferPublishFormProps {
  backingType: OfferBackingType;
  onChangeBackingType: (next: OfferBackingType) => void;
  backingEntityId: string;
  onChangeBackingEntityId: (id: string) => void;
  candidatesByType: Record<OfferBackingType, OfferBackingCandidate[]>;
  offerKind: MarketOfferKind;
  onChangeOfferKind: (next: MarketOfferKind) => void;
  title: string;
  onChangeTitle: (val: string) => void;
  benefitValue: string;
  onChangeBenefitValue: (val: string) => void;
  conditionLabel: string;
  onChangeConditionLabel: (val: string) => void;
  totalQuota: string;
  onChangeTotalQuota: (val: string) => void;
  expiresAtLabel: string;
  onChangeExpiresAtLabel: (val: string) => void;
  couponCode: string;
  onChangeCouponCode: (val: string) => void;
  summary: string;
  onChangeSummary: (val: string) => void;
}

export function UnifiedOfferPublishForm({
  backingType,
  onChangeBackingType,
  backingEntityId,
  onChangeBackingEntityId,
  candidatesByType,
  offerKind,
  onChangeOfferKind,
  title,
  onChangeTitle,
  benefitValue,
  onChangeBenefitValue,
  conditionLabel,
  onChangeConditionLabel,
  totalQuota,
  onChangeTotalQuota,
  expiresAtLabel,
  onChangeExpiresAtLabel,
  couponCode,
  onChangeCouponCode,
  summary,
  onChangeSummary,
}: UnifiedOfferPublishFormProps) {
  const candidates = candidatesByType[backingType] || [];
  const activeKindMeta = OFFER_KIND_TABS.find((k) => k.id === offerKind) || OFFER_KIND_TABS[0];

  return (
    <div className="space-y-3.5">
      {/* Mandatory Backing Entity Selector */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-800">
            关联支撑主体（必填）*
          </label>
          <span className="text-[11px] text-slate-500">
            优惠必须绑定已上架的真实产品、项目或服务
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {OFFER_BACKING_TABS.map((tab) => {
            const count = (candidatesByType[tab.id] || []).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeBackingType(tab.id)}
                className={`h-8 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  backingType === tab.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}（{count}）
              </button>
            );
          })}
        </div>

        {candidates.length > 0 ? (
          <select
            required
            value={backingEntityId}
            onChange={(e) => onChangeBackingEntityId(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          >
            {candidates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.subtitle ? ` · ${item.subtitle}` : ''}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-[11.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
            当前没有可绑定的{OFFER_BACKING_TABS.find((t) => t.id === backingType)?.label}，请切换其他支撑类型或先发布对应主体后再发放优惠。
          </p>
        )}
      </div>

      {/* Offer Kind + Benefit Value + Quota */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">优惠类型 *</label>
          <div className="grid grid-cols-3 gap-1">
            {OFFER_KIND_TABS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeOfferKind(opt.id)}
                className={`h-9 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                  offerKind === opt.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label === 'Token 积分' ? 'Token' : opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            优惠额度 / 面值 *
          </label>
          <input
            type="text"
            required
            value={benefitValue}
            onChange={(e) => onChangeBenefitValue(e.target.value)}
            placeholder={activeKindMeta.placeholder}
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">发放份数 *</label>
          <input
            type="number"
            min={5}
            max={5000}
            required
            value={totalQuota}
            onChange={(e) => onChangeTotalQuota(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono tabular-nums text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">优惠标题 *</label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="例：FlowCanvas Pro 年付 7 折社区专享券"
          className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
        />
      </div>

      {/* Condition + Expiry + Optional Code */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-1">
          <label className="block text-xs font-semibold text-slate-700 mb-1">使用条件 *</label>
          <input
            type="text"
            required
            value={conditionLabel}
            onChange={(e) => onChangeConditionLabel(e.target.value)}
            placeholder="例：新订阅 Pro 可用，每人限 1 份"
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">有效期 *</label>
          <input
            type="text"
            required
            value={expiresAtLabel}
            onChange={(e) => onChangeExpiresAtLabel(e.target.value)}
            placeholder="例：2026-06-30 截止"
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            兑换码（留空自动生成）
          </label>
          <input
            type="text"
            value={couponCode}
            onChange={(e) => onChangeCouponCode(e.target.value)}
            placeholder="例：FLOW-NEXUS30"
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono uppercase text-slate-900 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Summary */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          推广说明与核销方式 *
        </label>
        <textarea
          required
          rows={2}
          value={summary}
          onChange={(e) => onChangeSummary(e.target.value)}
          placeholder="说明该优惠可抵扣的具体版本/能力，以及领取后的兑换入口或核销步骤"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
        />
      </div>
    </div>
  );
}

