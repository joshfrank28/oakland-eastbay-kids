import { MapPin, ShieldCheck, Users } from 'lucide-react';
import { BREAK_TYPE_LABELS, formatCostTier, formatGradeSpan, getActivityCategories, getCategoryColor, getCostTierLabel } from '../constants';
import type { Activity } from '../types';

interface ActivityCardProps {
  activity: Activity;
  distanceMiles?: number | null;
  isHighlighted: boolean;
  isInCompare: boolean;
  compareFull: boolean;
  onHover: (id: string | null) => void;
  onSelect: (activity: Activity) => void;
  onToggleCompare: (id: string) => void;
}

export function ActivityCard({
  activity,
  distanceMiles,
  isHighlighted,
  isInCompare,
  compareFull,
  onHover,
  onSelect,
  onToggleCompare,
}: ActivityCardProps) {
  const catColor = getCategoryColor(activity.primaryCategory);
  const secondaryCategories = getActivityCategories(activity).slice(1);

  const vibe = (activity.reviewsSummary?.vibeSummary || '').trim();

  return (
    <article
      id={`card-${activity.id}`}
      className={`activity-card ${isHighlighted ? 'highlighted' : ''}`}
      onMouseEnter={() => onHover(activity.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect(activity)}
    >
      <div className="card-top-row">
        <div className="card-badges">
          <span
            className="cat-badge"
            style={{
              backgroundColor: catColor.bg,
              color: catColor.text,
              borderColor: catColor.border,
            }}
          >
            <span className="cat-dot" style={{ backgroundColor: catColor.hex }} />
            {activity.primaryCategory}
          </span>
          {secondaryCategories.map((cat) => {
            const sc = getCategoryColor(cat);
            return (
              <span key={cat} className="cat-badge-secondary" title={cat}>
                <span className="cat-dot" style={{ backgroundColor: sc.hex }} />
                {sc.short}
              </span>
            );
          })}
          <span className="neighborhood-label">
            <MapPin size={12} />
            {activity.neighborhood}
          </span>
          {typeof distanceMiles === 'number' && (
            <span className="distance-pill">{distanceMiles.toFixed(1)} mi</span>
          )}
        </div>

        <span
          className={`verify-badge ${
            activity.verificationStatus === 'verified' ? 'verified' : 'community'
          }`}
        >
          <ShieldCheck size={11} />
          {activity.verificationStatus === 'verified' ? 'Verified' : 'Community'}
        </span>
      </div>

      <div>
        <h3 className="card-title">{activity.name}</h3>
        {activity.organization && activity.organization !== activity.name && (
          <div className="card-org">{activity.organization}</div>
        )}
      </div>

      <div className="card-info-grid">
        <span className="grade-chip-row" aria-label="Grade bands">
          {(activity.gradeBands || []).map((gb) => (
            <span
              key={gb}
              className={`grade-chip ${gb === 'K-5' ? 'g-k5' : gb === '6-8' ? 'g-68' : 'g-912'}`}
            >
              {gb}
            </span>
          ))}
        </span>
        <span className="info-item">
          <Users size={13} color="var(--ink-muted)" />
          {formatGradeSpan(activity.grades)}
        </span>
      </div>

      <div className="cost-row">
        <span className={`cost-pill ${activity.cost.isFree ? 'free' : ''}`} title={getCostTierLabel(activity.cost)}>
          {formatCostTier(activity.cost)}
        </span>
        {activity.programType === 'day_camp' &&
          (activity.breakTypes && activity.breakTypes.length > 0 ? (
            activity.breakTypes.map((bt) => (
              <span key={bt} className="season-pill">
                {BREAK_TYPE_LABELS[bt]}
              </span>
            ))
          ) : (
            <span className="season-pill">OUSD Break Camp</span>
          ))}
        {activity.cost.financialAid && !activity.cost.isFree && (
          <span className="perk-pill">Financial Aid</span>
        )}
      </div>

      {vibe && <p className="vibe-quote">{vibe}</p>}

      <div className="card-actions" onClick={(e) => e.stopPropagation()}>
        <div className="card-action-group">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onSelect(activity)}
          >
            View Details
          </button>
        </div>

        <label
          className="compare-label"
          title={!isInCompare && compareFull ? 'Compare limit is 3 programs' : 'Add to side-by-side comparison'}
        >
          <input
            type="checkbox"
            checked={isInCompare}
            disabled={!isInCompare && compareFull}
            onChange={() => onToggleCompare(activity.id)}
          />
          Compare
        </label>
      </div>
    </article>
  );
}
