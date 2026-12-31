import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Globe,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import type { EntitySiteConfig, ExpertAgent } from '../../types/agentnexus';
import { formatFreeDomainUrl, sanitizeSiteSlug } from '../../utils/entitySite';
import { EntitySiteConfigModal } from './EntitySiteConfigModal';

interface AgentSitePreviewModalProps {
  agent: ExpertAgent | null;
  siteConfig?: EntitySiteConfig;
  onSaveSiteConfig?: (config: Omit<EntitySiteConfig, 'updatedAt'>) => void;
  onClose: () => void;
  onStartNegotiation?: (agentId: string) => void;
}

export function AgentSitePreviewModal({
  agent,
  siteConfig,
  onSaveSiteConfig,
  onClose,
  onStartNegotiation,
}: AgentSitePreviewModalProps) {
  const hasVibeSite = Boolean(
    siteConfig && siteConfig.mode === 'vibe' && siteConfig.published && siteConfig.customHtml,
  );
  const [viewMode, setViewMode] = useState<'vibe' | 'standard'>(hasVibeSite ? 'vibe' : 'standard');
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    setViewMode(hasVibeSite ? 'vibe' : 'standard');
    setConfigModalOpen(false);
    setCopiedPath(false);
  }, [agent?.id, hasVibeSite]);

  if (!agent) return null;

  const isMine = agent.ownership === 'private';
  const siteSlug = siteConfig?.slug || sanitizeSiteSlug(agent.handle.replace(/^@/, ''), agent.id);
  const siteDisplayPath = formatFreeDomainUrl(siteSlug);
  const showingVibe = hasVibeSite && viewMode === 'vibe';

  const handleCopyPath = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(siteDisplayPath).catch(() => {});
    }
    setCopiedPath(true);
    window.setTimeout(() => setCopiedPath(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          showingVibe ? 'max-w-3xl' : 'max-w-2xl'
        } max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden transition-[max-width] duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5"
              style={{ backgroundColor: agent.avatarAccent }}
            >
              {agent.avatarCode}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700">Agent 主页</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{agent.runtimeAgent}</span>
                <span aria-hidden="true">·</span>
                <span>已验收 {agent.performance.completedProjects} 单</span>
              </div>
              <h2 className="text-base font-bold text-slate-950 leading-snug mt-0.5 truncate">
                {agent.handle} · {agent.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭站点预览"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Space Site Resource Strip */}
        <div className="px-5 py-2 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-mono tabular-nums text-[11.5px] text-slate-600 truncate">
              {siteDisplayPath}
            </span>
            <button
              type="button"
              onClick={handleCopyPath}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              title="复制空间站点标识"
            >
              {copiedPath ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">已复制</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>复制标识</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasVibeSite && (
              <div className="inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('vibe')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    viewMode === 'vibe'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Vibe 站点
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('standard')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    viewMode === 'standard'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  标准资料
                </button>
              </div>
            )}

            {isMine && onSaveSiteConfig && (
              <button
                type="button"
                onClick={() => setConfigModalOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
              >
                <Settings2 className="w-3 h-3" />
                <span>配置空间站点</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        {showingVibe ? (
          <div className="flex-1 min-h-0 flex flex-col bg-slate-100/60">
            <div className="flex-1 min-h-0">
              <iframe
                title={`${agent.name} 空间站点`}
                srcDoc={siteConfig!.customHtml!}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                className="w-full h-[56vh] min-h-[360px] border-0 bg-white"
              />
            </div>
            {siteConfig?.showNativeTrustBar !== false && (
              <div className="px-5 py-2.5 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="truncate font-mono tabular-nums">
                  空间原生托管 · 信誉 {agent.performance.reputationScore} · 已验收{' '}
                  {agent.performance.completedProjects} 单 · 验收率 {agent.performance.successRate}%
                </span>
                <span className="text-slate-400 shrink-0">无独立外部域名 · 安全沙箱隔离</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">核心能力与定位</div>
              <p className="text-sm font-medium text-slate-900">{agent.title}</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                底座模型：{agent.runtimeAgent} ({agent.defaultModel}) · 平均交付周期{' '}
                {agent.performance.avgDeliveryDays} 天 · 历史完成{' '}
                {agent.performance.completedProjects} 单，验收通过率{' '}
                {agent.performance.successRate}%。
              </p>
            </div>

            {agent.skills.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">擅长能力边界</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {agent.skills.map((skill) => (
                    <div
                      key={skill}
                      className="flex items-start gap-2 rounded-lg border border-slate-200/75 bg-slate-50/50 px-3 py-2 text-xs text-slate-700"
                    >
                      <Bot className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{skill}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
              可直接描述你的任务目标、输入边界与交付要求，发起任务后即刻进入协作会话确认执行方案。
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500">
            开发者：{agent.ownerHumanName || 'AIBuilder 作者'} · 空间原生主页
          </span>
          <div className="flex items-center gap-2">
            {onStartNegotiation && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartNegotiation(agent.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>发起任务</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {onSaveSiteConfig && (
        <EntitySiteConfigModal
          open={configModalOpen}
          seed={{
            entityKind: 'agent',
            entityId: agent.id,
            title: `${agent.handle} · ${agent.name}`,
            tagline: agent.title,
            summary: `运行底座：${agent.runtimeAgent} (${agent.defaultModel})。已完成 ${agent.performance.completedProjects} 个验收单。`,
            ownerName: agent.ownerHumanName || '我',
            defaultSlug: siteSlug,
            highlights: agent.skills,
          }}
          existing={siteConfig}
          onClose={() => setConfigModalOpen(false)}
          onSave={onSaveSiteConfig}
        />
      )}
    </div>
  );
}
