import { useEffect, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { Check, ChevronDown, Crosshair, Loader2, MapPin, Minus, Search, SlidersHorizontal, X } from 'lucide-react';
import { ALL_CATEGORIES, ALL_GRADES, ALL_NEIGHBORHOODS, BREAK_TYPE_KEYS, BREAK_TYPE_LABELS, CATEGORY_SUBCATEGORIES, DAYS_OF_WEEK, GRADE_BLOCKS, NEIGHBORING_CITIES, getCategoryColor } from '../constants';
import { geocodeLocation } from '../geocode';
import type { BreakTypeFilter, DayOfWeek, FilterState, GradeLevel, PrimaryCategory, ProgramType, SortOption } from '../types';

const RADIUS_OPTIONS = [0.5, 1, 2, 3, 5, 10];

interface FilterBarProps {
  activeTab: ProgramType;
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  onClear: () => void;
  allNeighborhoods: string[];
  neighborhoodCounts: Record<string, number>;
  allCategoryKeys: Set<string>;
  categoryCounts: Record<string, number>;
  categoryAllCount: number;
  availableSubcategoriesByCat: Record<string, string[]>;
  subcategoryCountsByCat: Record<string, Record<string, number>>;
  shownCount: number;
  totalCount: number;
}

export function FilterBar({
  activeTab,
  filters,
  onChange,
  onClear,
  allNeighborhoods,
  neighborhoodCounts,
  allCategoryKeys,
  categoryCounts,
  categoryAllCount,
  availableSubcategoriesByCat,
  subcategoryCountsByCat,
  shownCount,
  totalCount,
}: FilterBarProps) {
  const [showMore, setShowMore] = useState(false);
  const [nbMenuOpen, setNbMenuOpen] = useState(false);
  const nbDropdownRef = useRef<HTMLDivElement>(null);
  const [openSubMenu, setOpenSubMenu] = useState<{ category: PrimaryCategory; left: number } | null>(null);
  const catWrapRef = useRef<HTMLDivElement>(null);
  const [addressInput, setAddressInput] = useState(filters.distanceOrigin?.query || '');
  const [geocoding, setGeocoding] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    if (!nbMenuOpen && !openSubMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (nbMenuOpen && nbDropdownRef.current && !nbDropdownRef.current.contains(e.target as Node)) {
        setNbMenuOpen(false);
      }
      if (openSubMenu && catWrapRef.current && !catWrapRef.current.contains(e.target as Node)) {
        setOpenSubMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNbMenuOpen(false);
        setOpenSubMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [nbMenuOpen, openSubMenu]);

  useEffect(() => {
    setNbMenuOpen(false);
    setOpenSubMenu(null);
  }, [activeTab]);

  const handleDistanceSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const q = addressInput.trim();
    if (!q) {
      onChange({
        distanceOrigin: null,
        sort: filters.sort === 'nearest' ? 'alpha' : filters.sort,
      });
      setGeoError(null);
      return;
    }
    setGeocoding(true);
    setGeoError(null);
    try {
      const res = await geocodeLocation(q);
      if (!res) {
        setGeoError('Could not find that address or ZIP.');
      } else {
        onChange({
          distanceOrigin: { query: q, label: res.label, lat: res.lat, lng: res.lng },
          sort: 'nearest',
        });
      }
    } catch {
      setGeoError('Geocoding unavailable — try an Oakland ZIP (e.g. 94602).');
    } finally {
      setGeocoding(false);
    }
  };

  const clearDistance = () => {
    setAddressInput('');
    setGeoError(null);
    onChange({
      distanceOrigin: null,
      sort: filters.sort === 'nearest' ? 'alpha' : filters.sort,
    });
  };

  const toggleDay = (day: DayOfWeek) => {
    const exists = filters.days.includes(day);
    const next = exists ? filters.days.filter((d) => d !== day) : [...filters.days, day];
    onChange({ days: next });
  };

  const toggleGrade = (grade: GradeLevel) => {
    const exists = filters.selectedGrades.includes(grade);
    const next = exists
      ? filters.selectedGrades.filter((g) => g !== grade)
      : ALL_GRADES.filter((g) => g === grade || filters.selectedGrades.includes(g));
    onChange({ selectedGrades: next });
  };

  const toggleGradeBlock = (blockKey: 'K-5' | '6-8' | '9-12') => {
    const block = GRADE_BLOCKS[blockKey];
    const allSelected = block.every((g) => filters.selectedGrades.includes(g));
    const next = allSelected
      ? filters.selectedGrades.filter((g) => !block.includes(g))
      : ALL_GRADES.filter((g) => block.includes(g) || filters.selectedGrades.includes(g));
    onChange({ selectedGrades: next });
  };

  const activeAdvancedCount =
    filters.days.length +
    (filters.pickupOrExtended ? 1 : 0) +
    (filters.latePickup ? 1 : 0) +
    (filters.hasReviews ? 1 : 0) +
    (filters.sort !== 'alpha' ? 1 : 0);

  const hasAnyFilter =
    Boolean(filters.search.trim()) ||
    filters.category !== 'all' ||
    filters.subcategories.length > 0 ||
    filters.neighborhoods.length > 0 ||
    filters.selectedGrades.length > 0 ||
    filters.distanceOrigin !== null ||
    filters.breakType !== 'all' ||
    activeAdvancedCount > 0;

  // Always include Glenview and every catalog neighborhood with its live faceted count
  const allNbSet = new Set<string>([...allNeighborhoods, 'Glenview']);
  ALL_NEIGHBORHOODS.forEach((n) => {
    if (allNeighborhoods.includes(n) || n === 'Glenview') allNbSet.add(n);
  });
  const sortedNbNames = Array.from(allNbSet).sort((a, b) => a.localeCompare(b));
  const neighboringCitySet = new Set(NEIGHBORING_CITIES);
  const oaklandNbs = sortedNbNames.filter((nb) => !neighboringCitySet.has(nb));
  const neighboringNbs = sortedNbNames.filter((nb) => neighboringCitySet.has(nb));

  const oaklandTotalCount = oaklandNbs.reduce((sum, nb) => sum + (neighborhoodCounts[nb] || 0), 0);
  const totalLocationCount = sortedNbNames.reduce((sum, nb) => sum + (neighborhoodCounts[nb] || 0), 0);
  const selectedOaklandCount = oaklandNbs.filter((nb) => filters.neighborhoods.includes(nb)).length;
  const allOaklandSelected = oaklandNbs.length > 0 && selectedOaklandCount === oaklandNbs.length;
  const someOaklandSelected = selectedOaklandCount > 0 && !allOaklandSelected;
  const selectedCities = neighboringNbs.filter((nb) => filters.neighborhoods.includes(nb));

  const toggleOakland = () => {
    if (allOaklandSelected) {
      const next = filters.neighborhoods.filter((nb) => !oaklandNbs.includes(nb));
      onChange({ neighborhoods: next });
    } else {
      const next = Array.from(new Set([...filters.neighborhoods, ...oaklandNbs]));
      onChange({ neighborhoods: next });
    }
  };

  const toggleNeighborhood = (nb: string) => {
    const exists = filters.neighborhoods.includes(nb);
    const next = exists
      ? filters.neighborhoods.filter((x) => x !== nb)
      : [...filters.neighborhoods, nb];
    onChange({ neighborhoods: next });
  };

  const clearNeighborhoods = () => {
    onChange({ neighborhoods: [] });
  };

  const locationTriggerLabel = (() => {
    if (filters.neighborhoods.length === 0) return 'All Neighborhoods';
    if (allOaklandSelected) {
      if (selectedCities.length === 0) return 'Oakland';
      if (selectedCities.length === 1) return `Oakland, ${selectedCities[0]}`;
      return `Oakland + ${selectedCities.length} cities`;
    }
    if (filters.neighborhoods.length === 1) return filters.neighborhoods[0];
    return `${filters.neighborhoods.length} Locations`;
  })();

  return (
    <section className="filter-bar" aria-label="Search and filters">
      <div className="filter-top-row">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            className="search-input"
            placeholder="Search programs, art, soccer, climbing, reviews..."
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            aria-label="Search activities"
          />
          {filters.search && (
            <button
              className="search-clear"
              onClick={() => onChange({ search: '' })}
              aria-label="Clear search"
              type="button"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="nb-dropdown" ref={nbDropdownRef}>
          <div className={`nb-trigger-group ${filters.neighborhoods.length > 0 ? 'active' : ''}`}>
            <button
              type="button"
              className="nb-trigger"
              onClick={() => {
                setOpenSubMenu(null);
                setNbMenuOpen((o) => !o);
              }}
              aria-haspopup="true"
              aria-expanded={nbMenuOpen}
              aria-label="Filter by neighborhood or city"
            >
              <MapPin size={13} className="nb-trigger-icon" aria-hidden="true" />
              <span className="nb-trigger-label">{locationTriggerLabel}</span>
              <ChevronDown size={14} className={`nb-chevron ${nbMenuOpen ? 'open' : ''}`} aria-hidden="true" />
            </button>
            {filters.neighborhoods.length > 0 && (
              <button
                type="button"
                className="nb-clear-btn"
                onClick={clearNeighborhoods}
                aria-label="Clear neighborhood filter"
                title="Clear location filter"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {nbMenuOpen && (
            <div className="nb-dropdown-menu" role="menu" aria-label="Neighborhood and city filters">
              <div className="nb-menu-top">
                <button
                  type="button"
                  className={`nb-all-btn ${filters.neighborhoods.length === 0 ? 'active' : ''}`}
                  onClick={clearNeighborhoods}
                >
                  All Locations <span className="nb-count">({totalLocationCount})</span>
                </button>
                {filters.neighborhoods.length > 0 && (
                  <button type="button" className="nb-clear-link" onClick={clearNeighborhoods}>
                    Clear
                  </button>
                )}
              </div>

              <button
                type="button"
                role="checkbox"
                aria-checked={allOaklandSelected ? 'true' : someOaklandSelected ? 'mixed' : 'false'}
                className={`nb-option nb-option-parent ${allOaklandSelected ? 'checked' : ''} ${someOaklandSelected ? 'indeterminate' : ''}`}
                onClick={toggleOakland}
              >
                <span
                  className={`nb-checkbox ${allOaklandSelected ? 'checked' : ''} ${someOaklandSelected ? 'indeterminate' : ''}`}
                  aria-hidden="true"
                >
                  {allOaklandSelected ? <Check size={11} strokeWidth={3} /> : someOaklandSelected ? <Minus size={11} strokeWidth={3} /> : null}
                </span>
                <span className="nb-option-name">Oakland</span>
                <span className="nb-count">({oaklandTotalCount})</span>
              </button>

              <div className="nb-oakland-children">
                {oaklandNbs.map((nb) => {
                  const checked = filters.neighborhoods.includes(nb);
                  const count = neighborhoodCounts[nb] || 0;
                  return (
                    <button
                      key={nb}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      className={`nb-option ${checked ? 'checked' : ''} ${count === 0 && !checked ? 'empty' : ''}`}
                      onClick={() => toggleNeighborhood(nb)}
                    >
                      <span className={`nb-checkbox ${checked ? 'checked' : ''}`} aria-hidden="true">
                        {checked && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span className="nb-option-name">{nb}</span>
                      <span className="nb-count">({count})</span>
                    </button>
                  );
                })}
              </div>

              {neighboringNbs.length > 0 && (
                <>
                  <div className="nb-divider" />
                  <div className="nb-section-label">Neighboring East Bay Cities</div>
                  {neighboringNbs.map((nb) => {
                    const checked = filters.neighborhoods.includes(nb);
                    const count = neighborhoodCounts[nb] || 0;
                    return (
                      <button
                        key={nb}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        className={`nb-option ${checked ? 'checked' : ''} ${count === 0 && !checked ? 'empty' : ''}`}
                        onClick={() => toggleNeighborhood(nb)}
                      >
                        <span className={`nb-checkbox ${checked ? 'checked' : ''}`} aria-hidden="true">
                          {checked && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className="nb-option-name">{nb}</span>
                        <span className="nb-count">({count})</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        <form className="distance-control" onSubmit={handleDistanceSubmit} aria-label="Filter by distance">
          <Crosshair size={14} className="distance-icon" aria-hidden="true" />
          <select
            className="distance-radius-select"
            value={filters.radiusMiles}
            onChange={(e) => onChange({ radiusMiles: Number(e.target.value) })}
            aria-label="Search radius in miles"
          >
            {RADIUS_OPTIONS.map((mi) => (
              <option key={mi} value={mi}>
                Within {mi} mi
              </option>
            ))}
          </select>
          <input
            type="text"
            className="distance-input"
            placeholder="of address or ZIP (94602)"
            value={addressInput}
            onChange={(e) => {
              setAddressInput(e.target.value);
              if (geoError) setGeoError(null);
            }}
            aria-label="Address or ZIP code"
          />
          {filters.distanceOrigin ? (
            <button
              type="button"
              className="distance-clear-btn"
              onClick={clearDistance}
              aria-label="Clear distance filter"
              title="Clear distance filter"
            >
              <X size={13} />
            </button>
          ) : (
            <button
              type="submit"
              className="distance-go-btn"
              disabled={geocoding || !addressInput.trim()}
            >
              {geocoding ? <Loader2 size={12} className="spin" /> : 'Go'}
            </button>
          )}
        </form>

        <div className="filter-top-right">
          <div className="filter-meta">
            <span>
              Showing <strong>{shownCount}</strong> of {totalCount}
            </span>
            {hasAnyFilter && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setAddressInput('');
                  setGeoError(null);
                  onClear();
                }}
              >
                Clear all
              </button>
            )}
          </div>

          <button
            type="button"
            className={`btn btn-sm ${showMore || activeAdvancedCount > 0 ? 'btn-primary' : ''}`}
            onClick={() => setShowMore((s) => !s)}
            aria-expanded={showMore}
            aria-label="Toggle filters and sort options"
          >
            <SlidersHorizontal size={14} />
            Filters
            {activeAdvancedCount > 0 && <span>({activeAdvancedCount})</span>}
          </button>
        </div>
      </div>

      {(filters.distanceOrigin || geoError) && (
        <div className="distance-status-row">
          {filters.distanceOrigin && (
            <span className="distance-active-pill">
              <Crosshair size={12} />
              Within <strong>{filters.radiusMiles} mi</strong> of {filters.distanceOrigin.label}
              <button
                type="button"
                onClick={clearDistance}
                aria-label="Remove distance filter"
                className="distance-active-x"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {geoError && <span className="distance-error-msg">{geoError}</span>}
        </div>
      )}

      {/* OUSD School-Year Break Filter Row (Day Camps tab only) */}
      {activeTab === 'day_camp' && (
        <div className="grade-year-row" role="group" aria-label="Filter by OUSD school break">
          <span className="grade-year-label">OUSD Break:</span>
          <div className="grade-match-toggle" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`grade-match-btn ${filters.breakType === 'all' ? 'active' : ''}`}
              onClick={() => onChange({ breakType: 'all' })}
            >
              All Breaks
            </button>
            {BREAK_TYPE_KEYS.map((bk) => (
              <button
                key={bk}
                type="button"
                className={`grade-match-btn ${filters.breakType === bk ? 'active' : ''}`}
                onClick={() => onChange({ breakType: bk as BreakTypeFilter })}
              >
                {BREAK_TYPE_LABELS[bk]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Individual Year / Grade Multi-Select Strip */}
      <div className="grade-year-row" role="group" aria-label="Filter by individual grade year">
        <span className="grade-year-label">Grades:</span>
        <div className="grade-year-pills">
          {ALL_GRADES.map((g) => {
            const active = filters.selectedGrades.includes(g);
            return (
              <button
                key={g}
                type="button"
                className={`grade-year-btn ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => toggleGrade(g)}
                title={g === 'K' ? 'Kindergarten' : `Grade ${g}`}
              >
                {g}
              </button>
            );
          })}
        </div>

        <span className="grade-divider" aria-hidden="true" />

        <div className="grade-block-shortcuts">
          {(['K-5', '6-8', '9-12'] as const).map((bk) => {
            const blockActive = GRADE_BLOCKS[bk].every((g) => filters.selectedGrades.includes(g));
            return (
              <button
                key={bk}
                type="button"
                className={`grade-shortcut-btn ${blockActive ? 'active' : ''}`}
                onClick={() => toggleGradeBlock(bk)}
                title={`Toggle ${bk}`}
              >
                {bk}
              </button>
            );
          })}
        </div>

        {filters.selectedGrades.length >= 2 && (
          <div className="grade-match-toggle" role="group" aria-label="Multi-grade match mode">
            <button
              type="button"
              className={`grade-match-btn ${filters.gradeMatchMode === 'any' ? 'active' : ''}`}
              onClick={() => onChange({ gradeMatchMode: 'any' })}
            >
              Match any
            </button>
            <button
              type="button"
              className={`grade-match-btn ${filters.gradeMatchMode === 'all' ? 'active' : ''}`}
              onClick={() => onChange({ gradeMatchMode: 'all' })}
              title="Only show programs open to every selected grade (great for siblings!)"
            >
              Match all (siblings)
            </button>
          </div>
        )}

        {filters.selectedGrades.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '2px 7px', fontSize: '0.73rem' }}
            onClick={() => onChange({ selectedGrades: [] })}
          >
            Clear grades
          </button>
        )}
      </div>

      <div className="category-strip-wrap" ref={catWrapRef}>
        <div
          className="category-strip"
          role="group"
          aria-label="Activity categories"
          onScroll={() => {
            if (openSubMenu) setOpenSubMenu(null);
          }}
        >
          <button
            type="button"
            className={`cat-pill ${filters.category === 'all' ? 'active' : ''}`}
            onClick={() => {
              onChange({ category: 'all', subcategories: [] });
              setOpenSubMenu(null);
            }}
          >
            All ({categoryAllCount})
          </button>
          {ALL_CATEGORIES.map((cat) => {
            const color = getCategoryColor(cat);
            if (allCategoryKeys.size > 0 && !allCategoryKeys.has(cat)) return null;
            const count = categoryCounts[cat] || 0;
            const isActive = filters.category === cat;
            const availKeys = availableSubcategoriesByCat[cat] || [];
            const hasSubDropdown = availKeys.length > 0;
            const subOpts = CATEGORY_SUBCATEGORIES[cat] || [];
            const isSubOpen = openSubMenu?.category === cat;

            let label = `${color.short} (${count})`;
            if (hasSubDropdown && isActive && filters.subcategories.length === 1) {
              const matched = subOpts.find((o) => o.key === filters.subcategories[0]);
              if (matched) {
                label = `${color.short}: ${matched.label} (${shownCount})`;
              }
            } else if (hasSubDropdown && isActive && filters.subcategories.length > 1) {
              label = `${color.short}: ${filters.subcategories.length} selected (${shownCount})`;
            }

            const handlePillClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
              if (!hasSubDropdown) {
                onChange({ category: isActive ? 'all' : cat, subcategories: [] });
                setOpenSubMenu(null);
                return;
              }
              setNbMenuOpen(false);
              const wrapRect = catWrapRef.current?.getBoundingClientRect();
              const pillRect = e.currentTarget.getBoundingClientRect();
              const left = wrapRect
                ? Math.max(0, Math.min(pillRect.left - wrapRect.left, Math.max(0, wrapRect.width - 250)))
                : 0;
              if (!isActive) {
                onChange({ category: cat, subcategories: [] });
                setOpenSubMenu({ category: cat, left });
              } else {
                setOpenSubMenu((prev) => (prev?.category === cat ? null : { category: cat, left }));
              }
            };

            return (
              <button
                key={cat}
                type="button"
                className={`cat-pill ${isActive ? 'active' : ''} ${count === 0 && !isActive ? 'empty' : ''}`}
                onClick={handlePillClick}
                aria-haspopup={hasSubDropdown ? 'true' : undefined}
                aria-expanded={hasSubDropdown ? isSubOpen : undefined}
              >
                <span className="cat-dot" style={{ backgroundColor: color.hex }} />
                {label}
                {hasSubDropdown && (
                  <ChevronDown size={12} className={`cat-pill-chevron ${isSubOpen ? 'open' : ''}`} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {openSubMenu && (() => {
          const cat = openSubMenu.category;
          const color = getCategoryColor(cat);
          const availKeys = availableSubcategoriesByCat[cat] || [];
          const subOpts = (CATEGORY_SUBCATEGORIES[cat] || []).filter((o) => availKeys.includes(o.key));
          const subCounts = subcategoryCountsByCat[cat] || {};
          const catTotal = categoryCounts[cat] || 0;
          const activeSubs = filters.category === cat ? filters.subcategories : [];

          const toggleSub = (key: string) => {
            const exists = activeSubs.includes(key);
            const next = exists
              ? activeSubs.filter((k) => k !== key)
              : [...activeSubs, key];
            onChange({ category: cat, subcategories: next });
          };

          return (
            <div
              className="nb-dropdown-menu cat-sub-dropdown"
              style={{ left: openSubMenu.left }}
              role="menu"
              aria-label={`${color.short} subcategories`}
            >
              <div className="nb-menu-top">
                <button
                  type="button"
                  className={`nb-all-btn ${activeSubs.length === 0 ? 'active' : ''}`}
                  onClick={() => onChange({ category: cat, subcategories: [] })}
                >
                  All {color.short} <span className="nb-count">({catTotal})</span>
                </button>
                {activeSubs.length > 0 && (
                  <button
                    type="button"
                    className="nb-clear-link"
                    onClick={() => onChange({ category: cat, subcategories: [] })}
                  >
                    Clear
                  </button>
                )}
              </div>

              {subOpts.map((opt) => {
                const checked = activeSubs.includes(opt.key);
                const subCount = subCounts[opt.key] || 0;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    className={`nb-option ${checked ? 'checked' : ''} ${subCount === 0 && !checked ? 'empty' : ''}`}
                    onClick={() => toggleSub(opt.key)}
                  >
                    <span className={`nb-checkbox ${checked ? 'checked' : ''}`} aria-hidden="true">
                      {checked && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span className="nb-option-name">{opt.label}</span>
                    <span className="nb-count">({subCount})</span>
                  </button>
                );
              })}
            </div>
          );
        })()}
      </div>

      {showMore && (
        <div className="filter-advanced-panel">
          <div className="day-pills" role="group" aria-label="Filter by day of week">
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)', marginRight: 4 }}>
              Days:
            </span>
            {DAYS_OF_WEEK.map((d) => (
              <button
                key={d}
                type="button"
                className={`day-pill ${filters.days.includes(d) ? 'active' : ''}`}
                onClick={() => toggleDay(d)}
              >
                {d}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`toggle-chip ${filters.pickupOrExtended ? 'active' : ''}`}
            onClick={() => onChange({ pickupOrExtended: !filters.pickupOrExtended })}
          >
            {activeTab === 'day_camp' ? 'Bus / Extended Care' : 'School Pickup / Extended Care'}
          </button>

          <button
            type="button"
            className={`toggle-chip ${filters.latePickup ? 'active' : ''}`}
            onClick={() => onChange({ latePickup: !filters.latePickup })}
          >
            5:30 PM+ Pickup
          </button>

          <button
            type="button"
            className={`toggle-chip ${filters.hasReviews ? 'active' : ''}`}
            onClick={() => onChange({ hasReviews: !filters.hasReviews })}
          >
            Has External Reviews
          </button>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto', fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            Sort by:
            <select
              className="filter-select"
              value={filters.sort}
              onChange={(e) => onChange({ sort: e.target.value as SortOption })}
              aria-label="Sort results"
            >
              <option value="alpha">A–Z</option>
              <option value="nearest" disabled={!filters.distanceOrigin}>
                Nearest First{!filters.distanceOrigin ? ' (set address/ZIP)' : ''}
              </option>
              <option value="lowest_cost">Free &amp; Lowest Cost</option>
              <option value="latest_pickup">Latest Pickup</option>
              <option value="youngest_first">Youngest Grades First</option>
              <option value="oldest_first">Oldest Grades First</option>
            </select>
          </label>
        </div>
      )}
    </section>
  );
}
