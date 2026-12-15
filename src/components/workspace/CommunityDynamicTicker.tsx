import { useState } from 'react';
import {
  Blocks,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  Rocket,
  UserCheck,
  UserPlus,
} from 'lucide-react';

export type CommunityTickerDimension = 'todo' | 'project' | 'skill' | 'share' | 'member';

export interface CommunityTickerItem {
  id: string;
  dimension: CommunityTickerDimension;
  /** Short category text shown before the title (unboxed, zero pills) */
  label: string;
  /** Primary one-line summary */
  title: string;
  /** Secondary context (e.g., applicant names, publisher, budget, likes) */
  meta?: string;
  /** Right-side concise metric or timestamp */
  metric?: string;
  /** Urgent governance items receive subtle amber row emphasis */
  urgent?: boolean;
  /** Context-specific right-side CTA label (e.g., 去审批入驻 / 管理服务 / 进入社区) */
  actionLabel?: string;
  actionTone?: 'amber' | 'blue' | 'slate';
  onAction?: () => void;
}

const ROWS_PER_PAGE = 3;

interface CommunityDynamicTickerProps {
  items: CommunityTickerItem[];
}

export function CommunityDynamicTicker({ items }: CommunityDynamicTickerProps) {
  const [pageIndex, setPageIndex] = useState(0);

  if (items.length === 0) return null;

  const totalPages = Math.max(1, Math.ceil(items.length / ROWS_PER_PAGE));
  const safePageIndex = pageIndex % totalPages;
  const visibleRows = items.slice(
    safePageIndex * ROWS_PER_PAGE,
    safePageIndex * ROWS_PER_PAGE + ROWS_PER_PAGE,
  );

  const renderIcon = (item: CommunityTickerItem) => {
    if (item.dimension === 'todo') {
      if (item.id.includes('agent')) {
        return <Cpu className="w-3.5 h-3.5 text-slate-600 shrink-0" />;
      }
      return <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    }
    if (item.dimension === 'project') {
      return <Rocket className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    }
    if (item.dimension === 'skill') {
      return <Blocks className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    }
    if (item.dimension === 'member') {
      return <UserPlus className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    }
    return <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
  };

  const getLabelColor = (item: CommunityTickerItem) => {
    if (item.dimension === 'todo') {
      return item.urgent ? 'text-amber-800' : 'text-slate-700';
    }
    if (item.dimension === 'project') return 'text-blue-700';
    if (item.dimension === 'skill') return 'text-emerald-700';
    if (item.dimension === 'member') return 'text-amber-700';
    return 'text-indigo-700';
  };

  const getActionColor = (tone: CommunityTickerItem['actionTone']) => {
    if (tone === 'amber') return 'text-amber-800 hover:text-amber-950';
    if (tone === 'blue') return 'text-blue-700 hover:text-blue-900';
    return 'text-slate-700 hover:text-slate-950';
  };

  return (
    <section
      aria-label="近期动态"
      className="rounded-xl border border-slate-200/80 bg-white overflow-hidden"
    >
      {/* Clean minimal header bar with optional manual pager (no extra tab layers) */}
      <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-800">近期动态</span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {items.length} 条
          </span>
        </div>

        {totalPages > 1 && (
          <div className="inline-flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {safePageIndex + 1} / {totalPages}
            </span>
            <div className="inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setPageIndex((prev) => (prev - 1 + totalPages) % totalPages)}
                aria-label="上一页动态"
                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPageIndex((prev) => (prev + 1) % totalPages)}
                aria-label="下一页动态"
                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Spacious 3-row calm list display */}
      <div className="divide-y divide-slate-100">
        {visibleRows.map((item) => (
          <div
            key={item.id}
            className={`px-5 py-3 flex items-center justify-between gap-4 text-xs transition-colors ${
              item.urgent ? 'bg-amber-50/45' : 'hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {renderIcon(item)}
              <span className={`font-semibold whitespace-nowrap shrink-0 ${getLabelColor(item)}`}>
                {item.label}
              </span>
              <span className="text-slate-300 shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-slate-900 truncate">{item.title}</span>
              {item.meta && (
                <span className="hidden md:inline text-[11px] text-slate-400 truncate">
                  {item.meta}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {item.metric && (
                <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                  {item.metric}
                </span>
              )}
              {item.actionLabel && item.onAction ? (
                <button
                  type="button"
                  onClick={item.onAction}
                  className={`text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${getActionColor(
                    item.actionTone,
                  )}`}
                >
                  {item.actionLabel} →
                </button>
              ) : item.actionLabel ? (
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  {item.actionLabel}
                </span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
