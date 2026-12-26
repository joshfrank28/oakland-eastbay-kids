import { ExternalLink, X } from 'lucide-react';
import type { Activity } from '../types';

interface CompareModalProps {
  activities: Activity[];
  onClose: () => void;
  onRemove: (id: string) => void;
}

export function CompareModal({ activities, onClose, onRemove }: CompareModalProps) {
  return (
    <div className="modal-backdrop centered" onClick={onClose} role="dialog" aria-modal="true" aria-label="Compare programs">
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.35rem' }}>
              Compare Programs Side by Side
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Select up to 3 Oakland after-school programs to compare logistics, cost, and parent feedback.
            </div>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close compare modal" type="button">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body" style={{ padding: 0 }}>
          {activities.length === 0 ? (
            <div className="empty-state" style={{ margin: 20 }}>
              No programs selected for comparison yet.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="compare-table">
                <thead>
                  <tr>
                    <th>Feature</th>
                    {activities.map((a) => (
                      <td key={a.id} className="compare-col-head">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <span>{a.name}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onRemove(a.id)}
                            aria-label={`Remove ${a.name}`}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Category</th>
                    {activities.map((a) => (
                      <td key={a.id}>{a.primaryCategory}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Neighborhood</th>
                    {activities.map((a) => (
                      <td key={a.id}>{a.neighborhood}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Cost</th>
                    {activities.map((a) => (
                      <td key={a.id}>
                        <strong style={{ color: a.cost.isFree ? 'var(--accent-emerald)' : undefined }}>
                          {a.cost.isFree ? 'FREE' : a.cost.display}
                        </strong>
                        {a.cost.financialAid && !a.cost.isFree && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--accent-teal)' }}>Financial aid available</div>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Ages</th>
                    {activities.map((a) => (
                      <td key={a.id}>{a.ages.label}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Days &amp; Hours</th>
                    {activities.map((a) => (
                      <td key={a.id}>
                        <div>{a.schedule.days.join(', ')}</div>
                        <div style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>{a.schedule.hours}</div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Pickup / Care</th>
                    {activities.map((a) => (
                      <td key={a.id}>
                        {a.schedule.schoolPickup
                          ? 'School Pickup'
                          : a.schedule.extendedCare
                            ? 'Extended Care'
                            : 'Parent Drop-off'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Loved For</th>
                    {activities.map((a) => (
                      <td key={a.id}>
                        {a.reviewsSummary.lovedFor.length > 0 ? (
                          <ul style={{ margin: 0, paddingLeft: 16 }}>
                            {a.reviewsSummary.lovedFor.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Watch-Outs</th>
                    {activities.map((a) => (
                      <td key={a.id}>
                        {a.reviewsSummary.watchOuts.length > 0 ? (
                          <ul style={{ margin: 0, paddingLeft: 16 }}>
                            {a.reviewsSummary.watchOuts.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Website</th>
                    {activities.map((a) => (
                      <td key={a.id}>
                        <a href={a.registration.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-primary">
                          Visit <ExternalLink size={12} />
                        </a>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
