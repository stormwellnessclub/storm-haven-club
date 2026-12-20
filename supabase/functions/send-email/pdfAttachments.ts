export interface PdfAttachment { filename: string; content: string }
export const MAX_PDF_ENCODED_BYTES = 20 * 1024 * 1024;

/** Conservative encoded limit leaves room below Resend's 40 MB total-message limit. */
export function validatePdfAttachments(value: unknown, allowed: boolean): PdfAttachment[] {
  if (value === undefined) return [];
  if (!allowed) throw new Error('PDF attachments require an authorized staff or internal sender.');
  if (!Array.isArray(value) || value.length > 5) throw new Error('Provide at most five PDF attachments.');
  let total = 0;
  return value.map((item) => {
    if (!item || typeof item !== 'object' || Object.keys(item).some(k => !['filename', 'content'].includes(k))) {
      throw new Error('Attachments must contain only filename and base64 content.');
    }
    const { filename, content } = item as PdfAttachment;
    if (typeof filename !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 _().-]{0,179}\.pdf$/i.test(filename) || filename.includes('..')) {
      throw new Error('Use a safe PDF filename without folders or control characters.');
    }
    if (typeof content !== 'string') throw new Error('PDF content must be base64 encoded.');
    total += content.length;
    if (total > MAX_PDF_ENCODED_BYTES) throw new Error('PDF attachments exceed the 20 MB encoded limit.');
    if (!content.length || content.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(content)) throw new Error('Invalid base64 PDF content.');
    let decoded: string;
    try { decoded = atob(content); } catch { throw new Error('Invalid base64 PDF content.'); }
    if (btoa(decoded) !== content || !decoded.startsWith('%PDF-') || !decoded.slice(-1024).includes('%%EOF')) {
      throw new Error('The attachment must contain a complete PDF file.');
    }
    return { filename, content };
  });
}

export function attachmentPreview(attachments: PdfAttachment[]) {
  return attachments.map(a => ({ filename: a.filename, size: atob(a.content).length }));
}

export function validateScheduledSend(value: unknown, key: unknown, now = Date.now()) {
  if (key !== undefined && (typeof key !== 'string' || !/^[A-Za-z0-9_:-]{1,200}$/.test(key))) throw new Error('Invalid email idempotency key.');
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) throw new Error('Scheduled time must be a UTC ISO timestamp.');
  const time = Date.parse(value);
  if (!Number.isFinite(time) || time <= now || time > now + 30 * 86400000) throw new Error('Schedule a future email within 30 days.');
  if (!key) throw new Error('Scheduled emails require an idempotency key.');
  return new Date(time).toISOString();
}

export async function sendPdfEmail(payload: Record<string, unknown>, apiKey: string, key: string, fetcher: typeof fetch = fetch) {
  const response = await fetcher('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Email provider rejected the request [${response.status}]: ${text}`);
  const result = JSON.parse(text);
  if (!result.id || result.error) throw new Error('Email provider did not confirm acceptance.');
  return result;
}
