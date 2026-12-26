import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
export interface AcceptanceRecord {
  id: string;
  version_id: string | null;
  document_url: string | null;
  document_sha256: string | null;
  signed_at: string | null;
  signature_mode: string | null;
  signature: string | null;
  initials: Record<string, string> | null;
  acknowledgment_text: string | null;
  term_due_on: string | null;
}
export async function membershipAgreementCertificate(
  a: AcceptanceRecord,
  name: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([612, 792]);
  let y = 738;
  const line = (text: string, strong = false) => {
    const clean = text.replace(/[^\x20-\x7e]/g, " ");
    const words = clean.split(/\s+/);
    let current = "";
    const draw = () => {
      if (y < 66) {
        page = doc.addPage([612, 792]);
        y = 738;
      }
      page.drawText(current, {
        x: 54,
        y,
        size: 10,
        font: strong ? bold : regular,
        color: rgb(0.1, 0.1, 0.12),
      });
      y -= 16;
      current = "";
    };
    for (const word of words) {
      const next = current ? current + " " + word : word;
      if (
        (strong ? bold : regular).widthOfTextAtSize(next, 10) > 504 &&
        current
      )
        draw();
      current = current ? current + " " + word : word;
    }
    if (current) draw();
  };
  line("STORM WELLNESS CLUB", true);
  line("Membership Agreement Acceptance Record", true);
  y -= 12;
  line("Name: " + name);
  line("Record ID: " + a.id);
  line(
    "Agreement version ID: " +
      (a.version_id || "Not verified in historical record"),
  );
  line(
    "Signed: " +
      (a.signed_at
        ? new Date(a.signed_at).toLocaleString("en-US", {
            timeZone: "America/Detroit",
          }) + " America/Detroit"
        : "Not recorded"),
  );
  line(
    "Method: " +
      (a.signature_mode ||
        "Historical signed flag only; actual signature not captured"),
  );
  if (a.term_due_on) line("Applicable membership term: " + a.term_due_on);
  for (const [key, value] of Object.entries(a.initials || {}))
    line("Initials - " + key.replace(/_/g, " ") + ": " + value);
  if (a.signature_mode === "typed" && a.signature)
    line("Typed signature: " + a.signature);
  if (a.signature_mode === "drawn" && a.signature) {
    const image = await doc.embedPng(a.signature);
    const dim = image.scaleToFit(300, 100);
    if (y < 180) {
      page = doc.addPage([612, 792]);
      y = 738;
    }
    page.drawImage(image, {
      x: 54,
      y: y - dim.height,
      width: dim.width,
      height: dim.height,
    });
    y -= dim.height + 18;
  }
  if (a.acknowledgment_text) line("Acknowledgment: " + a.acknowledgment_text);
  if (a.document_sha256) {
    line("Document SHA-256:");
    line(a.document_sha256.slice(0, 32));
    line(a.document_sha256.slice(32));
  }
  if (!a.version_id)
    line(
      "The historical record does not establish a verified agreement version. This record does not claim a signature or document version that was not captured.",
    );
  if (a.document_url) {
    const url = a.document_url.startsWith("https://")
      ? a.document_url
      : "https://stormwellnessclub.com" + a.document_url;
    if (a.version_id) {
      const r = await fetch(url);
      if (!r.ok)
        throw new Error(
          "The accepted agreement document could not be retrieved.",
        );
      const bytes = await r.arrayBuffer();
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      )
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
      if (hash !== a.document_sha256)
        throw new Error(
          "The agreement document does not match the saved acceptance hash.",
        );
      const original = await PDFDocument.load(bytes);
      for (const p of await doc.copyPages(original, original.getPageIndices()))
        doc.addPage(p);
    } else line("Historical document identifier: " + a.document_url);
  }
  line("Generated from the preserved acceptance record. stormwellnessclub.com");
  return await doc.save();
}
