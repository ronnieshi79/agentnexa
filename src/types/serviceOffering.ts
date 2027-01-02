import type {
  CommunityPost,
  CommunityZone,
  ExpertAgent,
  HumanExpert,
} from './agentnexus';
import type { AiServiceEvaluation, ServiceUserReview } from '../utils/marketEvaluation';

/**
 * Extensible AI-native major category for unified Service Offerings.
 * Only fixed AI major buckets (Agents / FDE / 社区, extensible to future AI infra buckets);
 * specific service categories are publisher-defined free text and searchable via keyword.
 */
export type ServiceProviderType = 'agent' | 'expert' | 'community';

export type ServiceSortMode = 'ai_score' | 'user_rating' | 'engagement' | 'latest';

export interface ServiceFacetOption {
  id: string;
  label: string;
}

export interface ServiceProviderDescriptor {
  type: ServiceProviderType;
  label: string;
  badgeClassName: string;
  tagLabel: string;
  categoryPlaceholder: string;
}

export interface ServiceIdentity {
  /** Service headline / title */
  name: string;
  /** Provider display name (e.g. 陈明远 / @FullStack / DN 杭州社区) */
  providerName: string;
  /** Provider identity / role / runtime / form (e.g. FDE / OPC / Claude Code / 线上线下混合 · 杭州) */
  providerIdentity: string;
  avatarText?: string;
  avatarAccent?: string;
  avatarShape?: 'circle' | 'rounded';
  /** Major AI category badge label (Agents / FDE / 社区) */
  typeBadgeLabel: string;
  typeBadgeClassName: string;
  /** Optional secondary subtitle */
  subtitle?: string;
}

export interface ServiceMetricSummary {
  displayStyle: 'rating' | 'headline';
  headline?: string;
  caption: string;
}

export interface ServicePricingItem {
  /** Item label, e.g. 月雇 / 周雇 / 办公工位 / 居住空间 */
  label: string;
  /** Monthly quote or range (e.g. $249/月, ¥22,000–36,000/月, ¥880/月) */
  monthly?: string;
  /** Weekly quote or range (e.g. $65/周, ¥6,000–9,500/周, ¥280/周) */
  weekly?: string;
  /** Optional concise note (e.g. 可工位注册 / 含独立沙箱) */
  note?: string;
}

export interface ServicePricingSpec {
  /** Prominent headline rate (always tabular-nums) */
  primaryRate: string;
  /** Secondary companion rate (e.g. 周雇 $65/周 or 居住 ¥2,200/月) */
  secondaryRate?: string;
  /** Billing model badge label (e.g. 按月 / 按周雇佣, 空间按周 / 按月租用) */
  billingModelLabel: string;
  /** Structured rows for scannable pricing breakdown */
  rows: ServicePricingItem[];
}

export interface ServicePublisherMeta {
  label: string;
  name: string;
  role: string;
  handle?: string;
  avatarCode: string;
  avatarAccent: string;
  timestamp: string;
  expertId?: string;
  creatorTags?: string[];
}

export interface ServiceInteractionTarget {
  kind: 'project' | 'agent' | 'product' | 'expert' | 'event' | 'community' | 'offer';
  entityId: string;
  title: string;
  summary: string;
}

export type ServiceSourceEntity =
  | { type: 'agent'; entity: ExpertAgent }
  | { type: 'expert'; entity: HumanExpert }
  | { type: 'community'; entity: CommunityZone };

/**
 * Domain-agnostic Unified Service Offering model.
 * Fixed major AI category (`providerType`: Agents / FDE / 社区) + publisher-defined
 * open `primaryCategoryLabel`, structured `pricing`, and `serviceTags`.
 */
export interface ServiceOffering<TSource extends ServiceSourceEntity = ServiceSourceEntity> {
  id: string;
  entityId: string;
  providerType: ServiceProviderType;
  identity: ServiceIdentity;
  summary: string;
  /** Publisher-defined free-text service category label (e.g. "企业财务 AI", "PR 安全审计", "办公工位 · 居住空间") */
  primaryCategoryLabel: string;
  /** Publisher-defined service tags displayed in the unified metadata row */
  serviceTags: string[];
  /** Structured weekly/monthly hiring or space rental pricing */
  pricing: ServicePricingSpec;
  /** Optional human expert ID for direct 1v1 provider consultation (Agent author / FDE / Community principal) */
  consultProviderExpertId?: string;
  detailNote?: string;
  availabilityLabel?: string;
  /** Attached Space Site metadata */
  hasSite: boolean;
  siteRank: number;
  siteKind: 'agent' | 'personal' | 'community';
  /** Unified normalized full-text search index (includes publisher-defined category, pricing & tags) */
  searchText: string;
  baseEngagement: number;
  metrics: ServiceMetricSummary;
  aiEval: AiServiceEvaluation;
  seedReviews: ServiceUserReview[];
  linkedPost?: CommunityPost;
  interactionTarget: ServiceInteractionTarget;
  publisher?: ServicePublisherMeta;
  source: TSource;
}

export interface ServiceCatalogQuery {
  providerType: 'all' | ServiceProviderType;
  onlyWithSite: boolean;
  keyword: string;
  sortMode: ServiceSortMode;
}

export interface ServiceFacetCounts {
  providerTypeCounts: Record<string, number>;
}
