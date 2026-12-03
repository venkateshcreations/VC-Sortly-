import type { ParticipantResponse, Study } from '../types/study';

const HEALTH_TIMEOUT_MS = 2000;

export async function checkBackendHealth(): Promise<boolean> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data?.ok);
  } catch {
    return false;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function publishStudyToBackend(study: Study): Promise<Study> {
  const res = await fetch('/api/studies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ study }),
  });

  if (!res.ok) {
    let message = `Failed to publish study (HTTP ${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) {
        message = errBody.error;
      }
    } catch {
      // Ignore JSON parse failure on error body
    }
    throw new Error(message);
  }

  const data = (await res.json()) as { study: Study };
  return data.study;
}

export async function fetchSharedStudy(shareId: string): Promise<Study | null> {
  try {
    const res = await fetch(`/api/studies/${encodeURIComponent(shareId)}`, {
      method: 'GET',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { study?: Study };
    return data.study ?? null;
  } catch {
    return null;
  }
}

export async function submitResponseToBackend(
  shareId: string,
  response: ParticipantResponse
): Promise<Study | null> {
  try {
    const res = await fetch(`/api/studies/${encodeURIComponent(shareId)}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ response }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; study?: Study };
    return data.study ?? null;
  } catch {
    return null;
  }
}
