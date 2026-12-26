import { attachmentPreview, validatePdfAttachments, validateScheduledSend, sendPdfEmail, MAX_PDF_ENCODED_BYTES } from './pdfAttachments.ts';
const pdf = { filename: 'Noor-Abdelhak-Documents.pdf', content: btoa('%PDF-1.7\nexample\n%%EOF') };
function assert(value: unknown, msg = 'Assertion failed') { if (!value) throw new Error(msg); }
function rejects(fn: () => unknown) { let threw = false; try { fn(); } catch { threw = true; } assert(threw, 'Expected validation refusal'); }
Deno.test('PDF validation preserves exact contents and filenames', () => { const a = validatePdfAttachments([pdf], true); assert(a[0].content === pdf.content && a[0].filename === pdf.filename); });
Deno.test('No attachments preserves old send behavior', () => { assert(validatePdfAttachments(undefined, false).length === 0); });
Deno.test('Public callers cannot attach a PDF', () => { rejects(() => validatePdfAttachments([pdf], false)); });
Deno.test('Unsafe filename or remote attachment is refused', () => { rejects(() => validatePdfAttachments([{ ...pdf, filename: '../Noor.pdf' }], true)); rejects(() => validatePdfAttachments([{ ...pdf, path: 'https://example.com/private.pdf' }], true)); });
Deno.test('Non-PDF and invalid base64 are refused', () => { rejects(() => validatePdfAttachments([{ ...pdf, content: btoa('not a PDF') }], true)); rejects(() => validatePdfAttachments([{ ...pdf, content: '!!!!' }], true)); });
Deno.test('Truncated PDF is refused', () => { rejects(() => validatePdfAttachments([{ ...pdf, content: btoa('%PDF-1.7\ntruncated') }], true)); });
Deno.test('Oversized attachments and too many attachments are refused', () => { rejects(() => validatePdfAttachments([{ ...pdf, content: 'A'.repeat(MAX_PDF_ENCODED_BYTES + 4) }], true)); rejects(() => validatePdfAttachments(Array(6).fill(pdf), true)); });
Deno.test('Preview includes metadata but never private file bytes', () => { const a = attachmentPreview([pdf]); assert(a[0].filename === pdf.filename && a[0].size === atob(pdf.content).length); assert(!JSON.stringify(a).includes(pdf.content)); });
Deno.test('Scheduling requires a future UTC date and duplicate protection', () => { const now = Date.parse('2026-12-20T08:00:00Z'); assert(validateScheduledSend('2026-12-20T14:00:00Z', 'noor-record-1', now) === '2026-12-20T14:00:00.000Z'); rejects(() => validateScheduledSend('2026-12-20T07:00:00Z', 'key', now)); rejects(() => validateScheduledSend('2026-12-20T14:00:00Z', undefined, now)); rejects(() => validateScheduledSend('2026-12-20T14:00:00Z', 'bad\nheader', now)); });
Deno.test('PDF transport preserves reply address, content, schedule and idempotency key', async () => {
 let calls = 0;
 const payload = { attachments: [pdf], reply_to: 'admin@stormwellnessclub.com', scheduled_at: '2026-12-20T14:00:00Z' };
 const mock = (async (_url: unknown, init: RequestInit) => { calls++; const body = JSON.parse(init.body as string); assert(body.attachments[0].content === pdf.content && body.reply_to === payload.reply_to && body.scheduled_at === payload.scheduled_at); assert((init.headers as Record<string,string>)['Idempotency-Key'] === 'noor-key'); return new Response(JSON.stringify({ id: 'isolated-email' })); }) as typeof fetch;
 const r = await sendPdfEmail(payload, 'isolated-not-real', 'noor-key', mock); assert(r.id === 'isolated-email' && calls === 1);
});
Deno.test('Provider refusal never reports success or retries', async () => { let calls = 0; let failed = false; const mock = (async () => { calls++; return new Response('{"message":"declined"}', { status: 403 }); }) as typeof fetch; try { await sendPdfEmail({}, 'isolated-not-real', 'key', mock); } catch { failed = true; } assert(failed && calls === 1); });
