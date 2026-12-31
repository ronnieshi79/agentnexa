import { useEffect, useState, type FormEvent } from 'react';
import { Check, Code2, Copy, Eye, Globe, Sparkles, X } from 'lucide-react';
import type {
  EntitySiteConfig,
  EntitySiteMode,
  EntitySiteOwnerKind,
  EntitySiteTheme,
} from '../../types/agentnexus';
import {
  ENTITY_SITE_KIND_LABELS,
  ENTITY_SITE_THEME_OPTIONS,
  FREE_DOMAIN_HOST,
  buildEntitySiteKey,
  formatFreeDomainUrl,
  generateVibeSiteHtml,
  sanitizeSiteSlug,
} from '../../utils/entitySite';

export interface EntitySiteConfigSeed {
  entityKind: EntitySiteOwnerKind;
  entityId: string;
  title: string;
  tagline: string;
  summary: string;
  ownerName: string;
  highlights?: string[];
  defaultSlug: string;
}

interface EntitySiteConfigModalProps {
  open: boolean;
  seed: EntitySiteConfigSeed | null;
  existing?: EntitySiteConfig;
  onClose: () => void;
  onSave: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
}

export function EntitySiteConfigModal({
  open,
  seed,
  existing,
  onClose,
  onSave,
}: EntitySiteConfigModalProps) {
  const [mode, setMode] = useState<EntitySiteMode>('standard');
  const [slug, setSlug] = useState('');
  const [published, setPublished] = useState(true);
  const [showNativeTrustBar, setShowNativeTrustBar] = useState(true);
  const [vibeTheme, setVibeTheme] = useState<EntitySiteTheme>('editorial');
  const [vibePrompt, setVibePrompt] = useState('');
  const [customHtml, setCustomHtml] = useState('');
  const [editorTab, setEditorTab] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !seed) return;
    const resolvedSlug = existing?.slug || sanitizeSiteSlug(seed.defaultSlug, seed.entityKind);
    setMode(existing?.mode || 'standard');
    setSlug(resolvedSlug);
    setPublished(existing?.published ?? true);
    setShowNativeTrustBar(existing?.showNativeTrustBar ?? true);
    setVibeTheme(existing?.vibeTheme || 'editorial');
    setVibePrompt(existing?.vibePrompt || '');
    setCustomHtml(
      existing?.customHtml ||
        generateVibeSiteHtml({
          title: seed.title,
          tagline: seed.tagline,
          summary: seed.summary,
          ownerName: seed.ownerName,
          kindLabel: ENTITY_SITE_KIND_LABELS[seed.entityKind],
          slug: resolvedSlug,
          highlights: seed.highlights,
          theme: existing?.vibeTheme || 'editorial',
          vibePrompt: existing?.vibePrompt,
        }),
    );
    setEditorTab('preview');
    setCopied(false);
  }, [existing, open, seed]);

  if (!open || !seed) return null;

  const cleanSlug = sanitizeSiteSlug(slug, seed.defaultSlug);
  const fullUrl = formatFreeDomainUrl(cleanSlug);

  const handleRegenerateVibe = (nextTheme?: EntitySiteTheme) => {
    const activeTheme = nextTheme || vibeTheme;
    if (nextTheme) setVibeTheme(nextTheme);
    setCustomHtml(
      generateVibeSiteHtml({
        title: seed.title,
        tagline: seed.tagline,
        summary: seed.summary,
        ownerName: seed.ownerName,
        kindLabel: ENTITY_SITE_KIND_LABELS[seed.entityKind],
        slug: cleanSlug,
        highlights: seed.highlights,
        theme: activeTheme,
        vibePrompt,
      }),
    );
    setEditorTab('preview');
  };

  const handleCopyUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`https://${fullUrl}`).catch(() => undefined);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const finalHtml =
      mode === 'vibe'
        ? customHtml.trim() ||
          generateVibeSiteHtml({
            title: seed.title,
            tagline: seed.tagline,
            summary: seed.summary,
            ownerName: seed.ownerName,
            kindLabel: ENTITY_SITE_KIND_LABELS[seed.entityKind],
            slug: cleanSlug,
            highlights: seed.highlights,
            theme: vibeTheme,
            vibePrompt,
          })
        : existing?.customHtml;

    onSave({
      entityKey: buildEntitySiteKey(seed.entityKind, seed.entityId),
      entityKind: seed.entityKind,
      entityId: seed.entityId,
      slug: cleanSlug,
      mode,
      published,
      vibeTheme,
      vibePrompt: vibePrompt.trim() || undefined,
      customHtml: finalHtml,
      showNativeTrustBar,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400">
              {ENTITY_SITE_KIND_LABELS[seed.entityKind]} · 对外站点配置
            </div>
            <h3 className="text-[15px] font-semibold text-slate-950 truncate mt-0.5">
              {seed.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭站点配置"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4 overflow-y-auto clean-scroll flex-1">
          {/* 1. Mode Switcher (Free Standard vs Value-Added Vibe Site) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`text-left rounded-xl border p-3 cursor-pointer transition-colors ${
                mode === 'standard'
                  ? 'border-slate-900 bg-slate-50/80'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                <span>标准主页</span>
                <span className="text-[11px] font-normal text-slate-400">默认免费</span>
              </div>
              <p className="mt-1 text-[11.5px] text-slate-500 leading-relaxed">
                自动同步主体资料，零配置即可作为空间站点在交流板块挂载与访问。
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('vibe')}
              className={`text-left rounded-xl border p-3 cursor-pointer transition-colors ${
                mode === 'vibe'
                  ? 'border-slate-900 bg-slate-50/80'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                <span>Vibe 自由站点</span>
                <span className="text-[11px] font-medium text-blue-700">增值能力</span>
              </div>
              <p className="mt-1 text-[11.5px] text-slate-500 leading-relaxed">
                沙箱托管自定义 HTML 空间站点或 Demo，无独立外网域名，保留平台信用与撮合底栏。
              </p>
            </button>
          </div>

          {/* 2. Space Site Path & Visibility */}
          <div className="rounded-xl border border-slate-200/85 bg-slate-50/50 p-3.5 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                空间站点标识路径
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden focus-within:border-slate-400">
                  <span className="px-2.5 py-2 text-xs font-mono text-slate-400 bg-slate-50 border-r border-slate-200/80 select-none shrink-0">
                    {FREE_DOMAIN_HOST}
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="your-site-slug"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>复制</span>
                    </>
                  )}
                </button>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">
                生效地址：https://{fullUrl}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-slate-200/70 text-xs text-slate-600">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                />
                <span>允许在市场「查站点」中被检索</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showNativeTrustBar}
                  onChange={(e) => setShowNativeTrustBar(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                />
                <span>展示平台原生信用与撮合底栏</span>
              </label>
            </div>
          </div>

          {/* 3. Vibe Site Builder + Sandboxed Preview (Only when mode === 'vibe') */}
          {mode === 'vibe' && (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Vibe 风格与定制说明
                  </span>
                  <div className="flex items-center gap-1">
                    {ENTITY_SITE_THEME_OPTIONS.map((opt) => {
                      const active = vibeTheme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleRegenerateVibe(opt.id)}
                          title={opt.desc}
                          className={`px-2 py-1 rounded-md text-[11px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-slate-900 text-white font-semibold'
                              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 font-medium'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={vibePrompt}
                    onChange={(e) => setVibePrompt(e.target.value)}
                    placeholder="描述你想突出的重点（如：突出开源架构图、客户案例或早期众筹权益）..."
                    className="flex-1 min-w-0 h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRegenerateVibe()}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>生成模板</span>
                  </button>
                </div>
              </div>

              {/* Preview / Raw HTML Switcher */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditorTab('preview')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] cursor-pointer ${
                        editorTab === 'preview'
                          ? 'bg-white border border-slate-200 text-slate-900 font-semibold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Eye className="w-3 h-3" />
                      <span>沙箱预览</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('code')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] cursor-pointer ${
                        editorTab === 'code'
                          ? 'bg-white border border-slate-200 text-slate-900 font-semibold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Code2 className="w-3 h-3" />
                      <span>自定义 HTML</span>
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    独立沙箱隔离运行 · 可粘贴自建 Vibe 页面
                  </span>
                </div>

                {editorTab === 'preview' ? (
                  <iframe
                    title={`${seed.title} 站点沙箱预览`}
                    srcDoc={customHtml}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    className="w-full h-72 bg-white border-0"
                  />
                ) : (
                  <textarea
                    value={customHtml}
                    onChange={(e) => setCustomHtml(e.target.value)}
                    rows={12}
                    spellCheck={false}
                    className="w-full p-3 font-mono text-[11.5px] leading-relaxed text-slate-800 bg-slate-50/40 focus:outline-none resize-y"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>免申请域名 · 保存后立即可通过短链与挂载卡片访问</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              保存站点配置
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
