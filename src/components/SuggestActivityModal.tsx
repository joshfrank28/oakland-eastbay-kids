import { useState, type FormEvent } from 'react';
import { CheckCircle2, Copy, Mail, X } from 'lucide-react';
import { submitActivity } from '../api';
import { ALL_CATEGORIES, ALL_NEIGHBORHOODS, BREAK_TYPE_KEYS, BREAK_TYPE_LABELS, DAYS_OF_WEEK } from '../constants';
import type { BreakType, DayOfWeek, PrimaryCategory, ProgramType } from '../types';

interface SuggestActivityModalProps {
  defaultProgramType: ProgramType;
  staticMode?: boolean;
  onClose: () => void;
}

export function SuggestActivityModal({
  defaultProgramType,
  staticMode = false,
  onClose,
}: SuggestActivityModalProps) {
  const [programType, setProgramType] = useState<ProgramType>(defaultProgramType);
  const [breakTypes, setBreakTypes] = useState<BreakType[]>(['spring', 'winter']);
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [neighborhood, setNeighborhood] = useState('Glenview');
  const [primaryCategory, setPrimaryCategory] = useState<PrimaryCategory>('Arts & Crafts');
  const [address, setAddress] = useState('');
  const [ageMin, setAgeMin] = useState(5);
  const [ageMax, setAgeMax] = useState(12);
  const [days, setDays] = useState<DayOfWeek[]>(['Mon', 'Wed', 'Fri']);
  const [hours, setHours] = useState('3:00 PM – 5:30 PM');
  const [costDisplay, setCostDisplay] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [financialAid, setFinancialAid] = useState(false);
  const [schoolPickup, setSchoolPickup] = useState(false);
  const [extendedCare, setExtendedCare] = useState(false);
  const [url, setUrl] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [submitterNotes, setSubmitterNotes] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedName, setSubmittedName] = useState<string | null>(null);
  const [staticSummary, setStaticSummary] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleBreakType = (bt: BreakType) => {
    setBreakTypes((prev) => (prev.includes(bt) ? prev.filter((x) => x !== bt) : [...prev, bt]));
  };

  const toggleDay = (d: DayOfWeek) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (days.length === 0) {
      setError('Select at least one day of the week.');
      return;
    }
    if (staticMode) {
      const lines = [
        `Program Suggestion — Oakland and East Bay Kids`,
        `Type: ${programType === 'day_camp' ? 'OUSD Break Day Camp' : 'After-School Activity'}`,
        ...(programType === 'day_camp'
          ? [`Breaks: ${(breakTypes.length > 0 ? breakTypes : (['spring'] as BreakType[])).map((b) => BREAK_TYPE_LABELS[b]).join(', ')}`]
          : []),
        `Name: ${name.trim()}`,
        `Organization: ${organization.trim() || name.trim()}`,
        `Category: ${primaryCategory}`,
        `Neighborhood: ${neighborhood}`,
        ...(address.trim() ? [`Address: ${address.trim()}`] : []),
        `Ages: ${ageMin}–${ageMax}`,
        `Days: ${days.join(', ')}`,
        `Hours: ${hours.trim()}`,
        `Cost: ${isFree ? 'Free' : costDisplay.trim() || 'Contact provider'}`,
        `Financial Aid: ${financialAid ? 'Yes' : 'No'}`,
        `School Pickup: ${schoolPickup ? 'Yes' : 'No'}`,
        `Extended Care: ${extendedCare ? 'Yes' : 'No'}`,
        `Website: ${url.trim()}`,
        ...(contactPhone.trim() ? [`Phone: ${contactPhone.trim()}`] : []),
        ...(contactEmail.trim() ? [`Program Email: ${contactEmail.trim()}`] : []),
        ...(description.trim() ? [`\nDescription:\n${description.trim()}`] : []),
        ...(submitterEmail.trim() ? [`\nSubmitted by: ${submitterEmail.trim()}`] : []),
        ...(submitterNotes.trim() ? [`Notes: ${submitterNotes.trim()}`] : []),
      ];
      setStaticSummary(lines.join('\n'));
      setSubmittedName(name.trim());
      setCopied(false);
      return;
    }

    setSubmitting(true);
    try {
      await submitActivity({
        name: name.trim(),
        organization: organization.trim() || name.trim(),
        programType,
        ...(programType === 'day_camp'
          ? { campSeason: 'school_break', breakTypes: breakTypes.length > 0 ? breakTypes : ['spring'] }
          : {}),
        neighborhood,
        primaryCategory,
        address: address.trim(),
        ageMin,
        ageMax,
        days,
        hours: hours.trim(),
        costDisplay: isFree ? 'Free' : costDisplay.trim() || 'Contact provider',
        isFree,
        financialAid,
        schoolPickup,
        extendedCare,
        url: url.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        submitterEmail: submitterEmail.trim(),
        submitterNotes: submitterNotes.trim(),
        description: description.trim(),
      });
      setSubmittedName(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit for review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop centered" onClick={onClose} role="dialog" aria-modal="true" aria-label="Submit program for review">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.35rem' }}>
              Suggest {programType === 'day_camp' ? 'a Day Camp' : 'an After-School Activity'}
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              {staticMode
                ? 'Fill out the details below to open a pre-filled email or copy the summary to share with the directory organizer.'
                : 'All submissions go to our admin review queue and appear on the map after approval.'}
            </div>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close modal" type="button">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {submittedName ? (
            staticMode && staticSummary ? (
              <div className="submission-confirm-box">
                <CheckCircle2 size={40} color="var(--accent-emerald)" />
                <h3 style={{ margin: '8px 0 4px', fontFamily: 'var(--font-display)' }}>
                  Suggestion Ready to Share
                </h3>
                <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--ink-secondary)', maxWidth: 460 }}>
                  This static site doesn&rsquo;t save submissions directly. Open a pre-filled email or copy the details below for <strong>{submittedName}</strong> to send to the organizer.
                </p>
                <pre
                  style={{
                    width: '100%',
                    maxHeight: 210,
                    overflow: 'auto',
                    textAlign: 'left',
                    fontSize: '0.78rem',
                    lineHeight: 1.45,
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '10px 12px',
                    margin: '0 0 14px',
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'inherit',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {staticSummary}
                </pre>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                  <a
                    className="btn btn-primary"
                    href={`mailto:${import.meta.env.VITE_SUGGEST_EMAIL || ''}?subject=${encodeURIComponent(
                      `Program Suggestion: ${submittedName}`
                    )}&body=${encodeURIComponent(staticSummary)}`}
                  >
                    <Mail size={15} />
                    Open in Email
                  </a>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(staticSummary).then(() => {
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      });
                    }}
                  >
                    <Copy size={15} />
                    {copied ? 'Copied!' : 'Copy Details'}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={onClose}>
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="submission-confirm-box">
                <CheckCircle2 size={40} color="var(--accent-emerald)" />
                <h3 style={{ margin: '8px 0 4px', fontFamily: 'var(--font-display)' }}>
                  Submitted for Admin Review
                </h3>
                <p style={{ margin: '0 0 18px', fontSize: '0.9rem', color: 'var(--ink-secondary)', maxWidth: 420 }}>
                  Thank you! <strong>{submittedName}</strong> has been added to our pending review queue. Once approved by an admin, it will appear on the Oakland and East Bay Kids map and directory.
                </p>
                <button type="button" className="btn btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            )
          ) : (
            <form className="suggest-form" onSubmit={handleSubmit}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="act-type">Listing Type</label>
                  <select
                    id="act-type"
                    className="form-select"
                    value={programType}
                    onChange={(e) => setProgramType(e.target.value as ProgramType)}
                  >
                    <option value="after_school">After-School Activity</option>
                    <option value="day_camp">OUSD Break Day Camp</option>
                  </select>
                </div>
                {programType === 'day_camp' && (
                  <div className="form-field">
                    <label>OUSD Breaks Covered</label>
                    <div className="day-pills" style={{ flexWrap: 'wrap' }}>
                      {BREAK_TYPE_KEYS.map((bk) => (
                        <button
                          key={bk}
                          type="button"
                          className={`day-pill ${breakTypes.includes(bk) ? 'active' : ''}`}
                          onClick={() => toggleBreakType(bk)}
                        >
                          {BREAK_TYPE_LABELS[bk]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="act-name">Program Name *</label>
                  <input
                    id="act-name"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Temescal Youth Pottery Club"
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="act-org">Organization</label>
                  <input
                    id="act-org"
                    className="form-input"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Same as program name if blank"
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="act-cat">Category *</label>
                  <select
                    id="act-cat"
                    className="form-select"
                    value={primaryCategory}
                    onChange={(e) => setPrimaryCategory(e.target.value as PrimaryCategory)}
                  >
                    {ALL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="act-nb">Neighborhood *</label>
                  <select
                    id="act-nb"
                    className="form-select"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                  >
                    {ALL_NEIGHBORHOODS.map((nb) => (
                      <option key={nb} value={nb}>
                        {nb}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="act-addr">Street Address</label>
                <input
                  id="act-addr"
                  className="form-input"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. 4800 Telegraph Ave, Oakland, CA"
                />
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label>Ages (Min – Max)</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="number"
                      className="form-input"
                      min={0}
                      max={18}
                      value={ageMin}
                      onChange={(e) => setAgeMin(Number(e.target.value))}
                      style={{ width: 70 }}
                    />
                    <span>to</span>
                    <input
                      type="number"
                      className="form-input"
                      min={ageMin}
                      max={19}
                      value={ageMax}
                      onChange={(e) => setAgeMax(Number(e.target.value))}
                      style={{ width: 70 }}
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="act-hours">Hours</label>
                  <input
                    id="act-hours"
                    className="form-input"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="3:00 PM – 5:30 PM"
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Days Offered</label>
                <div className="day-pills">
                  {DAYS_OF_WEEK.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`day-pill ${days.includes(d) ? 'active' : ''}`}
                      onClick={() => toggleDay(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="act-cost">Cost (e.g. $220/mo or $95/day)</label>
                  <input
                    id="act-cost"
                    className="form-input"
                    disabled={isFree}
                    value={isFree ? 'Free' : costDisplay}
                    onChange={(e) => setCostDisplay(e.target.value)}
                    placeholder="e.g. $180/month"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="act-url">Official Website URL *</label>
                  <input
                    id="act-url"
                    type="url"
                    className="form-input"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://..."
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <label className="compare-label">
                  <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                  Free Program
                </label>
                <label className="compare-label">
                  <input
                    type="checkbox"
                    checked={financialAid}
                    onChange={(e) => setFinancialAid(e.target.checked)}
                  />
                  Financial Aid / Scholarships
                </label>
                <label className="compare-label">
                  <input
                    type="checkbox"
                    checked={schoolPickup}
                    onChange={(e) => setSchoolPickup(e.target.checked)}
                  />
                  School Pickup
                </label>
                <label className="compare-label">
                  <input
                    type="checkbox"
                    checked={extendedCare}
                    onChange={(e) => setExtendedCare(e.target.checked)}
                  />
                  Extended Care
                </label>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="act-phone">Program Phone (optional)</label>
                  <input
                    id="act-phone"
                    type="tel"
                    className="form-input"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="(510) 555-1234"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="act-email">Program Email (optional)</label>
                  <input
                    id="act-email"
                    type="email"
                    className="form-input"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="info@example.org"
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="act-desc">Description *</label>
                <textarea
                  id="act-desc"
                  className="form-textarea"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief overview of what kids do, vibe, and who it's great for..."
                  required
                />
              </div>

              <div className="form-grid-2" style={{ paddingTop: 6, borderTop: '1px dashed var(--border)' }}>
                <div className="form-field">
                  <label htmlFor="sub-email">Your Email (optional, private)</label>
                  <input
                    id="sub-email"
                    type="email"
                    className="form-input"
                    value={submitterEmail}
                    onChange={(e) => setSubmitterEmail(e.target.value)}
                    placeholder="For admin follow-up only"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="sub-notes">Notes for Admin (optional, private)</label>
                  <input
                    id="sub-notes"
                    className="form-input"
                    value={submitterNotes}
                    onChange={(e) => setSubmitterNotes(e.target.value)}
                    placeholder="e.g. Verified open enrollment for Fall"
                  />
                </div>
              </div>

              {error && <div className="form-error">{error}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {staticMode
                    ? 'Prepare Suggestion'
                    : submitting
                      ? 'Submitting...'
                      : 'Submit for Review'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
