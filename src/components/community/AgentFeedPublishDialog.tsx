import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  CheckCircle2,
  FileText,
  Hash,
  Link2,
  PenLine,
  PlaySquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CommunityPostFormat,
  CommunityPostMount,
} from '../../types/agentnexus';
import type {
  MountableCommunityOption,
  MountableEventOption,
  MountableOfferOption,
  MountableProductOption,
  MountableProjectOption,
  MountableRecruitOption,
  MountableServiceOption,
  MountableSiteOption,
} from './CommunityInlineComposer';

export interface AgentPublishedDraftPayload {
  title: string;
  content: string;
  format: CommunityPostFormat;
  mediaCaption?: string;
  mountedResource?: CommunityPostMount;
  tags?: string[];
  agentAuthor?: {
    id: string;
    name: string;
    handle: string;
    role: string;
    accent: string;
    code: string;
  };
}

interface AgentFeedPublishDialogProps {
  communityName: string;
  mountableProjects?: MountableProjectOption[];
  mountableCommunities?: MountableCommunityOption[];
  mountableSites?: MountableSiteOption[];
  mountableProducts?: MountableProductOption[];
  mountableServices?: MountableServiceOption[];
  mountableRecruits?: MountableRecruitOption[];
  mountableEvents?: MountableEventOption[];
  mountableOffers?: MountableOfferOption[];
  onPublishDraft: (payload: AgentPublishedDraftPayload) => void;
  onHandoffToManual: (draft: {
    title: string;
    content: string;
    format: CommunityPostFormat;
    mediaCaption?: string;
    mountedResource?: CommunityPostMount;
  }) => void;
}

interface DraftSnapshot {
  format: CommunityPostFormat;
  title: string;
  content: string;
  tags: string[];
  mediaCaption?: string;
  mountedResource?: CommunityPostMount;
}

interface DialogMessage {
  id: string;
  role: 'agent' | 'user';
  text: string;
  draft?: DraftSnapshot;
  published?: boolean;
}

function extractHashtags(text: string): string[] {
  const found = new Set<string>();
  const blockRe = /#([^#\s]{1,20})#/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(text)) !== null) {
    if (m[1]) found.add(m[1].trim());
  }
  const simpleRe = /(?:^|\s)#([^\s#]{1,18})/g;
  while ((m = simpleRe.exec(text)) !== null) {
    if (m[1]) found.add(m[1].trim());
  }
  return Array.from(found).slice(0, 4);
}

function formatLabel(format: CommunityPostFormat): string {
  if (format === 'video') return '视频演示';
  if (format === 'topic') return '话题';
  return '图文';
}

function mountKindLabel(kind: CommunityPostMount['kind']): string {
  if (kind === 'offer') return '优惠';
  if (kind === 'product') return '产品';
  if (kind === 'service') return '服务';
  if (kind === 'event') return '活动';
  if (kind === 'recruit') return '招募';
  if (kind === 'site') return '站点';
  if (kind === 'community') return '社区';
  return '项目';
}

/**
 * 极简平台 Agent 助理发布对话组件：
 * 默认由平台 Agent 助理协助整理草稿、匹配挂载资产并直接发布，用户只需自然语言输入。
 */
export function AgentFeedPublishDialog({
  communityName,
  mountableProjects = [],
  mountableCommunities = [],
  mountableSites = [],
  mountableProducts = [],
  mountableServices = [],
  mountableRecruits = [],
  mountableEvents = [],
  mountableOffers = [],
  onPublishDraft,
  onHandoffToManual,
}: AgentFeedPublishDialogProps) {
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<DialogMessage[]>([]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const latestDraft = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].draft) return messages[i].draft;
    }
    return undefined;
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const inferMountedResource = (
    prompt: string,
    existing?: CommunityPostMount,
  ): CommunityPostMount | undefined => {
    if (/移除挂载|不挂载|取消挂载/.test(prompt)) return undefined;

    if (/产品|商品|货架/.test(prompt) && mountableProducts.length > 0) {
      const p = mountableProducts[0];
      return {
        kind: 'product',
        id: p.id,
        title: p.title,
        subtitle: p.tagline,
        metricLabel: p.pricingModel,
        sourceProductId: p.id,
        websiteUrl: p.websiteUrl,
      };
    }
    if (/服务|专家|工位/.test(prompt) && mountableServices.length > 0) {
      const s = mountableServices[0];
      return {
        kind: 'service',
        id: s.id,
        title: s.title,
        subtitle: s.categoryLabel,
        metricLabel: s.priceLabel,
        serviceProviderType: s.providerType,
      };
    }
    if (/优惠|折扣|权益/.test(prompt) && mountableOffers.length > 0) {
      const o = mountableOffers[0];
      return {
        kind: 'offer',
        id: o.id,
        title: o.title,
        subtitle: o.conditionLabel,
        metricLabel: o.benefitValue,
        backingLabel: o.backingEntityName,
      };
    }
    if (/活动|直播|工作坊/.test(prompt) && mountableEvents.length > 0) {
      const ev = mountableEvents[0];
      return {
        kind: 'event',
        id: ev.id,
        title: ev.title,
        subtitle: `${ev.startTimeLabel} · ${ev.location}`,
        metricLabel: ev.crowdfundLabel || ev.priceLabel,
      };
    }
    if (/招募|发榜|外包/.test(prompt) && mountableRecruits.length > 0) {
      const r = mountableRecruits[0];
      return {
        kind: 'recruit',
        id: r.id,
        title: r.title,
        subtitle: r.rolesLabel,
        metricLabel: r.budgetLabel,
      };
    }
    if (/站点|主页|Site/i.test(prompt) && mountableSites.length > 0) {
      const st = mountableSites[0];
      return {
        kind: 'site',
        id: st.id,
        title: st.title,
        subtitle: st.subtitle,
        siteEntityKind: st.entityKind,
        siteSlug: st.slug,
        siteMode: st.mode,
      };
    }
    if (/项目|协作/.test(prompt) && mountableProjects.length > 0) {
      const pr = mountableProjects[0];
      return {
        kind: 'project',
        id: pr.id,
        title: pr.title,
        subtitle: pr.subtitle,
        projectKindLabel: pr.projectKindLabel,
        sourceProductId: pr.sourceProductId,
        sourceZoneId: pr.sourceZoneId,
        websiteUrl: pr.websiteUrl,
      };
    }
    if (/社区/.test(prompt) && mountableCommunities.length > 0 && /挂载/.test(prompt)) {
      const c = mountableCommunities[0];
      return {
        kind: 'community',
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        sourceZoneId: c.id,
      };
    }
    return existing;
  };

  const synthesizeDraft = (
    prompt: string,
    prev?: DraftSnapshot,
  ): { reply: string; draft: DraftSnapshot } => {
    const cleaned = prompt.trim();
    const isRefinement =
      Boolean(prev) &&
      (/精简|简短|缩短|口语|专业|客观|改成|换成|加上|添加|挂载|移除挂载|标题|标签/.test(cleaned) ||
        cleaned.length < 24);

    const inferredFormat: CommunityPostFormat = /视频|demo|录屏|演示/i.test(cleaned)
      ? 'video'
      : /话题|讨论|提问|怎么看|征求|探讨/.test(cleaned)
        ? 'topic'
        : prev && isRefinement
          ? prev.format
          : 'article';

    const mountedResource = inferMountedResource(cleaned, prev?.mountedResource);
    const inlineTags = extractHashtags(cleaned);

    if (isRefinement && prev) {
      let nextContent = prev.content;
      const nextTags = inlineTags.length > 0 ? inlineTags : prev.tags;

      if (/精简|简短|缩短/.test(cleaned)) {
        const lines = prev.content.split('\n').filter(Boolean);
        nextContent = lines.slice(0, 2).join('\n');
      } else if (/客观|克制|专业/.test(cleaned)) {
        nextContent = prev.content
          .replace(/！/g, '。')
          .replace(/欢迎.*/, '欢迎有实战经验的同行在评论区补充反馈。');
      } else if (!/改成|换成|挂载|移除挂载/.test(cleaned)) {
        nextContent = `${prev.content}\n补充：${cleaned}`;
      }

      return {
        reply: `已更新草稿${mountedResource ? `（已挂载${mountKindLabel(mountedResource.kind)}「${mountedResource.title}」）` : ''}：`,
        draft: {
          format: inferredFormat,
          title: prev.title,
          content: nextContent,
          tags: nextTags,
          mediaCaption:
            inferredFormat === 'video'
              ? prev.mediaCaption || `${prev.title} · 演示录屏`
              : undefined,
          mountedResource,
        },
      };
    }

    const defaultTags =
      inlineTags.length > 0
        ? inlineTags
        : inferredFormat === 'video'
          ? ['Demo演示', 'Agent协作']
          : /MCP/i.test(cleaned)
            ? ['平台MCP', 'Agent自动化']
            : /复盘|交付|项目/.test(cleaned)
              ? ['实战复盘', 'FDE协作']
              : /推广|产品|服务/.test(cleaned)
                ? ['产品动态', '实测分享']
                : ['社区交流', 'AI原生协作'];

    const core = cleaned
      .replace(/^帮我(整理|写|起草|发|发布)(一条|一个)?(动态|话题|复盘)?[：:]?/, '')
      .trim();
    const title = core.length > 34 ? `${core.slice(0, 34)}…` : core || '交流动态分享';

    const content =
      inferredFormat === 'topic'
        ? [
            `#${defaultTags[0]}# ${core}`,
            '欢迎同行分享真实场景下的实践路径与边界控制经验。',
          ].join('\n')
        : inferredFormat === 'video'
          ? [
              `${core}`,
              `#${defaultTags[0]}# 附完整流程演示说明，欢迎评论区交流细节。`,
            ].join('\n')
          : [
              `${core}`,
              mountedResource
                ? `已同步挂载${mountKindLabel(mountedResource.kind)}「${mountedResource.title}」，欢迎查看详情或在评论区交流。`
                : `#${defaultTags[0]}# 欢迎在评论区补充思路与实战反馈。`,
            ].join('\n');

    return {
      reply: `已整理为「${formatLabel(inferredFormat)}」草稿${mountedResource ? `，并自动挂载${mountKindLabel(mountedResource.kind)}「${mountedResource.title}」` : ''}，可直接发布或继续对话微调：`,
      draft: {
        format: inferredFormat,
        title,
        content,
        tags: defaultTags,
        mediaCaption: inferredFormat === 'video' ? `${title} · 实操录屏` : undefined,
        mountedResource,
      },
    };
  };

  const sendPrompt = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const userMsg: DialogMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const { reply, draft } = synthesizeDraft(trimmed, latestDraft);
    const agentMsg: DialogMessage = {
      id: `a_${Date.now() + 1}`,
      role: 'agent',
      text: reply,
      draft,
    };
    setMessages((prev) => [...prev, userMsg, agentMsg]);
    setInputText('');
  };

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    sendPrompt(inputText);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(inputText);
    }
  };

  const handleConfirmPublish = (msgId: string, draft: DraftSnapshot) => {
    onPublishDraft({
      title: draft.title,
      content: draft.content,
      format: draft.format,
      mediaCaption: draft.mediaCaption,
      mountedResource: draft.mountedResource,
      tags: draft.tags,
    });

    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, published: true } : m)),
      {
        id: `pub_${Date.now()}`,
        role: 'agent',
        text: `已发布至「${communityName}」，如需继续发布新动态可直接输入。`,
      },
    ]);
  };

  const handleRemoveDraftMount = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.draft
          ? { ...m, draft: { ...m.draft, mountedResource: undefined } }
          : m,
      ),
    );
  };

  const handleReset = () => {
    setMessages([]);
    setInputText('');
    textareaRef.current?.focus();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      {/* Conversational Thread (renders only once the user starts chatting) */}
      {messages.length > 0 && (
        <div
          ref={scrollRef}
          className="px-4 pt-3 pb-2 space-y-2.5 max-h-[260px] overflow-y-auto clean-scroll border-b border-slate-100 bg-slate-50/40"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'agent' && (
                <span className="w-5 h-5 rounded-md bg-slate-900 text-[10px] font-bold text-white inline-flex items-center justify-center shrink-0 mt-0.5">
                  AI
                </span>
              )}

              <div
                className={`max-w-[90%] space-y-2 ${
                  msg.role === 'user'
                    ? 'rounded-xl rounded-tr-sm bg-slate-900 text-white px-3 py-1.5 text-xs leading-relaxed'
                    : 'flex-1 min-w-0'
                }`}
              >
                {msg.role === 'user' ? (
                  <p>{msg.text}</p>
                ) : (
                  <>
                    <div className="text-xs text-slate-600 leading-relaxed pt-0.5">{msg.text}</div>

                    {msg.draft && (
                      <div className="rounded-lg border border-slate-200/90 bg-white p-3 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                            {msg.draft.format === 'video' ? (
                              <PlaySquare className="w-3.5 h-3.5 text-blue-600" />
                            ) : msg.draft.format === 'topic' ? (
                              <Hash className="w-3.5 h-3.5 text-indigo-600" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            <span>{formatLabel(msg.draft.format)}草稿</span>
                          </div>
                          {msg.draft.tags.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              {msg.draft.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10.5px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="text-[13px] font-semibold text-slate-900 leading-snug">
                          {msg.draft.title}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                          {msg.draft.content}
                        </p>

                        {msg.draft.mountedResource && (
                          <div className="flex items-center justify-between gap-2 rounded-md bg-slate-50 border border-slate-200/80 px-2.5 py-1 text-[11px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Link2 className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="font-semibold text-slate-500 shrink-0">
                                挂载{mountKindLabel(msg.draft.mountedResource.kind)}
                              </span>
                              <span className="font-semibold text-slate-800 truncate">
                                {msg.draft.mountedResource.title}
                              </span>
                            </div>
                            {!msg.published && (
                              <button
                                type="button"
                                onClick={() => handleRemoveDraftMount(msg.id)}
                                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                                title="移除挂载"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}

                        <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                          {msg.published ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>已发布到动态流</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onHandoffToManual({
                                    title: msg.draft!.title,
                                    content: msg.draft!.content,
                                    format: msg.draft!.format,
                                    mediaCaption: msg.draft!.mediaCaption,
                                    mountedResource: msg.draft!.mountedResource,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer transition-colors"
                              >
                                <PenLine className="w-3 h-3" />
                                <span>转入人工编辑</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmPublish(msg.id, msg.draft!)}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer transition-colors"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>确认发布</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Clean Single-Focus Dialogue Input */}
      <div className="px-4 pt-3 pb-2.5">
        <textarea
          ref={textareaRef}
          rows={messages.length > 0 ? 2 : 3}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            messages.length > 0
              ? '继续对话修改草稿（例如：精简一点、改成话题、挂载我的产品）...'
              : `直接告诉平台 Agent 助理你想在「${communityName}」发布什么内容，自动整理文案与挂载资产...`
          }
          className="w-full resize-none text-sm text-slate-800 placeholder:text-slate-400 leading-relaxed focus:outline-none bg-transparent"
        />
      </div>

      {/* Minimal Bottom Action Bar */}
      <div className="px-4 py-2 bg-[#FAFAFA] border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] text-slate-400 min-w-0">
          <span className="truncate">平台 Agent 助理默认协同发布 · Enter 发送</span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 font-medium cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>清空</span>
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={!inputText.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>发送</span>
        </button>
      </div>
    </form>
  );
}
