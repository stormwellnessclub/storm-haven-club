import { jsPDF } from "jspdf";
import { formatInTimeZone } from "date-fns-tz";

export type GiftCardPdfInput = {
  code: string;
  amount_cents: number;
  recipient_name: string;
  senderName: string;
  service_label?: string | null;
  hide_amount?: boolean | null;
  custom_message?: string | null;
  expires_at?: string | null;
};
export type PdfLogo = { dataUrl: string; width: number; height: number };

/** The club logo as image data, loaded ahead of the click so the download itself is instant. */
export async function loadGiftCardLogo(): Promise<PdfLogo | null> {
  try {
    const blob = await (await fetch("/storm-logo-gold.png")).blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    // The site logo is large; shrink it so the PDF stays small enough to email or text.
    const width = 480, height = Math.round((img.naturalHeight / img.naturalWidth) * width);
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL("image/png"), width, height };
  } catch {
    return null; // the card still downloads, with the club name in text
  }
}

export const giftCardFileName = (code: string) => `Storm-Wellness-Club-Gift-Card-${code.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;

/** One-page gift card, with the same details the recipient's email shows. */
export function buildGiftCardPdf(card: GiftCardPdfInput, logo?: PdfLogo | null): Blob {
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const left = 96, width = W - left * 2, mid = W / 2;
  let y = 84;

  // Card face
  doc.setFillColor(222, 218, 206);
  doc.rect(left, y, width, 150, "F");
  if (logo && logo.width && logo.height) {
    const h = 116, w = (logo.width / logo.height) * h; // the logo file has wide margins
    doc.addImage(logo.dataUrl, "PNG", mid - w / 2, y + 2, w, h);
  } else {
    doc.setFont("times", "normal").setFontSize(16).setTextColor(28, 23, 15);
    doc.text("STORM WELLNESS CLUB", mid, y + 56, { align: "center" });
  }
  doc.setFont("times", "normal").setFontSize(12).setTextColor(108, 93, 62);
  doc.text("GIFT CARD", mid, y + 126, { align: "center", charSpace: 3 });
  doc.setFillColor(184, 160, 104);
  doc.rect(left, y + 150, width, 3, "F");
  y += 153;

  // Body frame is drawn last, once the height is known.
  const top = y;
  y += 48;
  const service = card.service_label?.trim();
  doc.setTextColor(28, 23, 15);
  if (card.hide_amount) {
    doc.setFont("times", "normal").setFontSize(22);
    const lines = doc.splitTextToSize(service || "A Storm Wellness Club Experience", width - 60);
    doc.text(lines, mid, y, { align: "center" });
    y += lines.length * 26;
  } else {
    doc.setFont("times", "bold").setFontSize(34);
    doc.text(`$${(card.amount_cents / 100).toFixed(2)}`, mid, y, { align: "center" });
    y += 26;
    if (service) {
      doc.setFont("times", "normal").setFontSize(14);
      const lines = doc.splitTextToSize(service, width - 60);
      doc.text(lines, mid, y, { align: "center" });
      y += lines.length * 18;
    }
  }
  y += 22;

  const label = (text: string, value: string) => {
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(136, 118, 107);
    doc.text(text.toUpperCase(), left + 30, y, { charSpace: 1 });
    doc.setFont("times", "normal").setFontSize(14).setTextColor(28, 23, 15);
    doc.text(value, left + 30, y + 18);
    y += 42;
  };
  label("To", card.recipient_name || "Recipient");
  const message = card.custom_message?.trim();
  if (message) {
    doc.setFont("times", "italic").setFontSize(12).setTextColor(28, 23, 15);
    const lines = doc.splitTextToSize(`\u201C${message}\u201D`, width - 60).slice(0, 12);
    doc.text(lines, left + 30, y);
    y += lines.length * 16 + 16;
  }
  label("From", card.senderName || "A friend");

  // Code box
  doc.setDrawColor(193, 177, 156).setLineWidth(1).setLineDashPattern([4, 3], 0);
  doc.rect(left + 30, y, width - 60, 78);
  doc.setLineDashPattern([], 0);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(136, 118, 107);
  doc.text("GIFT CODE", mid, y + 20, { align: "center", charSpace: 1 });
  doc.setFont("courier", "bold").setFontSize(18).setTextColor(28, 23, 15);
  doc.text(card.code, mid, y + 44, { align: "center", charSpace: 2 });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(136, 118, 107);
  doc.text("Redeemable at checkout or at the front desk", mid, y + 64, { align: "center" });
  y += 100;

  if (card.expires_at) {
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(136, 118, 107);
    doc.text(`Valid through ${formatInTimeZone(new Date(card.expires_at), "America/Detroit", "PPP")}`, mid, y, { align: "center" });
    y += 20;
  }
  y += 8;
  doc.setDrawColor(193, 177, 156).setLineWidth(1);
  doc.rect(left, top, width, y - top);
  doc.setFont("times", "normal").setFontSize(10).setTextColor(136, 118, 107);
  doc.text("Storm Wellness Club \u00B7 stormwellnessclub.com", mid, y + 28, { align: "center" });
  return doc.output("blob");
}
