import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Bot,
  Building2,
  Calendar,
  FileText,
  FolderKanban,
  Globe,
  Hash,
  Heading2,
  Link2,
  Package,
  PenLine,
  Pin,
  PlaySquare,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityPostFormat,
  CommunityPostMount,
  EntitySiteMode,
  EntitySiteOwnerKind,
  ExpertAgent,
  OfferBackingType,
} from '../../types/agentnexus';
import {
  AgentFeedPublishDialog,
  type AgentPublishedDraftPayload,
} from './AgentFeedPublishDialog';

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

export interface MountableOfferOption {
  id: string;
  title: string;
  benefitValue: string;
  backingEntityName: string;
  conditionLabel: string;
}

export interface MountableEventOption {
  id: string;
  title: string;
  startTimeLabel: string;
  location: string;
  priceLabel: string;
  crowdfundLabel?: string;
}

export interface MountableServiceOption {
  id: string;
  title: string;
  subtitle?: string;
  categoryLabel: string;
  priceLabel?: string;
  providerType: 'expert' | 'agent' | 'community';
}

export interface MountableRecruitOption {
  id: string;
  title: string;
  budgetLabel: string;
  rolesLabel: string;
}

export interface MountableProductOption {
  id: string;
  title: string;
  tagline: string;
  pricingModel: string;
  websiteUrl?: string;
}

export interface BackingEntityOption {
  type: OfferBackingType;
  id: string;
  name: string;
  url?: string;
}

interface CommunityInlineComposerProps {
  communityName: string;
  canManagePrincipal: boolean;
  publishAgents?: ExpertAgent[];
  mountableProjects?: MountableProjectOption[];
  mountableCommunities?: MountableCommunityOption[];
  mountableSites?: MountableSiteOption[];
  mountableProducts?: MountableProductOption[];
  mountableServices?: MountableServiceOption[];
  mountableRecruits?: MountableRecruitOption[];
  mountableEvents?: MountableEventOption[];
  mountableOffers?: MountableOfferOption[];
  openMountSignal?: number;
  openAgentPublishSignal?: number;
  onPublishQuickPost: (input: {
    title: string;
    content: string;
    format: CommunityPostFormat;
    mediaCaption?: string;
    mountedResource?: CommunityPostMount;
    tags?: string[];
    pinned?: boolean;
    agentAuthor?: AgentPublishedDraftPayload['agentAuthor'];
  }) => void;
  onOpenMySite?: () => void;
  onOpenMcpGuide?: () => void;
  onJumpToMarket?: (section: 'services' | 'recruit' | 'crowdfund' | 'event' | 'offer') => void;
}

type ExistingMountFilter =
  | 'product'
  | 'service'
  | 'offer'
  | 'event'
  | 'recruit'
  | 'site'
  | 'project'
  | 'community';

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

function deriveQuickTitle(
  rawTitle: string,
  rawContent: string,
  fallbackTitle?: string,
): string {
  const explicit = rawTitle.trim();
  if (explicit) return explicit;
  const firstLine = rawContent
    .split(/\n+/)
    .map((line) => line.replace(/#([^#\s]{1,20})#/g, '$1').trim())
    .find(Boolean);
  if (firstLine) return firstLine.length > 36 ? `${firstLine.slice(0, 36)}…` : firstLine;
  if (fallbackTitle) return fallbackTitle;
  return '交流动态分享';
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
    placeholder: '分享实战复盘、产品进展或交流想法（可挂载站点已创建的产品、服务、优惠或活动进行推广）...',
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
    placeholder: '抛出一个 #话题# 与社区成员探讨...',
    icon: Hash,
  },
];

const EXISTING_TABS: Array<{ id: ExistingMountFilter; label: string }> = [
  { id: 'product', label: '产品' },
  { id: 'service', label: '服务' },
  { id: 'offer', label: '优惠' },
  { id: 'event', label: '活动' },
  { id: 'recruit', label: '招募' },
  { id: 'site', label: '站点' },
  { id: 'project', label: '临时项目' },
  { id: 'community', label: '社区' },
];

function mountKindLabel(kind: CommunityPostMount['kind']): string {
  if (kind === 'offer') return '优惠';
  if (kind === 'product') return '静态产品';
  if (kind === 'service') return '服务';
  if (kind === 'event') return '活动';
  if (kind === 'recruit') return '招募';
  if (kind === 'site') return '站点';
  if (kind === 'community') return '社区';
  return '临时项目';
}

/**
 * 交流动态轻量发布框（纯交流、推广与引流区域）
 * - 不在此处从零新建重型商业标的；所有产品、服务、优惠、活动、招募均先在个人/社区站点自由创作
 * - 此处仅支持挂载已创建的实体卡片，引导用户回到站点或市场转化
 */
export function CommunityInlineComposer({
  communityName,
  canManagePrincipal,
  publishAgents = [],
  mountableProjects = [],
  mountableCommunities = [],
  mountableSites = [],
  mountableProducts = [],
  mountableServices = [],
  mountableRecruits = [],
  mountableEvents = [],
  mountableOffers = [],
  openMountSignal = 0,
  openAgentPublishSignal = 0,
  onPublishQuickPost,
  onOpenMySite,
  onOpenMcpGuide,
  onJumpToMarket,
}: CommunityInlineComposerProps) {
  const [publishChannel, setPublishChannel] = useState<'human' | 'agent'>('human');
  const [format, setFormat] = useState<CommunityPostFormat>('article');
  const [showTitleInput, setShowTitleInput] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [pinned, setPinned] = useState(false);
  const [mountDrawerOpen, setMountDrawerOpen] = useState(false);
  const [existingTab, setExistingTab] = useState<ExistingMountFilter>('product');
  const [mountedResource, setMountedResource] = useState<CommunityPostMount | undefined>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (openMountSignal > 0) {
      setPublishChannel('human');
      setMountDrawerOpen(true);
      textareaRef.current?.focus();
    }
  }, [openMountSignal]);

  useEffect(() => {
    if (openAgentPublishSignal > 0) {
      setPublishChannel('agent');
    }
  }, [openAgentPublishSignal]);

  const activeFormatMeta = FORMAT_OPTIONS.find((opt) => opt.id === format) || FORMAT_OPTIONS[0];
  const canSubmit = content.trim().length > 0 || Boolean(mountedResource);

  const handleInsertTopic = () => {
    const next = content.endsWith(' ') || content.length === 0 ? `${content}#话题# ` : `${content} #话题# `;
    setContent(next);
    setFormat('topic');
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    });
  };

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSubmit) return;
    const cleanedContent =
      content.trim() ||
      (mountedResource
        ? `推荐查看「${mountedResource.title}」${mountedResource.subtitle ? `：${mountedResource.subtitle}` : ''}`
        : '');
    const tags = extractInlineTags(cleanedContent);
    onPublishQuickPost({
      title: deriveQuickTitle(title, cleanedContent, mountedResource?.title),
      content: cleanedContent,
      format,
      mediaCaption: format === 'video' ? mediaCaption.trim() || undefined : undefined,
      mountedResource,
      tags: tags.length > 0 ? tags : undefined,
      pinned: canManagePrincipal ? pinned : false,
    });
    setTitle('');
    setContent('');
    setMediaCaption('');
    setPinned(false);
    setShowTitleInput(false);
    setMountedResource(undefined);
    setMountDrawerOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="rounded-xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
      {/* Top Peer Publish Mode Bar: 人工发布 vs Agent 发布 */}
      <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            role="tablist"
            aria-label="发布方式切换"
            className="inline-flex items-center rounded-lg bg-slate-100/90 p-0.5 border border-slate-200/70"
          >
            <button
              type="button"
              role="tab"
              aria-selected={publishChannel === 'human'}
              onClick={() => setPublishChannel('human')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                publishChannel === 'human'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>人工发布</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={publishChannel === 'agent'}
              onClick={() => setPublishChannel('agent')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                publishChannel === 'agent'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Agent 发布</span>
            </button>
          </div>

          {publishChannel === 'human' && (
            <>
              <span className="hidden sm:inline-block h-4 w-px bg-slate-200" aria-hidden="true" />
              <div className="flex items-center gap-1">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          {publishChannel === 'human' ? (
            <>
              <span className="hidden md:inline">挂载站点已有产品 / 服务 / 优惠 / 活动</span>
              {onOpenMySite && (
                <button
                  type="button"
                  onClick={onOpenMySite}
                  className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>我的 Site 创作</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </>
          ) : (
            <span>由平台 Agent 助理对话起草并发布</span>
          )}
        </div>
      </div>

      {publishChannel === 'agent' ? (
        <AgentFeedPublishDialog
          communityName={communityName}
          mountableProjects={mountableProjects}
          mountableCommunities={mountableCommunities}
          mountableSites={mountableSites}
          mountableProducts={mountableProducts}
          mountableServices={mountableServices}
          mountableRecruits={mountableRecruits}
          mountableEvents={mountableEvents}
          mountableOffers={mountableOffers}
          onPublishDraft={(draftPayload) => {
            onPublishQuickPost({
              title: draftPayload.title,
              content: draftPayload.content,
              format: draftPayload.format,
              mediaCaption: draftPayload.mediaCaption,
              mountedResource: draftPayload.mountedResource,
              tags: draftPayload.tags,
              agentAuthor: draftPayload.agentAuthor,
            });
          }}
          onHandoffToManual={(draft) => {
            setFormat(draft.format);
            setTitle(draft.title);
            setShowTitleInput(Boolean(draft.title));
            setContent(draft.content);
            setMediaCaption(draft.mediaCaption || '');
            setMountedResource(draft.mountedResource);
            setPublishChannel('human');
            requestAnimationFrame(() => {
              textareaRef.current?.focus();
            });
          }}
        />
      ) : (
        <form onSubmit={handleSubmit}>
          {/* Main Writing Surface */}
          <div className="px-4 pt-3 pb-2.5 space-y-2.5">
        {showTitleInput && (
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="可选：为这篇动态添加一个标题..."
              className="flex-1 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
            />
            <button
              type="button"
              onClick={() => {
                setTitle('');
                setShowTitleInput(false);
              }}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              title="隐藏标题"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`在「${communityName}」${activeFormatMeta.placeholder}`}
          className="w-full resize-none text-sm text-slate-800 placeholder:text-slate-400 leading-relaxed focus:outline-none bg-transparent"
        />

        {format === 'video' && (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2">
            <PlaySquare className="w-4 h-4 text-blue-600 shrink-0" />
            <input
              type="text"
              value={mediaCaption}
              onChange={(e) => setMediaCaption(e.target.value)}
              placeholder="视频演示说明或片段标题（例如：多 Agent 联调 90 秒全流程实录）"
              className="flex-1 text-xs text-slate-700 placeholder:text-slate-400 bg-transparent focus:outline-none"
            />
          </div>
        )}

        {/* Selected Existing Mounted Entity Preview Strip */}
        {mountedResource && (
          <div className="flex items-center justify-between gap-2.5 rounded-lg bg-[#FAFAFA] border border-slate-200/90 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              {mountedResource.kind === 'offer' ? (
                <Ticket className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              ) : mountedResource.kind === 'product' ? (
                <Package className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              ) : mountedResource.kind === 'service' ? (
                <UserCheck className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              ) : mountedResource.kind === 'event' ? (
                <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              ) : mountedResource.kind === 'recruit' ? (
                <Users className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
              ) : mountedResource.kind === 'site' ? (
                <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              ) : mountedResource.kind === 'community' ? (
                <Building2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
              ) : (
                <FolderKanban className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              )}
              <div className="min-w-0 flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-500 shrink-0">
                  已挂载{mountKindLabel(mountedResource.kind)}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-slate-900 truncate">
                  {mountedResource.title}
                </span>
                {mountedResource.metricLabel && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {mountedResource.metricLabel}
                    </span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMountedResource(undefined)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              title="移除挂载"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Expandable Existing-Asset Mount Drawer (Reference Only — Create in Site) */}
        {mountDrawerOpen && (
          <div className="rounded-lg border border-slate-200 bg-[#FAFAFA] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
              <div className="flex items-center gap-3 overflow-x-auto">
                {EXISTING_TABS.map((tab) => {
                  const active = existingTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setExistingTab(tab.id)}
                      className={`text-xs font-semibold pb-1 -mb-[9px] border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onOpenMySite && (
                  <button
                    type="button"
                    onClick={() => {
                      setMountDrawerOpen(false);
                      onOpenMySite();
                    }}
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <span>去站点新建</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMountDrawerOpen(false)}
                  className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="收起挂载面板"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-200/60">
              {existingTab === 'product' &&
                (mountableProducts.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span>暂无可挂载的静态产品，请先在个人/社区站点创作上架</span>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        去我的 Site 创作 →
                      </button>
                    )}
                  </div>
                ) : (
                  mountableProducts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMountedResource({
                          kind: 'product',
                          id: item.id,
                          title: item.title,
                          subtitle: item.tagline,
                          metricLabel: item.pricingModel,
                          sourceProductId: item.id,
                          websiteUrl: item.websiteUrl,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.tagline} · {item.pricingModel}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'service' &&
                (mountableServices.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span>暂无可挂载的服务，请先在「我的 Site」自由创作服务项</span>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        去我的 Site 创作 →
                      </button>
                    )}
                  </div>
                ) : (
                  mountableServices.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMountedResource({
                          kind: 'service',
                          id: item.id,
                          title: item.title,
                          subtitle: item.categoryLabel,
                          metricLabel: item.priceLabel,
                          serviceProviderType: item.providerType,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.categoryLabel}
                          {item.priceLabel ? ` · ${item.priceLabel}` : ''}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'offer' &&
                (mountableOffers.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span>暂无可挂载的优惠券，请先在站点绑定真实产品/服务创建优惠</span>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        去我的 Site 创建 →
                      </button>
                    )}
                  </div>
                ) : (
                  mountableOffers.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMountedResource({
                          kind: 'offer',
                          id: item.id,
                          title: item.title,
                          subtitle: item.conditionLabel,
                          metricLabel: item.benefitValue,
                          backingLabel: item.backingEntityName,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.benefitValue} · {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          支撑：{item.backingEntityName} · {item.conditionLabel}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'event' &&
                (mountableEvents.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span>暂无可挂载的活动，请先在站点或社区创建活动</span>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        去我的 Site 创建 →
                      </button>
                    )}
                  </div>
                ) : (
                  mountableEvents.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMountedResource({
                          kind: 'event',
                          id: item.id,
                          title: item.title,
                          subtitle: `${item.startTimeLabel} · ${item.location}`,
                          metricLabel: item.crowdfundLabel || item.priceLabel,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.startTimeLabel} · {item.location} · {item.priceLabel}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'recruit' &&
                (mountableRecruits.length === 0 ? (
                  <div className="py-3 text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span>暂无可挂载的招募需求，请先在站点或项目空间创建招募</span>
                    {onOpenMySite && (
                      <button
                        type="button"
                        onClick={onOpenMySite}
                        className="font-semibold text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        去我的 Site 创建 →
                      </button>
                    )}
                  </div>
                ) : (
                  mountableRecruits.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMountedResource({
                          kind: 'recruit',
                          id: item.id,
                          title: item.title,
                          subtitle: item.rolesLabel,
                          metricLabel: item.budgetLabel,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.budgetLabel} · {item.rolesLabel}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'site' &&
                (mountableSites.length === 0 ? (
                  <p className="py-2 text-xs text-slate-400">暂无已发布的空间站点</p>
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
                          subtitle: site.subtitle,
                          siteEntityKind: site.entityKind,
                          siteSlug: site.slug,
                          siteMode: site.mode,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {site.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {site.kindLabel} · /{site.slug}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'project' &&
                (mountableProjects.length === 0 ? (
                  <p className="py-2 text-xs text-slate-400">暂无可挂载的临时协作项目</p>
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
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {proj.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {proj.projectKindLabel || '临时协作项目'}
                          {proj.subtitle ? ` · ${proj.subtitle}` : ''}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}

              {existingTab === 'community' &&
                (mountableCommunities.length === 0 ? (
                  <p className="py-2 text-xs text-slate-400">暂无可挂载的社区</p>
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
                          sourceZoneId: comm.id,
                        });
                        setMountDrawerOpen(false);
                      }}
                      className="w-full text-left py-2 px-1.5 hover:bg-white rounded flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {comm.title}
                        </div>
                        {comm.subtitle && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {comm.subtitle}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                        挂载
                      </span>
                    </button>
                  ))
                ))}
            </div>

            {onJumpToMarket && (
              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>服务 / 产品 / 优惠须先在站点创作（入市经 AI 审核），动态仅做挂载推广</span>
                <button
                  type="button"
                  onClick={() => {
                    setMountDrawerOpen(false);
                    onJumpToMarket('services');
                  }}
                  className="inline-flex items-center gap-0.5 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>去市场看看</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Action Toolbar */}
      <div className="px-4 py-2 bg-[#FAFAFA] border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setShowTitleInput((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              showTitleInput
                ? 'bg-slate-200/80 text-slate-900'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
            }`}
          >
            <Heading2 className="w-3.5 h-3.5" />
            <span>标题</span>
          </button>

          <button
            type="button"
            onClick={handleInsertTopic}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Hash className="w-3.5 h-3.5" />
            <span>话题</span>
          </button>

          <button
            type="button"
            onClick={() => setMountDrawerOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              mountDrawerOpen || mountedResource
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>挂载已有 · 产品 / 服务 / 优惠 / 站点</span>
          </button>

          {canManagePrincipal && (
            <button
              type="button"
              onClick={() => setPinned((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                pinned
                  ? 'bg-amber-100 text-amber-800'
                  : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>置顶</span>
            </button>
          )}
        </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <span>发布动态</span>
          </button>
        </div>
      </form>
      )}
    </div>
  );
}
