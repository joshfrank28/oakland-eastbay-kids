import { GitCompare, Plus, MapPin } from 'lucide-react';
import type { ProgramType } from '../types';

interface HeaderProps {
  activeTab: ProgramType;
  afterSchoolCount: number;
  dayCampsCount: number;
  compareCount: number;
  onSelectTab: (tab: ProgramType) => void;
  onOpenCompare: () => void;
  onOpenSuggest: () => void;
}

export function Header({
  activeTab,
  afterSchoolCount,
  dayCampsCount,
  compareCount,
  onSelectTab,
  onOpenCompare,
  onOpenSuggest,
}: HeaderProps) {
  const subtitle = 'Oakland and East Bay Kids activities';

  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="brand-mark" aria-hidden="true">
          <MapPin size={20} strokeWidth={2.4} />
        </div>
        <div className="brand-text">
          <span className="brand-title-row">
            <span className="brand-title">Oakland and East Bay Kids</span>
            <span className="beta-badge" aria-label="Beta version">
              BETA
            </span>
          </span>
          <span className="brand-sub">{subtitle}</span>
        </div>
      </div>

      <div className="header-scope-pills" role="tablist" aria-label="Directory section">
        <button
          className={`scope-pill ${activeTab === 'after_school' ? 'active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'after_school'}
          onClick={() => onSelectTab('after_school')}
          type="button"
        >
          After-School <span className="tab-count">{afterSchoolCount}</span>
        </button>
        <button
          className={`scope-pill ${activeTab === 'day_camp' ? 'active' : ''}`}
          role="tab"
          aria-selected={activeTab === 'day_camp'}
          onClick={() => onSelectTab('day_camp')}
          type="button"
        >
          Day Camps <span className="tab-count">{dayCampsCount}</span>
        </button>
      </div>

      <div className="header-actions">
        {compareCount > 0 && (
          <button className="btn" onClick={onOpenCompare} type="button">
            <GitCompare size={15} />
            <span className="btn-label">Compare</span>
            <span className="badge-count">{compareCount}</span>
          </button>
        )}
        <button className="btn btn-primary" onClick={onOpenSuggest} type="button">
          <Plus size={15} />
          <span className="btn-label">Add {activeTab === 'day_camp' ? 'Camp' : 'Activity'}</span>
        </button>
      </div>
    </header>
  );
}
