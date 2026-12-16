import { useMemo, useState } from 'react';
import { ArrowUpRight, Globe, Plus, X } from 'lucide-react';
import type {
  CommunityResourceAccessLevel,
  CommunityResourceKind,
  CommunityZone,
} from '../../types/agentnexus';

const ACCESS_SHORT_LABELS: Record<CommunityResourceAccessLevel, string> = {
  owner_only: '仅主理层',
  core_and_above: '核心及以上',
  all_members: '全员可用',
};

interface ResourceCommunityGrantsBarProps {
  resourceKind: CommunityResourceKind;
  resourceId: string;
  zones: CommunityZone[];
  onGrantToCommunity?: (
    zoneId: string,
    input: {
      resourceKind: CommunityResourceKind;
      resourceId: string;
      accessLevel: CommunityResourceAccessLevel;
      quotaNote?: string;
    },
  ) => void;
  onJumpToCommunityResources?: (zoneId: string) => void;
}

export function ResourceCommunityGrantsBar({
  resourceKind,
  resourceId,
  zones,
  onGrantToCommunity,
  onJumpToCommunityResources,
}: ResourceCommunityGrantsBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [accessLevel, setAccessLevel] = useState<CommunityResourceAccessLevel>('core_and_above');

  const grantedEntries = useMemo(() => {
    const entries: { zone: CommunityZone; accessLevel: CommunityResourceAccessLevel; enabled: boolean }[] = [];
    zones.forEach((z) => {
      const grant = (z.resourceGrants || []).find(
        (g) => g.resourceKind === resourceKind && g.resourceId === resourceId,
      );
      if (grant) {
        entries.push({ zone: z, accessLevel: grant.accessLevel, enabled: grant.enabled });
      }
    });
    return entries;
  }, [resourceId, resourceKind, zones]);

  const managedGrantableZones = useMemo(() => {
    const grantedZoneIds = new Set(grantedEntries.map((e) => e.zone.id));
    return zones.filter(
      (z) => Boolean(z.createdByMe || z.isCurrentUserPrincipal) && !grantedZoneIds.has(z.id),
    );
  }, [grantedEntries, zones]);

  if (grantedEntries.length === 0 && managedGrantableZones.length === 0) {
    return null;
  }

  const handleConfirmGrant = () => {
    const targetZoneId = selectedZoneId || managedGrantableZones[0]?.id;
    if (!targetZoneId || !onGrantToCommunity) return;
    onGrantToCommunity(targetZoneId, {
      resourceKind,
      resourceId,
      accessLevel,
    });
    setPickerOpen(false);
    setSelectedZoneId('');
  };

  return (
    <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500 min-w-0">
          <Globe className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="font-medium text-slate-600 shrink-0">社区授权：</span>
          {grantedEntries.length === 0 ? (
            <span className="text-slate-400">仅本空间私有使用</span>
          ) : (
            grantedEntries.map((entry, idx) => (
              <span key={entry.zone.id} className="inline-flex items-center gap-1">
                {idx > 0 && (
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                )}
                {onJumpToCommunityResources &&
                Boolean(entry.zone.createdByMe || entry.zone.isCurrentUserPrincipal) ? (
                  <button
                    type="button"
                    onClick={() => onJumpToCommunityResources(entry.zone.id)}
                    className="inline-flex items-center gap-0.5 font-medium text-slate-800 hover:text-blue-700 hover:underline cursor-pointer"
                  >
                    <span>{entry.zone.name}</span>
                    <span className="text-slate-400 font-normal">
                      （{entry.enabled ? ACCESS_SHORT_LABELS[entry.accessLevel] : '已暂停'}）
                    </span>
                    <ArrowUpRight className="w-3 h-3 text-slate-400" />
                  </button>
                ) : (
                  <span className="text-slate-700">
                    {entry.zone.name}
                    <span className="text-slate-400">
                      （{entry.enabled ? ACCESS_SHORT_LABELS[entry.accessLevel] : '已暂停'}）
                    </span>
                  </span>
                )}
              </span>
            ))
          )}
        </div>

        {onGrantToCommunity && managedGrantableZones.length > 0 && !pickerOpen && (
          <button
            type="button"
            onClick={() => {
              setSelectedZoneId(managedGrantableZones[0]?.id || '');
              setPickerOpen(true);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-950 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>授权到社区</span>
          </button>
        )}
      </div>

      {pickerOpen && onGrantToCommunity && managedGrantableZones.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap bg-slate-50 rounded-lg px-2.5 py-2 border border-slate-200/80">
          <select
            value={selectedZoneId || managedGrantableZones[0]?.id || ''}
            onChange={(e) => setSelectedZoneId(e.target.value)}
            className="h-7 px-2 rounded-md border border-slate-200 bg-white text-[11px] text-slate-800"
          >
            {managedGrantableZones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
          <select
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value as CommunityResourceAccessLevel)}
            className="h-7 px-2 rounded-md border border-slate-200 bg-white text-[11px] text-slate-800"
          >
            <option value="owner_only">仅主理层可用</option>
            <option value="core_and_above">核心及以上可用</option>
            <option value="all_members">全员限额可用</option>
          </select>
          <button
            type="button"
            onClick={handleConfirmGrant}
            className="h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            确认授权
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            aria-label="取消"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
