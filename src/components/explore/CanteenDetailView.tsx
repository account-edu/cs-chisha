import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Layers, Search, UtensilsCrossed } from 'lucide-react';
import { getCampusMap } from '../../services/campus';
import type { CampusMapData } from '../../services/campus';
import type { Stall } from '../../types';
import { StallCard } from './StallCard';

export interface CanteenDirectoryItem {
  id: string;
  areaId: string;
  name: string;
  number: string;
  subtitle: string;
  accent: string;
  badge: string;
  floorsText: string;
  tags: string[];
  description: string;
}

interface CanteenDetailViewProps {
  canteen: CanteenDirectoryItem;
  campusId: string;
  stalls: Stall[];
  searchQuery: string;
  onBack: () => void;
  onSelectStall: (stall: Stall) => void;
}

export const CanteenDetailView: React.FC<CanteenDetailViewProps> = ({
  canteen,
  campusId,
  stalls,
  searchQuery,
  onBack,
  onSelectStall,
}) => {
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | 'all'>('all');

  useEffect(() => {
    setSelectedFloor('all');
  }, [canteen.id]);

  useEffect(() => {
    let active = true;
    if (!campusId) {
      setMapData(null);
      return () => { active = false; };
    }
    const loadMap = () =>
      getCampusMap(campusId)
        .then((data) => {
          if (active) setMapData(data);
        })
        .catch(() => {
          if (active) setMapData(null);
        });
    loadMap();
    window.addEventListener('chisha:catalog-updated', loadMap);
    return () => {
      active = false;
      window.removeEventListener('chisha:catalog-updated', loadMap);
    };
  }, [campusId]);

  const place = useMemo(
    () => mapData?.places.find((item) => item.id === canteen.id) || null,
    [mapData, canteen.id]
  );

  const canteenStalls = useMemo(() => {
    const floorWindowIds = new Set(
      (place?.floors || []).flatMap((floor) => floor.windows.map((win) => win.stallId))
    );
    return stalls.filter(
      (stall) => stall.areaId === canteen.areaId || floorWindowIds.has(stall.id)
    );
  }, [stalls, canteen.areaId, place]);

  const visibleStalls = useMemo(() => {
    const floorFiltered =
      selectedFloor === 'all'
        ? canteenStalls
        : (() => {
            const floor = place?.floors.find((item) => item.number === selectedFloor);
            if (!floor) return [];
            const ids = new Set(floor.windows.map((win) => win.stallId));
            return canteenStalls.filter((stall) => ids.has(stall.id));
          })();

    const q = searchQuery.trim().toLowerCase();
    if (!q) return floorFiltered;
    return floorFiltered.filter((stall) =>
      [
        stall.name,
        stall.windowNumber,
        stall.description,
        ...stall.tags,
        ...stall.dishes.flatMap((dish) => [dish.name, dish.taste, ...dish.ingredients]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [canteenStalls, selectedFloor, place, searchQuery]);

  const floors = place?.floors || [];

  return (
    <section aria-label={`${canteen.name}档口总览`} className="space-y-5">
      <div className="rounded-2xl bg-[#fffefa] border border-[#e7e7df] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f1f3eb] hover:bg-[#e4eadb] text-xs font-semibold text-[#234d40] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回食堂目录
          </button>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#eaf0e5] text-[#234d40]">
            {canteen.badge} · {canteen.floorsText}
          </span>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#253a32]">{canteen.name}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6d7b60]">{canteen.subtitle}</p>
            <p className="mt-2 text-xs text-[#829075]">{canteen.description}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {canteen.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-[#f1f3eb] text-[#617451] font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {floors.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#eff0e7] flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-[#78856e] mr-1">
              <Layers className="w-3.5 h-3.5" />
              楼层：
            </span>
            <button
              type="button"
              onClick={() => setSelectedFloor('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                selectedFloor === 'all'
                  ? 'bg-[#234d40] text-white'
                  : 'bg-[#f4f5ef] text-[#647660] hover:bg-[#e8ede1]'
              }`}
            >
              全部 ({canteenStalls.length})
            </button>
            {floors.map((floor) => {
              const ids = new Set(floor.windows.map((win) => win.stallId));
              const count = canteenStalls.filter((stall) => ids.has(stall.id)).length;
              return (
                <button
                  key={floor.number}
                  type="button"
                  onClick={() => setSelectedFloor(floor.number)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedFloor === floor.number
                      ? 'bg-[#234d40] text-white'
                      : 'bg-[#f4f5ef] text-[#647660] hover:bg-[#e8ede1]'
                  }`}
                >
                  {floor.label} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {visibleStalls.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleStalls.map((stall) => (
            <StallCard key={stall.id} stall={stall} onSelect={onSelectStall} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#fffefa] border border-dashed border-[#dce0d2] py-14 px-6 text-center text-[#78856e]">
          {searchQuery.trim() ? (
            <>
              <Search className="w-8 h-8 text-[#a5b397] mx-auto mb-3" />
              <p className="text-sm font-bold text-[#253a32]">
                {canteen.name}中没有找到匹配“{searchQuery.trim()}”的窗口
              </p>
              <p className="mt-1 text-xs">试试清空顶部搜索词或切换楼层。</p>
            </>
          ) : (
            <>
              <UtensilsCrossed className="w-8 h-8 text-[#a5b397] mx-auto mb-3" />
              <p className="text-sm font-bold text-[#253a32]">
                {selectedFloor === 'all'
                  ? `${canteen.name}暂未录入窗口资料`
                  : `${canteen.name}该楼层暂未录入窗口资料`}
              </p>
              <p className="mt-1 text-xs">可通过右上角「资料共建」或后台管理录入窗口与菜单。</p>
            </>
          )}
        </div>
      )}
    </section>
  );
};
