import { BREAK_TYPE_LABELS } from './constants';
import type { CompactCatalogItem } from './chatSearch';
import type { Activity, NewActivityPayload, PendingSubmission } from './types';

const WEB3FORMS_ACCESS_KEY =
  import.meta.env.VITE_WEB3FORMS_KEY || '65ff29c1-253b-4bbf-94ba-c32188636585';
const CHAT_API_URL = (import.meta.env.VITE_CHAT_API_URL || '').trim();

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatWebSource {
  title: string;
  url: string;
}

export interface ChatApiResponse {
  reply: string;
  matchedIds: string[];
  webSources: ChatWebSource[];
}

export async function sendChatMessage(params: {
  message: string;
  history: ChatHistoryTurn[];
  catalogMatches: CompactCatalogItem[];
  staticMode: boolean;
}): Promise<ChatApiResponse> {
  const endpoint = CHAT_API_URL || (!params.staticMode ? '/api/chat' : '');
  if (!endpoint) {
    throw new Error('CHAT_NOT_CONFIGURED');
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      catalogMatches: params.catalogMatches,
    }),
  });

  if (res.status === 503) {
    throw new Error('CHAT_NOT_CONFIGURED');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Chat request failed (${res.status})`);
  }
  return {
    reply: String(data.reply || ''),
    matchedIds: Array.isArray(data.matchedIds) ? data.matchedIds : [],
    webSources: Array.isArray(data.webSources) ? data.webSources : [],
  };
}

export async function fetchActivities(): Promise<{
  activities: Activity[];
  offline: boolean;
  staticMode: boolean;
}> {
  try {
    const res = await fetch('/api/activities');
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data: Activity[] = await res.json();
      return { activities: data, offline: false, staticMode: false };
    }
  } catch {
    // Fall back to bundled static catalog.json (e.g. GitHub Pages)
  }

  try {
    const res = await fetch(`${import.meta.env.BASE_URL}catalog.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: Activity[] = await res.json();
    return { activities: data, offline: false, staticMode: true };
  } catch {
    return { activities: [], offline: true, staticMode: false };
  }
}

export async function submitActivity(
  payload: NewActivityPayload
): Promise<{ status: 'pending'; message: string; submission: PendingSubmission }> {
  const res = await fetch('/api/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export async function submitActivityViaWeb3Forms(payload: NewActivityPayload): Promise<void> {
  const fields: Record<string, string | boolean> = {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: `New Program Suggestion: ${payload.name}`,
    from_name: 'Oakland and East Bay Kids',
    botcheck: false,
    ...(payload.submitterEmail ? { replyto: payload.submitterEmail } : {}),
    'Listing Type': payload.programType === 'day_camp' ? 'OUSD Break Day Camp' : 'After-School Activity',
    ...(payload.programType === 'day_camp' && payload.breakTypes?.length
      ? { 'OUSD Breaks': payload.breakTypes.map((b) => BREAK_TYPE_LABELS[b]).join(', ') }
      : {}),
    'Program Name': payload.name,
    Organization: payload.organization,
    Category: payload.primaryCategory,
    Neighborhood: payload.neighborhood,
    ...(payload.address ? { Address: payload.address } : {}),
    Ages: `${payload.ageMin}–${payload.ageMax}`,
    ...(payload.days.length > 0 ? { Days: payload.days.join(', ') } : {}),
    ...(payload.hours ? { Hours: payload.hours } : {}),
    Cost: payload.isFree ? 'Free' : payload.costDisplay,
    'Financial Aid': payload.financialAid ? 'Yes' : 'No',
    ...(payload.schoolPickup ? { 'School Pickup': 'Yes' } : {}),
    ...(payload.extendedCare ? { 'Extended Care': 'Yes' } : {}),
    'Official Website': payload.url,
    ...(payload.contactPhone ? { 'Program Phone': payload.contactPhone } : {}),
    ...(payload.contactEmail ? { 'Program Email': payload.contactEmail } : {}),
    Description: payload.description,
    ...(payload.submitterEmail ? { 'Submitter Email': payload.submitterEmail } : {}),
    ...(payload.submitterNotes ? { 'Notes for Admin': payload.submitterNotes } : {}),
  };

  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(fields),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || `Submission failed (${res.status}). Please try again.`);
  }
}

export async function fetchAdminSubmissions(
  passcode: string
): Promise<{ pending: PendingSubmission[]; approvedCount: number }> {
  const res = await fetch('/api/admin/submissions', {
    headers: { 'x-admin-passcode': passcode },
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Unauthorized (${res.status})`);
  }
  return res.json();
}

export async function updateAdminSubmission(
  passcode: string,
  id: string,
  patch: Record<string, unknown>
): Promise<{ submission: PendingSubmission }> {
  const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-admin-passcode': passcode },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Save failed (${res.status})`);
  }
  return res.json();
}

export async function approveAdminSubmission(
  passcode: string,
  id: string,
  patch?: Record<string, unknown>
): Promise<{ approved: Activity }> {
  const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-passcode': passcode },
    body: JSON.stringify(patch || {}),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Approve failed (${res.status})`);
  }
  return res.json();
}

export async function rejectAdminSubmission(passcode: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    headers: { 'x-admin-passcode': passcode },
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Reject failed (${res.status})`);
  }
}
