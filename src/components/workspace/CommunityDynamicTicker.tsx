import { useEffect, useState } from 'react';
import {
  Blocks,
  ChevronDown,
  ChevronUp,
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

const ROWS_PER_SLIDE = 2;
const AUTO_ROTATE_MS = 5000;

interface CommunityDynamicTickerProps {
  items: CommunityTickerItem[];
  /** When true, renders edge-to-edge inside a unified parent panel without outer card border/radius */
  embedded?: boolean;
}

export function CommunityDynamicTicker({
  items,
  embedded = false,
}: CommunityDynamicTickerProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const totalSlides = Math.max(1, Math.ceil(items.length / ROWS_PER_SLIDE));
  const safeSlideIndex = slideIndex % totalSlides;

  // Auto-rotate slides when multiple slides exist and user is not hovering
  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % totalSlides);
    }, AUTO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, totalSlides]);

  if (items.length === 0) return null;

  const visibleRows = items.slice(
    safeSlideIndex * ROWS_PER_SLIDE,
    safeSlideIndex * ROWS_PER_SLIDE + ROWS_PER_SLIDE,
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
      aria-label="社区动态轮播"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={
        embedded
          ? 'bg-white flex items-stretch'
          : 'rounded-lg border border-slate-200/90 bg-white overflow-hidden flex items-stretch'
      }
    >
      {/* Direct 2-row rotating display area without extra header or tab layers */}
      <div className="flex-1 min-w-0 divide-y divide-slate-100">
        {visibleRows.map((item) => (
          <div
            key={item.id}
            className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs transition-colors ${
              item.urgent ? 'bg-amber-50/45' : 'hover:bg-slate-50/60'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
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

            <div className="flex items-center gap-3 shrink-0">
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

      {/* Minimal vertical slide stepper on the right edge (zero extra vertical rows) */}
      {totalSlides > 1 && (
        <div className="w-10 shrink-0 border-l border-slate-100 bg-slate-50/50 flex flex-col items-center justify-center gap-0.5 py-1">
          <button
            type="button"
            onClick={() => setSlideIndex((prev) => (prev - 1 + totalSlides) % totalSlides)}
            aria-label="上一组动态"
            className="w-6 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] leading-none font-mono tabular-nums text-slate-400">
            {safeSlideIndex + 1}/{totalSlides}
          </span>
          <button
            type="button"
            onClick={() => setSlideIndex((prev) => (prev + 1) % totalSlides)}
            aria-label="下一组动态"
            className="w-6 h-5 rounded inline-flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
