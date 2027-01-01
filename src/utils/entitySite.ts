import type {
  CommunityEvent,
  CommunityProduct,
  CommunityZone,
  EntitySiteConfig,
  EntitySiteOwnerKind,
  EntitySiteTheme,
  EntitySiteVersion,
  ExpertAgent,
  HumanExpert,
  MarketOffer,
  ProjectWorkspace,
  SiteMountedOfferingRef,
  ZoneProjectOpportunity,
} from '../types/agentnexus';

export const FREE_DOMAIN_HOST = '空间站点 /';

export const ENTITY_SITE_KIND_LABELS: Record<EntitySiteOwnerKind, string> = {
  project: '项目站点',
  community: '社区站点',
  personal: '合伙人 / OPC 站点',
  agent: 'Agent 站点',
};

export const ENTITY_SITE_THEME_OPTIONS: {
  id: EntitySiteTheme;
  label: string;
  desc: string;
}[] = [
  { id: 'editorial', label: '极简编辑风', desc: '白底黑字、清晰排版、适合作品与产品文档' },
  { id: 'slate_dark', label: '深色工程风', desc: '深岩灰工程美学、适合技术项目与 Agent 工具' },
  { id: 'studio', label: '展厅工作室风', desc: '暖灰画布与网格卡片、适合社区与个人 OPC 品牌' },
];

export function buildEntitySiteKey(kind: EntitySiteOwnerKind, entityId: string): string {
  return `${kind}:${entityId}`;
}

export function sanitizeSiteSlug(raw: string, fallback = 'site'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+\/s\//, '')
    .replace(/^\/?s\//, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  if (cleaned.length >= 2) return cleaned;
  const safeFallback = fallback
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  return safeFallback.length >= 2 ? safeFallback : 'nexus-site';
}

export function formatFreeDomainUrl(slug: string): string {
  return `${FREE_DOMAIN_HOST}${sanitizeSiteSlug(slug)}`;
}

/**
 * Validates external URLs strictly so only http: and https: protocols are rendered as links.
 */
export function isSafeHttpUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface VibeSiteGenerationInput {
  title: string;
  tagline: string;
  summary: string;
  ownerName: string;
  kindLabel: string;
  slug: string;
  highlights?: string[];
  theme?: EntitySiteTheme;
  vibePrompt?: string;
}

/**
 * Generates a self-contained, responsive HTML document tailored to an entity's real metadata.
 * All dynamic strings are HTML-escaped; the document executes only inside a strict sandboxed iframe.
 */
export function generateVibeSiteHtml(input: VibeSiteGenerationInput): string {
  const theme = input.theme || 'editorial';
  const title = escapeHtml(input.title.trim() || '未命名站点');
  const tagline = escapeHtml(input.tagline.trim() || 'AI 原生协作主体主页');
  const summary = escapeHtml(input.summary.trim() || '正在通过异构 Agent 网络持续构建与交付。');
  const owner = escapeHtml(input.ownerName.trim() || '主理人');
  const kindLabel = escapeHtml(input.kindLabel);
  const slug = escapeHtml(sanitizeSiteSlug(input.slug));
  const promptNote = input.vibePrompt?.trim() ? escapeHtml(input.vibePrompt.trim()) : '';
  const items = (input.highlights && input.highlights.length > 0
    ? input.highlights
    : ['空间资源原生托管', '直连平台信用与撮合', '支持人机协同交付']
  )
    .slice(0, 6)
    .map((h) => escapeHtml(h));

  const palette =
    theme === 'slate_dark'
      ? {
          bg: '#0b0f17',
          surface: '#111827',
          border: 'rgba(148,163,184,0.18)',
          text: '#f8fafc',
          muted: '#94a3b8',
          accent: '#38bdf8',
          chipBg: 'rgba(56,189,248,0.1)',
        }
      : theme === 'studio'
        ? {
            bg: '#f7f6f3',
            surface: '#ffffff',
            border: 'rgba(15,23,42,0.1)',
            text: '#111827',
            muted: '#57534e',
            accent: '#0f172a',
            chipBg: '#f1f0ec',
          }
        : {
            bg: '#ffffff',
            surface: '#fafafa',
            border: '#e2e8f0',
            text: '#0f172a',
            muted: '#475569',
            accent: '#1d4ed8',
            chipBg: '#f8fafc',
          };

  const highlightHtml = items
    .map(
      (item, idx) => `
      <div class="card">
        <div class="idx">0${idx + 1}</div>
        <div class="card-text">${item}</div>
      </div>`,
    )
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", sans-serif;
    background: ${palette.bg};
    color: ${palette.text};
    line-height: 1.65;
    padding: 36px 28px 48px;
  }
  .wrap { max-width: 720px; margin: 0 auto; }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding-bottom: 18px;
    border-bottom: 1px solid ${palette.border};
    font-size: 12px;
    color: ${palette.muted};
  }
  .slug { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .hero { padding: 36px 0 28px; }
  .kicker {
    font-size: 12px;
    font-weight: 600;
    color: ${palette.accent};
    letter-spacing: 0.04em;
    margin-bottom: 10px;
  }
  h1 {
    font-size: 30px;
    line-height: 1.2;
    font-weight: 700;
    letter-spacing: -0.02em;
    margin-bottom: 12px;
  }
  .tagline {
    font-size: 15px;
    color: ${palette.muted};
    max-width: 580px;
  }
  .panel {
    margin-top: 24px;
    padding: 20px 22px;
    border-radius: 12px;
    background: ${palette.surface};
    border: 1px solid ${palette.border};
    font-size: 14px;
    color: ${palette.muted};
  }
  .panel-title {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    color: ${palette.text};
    margin-bottom: 8px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 12px;
    margin-top: 20px;
  }
  .card {
    padding: 16px;
    border-radius: 10px;
    background: ${palette.surface};
    border: 1px solid ${palette.border};
  }
  .idx {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: ${palette.accent};
    margin-bottom: 6px;
  }
  .card-text { font-size: 13px; font-weight: 500; color: ${palette.text}; }
  .note {
    margin-top: 18px;
    padding: 12px 16px;
    border-radius: 8px;
    background: ${palette.chipBg};
    border: 1px solid ${palette.border};
    font-size: 12px;
    color: ${palette.muted};
  }
  footer {
    margin-top: 32px;
    padding-top: 16px;
    border-top: 1px solid ${palette.border};
    display: flex;
    justify-content: space-between;
    font-size: 11.5px;
    color: ${palette.muted};
  }
</style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <span>${kindLabel} · ${owner}</span>
      <span class="slug">空间站点 /${slug}</span>
    </div>
    <section class="hero">
      <div class="kicker">${kindLabel}</div>
      <h1>${title}</h1>
      <p class="tagline">${tagline}</p>
    </section>
    <section class="panel">
      <div class="panel-title">关于与进展</div>
      <div>${summary}</div>
    </section>
    <section class="grid">${highlightHtml}</section>
    ${promptNote ? `<div class="note">Vibe 定制说明：${promptNote}</div>` : ''}
    <footer>
      <span>${title}</span>
      <span>由 ${owner} 维护 · 空间原生站点资源</span>
    </footer>
  </div>
</body>
</html>`;
}

export function ensureSiteVersions(config: EntitySiteConfig): EntitySiteVersion[] {
  if (config.versions && config.versions.length > 0) {
    return config.versions;
  }
  return [
    {
      id: `ver_init_${config.entityKey}`,
      versionLabel: 'v1',
      note: '初始站点版本',
      mode: config.mode,
      slug: config.slug,
      vibeTheme: config.vibeTheme,
      vibePrompt: config.vibePrompt,
      customHtml: config.customHtml,
      showNativeTrustBar: config.showNativeTrustBar,
      savedAt: config.updatedAt || '今天',
    },
  ];
}

function attachSeedVersions(
  config: EntitySiteConfig,
  v1Html?: string,
  v1Note = '初始标准模板创建',
  v2Note = '升级为自定义 Vibe 页面布局',
): EntitySiteConfig {
  const v2Id = `ver_v2_${config.entityId}`;
  const v1Id = `ver_v1_${config.entityId}`;
  const versions: EntitySiteVersion[] = [
    {
      id: v2Id,
      versionLabel: 'v2',
      note: v2Note,
      mode: config.mode,
      slug: config.slug,
      vibeTheme: config.vibeTheme,
      vibePrompt: config.vibePrompt,
      customHtml: config.customHtml,
      showNativeTrustBar: config.showNativeTrustBar,
      savedAt: '今天 14:20',
    },
  ];
  if (v1Html) {
    versions.push({
      id: v1Id,
      versionLabel: 'v1',
      note: v1Note,
      mode: 'vibe',
      slug: config.slug,
      vibeTheme: 'editorial',
      vibePrompt: '首版基础结构',
      customHtml: v1Html,
      showNativeTrustBar: true,
      savedAt: '昨天 19:05',
    });
  }
  return {
    ...config,
    versions,
    activeVersionId: v2Id,
  };
}

/**
 * Seeds Space Sites for existing entities (Project, Community, Agent, Personal OPC)
 * so feed mounting and site-prioritized Service Market ranking work immediately.
 */
export function buildDefaultEntitySites(input: {
  products: CommunityProduct[];
  zoneProjects: ZoneProjectOpportunity[];
  zones: CommunityZone[];
  humanExperts: HumanExpert[];
  agents?: ExpertAgent[];
  workspaces?: ProjectWorkspace[];
  events?: CommunityEvent[];
  offers?: MarketOffer[];
}): Record<string, EntitySiteConfig> {
  const sites: Record<string, EntitySiteConfig> = {};

  const firstProduct = input.products[0];
  if (firstProduct) {
    const slug = sanitizeSiteSlug(firstProduct.name, 'project-hub');
    const key = buildEntitySiteKey('project', firstProduct.id);
    const linkedOffers = (input.offers || [])
      .filter((o) => o.backingType === 'product' && o.backingEntityId === firstProduct.id)
      .slice(0, 2);
    const productMounts: SiteMountedOfferingRef[] = [
      { kind: 'product', entityId: firstProduct.id },
      ...linkedOffers.map((o): SiteMountedOfferingRef => ({ kind: 'offer', entityId: o.id })),
    ];
    const v1Html = generateVibeSiteHtml({
      title: firstProduct.name,
      tagline: firstProduct.tagline,
      summary: firstProduct.summary,
      ownerName: firstProduct.creatorName,
      kindLabel: firstProduct.category === 'open_source' ? '开源项目' : '产品型项目',
      slug,
      highlights: firstProduct.highlights,
      theme: 'editorial',
    });
    const v2Html = generateVibeSiteHtml({
      title: firstProduct.name,
      tagline: firstProduct.tagline,
      summary: firstProduct.summary,
      ownerName: firstProduct.creatorName,
      kindLabel: firstProduct.category === 'open_source' ? '开源项目' : '产品型项目',
      slug,
      highlights: firstProduct.highlights,
      theme: 'slate_dark',
      vibePrompt: '深色工程风产品官网，突出架构亮点与共创进展',
    });
    sites[key] = attachSeedVersions(
      {
        entityKey: key,
        entityKind: 'project',
        entityId: firstProduct.id,
        slug,
        mode: 'vibe',
        published: true,
        vibeTheme: 'slate_dark',
        vibePrompt: '深色工程风产品官网，突出架构亮点与开源/共创进展',
        customHtml: v2Html,
        showNativeTrustBar: true,
        mountedOfferings: productMounts,
        updatedAt: '今天 14:20',
      },
      v1Html,
      '初版项目介绍页',
      '切换深色工程风并补充架构亮点',
    );
  }

  // Seed an embedded Site for the first managed project workspace so Space -> Projects -> Site works immediately
  const firstWorkspace = (input.workspaces || []).find((w) => w.role === 'leading') || input.workspaces?.[0];
  if (firstWorkspace) {
    const slug = sanitizeSiteSlug(firstWorkspace.name, firstWorkspace.id);
    const key = buildEntitySiteKey('project', firstWorkspace.id);
    if (!sites[key]) {
      const v1Html = generateVibeSiteHtml({
        title: firstWorkspace.name,
        tagline: firstWorkspace.goal,
        summary: firstWorkspace.goal,
        ownerName: '林致远（我）',
        kindLabel: '协作项目站点',
        slug,
        highlights: ['多 Agent 并行交付', '里程碑产物沉淀', '支持对外协作挂载'],
        theme: 'editorial',
      });
      const v2Html = generateVibeSiteHtml({
        title: firstWorkspace.name,
        tagline: firstWorkspace.goal,
        summary: `${firstWorkspace.goal}。当前项目在空间内由异构 Agent 与合伙人协同推进，对外提供实时进展、架构文档与协作接入说明。`,
        ownerName: '林致远（我）',
        kindLabel: '协作项目站点',
        slug,
        highlights: ['多 Agent 并行交付', '阶段产物与验收记录', '开放共创与合伙对接'],
        theme: 'slate_dark',
        vibePrompt: '项目对外进展页：展示目标、协作模式与对外对接方式',
      });
      sites[key] = attachSeedVersions(
        {
          entityKey: key,
          entityKind: 'project',
          entityId: firstWorkspace.id,
          slug,
          mode: 'vibe',
          published: true,
          vibeTheme: 'slate_dark',
          vibePrompt: '项目对外进展页：展示目标、协作模式与对外对接方式',
          customHtml: v2Html,
          showNativeTrustBar: true,
          updatedAt: '今天 14:20',
        },
        v1Html,
        '创建项目初始说明页',
        '更新深色工程版面与开放协作说明',
      );
    }
  }

  const firstPrivateZone = input.zones.find((z) => !z.isPlatformDefault && !z.comingSoon);
  if (firstPrivateZone) {
    const slug = sanitizeSiteSlug(firstPrivateZone.shortCode || firstPrivateZone.id, 'community');
    const key = buildEntitySiteKey('community', firstPrivateZone.id);
    const zoneHighlights = [
      ...firstPrivateZone.focusDomains.slice(0, 3),
      firstPrivateZone.resourceProfile?.city
        ? `所在城市：${firstPrivateZone.resourceProfile.city}`
        : '分布式协作网络',
    ];
    const v1Html = generateVibeSiteHtml({
      title: firstPrivateZone.name,
      tagline: firstPrivateZone.tagline,
      summary: firstPrivateZone.recruitment?.recruitmentPitch || firstPrivateZone.tagline,
      ownerName: firstPrivateZone.principalName,
      kindLabel: `${firstPrivateZone.typeLabel} · 长期社区`,
      slug,
      highlights: zoneHighlights,
      theme: 'editorial',
    });
    const v2Html = generateVibeSiteHtml({
      title: firstPrivateZone.name,
      tagline: firstPrivateZone.tagline,
      summary: firstPrivateZone.recruitment?.recruitmentPitch || firstPrivateZone.tagline,
      ownerName: firstPrivateZone.principalName,
      kindLabel: `${firstPrivateZone.typeLabel} · 长期社区`,
      slug,
      highlights: zoneHighlights,
      theme: 'studio',
      vibePrompt: '工作室展厅风社区主页，清晰呈现常驻方向与资源支持',
    });
    const zoneEvents = (input.events || []).filter((e) => e.zoneId === firstPrivateZone.id).slice(0, 1);
    const zoneProjectsList = input.zoneProjects.filter((p) => p.zoneId === firstPrivateZone.id).slice(0, 1);
    const communityMounts: SiteMountedOfferingRef[] = [
      { kind: 'service', entityId: firstPrivateZone.id },
      ...zoneEvents.map((e): SiteMountedOfferingRef => ({ kind: 'event', entityId: e.id })),
      ...zoneProjectsList.map((p): SiteMountedOfferingRef => ({ kind: 'recruit', entityId: p.id })),
    ];
    sites[key] = attachSeedVersions(
      {
        entityKey: key,
        entityKind: 'community',
        entityId: firstPrivateZone.id,
        slug,
        mode: 'vibe',
        published: true,
        vibeTheme: 'studio',
        vibePrompt: '工作室展厅风社区主页，清晰呈现常驻方向、资源支持与共创氛围',
        customHtml: v2Html,
        showNativeTrustBar: true,
        mountedOfferings: communityMounts,
        updatedAt: '今天 14:20',
      },
      v1Html,
      '首版社区简介页',
      '升级工作室展厅版面并补充资源亮点',
    );
  }

  const meExpert = input.humanExperts.find((h) => h.id === 'human_me' || h.isCurrentUser);
  if (meExpert) {
    const slug = sanitizeSiteSlug('ronnie-opc', 'opc');
    const key = buildEntitySiteKey('personal', meExpert.id);
    const v1Html = generateVibeSiteHtml({
      title: `${meExpert.name} · 个人主页`,
      tagline: meExpert.title,
      summary: meExpert.bio || meExpert.outsourcingDomain || '独立构建者，专注多 Agent 协作产品与系统交付。',
      ownerName: meExpert.name,
      kindLabel: `${meExpert.principalType.toUpperCase()} 个人站点`,
      slug,
      highlights: meExpert.specialties.slice(0, 4),
      theme: 'studio',
    });
    const v2Html = generateVibeSiteHtml({
      title: `${meExpert.name} · OPC Studio`,
      tagline: meExpert.title,
      summary: meExpert.bio || meExpert.outsourcingDomain || '独立构建者，专注多 Agent 协作产品与系统交付。',
      ownerName: meExpert.name,
      kindLabel: `${meExpert.principalType.toUpperCase()} 个人站点`,
      slug,
      highlights: meExpert.specialties.slice(0, 4),
      theme: 'editorial',
      vibePrompt: '极简个人 OPC 主页，展示代表能力与协作方式',
    });
    const personalMounts: SiteMountedOfferingRef[] = [];
    if (firstProduct) personalMounts.push({ kind: 'product', entityId: firstProduct.id });
    const firstOffer = input.offers?.[0];
    if (firstOffer) personalMounts.push({ kind: 'offer', entityId: firstOffer.id });
    const firstEvent = input.events?.[0];
    if (firstEvent) personalMounts.push({ kind: 'event', entityId: firstEvent.id });
    const firstAgent = (input.agents || []).find((a) => a.isListedInMarket);
    if (firstAgent) personalMounts.push({ kind: 'service', entityId: firstAgent.id });
    if (input.zoneProjects[0]) {
      personalMounts.push({ kind: 'recruit', entityId: input.zoneProjects[0].id });
    }
    sites[key] = attachSeedVersions(
      {
        entityKey: key,
        entityKind: 'personal',
        entityId: meExpert.id,
        slug,
        mode: 'vibe',
        published: true,
        vibeTheme: 'editorial',
        vibePrompt: '极简个人 OPC 主页，展示主攻方向、代表能力与协作方式',
        customHtml: v2Html,
        showNativeTrustBar: true,
        mountedOfferings: personalMounts,
        updatedAt: '今天 14:20',
      },
      v1Html,
      '初始化个人名片主页',
      '调整极简编辑风与代表能力展示',
    );
  }

  // Also ensure the first zoneProject has a clean default slug record (standard mode) if needed
  const firstDelivery = input.zoneProjects[0];
  if (firstDelivery) {
    const slug = sanitizeSiteSlug(firstDelivery.id.replace(/^opp_/, 'proj-'), 'delivery');
    const key = buildEntitySiteKey('project', firstDelivery.id);
    if (!sites[key]) {
      sites[key] = {
        entityKey: key,
        entityKind: 'project',
        entityId: firstDelivery.id,
        slug,
        mode: 'standard',
        published: true,
        showNativeTrustBar: true,
        updatedAt: '今天',
      };
    }
  }

  // Seed a Space Site for the first listed Agent so Market -> Services demonstrates site-first ranking
  const firstListedAgent = (input.agents || []).find((a) => a.isListedInMarket);
  if (firstListedAgent) {
    const slug = sanitizeSiteSlug(firstListedAgent.handle.replace(/^@/, ''), firstListedAgent.id);
    const key = buildEntitySiteKey('agent', firstListedAgent.id);
    sites[key] = {
      entityKey: key,
      entityKind: 'agent',
      entityId: firstListedAgent.id,
      slug,
      mode: 'vibe',
      published: true,
      vibeTheme: 'slate_dark',
      vibePrompt: '深色工程风 Agent 能力站点，展示能力边界、历史验收案例与任务协作入口',
      customHtml: generateVibeSiteHtml({
        title: `${firstListedAgent.handle} · ${firstListedAgent.name}`,
        tagline: firstListedAgent.title,
        summary: `运行底座：${firstListedAgent.runtimeAgent} (${firstListedAgent.defaultModel})。已完成 ${firstListedAgent.performance.completedProjects} 个交付单，支持单次任务委托与项目派驻协作。`,
        ownerName: firstListedAgent.ownerHumanName || 'AIBuilder 作者',
        kindLabel: 'Agent 空间站点',
        slug,
        highlights: firstListedAgent.skills.slice(0, 4),
        theme: 'slate_dark',
        vibePrompt: '深色工程风 Agent 能力站点，展示能力边界与交付实绩',
      }),
      showNativeTrustBar: true,
      updatedAt: '今天',
    };
  }

  // Also seed a Vibe Space Site for the current user's first developed private Agent
  const myFirstAgent = (input.agents || []).find(
    (a) => (a.ownership === 'private' || a.ownerHumanId === 'human_me') && a.id !== firstListedAgent?.id,
  );
  if (myFirstAgent) {
    const slug = sanitizeSiteSlug(myFirstAgent.handle.replace(/^@/, ''), myFirstAgent.id);
    const key = buildEntitySiteKey('agent', myFirstAgent.id);
    if (!sites[key]) {
      sites[key] = {
        entityKey: key,
        entityKind: 'agent',
        entityId: myFirstAgent.id,
        slug,
        mode: 'vibe',
        published: true,
        vibeTheme: 'editorial',
        vibePrompt: '自研 Agent 空间站点，展示核心技能边界、交付案例与任务发起入口',
        customHtml: generateVibeSiteHtml({
          title: `${myFirstAgent.handle} · ${myFirstAgent.name}`,
          tagline: myFirstAgent.title,
          summary: `运行底座：${myFirstAgent.runtimeAgent} (${myFirstAgent.defaultModel})。已验收交付 ${myFirstAgent.performance.completedProjects} 单，支持按任务接入项目群协同。`,
          ownerName: myFirstAgent.ownerHumanName || '我',
          kindLabel: 'Agent 空间站点',
          slug,
          highlights: myFirstAgent.skills.slice(0, 4),
          theme: 'editorial',
          vibePrompt: '自研 Agent 空间站点，由我管理并可在交流与服务中挂载',
        }),
        showNativeTrustBar: true,
        updatedAt: '今天',
      };
    }
  }

  // Also seed a second partner site (non-current-user listed expert) to demonstrate site-first ranking in Services
  const secondPartner = input.humanExperts.find(
    (h) => !h.isCurrentUser && h.id !== meExpert?.id && Boolean(h.listedInMarket !== false),
  );
  if (secondPartner) {
    const slug = sanitizeSiteSlug(secondPartner.id.replace(/^human_/, 'partner-'), 'partner');
    const key = buildEntitySiteKey('personal', secondPartner.id);
    sites[key] = {
      entityKey: key,
      entityKind: 'personal',
      entityId: secondPartner.id,
      slug,
      mode: 'vibe',
      published: true,
      vibeTheme: 'studio',
      vibePrompt: '合伙人能力与交付案例站点，展示核心专长与可协作方向',
      customHtml: generateVibeSiteHtml({
        title: `${secondPartner.name} · ${secondPartner.principalType.toUpperCase()}`,
        tagline: secondPartner.title,
        summary: secondPartner.outsourcingDomain || secondPartner.bio,
        ownerName: secondPartner.name,
        kindLabel: `${secondPartner.principalType.toUpperCase()} 空间站点`,
        slug,
        highlights: secondPartner.specialties.slice(0, 4),
        theme: 'studio',
        vibePrompt: '合伙人能力与交付案例站点，展示实战项目与合作方式',
      }),
      showNativeTrustBar: true,
      updatedAt: '今天',
    };
  }

  return sites;
}
