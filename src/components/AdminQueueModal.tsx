import { useEffect, useState, type FormEvent } from 'react';
import { Check, Lock, LogOut, Save, Shield, Trash2, X } from 'lucide-react';
import {
  approveAdminSubmission,
  fetchAdminSubmissions,
  rejectAdminSubmission,
  updateAdminSubmission,
} from '../api';
import {
  ALL_CATEGORIES,
  ALL_GRADES,
  ALL_NEIGHBORHOODS,
  BREAK_TYPE_KEYS,
  BREAK_TYPE_LABELS,
  DAYS_OF_WEEK,
} from '../constants';
import type { Activity, BreakType, DayOfWeek, GradeLevel, PendingSubmission, PrimaryCategory, ProgramType } from '../types';

const SESSION_KEY = 'ebk_admin_passcode';

interface AdminQueueModalProps {
  onClose: () => void;
  onApproved: (activity: Activity) => void;
}

interface DraftState {
  name: string;
  organization: string;
  programType: ProgramType;
  breakTypes: BreakType[];
  primaryCategory: PrimaryCategory;
  neighborhood: string;
  address: string;
  lat: string;
  lng: string;
  grades: GradeLevel[];
  ageMin: number;
  ageMax: number;
  agesLabel: string;
  days: DayOfWeek[];
  hours: string;
  schoolPickup: boolean;
  extendedCare: boolean;
  pickupNotes: string;
  costDisplay: string;
  isFree: boolean;
  financialAid: boolean;
  aidNotes: string;
  url: string;
  registrationNotes: string;
  contactPhone: string;
  contactEmail: string;
  description: string;
}

function toDraft(sub: PendingSubmission): DraftState {
  return {
    name: sub.name || '',
    organization: sub.organization || '',
    programType: sub.programType === 'day_camp' ? 'day_camp' : 'after_school',
    breakTypes: sub.breakTypes || ['spring', 'winter'],
    primaryCategory: sub.primaryCategory || 'Arts & Crafts',
    neighborhood: sub.neighborhood || 'Glenview',
    address: sub.address || '',
    lat: String(sub.lat ?? ''),
    lng: String(sub.lng ?? ''),
    grades: sub.grades || ['K', '1', '2', '3', '4', '5'],
    ageMin: sub.ages?.min ?? 5,
    ageMax: sub.ages?.max ?? 12,
    agesLabel: sub.ages?.label || '',
    days: sub.schedule?.days || ['Mon', 'Wed', 'Fri'],
    hours: sub.schedule?.hours || '',
    schoolPickup: Boolean(sub.schedule?.schoolPickup),
    extendedCare: Boolean(sub.schedule?.extendedCare),
    pickupNotes: sub.schedule?.pickupNotes || '',
    costDisplay: sub.cost?.display || '',
    isFree: Boolean(sub.cost?.isFree),
    financialAid: Boolean(sub.cost?.financialAid),
    aidNotes: sub.cost?.aidNotes || '',
    url: sub.registration?.url || '',
    registrationNotes: sub.registration?.notes || '',
    contactPhone: sub.contact?.phone || '',
    contactEmail: sub.contact?.email || '',
    description: sub.description || '',
  };
}

function draftToPatch(d: DraftState): Record<string, unknown> {
  const latNum = Number(d.lat);
  const lngNum = Number(d.lng);
  return {
    name: d.name.trim(),
    organization: d.organization.trim(),
    programType: d.programType,
    breakTypes: d.programType === 'day_camp' ? d.breakTypes : undefined,
    primaryCategory: d.primaryCategory,
    neighborhood: d.neighborhood,
    address: d.address.trim(),
    lat: Number.isFinite(latNum) ? latNum : undefined,
    lng: Number.isFinite(lngNum) ? lngNum : undefined,
    grades: d.grades,
    ageMin: d.ageMin,
    ageMax: d.ageMax,
    agesLabel: d.agesLabel.trim(),
    days: d.days,
    hours: d.hours.trim(),
    schoolPickup: d.schoolPickup,
    extendedCare: d.extendedCare,
    pickupNotes: d.pickupNotes.trim(),
    costDisplay: d.costDisplay.trim(),
    isFree: d.isFree,
    financialAid: d.financialAid,
    aidNotes: d.aidNotes.trim(),
    url: d.url.trim(),
    registrationNotes: d.registrationNotes.trim(),
    contactPhone: d.contactPhone.trim(),
    contactEmail: d.contactEmail.trim(),
    description: d.description.trim(),
  };
}

export function AdminQueueModal({ onClose, onApproved }: AdminQueueModalProps) {
  const [passcode, setPasscode] = useState(() => sessionStorage.getItem(SESSION_KEY) || '');
  const [passInput, setPassInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pending, setPending] = useState<PendingSubmission[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminSubmissions(code);
      setPending(data.pending);
      setUnlocked(true);
      sessionStorage.setItem(SESSION_KEY, code);
      setPasscode(code);
      if (data.pending.length > 0) {
        setSelectedId(data.pending[0].id);
        setDraft(toDraft(data.pending[0]));
      } else {
        setSelectedId(null);
        setDraft(null);
      }
    } catch (err) {
      sessionStorage.removeItem(SESSION_KEY);
      setUnlocked(false);
      setError(err instanceof Error ? err.message : 'Invalid admin passcode.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (passcode) {
      loadQueue(passcode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    if (!passInput.trim()) return;
    loadQueue(passInput.trim());
  };

  const handleLock = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setPasscode('');
    setPassInput('');
    setUnlocked(false);
    setPending([]);
    setSelectedId(null);
    setDraft(null);
    setStatusMsg(null);
    setError(null);
  };

  const selectSubmission = (sub: PendingSubmission) => {
    setSelectedId(sub.id);
    setDraft(toDraft(sub));
    setStatusMsg(null);
    setError(null);
  };

  const handleSave = async () => {
    if (!selectedId || !draft) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const { submission } = await updateAdminSubmission(passcode, selectedId, draftToPatch(draft));
      setPending((prev) => prev.map((s) => (s.id === selectedId ? submission : s)));
      setDraft(toDraft(submission));
      setStatusMsg('Changes saved to pending draft.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedId || !draft) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const { approved } = await approveAdminSubmission(passcode, selectedId, draftToPatch(draft));
      onApproved(approved);
      const remaining = pending.filter((s) => s.id !== selectedId);
      setPending(remaining);
      if (remaining.length > 0) {
        setSelectedId(remaining[0].id);
        setDraft(toDraft(remaining[0]));
      } else {
        setSelectedId(null);
        setDraft(null);
      }
      setStatusMsg(`Approved & published "${approved.name}"!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve submission.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedId) return;
    const sub = pending.find((s) => s.id === selectedId);
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      await rejectAdminSubmission(passcode, selectedId);
      const remaining = pending.filter((s) => s.id !== selectedId);
      setPending(remaining);
      if (remaining.length > 0) {
        setSelectedId(remaining[0].id);
        setDraft(toDraft(remaining[0]));
      } else {
        setSelectedId(null);
        setDraft(null);
      }
      setStatusMsg(`Rejected "${sub?.name || 'submission'}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject submission.');
    } finally {
      setBusy(false);
    }
  };

  const selectedSub = pending.find((s) => s.id === selectedId) || null;

  const toggleDraftGrade = (g: GradeLevel) => {
    if (!draft) return;
    const next = draft.grades.includes(g)
      ? draft.grades.filter((x) => x !== g)
      : ALL_GRADES.filter((x) => x === g || draft.grades.includes(x));
    setDraft({ ...draft, grades: next });
  };

  const toggleDraftDay = (d: DayOfWeek) => {
    if (!draft) return;
    const next = draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d];
    setDraft({ ...draft, days: next });
  };

  const toggleDraftBreak = (b: BreakType) => {
    if (!draft) return;
    const next = draft.breakTypes.includes(b)
      ? draft.breakTypes.filter((x) => x !== b)
      : [...draft.breakTypes, b];
    setDraft({ ...draft, breakTypes: next });
  };

  return (
    <div className="modal-backdrop centered" onClick={onClose} role="dialog" aria-modal="true" aria-label="Admin Review Queue">
      <div className="modal-card wide" style={{ maxWidth: 1080 }} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={19} color="var(--accent-teal)" />
              Admin Approval Queue
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              {unlocked
                ? `${pending.length} pending submission${pending.length === 1 ? '' : 's'} awaiting review`
                : 'Sign in with your admin passcode to review, edit, and approve submissions.'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {unlocked && (
              <button type="button" className="btn btn-sm" onClick={handleLock}>
                <LogOut size={13} /> Lock
              </button>
            )}
            <button className="close-btn" onClick={onClose} aria-label="Close admin modal" type="button">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {!unlocked ? (
            <form className="admin-login-box" onSubmit={handleLogin}>
              <Lock size={28} color="var(--ink-muted)" />
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Admin Passcode Required</div>
              <input
                type="password"
                className="form-input"
                placeholder="Enter admin passcode"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                autoFocus
                style={{ width: '100%', maxWidth: 280 }}
              />
              {error && <div className="form-error">{error}</div>}
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Checking...' : 'Unlock Queue'}
              </button>
            </form>
          ) : (
            <>
              {statusMsg && <div className="form-success">{statusMsg}</div>}
              {error && <div className="form-error">{error}</div>}

              {pending.length === 0 ? (
                <div className="empty-state">
                  <h3>Queue is clear</h3>
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>
                    New parent submissions from <strong>Add Activity</strong> and <strong>Add Camp</strong> will appear here for you to edit and approve.
                  </p>
                </div>
              ) : (
                <div className="admin-queue-layout">
                  <div className="admin-queue-list">
                    {pending.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        className={`admin-submission-card ${sub.id === selectedId ? 'active' : ''}`}
                        onClick={() => selectSubmission(sub)}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink-primary)' }}>
                          {sub.name}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                          {sub.programType === 'day_camp' ? 'Day Camp' : 'After-School'} · {sub.neighborhood}
                        </div>
                        <div style={{ fontSize: '0.69rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          Submitted {new Date(sub.submittedAt).toLocaleDateString()}
                        </div>
                      </button>
                    ))}
                  </div>

                  {draft && selectedSub && (
                    <div className="admin-editor-pane">
                      {(selectedSub.submitterEmail || selectedSub.submitterNotes) && (
                        <div className="fact-box" style={{ background: 'var(--accent-poppy-soft)', borderColor: '#e7c87e' }}>
                          <div className="fact-label">Private Submitter Info</div>
                          {selectedSub.submitterEmail && (
                            <div className="fact-sub"><strong>Email:</strong> {selectedSub.submitterEmail}</div>
                          )}
                          {selectedSub.submitterNotes && (
                            <div className="fact-sub"><strong>Notes:</strong> {selectedSub.submitterNotes}</div>
                          )}
                        </div>
                      )}

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Listing Type</label>
                          <select
                            className="form-select"
                            value={draft.programType}
                            onChange={(e) => setDraft({ ...draft, programType: e.target.value as ProgramType })}
                          >
                            <option value="after_school">After-School Activity</option>
                            <option value="day_camp">OUSD Break Day Camp</option>
                          </select>
                        </div>
                        <div className="form-field">
                          <label>Category</label>
                          <select
                            className="form-select"
                            value={draft.primaryCategory}
                            onChange={(e) => setDraft({ ...draft, primaryCategory: e.target.value as PrimaryCategory })}
                          >
                            {ALL_CATEGORIES.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {draft.programType === 'day_camp' && (
                        <div className="form-field">
                          <label>OUSD Breaks Covered</label>
                          <div className="day-pills" style={{ flexWrap: 'wrap' }}>
                            {BREAK_TYPE_KEYS.map((bk) => (
                              <button
                                key={bk}
                                type="button"
                                className={`day-pill ${draft.breakTypes.includes(bk) ? 'active' : ''}`}
                                onClick={() => toggleDraftBreak(bk)}
                              >
                                {BREAK_TYPE_LABELS[bk]}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Program Name</label>
                          <input className="form-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                        </div>
                        <div className="form-field">
                          <label>Organization</label>
                          <input className="form-input" value={draft.organization} onChange={(e) => setDraft({ ...draft, organization: e.target.value })} />
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Neighborhood</label>
                          <select className="form-select" value={draft.neighborhood} onChange={(e) => setDraft({ ...draft, neighborhood: e.target.value })}>
                            {ALL_NEIGHBORHOODS.map((nb) => (
                              <option key={nb} value={nb}>{nb}</option>
                            ))}
                          </select>
                        </div>
                        <div className="form-field">
                          <label>Street Address</label>
                          <input className="form-input" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Latitude</label>
                          <input className="form-input" value={draft.lat} onChange={(e) => setDraft({ ...draft, lat: e.target.value })} />
                        </div>
                        <div className="form-field">
                          <label>Longitude</label>
                          <input className="form-input" value={draft.lng} onChange={(e) => setDraft({ ...draft, lng: e.target.value })} />
                        </div>
                      </div>

                      <div className="form-field">
                        <label>Grades Eligible</label>
                        <div className="grade-year-pills">
                          {ALL_GRADES.map((g) => (
                            <button
                              key={g}
                              type="button"
                              className={`grade-year-btn ${draft.grades.includes(g) ? 'active' : ''}`}
                              onClick={() => toggleDraftGrade(g)}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Ages Label</label>
                          <input className="form-input" value={draft.agesLabel} onChange={(e) => setDraft({ ...draft, agesLabel: e.target.value })} />
                        </div>
                        <div className="form-field">
                          <label>Hours</label>
                          <input className="form-input" value={draft.hours} onChange={(e) => setDraft({ ...draft, hours: e.target.value })} />
                        </div>
                      </div>

                      <div className="form-field">
                        <label>Days</label>
                        <div className="day-pills">
                          {DAYS_OF_WEEK.map((d) => (
                            <button
                              key={d}
                              type="button"
                              className={`day-pill ${draft.days.includes(d) ? 'active' : ''}`}
                              onClick={() => toggleDraftDay(d)}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Cost Display</label>
                          <input className="form-input" disabled={draft.isFree} value={draft.isFree ? 'Free' : draft.costDisplay} onChange={(e) => setDraft({ ...draft, costDisplay: e.target.value })} />
                        </div>
                        <div className="form-field">
                          <label>Website URL</label>
                          <input className="form-input" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
                        </div>
                      </div>

                      <div className="form-grid-2">
                        <div className="form-field">
                          <label>Contact Phone</label>
                          <input className="form-input" value={draft.contactPhone} onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })} />
                        </div>
                        <div className="form-field">
                          <label>Contact Email</label>
                          <input className="form-input" value={draft.contactEmail} onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })} />
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                        <label className="compare-label">
                          <input type="checkbox" checked={draft.isFree} onChange={(e) => setDraft({ ...draft, isFree: e.target.checked })} /> Free
                        </label>
                        <label className="compare-label">
                          <input type="checkbox" checked={draft.financialAid} onChange={(e) => setDraft({ ...draft, financialAid: e.target.checked })} /> Financial Aid
                        </label>
                        <label className="compare-label">
                          <input type="checkbox" checked={draft.schoolPickup} onChange={(e) => setDraft({ ...draft, schoolPickup: e.target.checked })} /> School Pickup
                        </label>
                        <label className="compare-label">
                          <input type="checkbox" checked={draft.extendedCare} onChange={(e) => setDraft({ ...draft, extendedCare: e.target.checked })} /> Extended Care
                        </label>
                      </div>

                      <div className="form-field">
                        <label>Pickup / Logistics Notes</label>
                        <input className="form-input" value={draft.pickupNotes} onChange={(e) => setDraft({ ...draft, pickupNotes: e.target.value })} />
                      </div>

                      <div className="form-field">
                        <label>Description</label>
                        <textarea className="form-textarea" rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                      </div>

                      <div className="admin-toolbar">
                        <button type="button" className="btn btn-sm" onClick={handleReject} disabled={busy} style={{ color: '#a63020', borderColor: '#e5b8b2' }}>
                          <Trash2 size={14} /> Reject
                        </button>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-sm" onClick={handleSave} disabled={busy}>
                            <Save size={14} /> Save Draft
                          </button>
                          <button type="button" className="btn btn-primary btn-sm" onClick={handleApprove} disabled={busy}>
                            <Check size={14} /> Approve &amp; Publish
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
