import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BREAK_TYPE_LABELS, formatGradeSpan, getCategoryColor } from '../constants';
import type { Activity } from '../types';

interface ActivityDetailModalProps {
  activity: Activity;
  distanceMiles?: number | null;
  onClose: () => void;
}

function formatHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function ActivityDetailModal({
  activity,
  distanceMiles,
  onClose,
}: ActivityDetailModalProps) {
  const catColor = getCategoryColor(activity.primaryCategory);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    activity.address || `${activity.name} ${activity.city} CA`
  )}`;

  const rs = activity.reviewsSummary;
  const scrapedReviews = activity.scrapedReviews || [];
  const hasExternalReviews =
    Boolean((rs.vibeSummary || '').trim()) ||
    (rs.lovedFor || []).length > 0 ||
    (rs.watchOuts || []).length > 0 ||
    (rs.sources || []).length > 0 ||
    scrapedReviews.length > 0;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={activity.name}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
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
              <span
                className={`verify-badge ${
                  activity.verificationStatus === 'verified' ? 'verified' : 'community'
                }`}
              >
                <ShieldCheck size={11} />
                {activity.verificationStatus === 'verified'
                  ? `Verified ${activity.verifiedAt}`
                  : 'Community Submitted'}
              </span>
              {activity.programType === 'day_camp' &&
                (activity.breakTypes && activity.breakTypes.length > 0 ? (
                  activity.breakTypes.map((bt) => (
                    <span key={bt} className="season-pill">
                      {BREAK_TYPE_LABELS[bt]}
                    </span>
                  ))
                ) : (
                  <span className="season-pill">OUSD School-Year Break Camp</span>
                ))}
            </div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.45rem', lineHeight: 1.2 }}>
              {activity.name}
            </h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span>{activity.organization} · {activity.neighborhood}, {activity.city}</span>
              {typeof distanceMiles === 'number' && (
                <span className="distance-pill">{distanceMiles.toFixed(1)} mi away</span>
              )}
            </div>
          </div>

          <button className="close-btn" onClick={onClose} aria-label="Close drawer" type="button">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Quick Actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <a
              href={activity.registration.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <ExternalLink size={15} />
              Official Website
            </a>
          </div>

          {/* Description */}
          <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
            {activity.description}
          </p>

          {/* Grades & Ages */}
          <div className="fact-box">
            <div className="fact-label">Grades &amp; Ages</div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 4 }}>
              {(activity.gradeBands || []).map((gb) => (
                <span
                  key={gb}
                  className={`grade-chip ${gb === 'K-5' ? 'g-k5' : gb === '6-8' ? 'g-68' : 'g-912'}`}
                >
                  Grades {gb}
                </span>
              ))}
            </div>
            <div className="fact-value">{formatGradeSpan(activity.grades)}</div>
            <div className="fact-sub">{activity.ages.label} · {activity.schedule.season}</div>
          </div>

          {/* Contact Information */}
          <section className="contact-card" aria-label="Contact information">
            <div className="fact-label" style={{ marginBottom: 6 }}>
              Contact Information
            </div>
            <div className="contact-grid">
              {activity.contact?.phone && (
                <a
                  href={`tel:${activity.contact.phone.replace(/[^\d+]/g, '')}`}
                  className="contact-row"
                >
                  <Phone size={14} />
                  <span>{activity.contact.phone}</span>
                </a>
              )}
              {activity.contact?.email && (
                <a href={`mailto:${activity.contact.email}`} className="contact-row">
                  <Mail size={14} />
                  <span>{activity.contact.email}</span>
                </a>
              )}
              <a
                href={activity.contact?.website || activity.registration.url}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-row"
              >
                <Globe size={14} />
                <span>{formatHost(activity.contact?.website || activity.registration.url)}</span>
              </a>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="contact-row">
                <MapPin size={14} />
                <span>{activity.address}</span>
              </a>
            </div>
            {!activity.contact?.phone && !activity.contact?.email && (
              <div className="fact-sub" style={{ marginTop: 6 }}>
                Use the official website above for enrollment &amp; program inquiries.
              </div>
            )}
            {activity.registration.notes && (
              <div className="fact-sub" style={{ marginTop: 6 }}>
                {activity.registration.notes}
              </div>
            )}
          </section>

          {/* What Parents Are Saying (third-party reviews only) */}
          <section className="detail-section">
            <h3 className="section-heading">What Parents Are Saying</h3>

            {hasExternalReviews ? (
              <>
                <div className="sentiment-summary-box">
                  {rs.vibeSummary && (
                    <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--ink-secondary)' }}>
                      {rs.vibeSummary}
                    </p>
                  )}

                  {(rs.lovedFor.length > 0 || rs.watchOuts.length > 0) && (
                    <div className="pros-cons-grid">
                      <div className="pros-box">
                        <h4>
                          <CheckCircle2 size={13} /> Loved For
                        </h4>
                        {rs.lovedFor.length > 0 ? (
                          <ul>
                            {rs.lovedFor.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        ) : (
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>None cited yet.</div>
                        )}
                      </div>
                      <div className="cons-box">
                        <h4>
                          <AlertTriangle size={13} /> Watch-Outs
                        </h4>
                        {rs.watchOuts.length > 0 ? (
                          <ul>
                            {rs.watchOuts.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        ) : (
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>None reported yet.</div>
                        )}
                      </div>
                    </div>
                  )}

                  {rs.sources.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                        External Sources:
                      </span>
                      {rs.sources.map((src, i) => (
                        <a
                          key={i}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="review-source-tag"
                        >
                          {src.name} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {scrapedReviews.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {scrapedReviews.map((rev) => (
                      <article key={rev.id} className="review-item">
                        <div className="review-item-head">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="review-author">{rev.author}</span>
                            <a
                              href={rev.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="review-source-tag"
                            >
                              {rev.source} ↗
                            </a>
                          </div>
                        </div>
                        <p className="review-text">&ldquo;{rev.text}&rdquo;</p>
                      </article>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state" style={{ padding: '20px 16px', fontSize: '0.84rem' }}>
                No independent third-party parent reviews summarized yet. We only summarize feedback from external parent communities and review sites — never marketing from the program itself.
              </div>
            )}
          </section>

          {/* Schedule, Cost & Logistics */}
          <div className="detail-facts-grid">
            <div className="fact-box">
              <div className="fact-label">Schedule</div>
              <div className="fact-value">
                {activity.schedule.days.length > 0 ? activity.schedule.days.join(', ') : 'Call for days'}
              </div>
              <div className="fact-sub">{activity.schedule.hours}</div>
            </div>
            <div className="fact-box">
              <div className="fact-label">Cost</div>
              <div className="fact-value" style={{ color: activity.cost.isFree ? 'var(--accent-emerald)' : undefined }}>
                {activity.cost.isFree ? 'FREE' : activity.cost.display}
              </div>
              {activity.cost.aidNotes ? (
                <div className="fact-sub">{activity.cost.aidNotes}</div>
              ) : activity.cost.financialAid && !activity.cost.isFree ? (
                <div className="fact-sub">Financial aid / scholarships available</div>
              ) : null}
            </div>
            <div className="fact-box fact-box-full">
              <div className="fact-label">Logistics &amp; Pickup</div>
              <div className="fact-value">
                {activity.schedule.schoolPickup
                  ? 'School Pickup Available'
                  : activity.schedule.extendedCare
                    ? 'Extended Care Available'
                    : 'Parent Drop-Off / Pickup'}
              </div>
              {activity.schedule.pickupNotes && (
                <div className="fact-sub">{activity.schedule.pickupNotes}</div>
              )}
              <div className="fact-sub">{activity.registration.status}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
