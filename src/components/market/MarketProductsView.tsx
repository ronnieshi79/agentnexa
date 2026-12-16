import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityProduct,
  CommunityProductCategory,
  CommunityZone,
  PublishCommunityProductInput,
} from '../../types/agentnexus';
import type { CreatorPreviewTarget } from '../community/CreatorGroupPreviewModal';

interface MarketProductsViewProps {
  products: CommunityProduct[];
  zones: CommunityZone[];
  onPublishProduct: (input: PublishCommunityProductInput) => void;
  onToggleUpvote: (productId: string) => void;
  onInspectCreatorGroup: (target: CreatorPreviewTarget) => void;
}

const CATEGORY_OPTIONS: { id: 'all' | CommunityProductCategory; label: string }[] = [
  { id: 'all', label: '全部产品' },
  { id: 'agent_platform', label: 'Agent 平台' },
  { id: 'dev_tool', label: '开发工具' },
  { id: 'productivity', label: '效率应用' },
  { id: 'vertical_ai', label: '垂直行业' },
  { id: 'open_source', label: '开源框架' },
];

const CATEGORY_LABELS: Record<CommunityProductCategory, string> = {
  agent_platform: 'Agent 平台',
  dev_tool: '开发工具',
  productivity: '效率应用',
  vertical_ai: '垂直行业',
  open_source: '开源框架',
};

export const MarketProductsView: React.FC<MarketProductsViewProps> = ({
  products,
  zones,
  onPublishProduct,
  onToggleUpvote,
  onInspectCreatorGroup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CommunityProductCategory>('all');
  const [publishOpen, setPublishOpen] = useState(false);

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<CommunityProductCategory>('dev_tool');
  const [pricingModel, setPricingModel] = useState<'开源免费' | 'Freemium' | '商业订阅'>('Freemium');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    () => zones.find((z) => !z.isPlatformDefault && (z.createdByMe || z.isCurrentUserPrincipal))?.id || '',
  );

  const myManagedPrivateGroups = useMemo(
    () =>
      zones.filter(
        (z) => !z.isPlatformDefault && !z.comingSoon && (z.createdByMe || z.isCurrentUserPrincipal),
      ),
    [zones],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.creatorName.toLowerCase().includes(q) ||
        p.creatorTags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [categoryFilter, products, searchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !tagline.trim()) return;
    onPublishProduct({
      name: name.trim(),
      tagline: tagline.trim(),
      summary: summary.trim() || tagline.trim(),
      category,
      pricingModel,
      websiteUrl: websiteUrl.trim() || undefined,
      sourceZoneId: selectedZoneId || undefined,
      highlights: highlightsText
        .split(/[\n,，]/)
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setName('');
    setTagline('');
    setSummary('');
    setWebsiteUrl('');
    setHighlightsText('');
    setPublishOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">产品推广</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            开放展示 AI 原生产品、开发者工具与开源项目；点击创作者或其私域 AI 社群可直接沟通试用与合作
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPublishOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          发布产品推广
        </button>
      </div>

      {/* Filter & Search bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-1">
          {CATEGORY_OPTIONS.map((opt) => {
            const active = categoryFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索产品、能力或创作者..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Product List */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-500">
          暂无匹配的产品推广，你可以点击右上角「发布产品推广」率先展示你的 AI 产品。
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {filteredProducts.map((product) => {
            const linkedZone = product.sourceZoneId
              ? zones.find((z) => z.id === product.sourceZoneId && !z.isPlatformDefault)
              : undefined;

            return (
              <div
                key={product.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h3 className="text-[15px] font-semibold text-slate-900">{product.name}</h3>
                    <span className="text-xs text-slate-500">
                      {CATEGORY_LABELS[product.category]} · {product.pricingModel}
                    </span>
                    <span className="text-[11px] text-slate-400">{product.createdAt}</span>
                  </div>

                  <p className="text-[13px] font-medium text-slate-700">{product.tagline}</p>
                  <p className="text-xs leading-relaxed text-slate-500">{product.summary}</p>

                  {product.highlights.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                      {product.highlights.map((hl, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-slate-400" />
                          {hl}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Creator & Private AI 社群 funnel row */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        onInspectCreatorGroup({
                          creatorName: product.creatorName,
                          creatorHandle: product.creatorHandle,
                          creatorTags: product.creatorTags,
                          expertId: product.creatorExpertId,
                          zoneId: product.sourceZoneId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-950 hover:underline"
                    >
                      <span>{product.creatorName}</span>
                      <span className="font-normal text-slate-400">
                        {product.creatorTags.slice(0, 2).join(' · ')}
                      </span>
                    </button>

                    {linkedZone && (
                      <>
                        <span className="text-slate-300">·</span>
                        <button
                          type="button"
                          onClick={() =>
                            onInspectCreatorGroup({
                              creatorName: product.creatorName,
                              creatorHandle: product.creatorHandle,
                              creatorTags: product.creatorTags,
                              expertId: product.creatorExpertId,
                              zoneId: linkedZone.id,
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span>私域社群 · {linkedZone.name}</span>
                        </button>
                      </>
                    )}

                    {product.websiteUrl && (
                      <>
                        <span className="text-slate-300">·</span>
                        <a
                          href={product.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
                        >
                          <span>产品主页</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Upvote CTA */}
                <div className="flex shrink-0 items-center sm:flex-col sm:items-end">
                  <button
                    type="button"
                    onClick={() => onToggleUpvote(product.id)}
                    className={`flex min-w-[60px] flex-row items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:flex-col sm:gap-0.5 ${
                      product.upvotedByMe
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                    <span className="font-mono tabular-nums">{product.upvotes}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Publish Product Modal */}
      {publishOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setPublishOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">发布产品推广</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  提交后将同步上架至「服务市场 → 产品推广」并发布到公共社区动态流
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 px-5 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    产品名称 *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：FlowCanvas AI"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">产品分类</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CommunityProductCategory)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    <option value="agent_platform">Agent 平台</option>
                    <option value="dev_tool">开发工具</option>
                    <option value="productivity">效率应用</option>
                    <option value="vertical_ai">垂直行业</option>
                    <option value="open_source">开源框架</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  一句话亮点介绍 *
                </label>
                <input
                  type="text"
                  required
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="清晰说明产品解决的核心痛点与价值"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">详细介绍</label>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="介绍适用场景、技术特点或试用方式..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">定价模式</label>
                  <select
                    value={pricingModel}
                    onChange={(e) =>
                      setPricingModel(e.target.value as '开源免费' | 'Freemium' | '商业订阅')
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    <option value="开源免费">开源免费</option>
                    <option value="Freemium">Freemium</option>
                    <option value="商业订阅">商业订阅</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    官网 / 仓库链接
                  </label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  核心卖点（用逗号分隔）
                </label>
                <input
                  type="text"
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder="例如：支持多 Agent 编排，一键导出 TypeScript，免费试用"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                />
              </div>

              {myManagedPrivateGroups.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    关联我的私域 AI 社群（引流入口）
                  </label>
                  <select
                    value={selectedZoneId}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-400 focus:outline-none"
                  >
                    <option value="">不关联社群</option>
                    {myManagedPrivateGroups.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}（{z.memberCount} 人）
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                发布推广
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
