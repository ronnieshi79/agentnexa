import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface EntitySwitcherItem {
  id: string;
  label: string;
  accentColor?: string;
  isManagedByMe: boolean;
  managedLabel?: string;
  memberLabel?: string;
  meta?: string;
  archived?: boolean;
}

interface EntityTitleDropdownProps {
  items: EntitySwitcherItem[];
  activeId: string;
  onSelect: (id: string) => void;
  searchPlaceholder?: string;
  emptyText?: string;
  rightSlot?: ReactNode;
}

/**
 * Single-Entity Primary Title + Dropdown Switcher:
 * - Renders the active project/community as a bold main title with an inline dropdown trigger.
 * - Dropdown lists all items and clearly marks whether each is managed by me vs joined/participating.
 * - Zero permanent stats or clutter; keeps the header clean and uniform across Projects & Communities.
 */
export function EntityTitleDropdown({
  items,
  activeId,
  onSelect,
  searchPlaceholder = '搜索切换...',
  emptyText = '暂无记录',
  rightSlot,
}: EntityTitleDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'managed' | 'member'>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeId) || items[0] || null,
    [items, activeId],
  );

  const { activeList, archivedList } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = items.filter((i) => {
      if (roleFilter === 'managed' && !i.isManagedByMe) return false;
      if (roleFilter === 'member' && i.isManagedByMe) return false;
      if (!q) return true;
      return i.label.toLowerCase().includes(q) || (i.meta || '').toLowerCase().includes(q);
    });
    return {
      activeList: matches.filter((i) => !i.archived),
      archivedList: matches.filter((i) => i.archived),
    };
  }, [items, query, roleFilter]);

  if (!activeItem) {
    return (
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-400">{emptyText}</span>
        {rightSlot}
      </div>
    );
  }

  const activeRoleText = activeItem.isManagedByMe
    ? activeItem.managedLabel || '我管理'
    : activeItem.memberLabel || '我参与';

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="relative min-w-0" ref={containerRef}>
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setQuery('');
          }}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="group inline-flex items-center gap-2 max-w-full rounded-lg px-2 py-1 -ml-2 hover:bg-slate-200/60 transition-colors cursor-pointer text-left"
        >
          {activeItem.accentColor && (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeItem.accentColor }}
            />
          )}
          <span className="text-lg font-bold text-slate-950 tracking-tight truncate">
            {activeItem.label}
          </span>
          <span
            className={`text-xs font-medium shrink-0 ${
              activeItem.isManagedByMe ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            · {activeRoleText}
          </span>
          {activeItem.archived && (
            <span className="text-xs text-slate-400 shrink-0">· 已归档</span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div
            role="listbox"
            className="absolute left-0 top-11 z-40 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl p-2.5 space-y-2"
          >
            {/* Search + Role Filter */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  autoFocus
                  className="w-full h-8 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 text-[11px]">
                {(
                  [
                    { id: 'all', label: `全部 (${items.length})` },
                    {
                      id: 'managed',
                      label: `我管理 (${items.filter((i) => i.isManagedByMe).length})`,
                    },
                    {
                      id: 'member',
                      label: `我参与 (${items.filter((i) => !i.isManagedByMe).length})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRoleFilter(tab.id)}
                    className={`px-2 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                      roleFilter === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable List */}
            <div className="max-h-72 overflow-y-auto space-y-2 pt-1 border-t border-slate-100">
              {activeList.length > 0 && (
                <div className="space-y-0.5">
                  {activeList.map((item) => {
                    const selected = item.id === activeItem.id;
                    const roleText = item.isManagedByMe
                      ? item.managedLabel || '我管理'
                      : item.memberLabel || '我参与';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelect(item.id);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {item.accentColor && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: item.accentColor }}
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold truncate">{item.label}</span>
                              <span
                                className={`text-[11px] font-medium shrink-0 ${
                                  item.isManagedByMe ? 'text-blue-700' : 'text-slate-400'
                                }`}
                              >
                                {roleText}
                              </span>
                            </div>
                            {item.meta && (
                              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                {item.meta}
                              </div>
                            )}
                          </div>
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {archivedList.length > 0 && (
                <div className="space-y-0.5 pt-1.5 border-t border-slate-100">
                  <div className="px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-400">
                    已归档 ({archivedList.length})
                  </div>
                  {archivedList.map((item) => {
                    const selected = item.id === activeItem.id;
                    const roleText = item.isManagedByMe
                      ? item.managedLabel || '我管理'
                      : item.memberLabel || '我参与';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelect(item.id);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-medium truncate">{item.label}</span>
                            <span className="text-[11px] text-slate-400 shrink-0">{roleText}</span>
                          </div>
                          {item.meta && (
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {item.meta}
                            </div>
                          )}
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeList.length === 0 && archivedList.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-400">未找到匹配项</div>
              )}
            </div>
          </div>
        )}
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
