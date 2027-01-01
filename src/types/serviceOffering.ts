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
 * open `primaryCategoryLabel` & `serviceTags` (not exhaustively enumerated in filters).
 */
export interface ServiceOffering<TSource extends ServiceSourceEntity = ServiceSourceEntity> {
  id: string;
  entityId: string;
  providerType: ServiceProviderType;
  identity: ServiceIdentity;
  summary: string;
  /** Publisher-defined free-text service category label (e.g. "企业财务 AI", "PR 安全审计", "工位与算力") */
  primaryCategoryLabel: string;
  /** Publisher-defined service tags displayed in the unified metadata row */
  serviceTags: string[];
  detailNote?: string;
  availabilityLabel?: string;
  /** Attached Space Site metadata */
  hasSite: boolean;
  siteRank: number;
  siteKind: 'agent' | 'personal' | 'community';
  /** Unified normalized full-text search index (includes publisher-defined category & tags) */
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
