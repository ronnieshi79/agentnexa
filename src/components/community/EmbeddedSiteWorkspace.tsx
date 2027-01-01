import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Code2,
  Columns2,
  Copy,
  Eye,
  Globe,
  History,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  EntitySiteConfig,
  EntitySiteMode,
  EntitySiteTheme,
  EntitySiteVersion,
  SiteMountedOfferingRef,
} from '../../types/agentnexus';
import {
  ENTITY_SITE_KIND_LABELS,
  ENTITY_SITE_THEME_OPTIONS,
  FREE_DOMAIN_HOST,
  buildEntitySiteKey,
  ensureSiteVersions,
  formatFreeDomainUrl,
  generateVibeSiteHtml,
  sanitizeSiteSlug,
} from '../../utils/entitySite';
import type { EntitySiteConfigSeed } from './EntitySiteConfigModal';
import {
  SiteStorefrontPanel,
  type SiteStorefrontCatalog,
  type SiteStorefrontHandlers,
} from './SiteStorefrontPanel';

export interface EmbeddedSiteWorkspaceProps {
  seed: EntitySiteConfigSeed;
  site?: EntitySiteConfig;
  canEdit: boolean;
  onSave?: (config: Omit<EntitySiteConfig, 'updatedAt'> & { versionNote?: string }) => void;
  onRestoreVersion?: (entityKey: string, versionId: string) => void;
  /** Optional Indie Site storefront catalog + handlers for live mounted products/services/offers/events */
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
  /** Viewport height class for the embedded iframe canvas */
  frameHeightClass?: string;
}

type EditorLayoutMode = 'split' | 'preview' | 'code';

export function EmbeddedSiteWorkspace({
  seed,
  site,
  canEdit,
  onSave,
  onRestoreVersion,
  storefront,
  frameHeightClass = 'h-[480px]',
}: EmbeddedSiteWorkspaceProps) {
  const entityKey = buildEntitySiteKey(seed.entityKind, seed.entityId);
  const [editing, setEditing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewingVersionId, setPreviewingVersionId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Editor form state
  const [mode, setMode] = useState<EntitySiteMode>(site?.mode || 'vibe');
  const [slug, setSlug] = useState(site?.slug || sanitizeSiteSlug(seed.defaultSlug, seed.entityKind));
  const [published, setPublished] = useState(site?.published ?? true);
  const [showNativeTrustBar, setShowNativeTrustBar] = useState(site?.showNativeTrustBar ?? true);
  const [vibeTheme, setVibeTheme] = useState<EntitySiteTheme>(site?.vibeTheme || 'editorial');
  const [vibePrompt, setVibePrompt] = useState(site?.vibePrompt || '');
  const [customHtml, setCustomHtml] = useState(site?.customHtml || '');
  const [versionNote, setVersionNote] = useState('');
  const [editorLayout, setEditorLayout] = useState<EditorLayoutMode>('split');

  // Reset UI states when switching to a different entity
  useEffect(() => {
    setEditing(false);
    setHistoryOpen(false);
    setPreviewingVersionId(null);
    setSavedNotice(null);
  }, [entityKey]);

  const versions = useMemo<EntitySiteVersion[]>(
    () => (site ? ensureSiteVersions(site) : []),
    [site],
  );

  const activeVersion = useMemo(() => {
    if (!versions.length) return null;
    if (site?.activeVersionId) {
      return versions.find((v) => v.id === site.activeVersionId) || versions[0];
    }
    return versions[0];
  }, [site?.activeVersionId, versions]);

  const previewingVersion = useMemo(
    () => (previewingVersionId ? versions.find((v) => v.id === previewingVersionId) || null : null),
    [previewingVersionId, versions],
  );

  const resolvedDefaultSlug = sanitizeSiteSlug(
    site?.slug || seed.defaultSlug,
    seed.entityKind,
  );

  const buildStandardPreviewHtml = (targetSlug: string, targetTheme: EntitySiteTheme = 'editorial') =>
    generateVibeSiteHtml({
      title: seed.title,
      tagline: seed.tagline,
      summary: seed.summary,
      ownerName: seed.ownerName,
      kindLabel: ENTITY_SITE_KIND_LABELS[seed.entityKind],
      slug: targetSlug,
      highlights: seed.highlights,
      theme: targetTheme,
    });

  const livePreviewHtml = useMemo(() => {
    if (previewingVersion) {
      if (previewingVersion.mode === 'vibe' && previewingVersion.customHtml?.trim()) {
        return previewingVersion.customHtml;
      }
      return buildStandardPreviewHtml(previewingVersion.slug, previewingVersion.vibeTheme || 'editorial');
    }
    if (!site) return '';
    if (site.mode === 'vibe' && site.customHtml?.trim()) {
      return site.customHtml;
    }
    return buildStandardPreviewHtml(site.slug, site.vibeTheme || 'editorial');
  }, [previewingVersion, seed, site]);

  const startEditing = () => {
    const targetSlug = site?.slug || resolvedDefaultSlug;
    const targetTheme = site?.vibeTheme || 'editorial';
    setMode(site?.mode || 'vibe');
    setSlug(targetSlug);
    setPublished(site?.published ?? true);
    setShowNativeTrustBar(site?.showNativeTrustBar ?? true);
    setVibeTheme(targetTheme);
    setVibePrompt(site?.vibePrompt || '');
    setCustomHtml(
      site?.customHtml?.trim() ||
        generateVibeSiteHtml({
          title: seed.title,
          tagline: seed.tagline,
          summary: seed.summary,
          ownerName: seed.ownerName,
          kindLabel: ENTITY_SITE_KIND_LABELS[seed.entityKind],
          slug: targetSlug,
          highlights: seed.highlights,
          theme: targetTheme,
          vibePrompt: site?.vibePrompt,
        }),
    );
    setVersionNote('');
    setPreviewingVersionId(null);
    setHistoryOpen(false);
    setEditing(true);
  };

  const handleRegenerateTemplate = (nextTheme?: EntitySiteTheme) => {
    const activeTheme = nextTheme || vibeTheme;
    if (nextTheme) setVibeTheme(nextTheme);
    const clean = sanitizeSiteSlug(slug, resolvedDefaultSlug);
    setCustomHtml(
      generateVibeSiteHtml({
        title: seed.title,
        tagline: seed.tagline,
        summary: seed.summary,
        ownerName: seed.ownerName,
        kindLabel: ENTITY_SITE_KIND_LABELS[seed.entityKind],
        slug: clean,
        highlights: seed.highlights,
        theme: activeTheme,
        vibePrompt,
      }),
    );
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!onSave) return;
    const cleanSlug = sanitizeSiteSlug(slug, resolvedDefaultSlug);
    const htmlPayload =
      mode === 'vibe'
        ? customHtml.trim() || buildStandardPreviewHtml(cleanSlug, vibeTheme)
        : site?.customHtml;

    onSave({
      entityKey,
      entityKind: seed.entityKind,
      entityId: seed.entityId,
      slug: cleanSlug,
      mode,
      published,
      vibeTheme,
      vibePrompt: vibePrompt.trim() || undefined,
      customHtml: htmlPayload,
      showNativeTrustBar,
      versionNote: versionNote.trim() || undefined,
    });
    setEditing(false);
    setPreviewingVersionId(null);
    setSavedNotice('已保存新版本并更新内嵌页面');
    window.setTimeout(() => setSavedNotice(null), 2400);
  };

  const handleRestore = (version: EntitySiteVersion) => {
    if (!canEdit) return;
    if (onRestoreVersion) {
      onRestoreVersion(entityKey, version.id);
    } else if (onSave) {
      onSave({
        entityKey,
        entityKind: seed.entityKind,
        entityId: seed.entityId,
        slug: version.slug,
        mode: version.mode,
        published: site?.published ?? true,
        vibeTheme: version.vibeTheme,
        vibePrompt: version.vibePrompt,
        customHtml: version.customHtml,
        showNativeTrustBar: version.showNativeTrustBar,
        versionNote: `恢复至 ${version.versionLabel}`,
      });
    }
    setPreviewingVersionId(null);
    setSavedNotice(`已恢复生效版本 ${version.versionLabel}`);
    window.setTimeout(() => setSavedNotice(null), 2400);
  };

  const handleCopyPath = () => {
    const pathText = formatFreeDomainUrl(site?.slug || resolvedDefaultSlug);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(pathText).catch(() => undefined);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  // Empty state when no Site exists yet and not currently editing
  if (!site && !editing) {
    return (
      <section className="rounded-xl border border-dashed border-slate-200 bg-white py-14 px-6 text-center space-y-3">
        <Globe className="w-5 h-5 text-slate-400 mx-auto" />
        <div className="space-y-1 max-w-md mx-auto">
          <h3 className="text-sm font-semibold text-slate-900">尚未开启内嵌 Site 页面</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            可为「{seed.title}」开启一个内嵌 Web 主页，支持可视化模板或 HTML 自定义编辑、历史版本留存，并可直接挂载到交流板块或服务展示中（无需独立域名）。
          </p>
        </div>
        {canEdit && onSave && (
          <div className="pt-1">
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1.5 h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>创建并开始编辑 Site</span>
            </button>
          </div>
        )}
      </section>
    );
  }

  // Edit Mode
  if (editing) {
    const cleanSlug = sanitizeSiteSlug(slug, resolvedDefaultSlug);
    const editPreviewHtml =
      mode === 'vibe'
        ? customHtml.trim() || buildStandardPreviewHtml(cleanSlug, vibeTheme)
        : buildStandardPreviewHtml(cleanSlug, 'editorial');

    return (
      <form onSubmit={handleSave} className="space-y-3.5">
        {/* Single-row Editor Action Header */}
        <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100">
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'standard'
                    ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                标准主页
              </button>
              <button
                type="button"
                onClick={() => setMode('vibe')}
                className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  mode === 'vibe'
                    ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vibe 自定义页
              </button>
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden focus-within:border-slate-400">
              <span className="px-2 py-1 text-[11px] font-mono text-slate-400 border-r border-slate-200 select-none whitespace-nowrap">
                {FREE_DOMAIN_HOST}
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="site-slug"
                className="w-32 sm:w-40 bg-white px-2 py-1 text-xs font-mono text-slate-900 focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              <span>公开展示</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showNativeTrustBar}
                onChange={(e) => setShowNativeTrustBar(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              <span>信用底栏</span>
            </label>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <input
              type="text"
              value={versionNote}
              onChange={(e) => setVersionNote(e.target.value)}
              placeholder="版本备注（选填，如：补充案例模块）"
              className="w-44 sm:w-52 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap"
            >
              取消
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>保存为新版本</span>
            </button>
          </div>
        </div>

        {/* Vibe Generator Controls (only in Vibe mode) */}
        {mode === 'vibe' && (
          <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {ENTITY_SITE_THEME_OPTIONS.map((opt) => {
                const active = vibeTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleRegenerateTemplate(opt.id)}
                    title={opt.desc}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] cursor-pointer whitespace-nowrap transition-colors ${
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

            <div className="flex-1 min-w-[220px] flex items-center gap-1.5">
              <input
                type="text"
                value={vibePrompt}
                onChange={(e) => setVibePrompt(e.target.value)}
                placeholder="输入页面风格或模块说明，点击生成模板..."
                className="flex-1 min-w-0 h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleRegenerateTemplate()}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>生成模板</span>
              </button>
            </div>

            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 shrink-0">
              {(
                [
                  { id: 'split', label: '分栏', icon: Columns2 },
                  { id: 'code', label: 'HTML', icon: Code2 },
                  { id: 'preview', label: '预览', icon: Eye },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = editorLayout === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEditorLayout(item.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Embedded Live Editor + Sandboxed Preview Canvas */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {mode === 'vibe' && editorLayout === 'split' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              <div className="flex flex-col">
                <div className="px-3 py-1.5 bg-slate-50/80 border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                  <span className="font-medium text-slate-700">HTML 源码</span>
                  <span>实时渲染至右侧内嵌页面</span>
                </div>
                <textarea
                  value={customHtml}
                  onChange={(e) => setCustomHtml(e.target.value)}
                  spellCheck={false}
                  className={`w-full ${frameHeightClass} p-3 font-mono text-[11.5px] leading-relaxed text-slate-800 bg-slate-50/30 focus:outline-none resize-none`}
                />
              </div>
              <div className="flex flex-col">
                <div className="px-3 py-1.5 bg-slate-50/80 border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                  <span className="font-medium text-slate-700">内嵌 Web 实时预览</span>
                  <span className="font-mono">{formatFreeDomainUrl(cleanSlug)}</span>
                </div>
                <iframe
                  title={`${seed.title} 编辑实时预览`}
                  srcDoc={editPreviewHtml}
                  sandbox="allow-scripts"
                  referrerPolicy="no-referrer"
                  className={`w-full ${frameHeightClass} bg-white border-0`}
                />
              </div>
            </div>
          ) : mode === 'vibe' && editorLayout === 'code' ? (
            <textarea
              value={customHtml}
              onChange={(e) => setCustomHtml(e.target.value)}
              spellCheck={false}
              className={`w-full ${frameHeightClass} p-3.5 font-mono text-[11.5px] leading-relaxed text-slate-800 bg-slate-50/30 focus:outline-none resize-none`}
            />
          ) : (
            <iframe
              title={`${seed.title} 站点预览`}
              srcDoc={editPreviewHtml}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className={`w-full ${frameHeightClass} bg-white border-0`}
            />
          )}
        </div>
      </form>
    );
  }

  // Default View Mode: Live Embedded Web Page + Compact Control Bar + Version History
  return (
    <div className="space-y-3">
      {/* Compact Single-Row Site Bar */}
      <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-xs">
          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-mono text-slate-900 font-medium truncate">
            {formatFreeDomainUrl(site?.slug || resolvedDefaultSlug)}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-600">
            {activeVersion?.versionLabel || 'v1'}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className={site?.published ? 'text-slate-600' : 'text-amber-700'}>
            {site?.published ? '已公开' : '仅内部可见'}
          </span>
          {site?.updatedAt && (
            <>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-slate-400 hidden sm:inline">更新于 {site.updatedAt}</span>
            </>
          )}
          {savedNotice && (
            <>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-emerald-700 font-medium">{savedNotice}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyPath}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-600" />
                <span className="text-emerald-700">已复制</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>复制路径</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              historyOpen
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <History className="w-3 h-3" />
            <span className="font-mono tabular-nums">版本 ({versions.length})</span>
          </button>

          {canEdit && onSave && (
            <button
              type="button"
              onClick={startEditing}
              className="inline-flex items-center gap-1 h-7 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>开始编辑</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Version History Panel */}
      {historyOpen && (
        <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">
              历史版本记录（共 {versions.length} 个版本）
            </span>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="关闭版本记录"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto clean-scroll">
            {versions.map((ver) => {
              const isCurrent = activeVersion?.id === ver.id;
              const isPreviewing = previewingVersionId === ver.id;
              return (
                <div
                  key={ver.id}
                  className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    isPreviewing ? 'bg-blue-50/40' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {ver.versionLabel}
                    </span>
                    {isCurrent && (
                      <span className="text-[11px] font-medium text-emerald-700">当前生效</span>
                    )}
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-700 truncate">{ver.note}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {ver.savedAt}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isCurrent && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewingVersionId((cur) => (cur === ver.id ? null : ver.id))
                          }
                          className="text-[11.5px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                        >
                          {isPreviewing ? '退出预览' : '预览'}
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleRestore(ver)}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>恢复此版本</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Historical Version Preview Notice */}
      {previewingVersion && (
        <div className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-700">
            正在预览历史版本 <strong className="font-mono">{previewingVersion.versionLabel}</strong>（{previewingVersion.savedAt} · {previewingVersion.note}）
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewingVersionId(null)}
              className="text-slate-600 hover:text-slate-950 font-medium cursor-pointer"
            >
              返回当前版本
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => handleRestore(previewingVersion)}
                className="font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                恢复为当前生效
              </button>
            )}
          </div>
        </div>
      )}

      {/* Embedded Live Web Page Frame + Indie Site Storefront */}
      <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <iframe
          title={`${seed.title} 内嵌站点`}
          srcDoc={livePreviewHtml}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          className={`w-full ${frameHeightClass} bg-white border-0 block`}
        />
        {storefront && (
          <SiteStorefrontPanel
            site={
              site || {
                entityKey,
                entityKind: seed.entityKind,
                entityId: seed.entityId,
                slug: sanitizeSiteSlug(seed.defaultSlug, seed.entityKind),
                mode: 'standard',
                published: true,
                showNativeTrustBar: true,
                vibeTheme: 'editorial',
                updatedAt: '未配置',
                mountedOfferings: [],
              }
            }
            catalog={storefront.catalog}
            handlers={storefront.handlers}
            canManage={canEdit && Boolean(storefront.onToggleMount)}
            onToggleMount={
              storefront.onToggleMount
                ? (ref) =>
                    storefront.onToggleMount?.(entityKey, ref, 'toggle', {
                      entityKind: seed.entityKind,
                      entityId: seed.entityId,
                      ownerName: seed.title,
                    })
                : undefined
            }
          />
        )}
      </div>
    </div>
  );
}
