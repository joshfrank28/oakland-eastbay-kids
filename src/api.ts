import type { Activity, NewActivityPayload, PendingSubmission } from './types';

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
    const res = await fetch(`${import.meta.env.BASE_URL}catalog.json`);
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
