import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  FolderKanban,
  Globe,
  Hash,
  Heading2,
  Link2,
  Loader2,
  Package,
  Pin,
  PlaySquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityEventFormat,
  CommunityPostFormat,
  CommunityPostMount,
  EntitySiteMode,
  EntitySiteOwnerKind,
  MarketOfferKind,
  OfferBackingType,
  PrincipalRoleType,
  PublishCommunityEventInput,
  PublishExpertServiceInput,
  PublishMarketOfferInput,
  SiteMountedOfferingKind,
  SiteMountedOfferingRef,
} from '../../types/agentnexus';
import { reviewMarketListing, type MarketListingReviewType } from '../../services/api';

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
  activeZoneId?: string;
  mountableProjects?: MountableProjectOption[];
  mountableCommunities?: MountableCommunityOption[];
  mountableSites?: MountableSiteOption[];
  mountableProducts?: MountableProductOption[];
  mountableServices?: MountableServiceOption[];
  mountableRecruits?: MountableRecruitOption[];
  mountableEvents?: MountableEventOption[];
  mountableOffers?: MountableOfferOption[];
  backingOptions?: BackingEntityOption[];
  openMountSignal?: number;
  onPublishQuickPost: (input: {
    title: string;
    content: string;
    format: CommunityPostFormat;
    mediaCaption?: string;
    mountedResource?: CommunityPostMount;
    tags?: string[];
    pinned?: boolean;
  }) => void;
  onCreateOffer?: (input: PublishMarketOfferInput) => string;
  onCreateEvent?: (
    input: PublishCommunityEventInput,
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onCreateRecruit?: (
    input: {
      zoneId: string;
      title: string;
      summary: string;
      budgetUsd: number;
      durationDays: number;
      requiredRoles: string[];
      visibility?: 'public' | 'community_only';
    },
    options?: { publishToPublicFeed?: boolean },
  ) => string;
  onCreateService?: (input: PublishExpertServiceInput) => string;
  onMountToPersonalSite?: (ref: SiteMountedOfferingRef) => void;
  onJumpToMarket?: (section: 'services' | 'recruit' | 'crowdfund' | 'event' | 'offer') => void;
}

type ExistingMountFilter =
  | 'offer'
  | 'product'
  | 'service'
  | 'recruit'
  | 'event'
  | 'site'
  | 'project'
  | 'community';

type QuickCreateKind = 'offer' | 'event' | 'recruit' | 'service';

const STOREFRONT_MOUNT_KINDS = new Set<string>(['offer', 'product', 'service', 'recruit', 'event']);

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

function evaluateLocalMarketScore(
  kind: QuickCreateKind | ExistingMountFilter,
  title: string,
  summary: string,
): { approved: boolean; score: number; verdict: string } {
  const cleanTitle = title.trim();
  const cleanSummary = summary.trim();
  let score = 68;
  if (cleanTitle.length >= 6) score += 10;
  if (cleanSummary.length >= 16) score += 10;
  if (kind === 'offer' || kind === 'service' || kind === 'event' || kind === 'recruit') {
    score += 4;
  }
  const clamped = Math.min(96, score);
  const approved = clamped >= 75;
  return {
    approved,
    score: clamped,
    verdict: approved
      ? '信息完整且具备明确供给/协作指向，准予同步沉淀至市场目录。'
      : '描述信息略简短，暂保留在动态流中展示，补充细节后即可同步入市。',
  };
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
    placeholder: '分享实战复盘、产品更新或服务动态（可选在下方挂载优惠、产品、服务、活动或站点）...',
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

const EXISTING_TABS: Array<{ id: ExistingMountFilter; label: string }> = [
  { id: 'offer', label: '优惠' },
  { id: 'product', label: '产品' },
  { id: 'service', label: '服务' },
  { id: 'recruit', label: '招募' },
  { id: 'event', label: '活动' },
  { id: 'site', label: '站点' },
  { id: 'community', label: '社区' },
];

const CREATE_TABS: Array<{ id: QuickCreateKind; label: string }> = [
  { id: 'offer', label: '发优惠' },
  { id: 'service', label: '挂服务' },
  { id: 'event', label: '建活动' },
  { id: 'recruit', label: '发招募' },
];

export function CommunityInlineComposer({
  communityName,
  canManagePrincipal,
  activeZoneId = 'zone_public',
  mountableProjects = [],
  mountableCommunities = [],
  mountableSites = [],
  mountableProducts = [],
  mountableServices = [],
  mountableRecruits = [],
  mountableEvents = [],
  mountableOffers = [],
  backingOptions = [],
  openMountSignal = 0,
  onPublishQuickPost,
  onCreateOffer,
  onCreateEvent,
  onCreateRecruit,
  onCreateService,
  onMountToPersonalSite,
  onJumpToMarket,
}: CommunityInlineComposerProps) {
  const [format, setFormat] = useState<CommunityPostFormat>('article');
  const [showTitleInput, setShowTitleInput] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [pinned, setPinned] = useState(false);

  // Unified Mount Drawer State
  const [mountDrawerOpen, setMountDrawerOpen] = useState(false);
  const [mountDrawerMode, setMountDrawerMode] = useState<'existing' | 'create'>('existing');
  const [existingTab, setExistingTab] = useState<ExistingMountFilter>('offer');
  const [createKind, setCreateKind] = useState<QuickCreateKind>('offer');
  const [mountedResource, setMountedResource] = useState<CommunityPostMount | undefined>(undefined);

  // AI Market Gatekeeper & Site Sync toggles
  const [syncToMarket, setSyncToMarket] = useState(true);
  const [syncToPersonalSite, setSyncToPersonalSite] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastVerdict, setLastVerdict] = useState<{
    approved: boolean;
    score: number;
    text: string;
    marketSection?: 'services' | 'recruit' | 'event' | 'offer';
  } | null>(null);

  // Quick-Create Form State: Offer
  const [offerBackingKey, setOfferBackingKey] = useState('');
  const [offerKind, setOfferKind] = useState<MarketOfferKind>('discount');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerBenefit, setOfferBenefit] = useState('');
  const [offerQuota, setOfferQuota] = useState('50');
  const [offerCondition, setOfferCondition] = useState('社区实名成员可领，每人限领 1 份');
  const [offerExpires, setOfferExpires] = useState('30 天内有效');

  // Quick-Create Form State: Service
  const [srvRole, setSrvRole] = useState<PrincipalRoleType>('fde');
  const [srvCategory, setSrvCategory] = useState('企业 FDE');
  const [srvTitle, setSrvTitle] = useState('');
  const [srvRate, setSrvRate] = useState('$1,800/周 起');
  const [srvTags, setSrvTags] = useState('工作流落地, 私有化部署');

  // Quick-Create Form State: Event
  const [evTitle, setEvTitle] = useState('');
  const [evFormat, setEvFormat] = useState<CommunityEventFormat>('online_live');
  const [evTime, setEvTime] = useState('本周六 20:00');
  const [evLocation, setEvLocation] = useState('社区直播间');
  const [evPrice, setEvPrice] = useState('0');
  const [evCrowdfund, setEvCrowdfund] = useState('');

  // Quick-Create Form State: Recruit
  const [recTitle, setRecTitle] = useState('');
  const [recBudget, setRecBudget] = useState('3000');
  const [recDays, setRecDays] = useState('14');
  const [recRoles, setRecRoles] = useState('AIBuilder, FDE 专家');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Default first backing option for offers
  useEffect(() => {
    if (!offerBackingKey && backingOptions.length > 0) {
      const first = backingOptions[0];
      setOfferBackingKey(`${first.type}:${first.id}`);
    }
  }, [backingOptions, offerBackingKey]);

  // Open mount drawer when redirected from Market prompt
  useEffect(() => {
    if (openMountSignal > 0) {
      setMountDrawerOpen(true);
      setMountDrawerMode('create');
      window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 60);
    }
  }, [openMountSignal]);

  const activeFormatMeta = FORMAT_OPTIONS.find((item) => item.id === format) || FORMAT_OPTIONS[0];

  const isCreatingCommercial = mountDrawerOpen && mountDrawerMode === 'create';
  const isCommercialMount =
    isCreatingCommercial ||
    (mountedResource !== undefined && STOREFRONT_MOUNT_KINDS.has(mountedResource.kind));

  const selectedBacking = useMemo(() => {
    if (!offerBackingKey) return undefined;
    const [type, ...rest] = offerBackingKey.split(':');
    const id = rest.join(':');
    return backingOptions.find((item) => item.type === type && item.id === id);
  }, [backingOptions, offerBackingKey]);

  const canCreateCurrentKind = useMemo(() => {
    if (!isCreatingCommercial) return true;
    if (createKind === 'offer') {
      return Boolean(onCreateOffer && selectedBacking && offerTitle.trim() && offerBenefit.trim());
    }
    if (createKind === 'service') {
      return Boolean(onCreateService && srvTitle.trim() && srvCategory.trim());
    }
    if (createKind === 'event') {
      return Boolean(onCreateEvent && evTitle.trim());
    }
    if (createKind === 'recruit') {
      return Boolean(onCreateRecruit && recTitle.trim());
    }
    return false;
  }, [
    createKind,
    evTitle,
    isCreatingCommercial,
    offerBenefit,
    offerTitle,
    onCreateEvent,
    onCreateOffer,
    onCreateRecruit,
    onCreateService,
    recTitle,
    selectedBacking,
    srvCategory,
    srvTitle,
  ]);

  const canSubmit =
    !isSubmitting &&
    (content.trim().length > 0 || (isCreatingCommercial && canCreateCurrentKind)) &&
    canCreateCurrentKind;

  const handleInsertTopic = () => {
    const next = content.trim() ? `${content.trim()} #AI工作流# ` : '#AI工作流# ';
    setContent(next);
    textareaRef.current?.focus();
  };

  const resetCreateForms = () => {
    setOfferTitle('');
    setOfferBenefit('');
    setSrvTitle('');
    setEvTitle('');
    setEvCrowdfund('');
    setRecTitle('');
  };

  const submitPost = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    setLastVerdict(null);

    try {
      let finalMount: CommunityPostMount | undefined = mountedResource;
      let verdictMarketSection: 'services' | 'recruit' | 'event' | 'offer' | undefined;
      let reviewVerdict: { approved: boolean; score: number; verdict: string } | null = null;
      let siteRefToMount: SiteMountedOfferingRef | null = null;
      let fallbackPostTitle: string | undefined;

      // 1. Handle inline quick-create & mount
      if (isCreatingCommercial) {
        let reviewType: MarketListingReviewType = 'offer';
        let reviewPayload: Record<string, unknown> = {};

        if (createKind === 'offer' && selectedBacking && onCreateOffer) {
          reviewType = 'offer';
          verdictMarketSection = 'offer';
          reviewPayload = {
            title: offerTitle.trim(),
            benefitValue: offerBenefit.trim(),
            backingEntityName: selectedBacking.name,
            backingType: selectedBacking.type,
            conditionLabel: offerCondition.trim(),
            summary: content.trim() || `${selectedBacking.name} 专属优惠权益`,
          };
          if (syncToMarket) {
            try {
              reviewVerdict = await reviewMarketListing({
                listingType: reviewType,
                payload: reviewPayload,
              });
            } catch {
              reviewVerdict = evaluateLocalMarketScore(
                'offer',
                offerTitle,
                content || offerCondition,
              );
            }
          }
          const approved = syncToMarket ? Boolean(reviewVerdict?.approved) : false;
          const createdId = onCreateOffer({
            title: offerTitle.trim(),
            summary:
              content.trim() || `${selectedBacking.name} 推广优惠：${offerBenefit.trim()}`,
            offerKind,
            benefitValue: offerBenefit.trim(),
            conditionLabel: offerCondition.trim(),
            backingType: selectedBacking.type,
            backingEntityId: selectedBacking.id,
            backingEntityName: selectedBacking.name,
            backingUrl: selectedBacking.url,
            sourceZoneId: activeZoneId,
            totalQuota: Math.max(5, Number(offerQuota) || 50),
            expiresAtLabel: offerExpires.trim() || '30 天内有效',
            visibility: approved ? 'public' : 'community_only',
          });
          if (createdId) {
            fallbackPostTitle = `${offerBenefit.trim()} · ${offerTitle.trim()}`;
            finalMount = {
              kind: 'offer',
              id: createdId,
              title: offerTitle.trim(),
              subtitle: offerCondition.trim(),
              metricLabel: offerBenefit.trim(),
              backingLabel: selectedBacking.name,
              marketSynced: approved,
              marketScore: reviewVerdict?.score,
            };
            siteRefToMount = { kind: 'offer', entityId: createdId };
          }
        } else if (createKind === 'service' && onCreateService) {
          reviewType = 'expert';
          verdictMarketSection = 'services';
          reviewPayload = {
            title: srvTitle.trim(),
            customServiceCategory: srvCategory.trim(),
            principalType: srvRole,
            referenceRateLabel: srvRate.trim(),
            bio: content.trim() || `${srvCategory.trim()} 专项交付服务`,
          };
          if (syncToMarket) {
            try {
              reviewVerdict = await reviewMarketListing({
                listingType: reviewType,
                payload: reviewPayload,
              });
            } catch {
              reviewVerdict = evaluateLocalMarketScore('service', srvTitle, content || srvCategory);
            }
          }
          const approved = syncToMarket ? Boolean(reviewVerdict?.approved) : false;
          const parsedTags = srvTags
            .split(/[,，/\s]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          const createdId = onCreateService({
            principalType: srvRole,
            customServiceCategory: srvCategory.trim(),
            serviceTags: parsedTags.length > 0 ? parsedTags : [srvCategory.trim()],
            title: srvTitle.trim(),
            outsourcingDomain: content.trim() || `${srvCategory.trim()} 专项交付与落地`,
            specialties: parsedTags.length > 0 ? parsedTags : [srvCategory.trim()],
            referenceRateLabel: srvRate.trim() || undefined,
            availabilityLabel: '本周可约',
            bio: content.trim() || `${srvCategory.trim()} 专项交付服务`,
          });
          if (createdId) {
            fallbackPostTitle = `${srvTitle.trim()} · ${srvCategory.trim()}`;
            finalMount = {
              kind: 'service',
              id: createdId,
              title: srvTitle.trim(),
              subtitle: srvCategory.trim(),
              metricLabel: srvRate.trim() || '按项目报价',
              serviceProviderType: 'expert',
              marketSynced: approved,
              marketScore: reviewVerdict?.score,
            };
            siteRefToMount = { kind: 'service', entityId: createdId };
          }
        } else if (createKind === 'event' && onCreateEvent) {
          reviewType = 'event';
          verdictMarketSection = 'event';
          const priceNum = Math.max(0, Number(evPrice) || 0);
          const thresholdNum = Number(evCrowdfund) || 0;
          reviewPayload = {
            title: evTitle.trim(),
            format: evFormat,
            startTimeLabel: evTime.trim(),
            location: evLocation.trim(),
            priceCny: priceNum,
            crowdfundThreshold: thresholdNum >= 2 ? thresholdNum : undefined,
            summary: content.trim() || `${evTitle.trim()} 活动报名`,
          };
          if (syncToMarket) {
            try {
              reviewVerdict = await reviewMarketListing({
                listingType: reviewType,
                payload: reviewPayload,
              });
            } catch {
              reviewVerdict = evaluateLocalMarketScore('event', evTitle, content || evLocation);
            }
          }
          const approved = syncToMarket ? Boolean(reviewVerdict?.approved) : false;
          const createdId = onCreateEvent(
            {
              zoneId: activeZoneId,
              title: evTitle.trim(),
              summary: content.trim() || `${evTitle.trim()}，欢迎直接报名交流。`,
              format: evFormat,
              startTimeLabel: evTime.trim() || '近期开场',
              location: evLocation.trim() || '社区直播间',
              isFree: priceNum <= 0,
              priceCny: priceNum,
              capacity: 60,
              crowdfundThreshold: thresholdNum >= 2 ? thresholdNum : undefined,
              visibility: approved ? 'public' : 'community_only',
            },
            { publishToPublicFeed: false },
          );
          if (createdId) {
            fallbackPostTitle = evTitle.trim();
            finalMount = {
              kind: 'event',
              id: createdId,
              title: evTitle.trim(),
              subtitle: `${evTime.trim()} · ${evLocation.trim()}`,
              metricLabel:
                thresholdNum >= 2
                  ? `满 ${thresholdNum} 人生效`
                  : priceNum <= 0
                    ? '免费报名'
                    : `¥${priceNum}/人`,
              marketSynced: approved,
              marketScore: reviewVerdict?.score,
            };
            siteRefToMount = { kind: 'event', entityId: createdId };
          }
        } else if (createKind === 'recruit' && onCreateRecruit) {
          reviewType = 'project';
          verdictMarketSection = 'recruit';
          const budgetNum = Math.max(200, Number(recBudget) || 3000);
          const daysNum = Math.max(1, Number(recDays) || 14);
          const roles = recRoles
            .split(/[,，/]+/)
            .map((s) => s.trim())
            .filter(Boolean);
          reviewPayload = {
            title: recTitle.trim(),
            budgetUsd: budgetNum,
            durationDays: daysNum,
            requiredRoles: roles,
            summary: content.trim() || `${recTitle.trim()} 协作招募`,
          };
          if (syncToMarket) {
            try {
              reviewVerdict = await reviewMarketListing({
                listingType: reviewType,
                payload: reviewPayload,
              });
            } catch {
              reviewVerdict = evaluateLocalMarketScore('recruit', recTitle, content || recRoles);
            }
          }
          const approved = syncToMarket ? Boolean(reviewVerdict?.approved) : false;
          const createdId = onCreateRecruit(
            {
              zoneId: activeZoneId,
              title: recTitle.trim(),
              summary: content.trim() || `招募 ${roles.join(' / ')} 共同交付本项目。`,
              budgetUsd: budgetNum,
              durationDays: daysNum,
              requiredRoles: roles.length > 0 ? roles : ['AIBuilder'],
              visibility: approved ? 'public' : 'community_only',
            },
            { publishToPublicFeed: false },
          );
          if (createdId) {
            fallbackPostTitle = recTitle.trim();
            finalMount = {
              kind: 'recruit',
              id: createdId,
              title: recTitle.trim(),
              subtitle: `需求角色：${roles.join(' / ')}`,
              metricLabel: `$${budgetNum.toLocaleString()} · ${daysNum}天`,
              marketSynced: approved,
              marketScore: reviewVerdict?.score,
            };
            siteRefToMount = { kind: 'recruit', entityId: createdId };
          }
        }
      } else if (finalMount && STOREFRONT_MOUNT_KINDS.has(finalMount.kind)) {
        // Mounting an existing commercial asset
        const mKind = finalMount.kind as SiteMountedOfferingKind;
        siteRefToMount = { kind: mKind, entityId: finalMount.id };
        if (syncToMarket) {
          reviewVerdict = evaluateLocalMarketScore(
            mKind,
            finalMount.title,
            content.trim() || finalMount.subtitle || '',
          );
          finalMount = {
            ...finalMount,
            marketSynced: reviewVerdict.approved,
            marketScore: reviewVerdict.score,
          };
          verdictMarketSection =
            mKind === 'service'
              ? 'services'
              : mKind === 'recruit'
                ? 'recruit'
                : mKind === 'event'
                  ? 'event'
                  : mKind === 'offer'
                    ? 'offer'
                    : undefined;
        }
      }

      // 2. Optionally mount to user's Personal Indie Site
      if (syncToPersonalSite && siteRefToMount && onMountToPersonalSite) {
        onMountToPersonalSite(siteRefToMount);
      }

      // 3. Publish the stream post
      const bodyText =
        content.trim() ||
        (finalMount ? `分享并挂载「${finalMount.title}」，欢迎直接交互或留言讨论。` : '');
      const inlineTags = extractInlineTags(bodyText);
      const finalTitle = deriveQuickTitle(title, bodyText, fallbackPostTitle);

      onPublishQuickPost({
        title: finalTitle,
        content: bodyText,
        format,
        mediaCaption: format === 'video' ? mediaCaption.trim() || undefined : undefined,
        mountedResource: finalMount,
        tags: inlineTags.length > 0 ? inlineTags : undefined,
        pinned: canManagePrincipal ? pinned : false,
      });

      // 4. Show quiet inline verdict banner if AI review or site mount occurred
      if (reviewVerdict) {
        const siteSuffix =
          syncToPersonalSite && siteRefToMount && onMountToPersonalSite
            ? '，并已同步挂载到我的个人 Site'
            : '';
        setLastVerdict({
          approved: reviewVerdict.approved,
          score: reviewVerdict.score,
          text: reviewVerdict.approved
            ? `已发布动态 · @市场准入评审官 评分 ${reviewVerdict.score}/100，已同步沉淀至市场${siteSuffix}`
            : `已发布动态 · @市场准入评审官 评分 ${reviewVerdict.score}/100（未达 75 分入市门槛，仅保留在动态流${siteSuffix}）`,
          marketSection: reviewVerdict.approved ? verdictMarketSection : undefined,
        });
      } else if (syncToPersonalSite && siteRefToMount && onMountToPersonalSite) {
        setLastVerdict({
          approved: true,
          score: 0,
          text: '已发布动态，并已同步挂载到我的个人 Site 橱窗',
        });
      }

      setTitle('');
      setContent('');
      setMediaCaption('');
      setMountedResource(undefined);
      setMountDrawerOpen(false);
      setShowTitleInput(false);
      setPinned(false);
      resetCreateForms();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitPost();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      void submitPost();
    }
  };

  const mountKindLabel = (kind: CommunityPostMount['kind']) => {
    switch (kind) {
      case 'offer':
        return '优惠';
      case 'product':
        return '产品';
      case 'service':
        return '服务';
      case 'recruit':
        return '招募';
      case 'event':
        return '活动';
      case 'site':
        return '站点';
      case 'community':
        return '社区';
      default:
        return '项目';
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden"
    >
      {/* Top Format Switcher Bar */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1">
          {FORMAT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = format === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

        <span className="text-[11px] text-slate-400">
          支持挂载产品 / 服务 / 优惠 / 活动 / 站点，经 AI 评审自动沉淀至市场
        </span>
      </div>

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
        {mountedResource && !isCreatingCommercial && (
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

        {/* Expandable Mount & Quick-Create Drawer */}
        {mountDrawerOpen && (
          <div className="rounded-lg border border-slate-200 bg-[#FAFAFA] p-3 space-y-3">
            {/* Drawer Mode Tabs */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setMountDrawerMode('existing')}
                  className={`text-xs font-semibold pb-1 -mb-[9px] border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    mountDrawerMode === 'existing'
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  挂载已有实体
                </button>
                <button
                  type="button"
                  onClick={() => setMountDrawerMode('create')}
                  className={`inline-flex items-center gap-1 text-xs font-semibold pb-1 -mb-[9px] border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    mountDrawerMode === 'create'
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Plus className="w-3 h-3" />
                  <span>新建并挂载</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMountDrawerOpen(false)}
                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="收起挂载面板"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {mountDrawerMode === 'existing' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-3 overflow-x-auto pb-1">
                  {EXISTING_TABS.map((tab) => {
                    const active = existingTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setExistingTab(tab.id)}
                        className={`text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'text-slate-900 underline underline-offset-4'
                            : 'text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-slate-200/60">
                  {existingTab === 'offer' &&
                    (mountableOffers.length === 0 ? (
                      <p className="py-2 text-xs text-slate-400">暂无已有优惠，可切换「新建并挂载」发布</p>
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

                  {existingTab === 'product' &&
                    (mountableProducts.length === 0 ? (
                      <p className="py-2 text-xs text-slate-400">暂无可挂载的产品</p>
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
                      <p className="py-2 text-xs text-slate-400">暂无可挂载的服务，可新建并挂载</p>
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

                  {existingTab === 'recruit' &&
                    (mountableRecruits.length === 0 ? (
                      <p className="py-2 text-xs text-slate-400">暂无可挂载的招募需求</p>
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

                  {existingTab === 'event' &&
                    (mountableEvents.length === 0 ? (
                      <p className="py-2 text-xs text-slate-400">暂无可挂载的活动</p>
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

                  {existingTab === 'project' &&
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
                          {proj.subtitle && (
                            <div className="text-[11px] text-slate-400 truncate">
                              {proj.subtitle}
                            </div>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                          挂载
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              /* Quick-Create & Mount Form */
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  {CREATE_TABS.map((tab) => {
                    const active = createKind === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCreateKind(tab.id)}
                        className={`text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'text-slate-900 underline underline-offset-4'
                            : 'text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {createKind === 'offer' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        绑定真实支撑主体（必填：产品 / 项目 / 服务）
                      </label>
                      <select
                        value={offerBackingKey}
                        onChange={(e) => setOfferBackingKey(e.target.value)}
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                      >
                        {backingOptions.length === 0 && (
                          <option value="">请先创建或拥有至少一个产品/项目/服务</option>
                        )}
                        {backingOptions.map((opt) => (
                          <option key={`${opt.type}:${opt.id}`} value={`${opt.type}:${opt.id}`}>
                            [
                            {opt.type === 'product'
                              ? '产品'
                              : opt.type === 'project'
                                ? '项目'
                                : '服务'}
                            ] {opt.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                      placeholder="优惠标题（如：新客首月 7 折体验）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <div className="flex items-center gap-1.5">
                      <select
                        value={offerKind}
                        onChange={(e) => setOfferKind(e.target.value as MarketOfferKind)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                      >
                        <option value="discount">折扣</option>
                        <option value="deduction">抵扣</option>
                        <option value="token_credit">Token 积分</option>
                      </select>
                      <input
                        type="text"
                        value={offerBenefit}
                        onChange={(e) => setOfferBenefit(e.target.value)}
                        placeholder="力度（如 7 折 / 赠 500万 Token）"
                        className="flex-1 min-w-0 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                      />
                    </div>
                    <input
                      type="text"
                      value={offerCondition}
                      onChange={(e) => setOfferCondition(e.target.value)}
                      placeholder="使用条件（如：社区成员每人限领 1 份）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={5000}
                        value={offerQuota}
                        onChange={(e) => setOfferQuota(e.target.value)}
                        placeholder="名额"
                        className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:border-slate-400"
                      />
                      <input
                        type="text"
                        value={offerExpires}
                        onChange={(e) => setOfferExpires(e.target.value)}
                        placeholder="有效期"
                        className="flex-1 min-w-0 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                      />
                    </div>
                  </div>
                )}

                {createKind === 'service' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={srvRole}
                        onChange={(e) => setSrvRole(e.target.value as PrincipalRoleType)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                      >
                        <option value="fde">FDE 专家</option>
                        <option value="aibuilder">AIBuilder</option>
                        <option value="opc">OPC 一人公司</option>
                      </select>
                      <input
                        type="text"
                        value={srvCategory}
                        onChange={(e) => setSrvCategory(e.target.value)}
                        placeholder="自定义服务类目（如：财务 AI / AIGC）"
                        className="flex-1 min-w-0 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                      />
                    </div>
                    <input
                      type="text"
                      value={srvTitle}
                      onChange={(e) => setSrvTitle(e.target.value)}
                      placeholder="服务标题（如：企业级 Agent 工作流驻场落地）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="text"
                      value={srvRate}
                      onChange={(e) => setSrvRate(e.target.value)}
                      placeholder="参考报价（如：$1,800/周 起）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="text"
                      value={srvTags}
                      onChange={(e) => setSrvTags(e.target.value)}
                      placeholder="交付标签（逗号分隔）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                  </div>
                )}

                {createKind === 'event' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      placeholder="活动标题（如：多 Agent 工程实战工作坊）"
                      className="sm:col-span-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <select
                      value={evFormat}
                      onChange={(e) => setEvFormat(e.target.value as CommunityEventFormat)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    >
                      <option value="online_live">线上直播</option>
                      <option value="offline_meetup">线下沙龙</option>
                      <option value="workshop_training">实战工作坊</option>
                    </select>
                    <input
                      type="text"
                      value={evTime}
                      onChange={(e) => setEvTime(e.target.value)}
                      placeholder="活动时间（如：本周六 20:00）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="text"
                      value={evLocation}
                      onChange={(e) => setEvLocation(e.target.value)}
                      placeholder="地点 / 直播间"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={evPrice}
                        onChange={(e) => setEvPrice(e.target.value)}
                        placeholder="票价 ¥（0=免费）"
                        className="w-28 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:border-slate-400"
                      />
                      <input
                        type="number"
                        min={0}
                        value={evCrowdfund}
                        onChange={(e) => setEvCrowdfund(e.target.value)}
                        placeholder="可选：满 N 人生效"
                        className="flex-1 min-w-0 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:border-slate-400"
                      />
                    </div>
                  </div>
                )}

                {createKind === 'recruit' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder="招募标题（如：招募 AIBuilder 共建多端客服 Agent）"
                      className="sm:col-span-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="number"
                      min={200}
                      value={recBudget}
                      onChange={(e) => setRecBudget(e.target.value)}
                      placeholder="预算 USD（如 3000）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="number"
                      min={1}
                      value={recDays}
                      onChange={(e) => setRecDays(e.target.value)}
                      placeholder="周期（天）"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                    <input
                      type="text"
                      value={recRoles}
                      onChange={(e) => setRecRoles(e.target.value)}
                      placeholder="目标角色（如：OPC, FDE, AIBuilder）"
                      className="sm:col-span-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* AI Gatekeeper & Indie Site Sync Checkboxes (when commercial offering is mounted/created) */}
        {isCommercialMount && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[11px] text-slate-600">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncToMarket}
                onChange={(e) => setSyncToMarket(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-0"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>同步沉淀到市场（由 @市场准入评审官 自动核验）</span>
            </label>

            {onMountToPersonalSite && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={syncToPersonalSite}
                  onChange={(e) => setSyncToPersonalSite(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-0"
                />
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <span>同步挂载到我的个人 Site 橱窗</span>
              </label>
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
            <span>挂载 · 优惠 / 服务 / 活动 / 站点</span>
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
          {isSubmitting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>评审并发布...</span>
            </>
          ) : (
            <span>{isCreatingCommercial ? '发布并挂载' : '发布动态'}</span>
          )}
        </button>
      </div>

      {/* Quiet Post-Submit AI Gatekeeper Verdict Strip */}
      {lastVerdict && (
        <div
          className={`px-4 py-2 border-t text-xs flex items-center justify-between gap-3 ${
            lastVerdict.approved
              ? 'bg-emerald-50/60 border-emerald-200/70 text-emerald-900'
              : 'bg-slate-50 border-slate-200/80 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {lastVerdict.approved ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            )}
            <span className="truncate">{lastVerdict.text}</span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {lastVerdict.marketSection && onJumpToMarket && (
              <button
                type="button"
                onClick={() => onJumpToMarket(lastVerdict.marketSection!)}
                className="inline-flex items-center gap-0.5 font-semibold text-emerald-800 hover:text-emerald-950 whitespace-nowrap cursor-pointer"
              >
                <span>去市场查看</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setLastVerdict(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
