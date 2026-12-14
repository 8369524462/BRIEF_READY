export async function postJson<T>(url: string, body: unknown, timeoutMs = 65000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await resp.text();
    const trimmed = rawText.trim();

    if (!trimmed) {
      throw new Error(`Empty response from server (HTTP ${resp.status}). Please try again.`);
    }

    if (trimmed.startsWith('<')) {
      throw new Error(
        `The server returned an unexpected HTML page (HTTP ${resp.status}). Please refresh and try again.`
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error(`Invalid response format from server (HTTP ${resp.status}).`);
    }

    if (!resp.ok) {
      const errMsg =
        typeof parsed.error === 'string'
          ? parsed.error
          : `Request failed with status ${resp.status}.`;
      throw new Error(errMsg);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
