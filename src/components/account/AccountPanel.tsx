import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Globe, KeyRound, LogIn, LogOut, ShieldCheck, User, X } from 'lucide-react';
import type {
  AgentNexusAccount,
  EntitySiteConfig,
  HumanExpert,
} from '../../types/agentnexus';
import { buildEntitySiteKey, formatFreeDomainUrl, sanitizeSiteSlug } from '../../utils/entitySite';
import {
  EmbeddedSiteWorkspace,
  type EmbeddedSiteWorkspaceProps,
} from '../community/EmbeddedSiteWorkspace';
import { PRINCIPAL_ROLE_META } from '../shared/EntityIdentity';

export type AccountModalTab = 'profile' | 'site';

interface AccountFooterProps {
  account: AgentNexusAccount | null;
  onOpenLogin: () => void;
  onOpenAccount?: () => void;
  onLogout: () => void;
}

export function AccountFooter({
  account,
  onOpenLogin,
  onOpenAccount,
  onLogout,
}: AccountFooterProps) {
  return (
    <div className="shrink-0 p-3.5 border-t border-slate-200 bg-white">
      {account ? (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenAccount}
            title="打开个人账户与个人 Site"
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg -m-1 p-1 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-sky-300 flex items-center justify-center text-xs font-bold shrink-0">
              {account.avatarInitials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 truncate">
                  {account.name}
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 whitespace-nowrap">
                  · {account.planLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">{account.email}</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="退出 AgentNexus 账号"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 truncate">AgentNexus 账号</div>
            <div className="text-[11px] text-slate-500 truncate">
              登录以同步私有节点与结算账本
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>登录账号</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface AccountProfileModalProps {
  open: boolean;
  initialTab?: AccountModalTab;
  account: AgentNexusAccount | null;
  expertProfile: HumanExpert | null;
  entitySites: Record<string, EntitySiteConfig>;
  onSaveEntitySite: (config: Omit<EntitySiteConfig, 'updatedAt'> & { versionNote?: string }) => void;
  onRestoreEntitySiteVersion: (entityKey: string, versionId: string) => void;
  storefront?: EmbeddedSiteWorkspaceProps['storefront'];
  onClose: () => void;
  onLogout: () => void;
}

export function AccountProfileModal({
  open,
  initialTab = 'profile',
  account,
  expertProfile,
  entitySites,
  onSaveEntitySite,
  onRestoreEntitySiteVersion,
  storefront,
  onClose,
  onLogout,
}: AccountProfileModalProps) {
  const [activeTab, setActiveTab] = useState<AccountModalTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [initialTab, open]);

  if (!open || !account) return null;

  const personalEntityId = expertProfile?.id || 'human_me';
  const personalSiteKey = buildEntitySiteKey('personal', personalEntityId);
  const personalSite = entitySites[personalSiteKey];
  const roleMeta = expertProfile ? PRINCIPAL_ROLE_META[expertProfile.principalType] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Single-row Modal Header with inline Profile / Site Tabs */}
        <div className="px-5 py-3.5 border-b border-slate-200/85 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-sky-300 flex items-center justify-center text-xs font-bold shrink-0">
              {account.avatarInitials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                <span className="truncate">{account.name}</span>
                {roleMeta && (
                  <span className="text-xs font-medium text-slate-500">· {roleMeta.shortLabel}</span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{account.email}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'profile'
                    ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>账户信息</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('site')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'site'
                    ? 'bg-white text-slate-950 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>个人 Site</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭个人账户"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto clean-scroll flex-1 bg-slate-50/40">
          {activeTab === 'profile' ? (
            <div className="space-y-4 max-w-2xl">
              <section className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-950">{account.name}</h3>
                    <p className="text-xs text-slate-500">
                      {expertProfile?.title || 'AgentNexus 协作网络成员'} · {account.planLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>退出登录</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3.5 border-t border-slate-100 text-xs">
                  <div>
                    <div className="text-[11px] text-slate-400">绑定邮箱</div>
                    <div className="mt-0.5 font-mono text-slate-800 truncate">{account.email}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">合伙人身份</div>
                    <div className="mt-0.5 font-medium text-slate-800">
                      {roleMeta ? roleMeta.shortLabel : 'OPC'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">履约信誉</div>
                    <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900">
                      {expertProfile
                        ? `${expertProfile.reputationScore} · 已交付 ${expertProfile.completedProjects} 单`
                        : '已认证'}
                    </div>
                  </div>
                </div>

                {expertProfile?.specialties && expertProfile.specialties.length > 0 && (
                  <div className="pt-3.5 border-t border-slate-100 text-xs text-slate-600">
                    <span className="text-slate-400">擅长方向：</span>
                    <span>{expertProfile.specialties.join(' · ')}</span>
                  </div>
                )}

                <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-slate-600">
                    <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800 shrink-0">个人内嵌 Site</span>
                    {personalSite ? (
                      <span className="font-mono text-[11px] text-slate-500 truncate">
                        {formatFreeDomainUrl(personalSite.slug)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">尚未创建</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('site')}
                    className="text-xs font-medium text-blue-700 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    进入个人 Site（预览 / 编辑 / 版本） →
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <EmbeddedSiteWorkspace
              seed={{
                entityKind: 'personal',
                entityId: personalEntityId,
                title: `${account.name} · 个人主页`,
                tagline: expertProfile?.title || `${account.planLabel} · AI 原生协作主理人`,
                summary:
                  expertProfile?.bio ||
                  expertProfile?.outsourcingDomain ||
                  '基于异构 Agent 协作网络推进产品构建与项目交付。',
                ownerName: account.name,
                defaultSlug:
                  personalSite?.slug || sanitizeSiteSlug('ronnie-opc', personalEntityId),
                highlights: expertProfile?.specialties || ['多 Agent 编排', '全栈交付', '协作共建'],
              }}
              site={personalSite}
              canEdit={true}
              onSave={onSaveEntitySite}
              onRestoreVersion={onRestoreEntitySiteVersion}
              storefront={storefront}
              frameHeightClass="h-[440px]"
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface AccountAuthModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (email: string, name?: string) => void;
}

export function AccountAuthModal({ open, onClose, onLogin }: AccountAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('Ronnie.Shi79@gmail.com');
  const [displayName, setDisplayName] = useState('Ronnie');
  const [password, setPassword] = useState('••••••••••••');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onLogin(email.trim(), displayName.trim() || undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {mode === 'login' ? '登录 AgentNexus 账号' : '注册 AgentNexus 工作区账号'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              跨项目同步专家团队、加密云工作区与平台自动结算台账
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="关闭登录窗口"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              账号密码登录
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              快速注册开通
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                称呼 / 专家名称
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="例如：Ronnie"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              工作邮箱 / AgentNexus ID
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              登录密码
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="输入登录密码"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 flex items-center gap-2 text-[11px] text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>登录后自动绑定 anx-worker 私有节点凭证与 Harness 结算护栏。</span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              稍后再说
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              {mode === 'login' ? (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>立即登录</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>注册并登录</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
