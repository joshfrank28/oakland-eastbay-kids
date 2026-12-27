import { useEffect, useMemo, useState } from 'react';
import { List, Map as MapIcon, AlertCircle } from 'lucide-react';
import { fetchActivities } from './api';
import { ActivityCard } from './components/ActivityCard';
import { ActivityDetailModal } from './components/ActivityDetailModal';
import { ActivityMap } from './components/ActivityMap';
import { AdminQueueModal } from './components/AdminQueueModal';
import { ChatWidget } from './components/ChatWidget';
import { CompareModal } from './components/CompareModal';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { SuggestActivityModal } from './components/SuggestActivityModal';
import { ALL_GRADES, CATEGORY_SUBCATEGORIES, formatCostTier, getActivityCategories, getActivitySubcategories, getCostTierRank } from './constants';
import { haversineMiles } from './geocode';
import type { Activity, CostTierFilter, FilterState, MapBoundsBox, PrimaryCategory, ProgramType } from './types';

const DEFAULT_FILTERS: FilterState = {
  search: '',
  category: 'all',
  subcategories: [],
  neighborhoods: [],
  selectedGrades: [],
  gradeMatchMode: 'any',
  costTiers: [],
  distanceOrigin: null,
  radiusMiles: 2,
  breakType: 'all',
  hasReviews: false,
  sort: 'alpha',
  searchAsMapMoves: false,
};

function gradeBoundsIndices(act: Activity): [number, number] {
  const idxs = (act.grades || [])
    .map((g) => ALL_GRADES.indexOf(g))
    .filter((i) => i >= 0);
  if (idxs.length === 0) return [0, 12];
  return [Math.min(...idxs), Math.max(...idxs)];
}

function matchesFilters(
  a: Activity,
  filters: FilterState,
  mapBounds: MapBoundsBox | null,
  queryLower: string,
  opts?: { ignoreCategory?: boolean; ignoreNeighborhood?: boolean; ignoreCostTier?: boolean }
): boolean {
  if (!opts?.ignoreCategory && filters.category !== 'all') {
    const targetCat = filters.category as PrimaryCategory;
    if (!getActivityCategories(a).includes(targetCat)) return false;
    if (filters.subcategories.length > 0) {
      const subs = getActivitySubcategories(a, targetCat);
      if (!filters.subcategories.some((sk) => subs.includes(sk))) return false;
    }
  }
  if (
    !opts?.ignoreNeighborhood &&
    filters.neighborhoods.length > 0 &&
    !filters.neighborhoods.includes(a.neighborhood)
  ) {
    return false;
  }

  if (filters.selectedGrades.length > 0) {
    const actGrades = a.grades || [];
    const ok =
      filters.gradeMatchMode === 'all'
        ? filters.selectedGrades.every((g) => actGrades.includes(g))
        : filters.selectedGrades.some((g) => actGrades.includes(g));
    if (!ok) return false;
  }

  if (filters.breakType !== 'all' && a.programType === 'day_camp') {
    if (!(a.breakTypes || []).includes(filters.breakType)) return false;
  }
  if (filters.hasReviews) {
    const hasExt =
      Boolean((a.reviewsSummary?.vibeSummary || '').trim()) ||
      (a.scrapedReviews || []).length > 0;
    if (!hasExt) return false;
  }

  if (
    !opts?.ignoreCostTier &&
    filters.costTiers.length > 0 &&
    !filters.costTiers.includes(formatCostTier(a.cost))
  ) {
    return false;
  }

  if (filters.distanceOrigin) {
    const dist = haversineMiles(
      filters.distanceOrigin.lat,
      filters.distanceOrigin.lng,
      a.lat,
      a.lng
    );
    if (dist > filters.radiusMiles) return false;
  }

  if (filters.searchAsMapMoves && mapBounds) {
    if (
      a.lat < mapBounds.south ||
      a.lat > mapBounds.north ||
      a.lng < mapBounds.west ||
      a.lng > mapBounds.east
    ) {
      return false;
    }
  }

  if (queryLower) {
    const haystack = [
      a.name,
      a.organization,
      a.neighborhood,
      a.address,
      a.primaryCategory,
      a.description,
      ...(a.categories || []),
      ...(a.tags || []),
      a.reviewsSummary?.vibeSummary || '',
      ...(a.reviewsSummary?.lovedFor || []),
      ...(a.reviewsSummary?.watchOuts || []),
      ...(a.scrapedReviews || []).map((r) => r.text),
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(queryLower)) return false;
  }

  return true;
}

export default function App() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [staticMode, setStaticMode] = useState(false);

  const [activeTab, setActiveTab] = useState<ProgramType>('after_school');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [mapBounds, setMapBounds] = useState<MapBoundsBox | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [compareOpen, setCompareOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(() => {
    const p = window.location.pathname;
    const s = new URLSearchParams(window.location.search);
    return p === '/admin' || s.get('admin') === '1' || window.location.hash === '#admin';
  });
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    fetchActivities().then(({ activities: data, offline: isOff, staticMode: isStatic }) => {
      if (!active) return;
      setActivities(data);
      setOffline(isOff);
      setStaticMode(isStatic);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const queryLower = filters.search.trim().toLowerCase();

  const afterSchoolCount = useMemo(
    () => activities.filter((a) => a.programType !== 'day_camp').length,
    [activities]
  );

  const dayCampsCount = useMemo(
    () => activities.filter((a) => a.programType === 'day_camp').length,
    [activities]
  );

  const tabActivities = useMemo(
    () =>
      activities.filter((a) =>
        activeTab === 'day_camp' ? a.programType === 'day_camp' : a.programType !== 'day_camp'
      ),
    [activities, activeTab]
  );

  const allNeighborhoods = useMemo(() => {
    const set = new Set<string>(activeTab === 'after_school' ? ['Glenview'] : []);
    tabActivities.forEach((a) => set.add(a.neighborhood));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tabActivities, activeTab]);

  const allCategoryKeys = useMemo(() => {
    const set = new Set<string>();
    tabActivities.forEach((a) => {
      getActivityCategories(a).forEach((c) => set.add(c));
    });
    return set;
  }, [tabActivities]);

  const categoryFacetList = useMemo(
    () =>
      tabActivities.filter((a) =>
        matchesFilters(a, filters, mapBounds, queryLower, { ignoreCategory: true })
      ),
    [tabActivities, filters, mapBounds, queryLower]
  );

  const categoryAllCount = categoryFacetList.length;

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    categoryFacetList.forEach((a) => {
      getActivityCategories(a).forEach((c) => {
        map[c] = (map[c] || 0) + 1;
      });
    });
    return map;
  }, [categoryFacetList]);

  const availableSubcategoriesByCat = useMemo(() => {
    const map: Record<string, string[]> = {};
    (Object.keys(CATEGORY_SUBCATEGORIES) as (keyof typeof CATEGORY_SUBCATEGORIES)[]).forEach((cat) => {
      const opts = CATEGORY_SUBCATEGORIES[cat] || [];
      const seen = new Set<string>();
      tabActivities.forEach((a) => {
        if (!getActivityCategories(a).includes(cat)) return;
        getActivitySubcategories(a, cat).forEach((k) => seen.add(k));
      });
      map[cat] = opts.filter((o) => seen.has(o.key)).map((o) => o.key);
    });
    return map;
  }, [tabActivities]);

  const subcategoryCountsByCat = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    (Object.keys(CATEGORY_SUBCATEGORIES) as (keyof typeof CATEGORY_SUBCATEGORIES)[]).forEach((cat) => {
      const counts: Record<string, number> = {};
      categoryFacetList.forEach((a) => {
        if (!getActivityCategories(a).includes(cat)) return;
        getActivitySubcategories(a, cat).forEach((k) => {
          counts[k] = (counts[k] || 0) + 1;
        });
      });
      map[cat] = counts;
    });
    return map;
  }, [categoryFacetList]);

  const neighborhoodCounts = useMemo(() => {
    const map: Record<string, number> = {};
    tabActivities.forEach((a) => {
      if (matchesFilters(a, filters, mapBounds, queryLower, { ignoreNeighborhood: true })) {
        map[a.neighborhood] = (map[a.neighborhood] || 0) + 1;
      }
    });
    return map;
  }, [tabActivities, filters, mapBounds, queryLower]);

  const availableCostTiers = useMemo(() => {
    const set = new Set<CostTierFilter>();
    tabActivities.forEach((a) => set.add(formatCostTier(a.cost)));
    return set;
  }, [tabActivities]);

  const costTierCounts = useMemo(() => {
    const map: Record<string, number> = {};
    tabActivities.forEach((a) => {
      if (matchesFilters(a, filters, mapBounds, queryLower, { ignoreCostTier: true })) {
        const tier = formatCostTier(a.cost);
        map[tier] = (map[tier] || 0) + 1;
      }
    });
    return map;
  }, [tabActivities, filters, mapBounds, queryLower]);

  const distanceById = useMemo(() => {
    const map: Record<string, number> = {};
    if (!filters.distanceOrigin) return map;
    tabActivities.forEach((a) => {
      map[a.id] = haversineMiles(
        filters.distanceOrigin!.lat,
        filters.distanceOrigin!.lng,
        a.lat,
        a.lng
      );
    });
    return map;
  }, [tabActivities, filters.distanceOrigin]);

  const filteredActivities = useMemo(() => {
    const list =
      filters.category === 'all'
        ? categoryFacetList
        : categoryFacetList.filter((a) => {
            const targetCat = filters.category as PrimaryCategory;
            if (!getActivityCategories(a).includes(targetCat)) return false;
            if (filters.subcategories.length > 0) {
              const subs = getActivitySubcategories(a, targetCat);
              return filters.subcategories.some((sk) => subs.includes(sk));
            }
            return true;
          });

    const sorted = [...list].sort((a, b) => {
      if (filters.sort === 'nearest' && filters.distanceOrigin) {
        const da = distanceById[a.id] ?? 9999;
        const db = distanceById[b.id] ?? 9999;
        if (da !== db) return da - db;
        return a.name.localeCompare(b.name);
      }
      if (filters.sort === 'lowest_cost') {
        const ac = getCostTierRank(a.cost);
        const bc = getCostTierRank(b.cost);
        if (ac !== bc) return ac - bc;
        return a.name.localeCompare(b.name);
      }
      if (filters.sort === 'youngest_first') {
        const [aMin, aMax] = gradeBoundsIndices(a);
        const [bMin, bMax] = gradeBoundsIndices(b);
        if (aMin !== bMin) return aMin - bMin;
        if (aMax !== bMax) return aMax - bMax;
        return a.name.localeCompare(b.name);
      }
      if (filters.sort === 'oldest_first') {
        const [aMin, aMax] = gradeBoundsIndices(a);
        const [bMin, bMax] = gradeBoundsIndices(b);
        if (bMax !== aMax) return bMax - aMax;
        if (bMin !== aMin) return bMin - aMin;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });

    return sorted;
  }, [categoryFacetList, filters.category, filters.sort, filters.distanceOrigin, distanceById]);

  const selectedActivity = useMemo(
    () => activities.find((a) => a.id === selectedActivityId) || null,
    [activities, selectedActivityId]
  );

  const compareActivities = useMemo(
    () => activities.filter((a) => compareIds.includes(a.id)),
    [activities, compareIds]
  );

  const updateFilters = (patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setMapBounds(null);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleSelectTab = (tab: ProgramType) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setSelectedActivityId(null);
    setFilters((prev) => ({
      ...prev,
      category: 'all',
      subcategories: [],
      neighborhoods: [],
      costTiers: [],
      breakType: 'all',
    }));
  };

  const handleAdminApproved = (approved: Activity) => {
    setActivities((prev) => [approved, ...prev]);
  };

  const handleChatSelectActivity = (act: Activity) => {
    const targetTab: ProgramType = act.programType === 'day_camp' ? 'day_camp' : 'after_school';
    if (targetTab !== activeTab) {
      setActiveTab(targetTab);
    }
    setSelectedActivityId(act.id);
  };

  const closeAdmin = () => {
    setAdminOpen(false);
    if (
      window.location.pathname === '/admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1' ||
      window.location.hash === '#admin'
    ) {
      window.history.replaceState({}, '', '/');
    }
  };

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        afterSchoolCount={afterSchoolCount}
        dayCampsCount={dayCampsCount}
        compareCount={compareIds.length}
        onSelectTab={handleSelectTab}
        onOpenCompare={() => setCompareOpen(true)}
        onOpenSuggest={() => setSuggestOpen(true)}
      />

      <FilterBar
        activeTab={activeTab}
        filters={filters}
        onChange={updateFilters}
        onClear={clearFilters}
        allNeighborhoods={allNeighborhoods}
        neighborhoodCounts={neighborhoodCounts}
        allCategoryKeys={allCategoryKeys}
        categoryCounts={categoryCounts}
        categoryAllCount={categoryAllCount}
        availableSubcategoriesByCat={availableSubcategoriesByCat}
        subcategoryCountsByCat={subcategoryCountsByCat}
        availableCostTiers={availableCostTiers}
        costTierCounts={costTierCounts}
        shownCount={filteredActivities.length}
        totalCount={tabActivities.length}
      />

      <main className="workspace-split">
        <section
          className={`list-pane ${mobileView === 'map' ? 'mobile-hidden' : ''}`}
          aria-label="Activity list"
        >
          {offline && (
            <div className="status-banner">
              <AlertCircle size={15} />
              Backend API is unreachable — start the server with <code>npm start</code> to load the verified catalog.
            </div>
          )}

          {loading ? (
            <div className="empty-state">
              <h3>Loading Oakland after-school programs...</h3>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="empty-state">
              <h3>No matching programs</h3>
              <p style={{ margin: '0 0 12px', fontSize: '0.86rem' }}>
                Try widening your search, clearing a filter, or zooming out on the map.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={clearFilters}>
                Clear all filters
              </button>
            </div>
          ) : (
            filteredActivities.map((act) => (
              <ActivityCard
                key={act.id}
                activity={act}
                distanceMiles={filters.distanceOrigin ? distanceById[act.id] : null}
                isHighlighted={highlightedId === act.id}
                isInCompare={compareIds.includes(act.id)}
                compareFull={compareIds.length >= 3}
                onHover={setHighlightedId}
                onSelect={(a) => setSelectedActivityId(a.id)}
                onToggleCompare={toggleCompare}
              />
            ))
          )}
        </section>

        <section
          className={`map-pane ${mobileView === 'list' ? 'mobile-hidden' : ''}`}
          aria-label="Interactive Oakland map"
        >
          <ActivityMap
            activities={filteredActivities}
            highlightedId={highlightedId}
            distanceOrigin={filters.distanceOrigin}
            radiusMiles={filters.radiusMiles}
            searchAsMapMoves={filters.searchAsMapMoves}
            onToggleSearchAsMapMoves={(val) => updateFilters({ searchAsMapMoves: val })}
            onBoundsChange={(b) => setMapBounds(b)}
            onSelectActivity={(a) => setSelectedActivityId(a.id)}
            onHoverActivity={setHighlightedId}
            visible={mobileView === 'map' || window.innerWidth > 768}
          />
        </section>

        <button
          type="button"
          className="mobile-view-toggle"
          onClick={() => setMobileView((v) => (v === 'list' ? 'map' : 'list'))}
        >
          {mobileView === 'list' ? (
            <>
              <MapIcon size={16} /> Map ({filteredActivities.length})
            </>
          ) : (
            <>
              <List size={16} /> List ({filteredActivities.length})
            </>
          )}
        </button>
      </main>

      {selectedActivity && (
        <ActivityDetailModal
          activity={selectedActivity}
          distanceMiles={filters.distanceOrigin ? distanceById[selectedActivity.id] : null}
          onClose={() => setSelectedActivityId(null)}
        />
      )}

      {compareOpen && (
        <CompareModal
          activities={compareActivities}
          onClose={() => setCompareOpen(false)}
          onRemove={toggleCompare}
        />
      )}

      {suggestOpen && (
        <SuggestActivityModal
          defaultProgramType={activeTab}
          staticMode={staticMode}
          onClose={() => setSuggestOpen(false)}
        />
      )}

      {adminOpen && (
        <AdminQueueModal
          onClose={closeAdmin}
          onApproved={handleAdminApproved}
        />
      )}

      <ChatWidget
        activities={activities}
        staticMode={staticMode}
        onSelectActivity={handleChatSelectActivity}
      />
    </div>
  );
}
