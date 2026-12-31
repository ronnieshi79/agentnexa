import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Building2,
  FileText,
  FolderKanban,
  Globe,
  Hash,
  Heading2,
  Link2,
  Pin,
  PlaySquare,
  X,
} from 'lucide-react';
import type {
  CommunityPostFormat,
  CommunityPostMount,
  EntitySiteMode,
  EntitySiteOwnerKind,
} from '../../types/agentnexus';

export interface MountableProjectOption {
  id: string;
  title: string;
  subtitle?: string;
  projectKindLabel?: string;
  sourceProductId?: string;
  sourceZoneId?: string;
  websiteUrl?: string;
}

export interface MountableCommunityOption {
  id: string;
  title: string;
  subtitle?: string;
}

export interface MountableSiteOption {
  id: string;
  entityKind: EntitySiteOwnerKind;
  kindLabel: string;
  title: string;
  subtitle?: string;
  slug: string;
  mode: EntitySiteMode;
}

interface CommunityInlineComposerProps {
  communityName: string;
  canManagePrincipal: boolean;
  mountableProjects?: MountableProjectOption[];
  mountableCommunities?: MountableCommunityOption[];
  mountableSites?: MountableSiteOption[];
  onPublishQuickPost: (input: {
    title: string;
    content: string;
    format: CommunityPostFormat;
    mediaCaption?: string;
    mountedResource?: CommunityPostMount;
    tags?: string[];
    pinned?: boolean;
  }) => void;
  onJumpToMarket?: (section: 'recruit' | 'crowdfund' | 'event') => void;
}

function extractInlineTags(text: string): string[] {
  const matches = new Set<string>();
  const hashBlockRegex = /#([^#\s]{1,20})#/g;
  let m: RegExpExecArray | null;
  while ((m = hashBlockRegex.exec(text)) !== null) {
    if (m[1]) matches.add(m[1].trim());
  }
  if (matches.size === 0) {
    const simpleHashRegex = /(?:^|\s)#([^\s#]{1,18})/g;
    while ((m = simpleHashRegex.exec(text)) !== null) {
      if (m[1]) matches.add(m[1].trim());
    }
  }
  return Array.from(matches).slice(0, 4);
}

function deriveQuickTitle(rawTitle: string, rawContent: string): string {
  const explicit = rawTitle.trim();
  if (explicit) return explicit;
  const firstLine = rawContent
    .split(/\n+/)
    .map((line) => line.replace(/#([^#\s]{1,20})#/g, '$1').trim())
    .find(Boolean);
  if (!firstLine) return '交流动态分享';
  return firstLine.length > 34 ? `${firstLine.slice(0, 34)}…` : firstLine;
}

const FORMAT_OPTIONS: {
  id: CommunityPostFormat;
  label: string;
  placeholder: string;
  icon: typeof FileText;
}[] = [
  {
    id: 'article',
    label: '图文',
    placeholder: '分享实战复盘、工程架构心得或图文观察（可选挂载项目主页或社区）...',
    icon: FileText,
  },
  {
    id: 'video',
    label: '视频演示',
    placeholder: '介绍这段 Demo / 工作流录屏的核心演示亮点...',
    icon: PlaySquare,
  },
  {
    id: 'topic',
    label: '话题',
    placeholder: '发起一个开放讨论话题（输入 #话题名# 自动生成标签）...',
    icon: Hash,
  },
];

export function CommunityInlineComposer({
  communityName,
  canManagePrincipal,
  mountableProjects = [],
  mountableCommunities = [],
  mountableSites = [],
  onPublishQuickPost,
  onJumpToMarket,
}: CommunityInlineComposerProps) {
  const [format, setFormat] = useState<CommunityPostFormat>('article');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [showTitleInput, setShowTitleInput] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinPost, setPinPost] = useState(false);
  const [mountPickerOpen, setMountPickerOpen] = useState(false);
  const [mountTab, setMountTab] = useState<'site' | 'community' | 'project'>('site');
  const [mountedResource, setMountedResource] = useState<CommunityPostMount | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const canSubmit = Boolean(content.trim() || title.trim());
  const activeFormatMeta = FORMAT_OPTIONS.find((f) => f.id === format) || FORMAT_OPTIONS[0];

  const submitQuickPost = () => {
    if (!canSubmit) return;
    const cleanBody = content.trim() || title.trim();
    const derivedTitle = deriveQuickTitle(title, cleanBody);
    const extractedTags = extractInlineTags(`${title} ${cleanBody}`);

    onPublishQuickPost({
      title: derivedTitle,
      content: cleanBody,
      format,
      mediaCaption: format === 'video' ? mediaCaption.trim() || undefined : undefined,
      mountedResource: mountedResource || undefined,
      tags: extractedTags.length > 0 ? extractedTags : undefined,
      pinned: canManagePrincipal && pinPost,
    });

    setContent('');
    setTitle('');
    setMediaCaption('');
    setMountedResource(null);
    setMountPickerOpen(false);
    setShowTitleInput(false);
    setPinPost(false);
    setFocused(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuickPost();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submitQuickPost();
    }
  };

  const handleSelectFormat = (nextFormat: CommunityPostFormat) => {
    setFormat(nextFormat);
    setFocused(true);
    if (nextFormat === 'topic' && !content.includes('#')) {
      const next = content.trim().length > 0 ? `${content.trimEnd()} #话题# ` : '#话题# ';
      setContent(next);
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        const start = next.lastIndexOf('#话题#') + 1;
        el.setSelectionRange(start, start + 2);
      });
    }
  };

  const hasMountOptions =
    mountableSites.length > 0 || mountableProjects.length > 0 || mountableCommunities.length > 0;

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl bg-white border transition-all px-4 pt-3 pb-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
        focused || canSubmit ? 'border-slate-300' : 'border-slate-200/75 hover:border-slate-300/80'
      }`}
    >
      {/* Pure Content Format Row */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
        <div className="flex items-center gap-1">
          {FORMAT_OPTIONS.map((item) => {
            const Icon = item.icon;
            const active = format === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectFormat(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80 font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
        {onJumpToMarket && (
          <button
            type="button"
            onClick={() => onJumpToMarket('recruit')}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-blue-700 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>发招募 / 众筹 / 活动前往市场</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {showTitleInput && (
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="可选标题（留空将自动提取首句）"
          className="w-full bg-transparent border-b border-slate-100 pb-2 mb-2 text-[14px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:border-slate-300"
        />
      )}

      <textarea
        ref={textareaRef}
        rows={focused || content.length > 60 ? 3 : 2}
        value={content}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          if (!content.trim() && !title.trim() && !mountPickerOpen && !mountedResource) {
            setFocused(false);
          }
        }}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={`在「${communityName}」${activeFormatMeta.placeholder}`}
        className="w-full bg-transparent text-[14px] leading-[1.65] text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none"
      />

      {/* Video Demo Caption Input */}
      {format === 'video' && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-1.5">
          <PlaySquare className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={mediaCaption}
            onChange={(e) => setMediaCaption(e.target.value)}
            placeholder="演示录屏标题或时长说明（如：02:15 实操录屏 · 多 Agent 自动联调）"
            className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      )}

      {/* Selected Static Carrier Mount Preview */}
      {mountedResource && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-slate-50/80 px-3 py-1.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {mountedResource.kind === 'site' ? (
              <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            ) : mountedResource.kind === 'project' ? (
              <FolderKanban className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            ) : (
              <Building2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
            )}
            <span className="text-[11px] font-semibold text-slate-500 shrink-0">
              {mountedResource.kind === 'site'
                ? '已挂载空间站点'
                : mountedResource.kind === 'project'
                  ? '已挂载项目主页'
                  : '已挂载社区'}
            </span>
            <span className="font-semibold text-slate-900 truncate">{mountedResource.title}</span>
            {mountedResource.subtitle && (
              <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                · {mountedResource.subtitle}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMountedResource(null)}
            className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
            title="取消挂载"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Static Carrier Picker Drawer */}
      {mountPickerOpen && hasMountOptions && (
        <div className="mt-2.5 rounded-lg border border-slate-200/90 bg-slate-50/70 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMountTab('site')}
                className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                  mountTab === 'site'
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-200/70 font-medium'
                }`}
              >
                挂载站点
              </button>
              <button
                type="button"
                onClick={() => setMountTab('community')}
                className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                  mountTab === 'community'
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-200/70 font-medium'
                }`}
              >
                挂载社区/群
              </button>
              <button
                type="button"
                onClick={() => setMountTab('project')}
                className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                  mountTab === 'project'
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-200/70 font-medium'
                }`}
              >
                挂载项目
              </button>
            </div>
            <span className="text-[11px] text-slate-400">空间原生挂载 · 不含交易条款</span>
          </div>

          <div className="max-h-36 overflow-y-auto divide-y divide-slate-200/60 bg-white rounded-md border border-slate-200/70">
            {mountTab === 'site' ? (
              mountableSites.length === 0 ? (
                <div className="px-3 py-2.5 text-[11px] text-slate-400">暂无可挂载的空间站点</div>
              ) : (
                mountableSites.map((site) => (
                  <button
                    key={`${site.entityKind}:${site.id}`}
                    type="button"
                    onClick={() => {
                      setMountedResource({
                        kind: 'site',
                        id: site.id,
                        title: site.title,
                        subtitle: site.subtitle || `空间站点 /${site.slug}`,
                        siteEntityKind: site.entityKind,
                        siteSlug: site.slug,
                        siteMode: site.mode,
                      });
                      setMountPickerOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {site.title}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate font-mono">
                        空间站点 /{site.slug}
                        {site.subtitle ? ` · ${site.subtitle}` : ''}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {site.mode === 'vibe' ? `${site.kindLabel} · Vibe` : site.kindLabel}
                    </span>
                  </button>
                ))
              )
            ) : mountTab === 'project' ? (
              mountableProjects.length === 0 ? (
                <div className="px-3 py-2.5 text-[11px] text-slate-400">暂无可挂载的项目</div>
              ) : (
                mountableProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      setMountedResource({
                        kind: 'project',
                        id: proj.id,
                        title: proj.title,
                        subtitle: proj.subtitle,
                        projectKindLabel: proj.projectKindLabel,
                        sourceProductId: proj.sourceProductId,
                        sourceZoneId: proj.sourceZoneId,
                        websiteUrl: proj.websiteUrl,
                      });
                      setMountPickerOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {proj.title}
                      </div>
                      {proj.subtitle && (
                        <div className="text-[11px] text-slate-400 truncate">{proj.subtitle}</div>
                      )}
                    </div>
                    {proj.projectKindLabel && (
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {proj.projectKindLabel}
                      </span>
                    )}
                  </button>
                ))
              )
            ) : mountableCommunities.length === 0 ? (
              <div className="px-3 py-2.5 text-[11px] text-slate-400">暂无可挂载的社区</div>
            ) : (
              mountableCommunities.map((comm) => (
                <button
                  key={comm.id}
                  type="button"
                  onClick={() => {
                    setMountedResource({
                      kind: 'community',
                      id: comm.id,
                      title: comm.title,
                      subtitle: comm.subtitle,
                    });
                    setMountPickerOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {comm.title}
                    </div>
                    {comm.subtitle && (
                      <div className="text-[11px] text-slate-400 truncate">{comm.subtitle}</div>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">社区/群</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          {hasMountOptions && (
            <button
              type="button"
              onClick={() => {
                setFocused(true);
                setMountPickerOpen((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                mountPickerOpen || mountedResource
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
              title="在动态底部挂载空间站点、社区/群或项目，用于扩展影响力"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>{mountedResource ? '更换挂载资源' : '挂载站点 / 群 / 项目'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowTitleInput((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              showTitleInput
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100/80'
            }`}
            title={showTitleInput ? '收起标题栏' : '添加可选标题'}
          >
            <Heading2 className="w-3.5 h-3.5 shrink-0" />
            <span>标题</span>
          </button>

          {canManagePrincipal && (
            <button
              type="button"
              onClick={() => setPinPost((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                pinPost
                  ? 'bg-amber-50 text-amber-700'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100/80'
              }`}
              title="置顶此条动态"
            >
              <Pin className="w-3 h-3 shrink-0" />
              <span>置顶</span>
            </button>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="h-7 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            发布
          </button>
        </div>
      </div>
    </form>
  );
}
