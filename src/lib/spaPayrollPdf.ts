import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { isPayoutTip, TIP_METHODS, type TipMethod } from "@/lib/payroll";

export interface PayrollServiceRow {
  label: string;       // "90-min Services"
  count: number;
  minutes: number;
}

export const TIP_METHOD_LABELS: Record<TipMethod, string> = {
  card: "Card",
  cash: "Cash",
  clover: "Clover",
  other: "Other",
};

export interface PayrollTipRow {
  appointmentId?: string;
  customer: string;
  amount: number;
  method: TipMethod;
  date?: string;      // yyyy-MM-dd
  service?: string;
}

export interface PayrollMassageRow {
  id: string;
  date: string;       // yyyy-MM-dd
  time: string;       // HH:mm:ss
  customer: string;
  service: string;
  durationMinutes: number;
  turnoverMinutes: number;
}

export interface TherapistSheet {
  serviceRate: number;
  turnoverRate: number;
  serviceRows: PayrollServiceRow[];      // by duration bucket
  turnoverSessions: number;
  turnoverMinutes: number;
  tips: PayrollTipRow[];
}

/** This goes to the therapist: never add what the client paid or what the club earned. */
export interface PayrollPdfInput extends TherapistSheet {
  therapistName: string;
  startDate: Date;
  endDate: Date;
  massages: PayrollMassageRow[];
}

export const rowPay = (minutes: number, rate: number) => Math.round(((minutes / 60) * rate + Number.EPSILON) * 100) / 100;

/** The one place the sheet is added up, so the screen, CSV and PDF always agree. */
export function sheetTotals(s: TherapistSheet) {
  const sum = (rows: PayrollTipRow[]) => Math.round(rows.reduce((a, t) => a + t.amount, 0) * 100) / 100;
  const serviceMinutes = s.serviceRows.reduce((a, r) => a + r.minutes, 0);
  const servicePay = rowPay(serviceMinutes, s.serviceRate);
  const turnoverPay = rowPay(s.turnoverMinutes, s.turnoverRate);
  const tipsOwed = sum(s.tips.filter((t) => isPayoutTip(t.method)));
  return {
    serviceMinutes,
    servicePay,
    turnoverPay,
    tipsOwed,
    cashTips: sum(s.tips.filter((t) => !isPayoutTip(t.method))),
    byMethod: TIP_METHODS.map((method) => ({ method, total: sum(s.tips.filter((t) => t.method === method)) })).filter((x) => x.total > 0),
    totalMinutes: serviceMinutes + s.turnoverMinutes,
    total: Math.round((servicePay + turnoverPay + tipsOwed) * 100) / 100,
  };
}

/** "420 min (7.00 hrs)" */
export const fmtMinutes = (m: number) => `${m} min (${(m / 60).toFixed(2)} hrs)`;

const fmt$ = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtTime = (t: string) => {
  const [h, m] = t.split(":");
  const hh = parseInt(h, 10);
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${m} ${ampm}`;
};

const fmtDate = (d: string) => format(new Date(`${d}T00:00:00`), "EEE M/d/yy");

export function generatePayrollPdf(input: PayrollPdfInput): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 50;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Massage Therapist Pay Summary", pageWidth / 2, 60, { align: "center" });

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Therapist: ${input.therapistName}`, margin, 90);
  doc.text(
    `Pay Period: ${format(input.startDate, "EEEE, MMMM d, yyyy")} – ${format(input.endDate, "EEEE, MMMM d, yyyy")}`,
    margin,
    108
  );

  let cursorY = 135;
  const totals = sheetTotals(input);

  // Massage list
  if (input.massages.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("Massages Performed", margin, cursorY);
    cursorY += 8;

    autoTable(doc, {
      startY: cursorY,
      head: [["Date", "Time", "Client", "Service", "Length", "Turnover"]],
      body: input.massages.map(m => [
        fmtDate(m.date),
        fmtTime(m.time),
        m.customer,
        m.service,
        `${m.durationMinutes} min`,
        `${m.turnoverMinutes} min`,
      ]),
      headStyles: { fillColor: [47, 117, 166], textColor: 255 },
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: { fontSize: 9 },
    });
    cursorY = (doc as any).lastAutoTable.finalY + 20;
  }

  // Service Hours table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Service Hours", margin, cursorY);
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    head: [["Service Type", "# of Massages", "Time", "Rate per hour", "Pay"]],
    body: [
      ...input.serviceRows.map(r => [
        r.label,
        String(r.count),
        fmtMinutes(r.minutes),
        fmt$(input.serviceRate),
        fmt$(rowPay(r.minutes, input.serviceRate)),
      ]),
      [{ content: "Subtotal", colSpan: 4, styles: { fontStyle: "bold", halign: "right" } }, { content: fmt$(totals.servicePay), styles: { fontStyle: "bold" } }],
    ],
    headStyles: { fillColor: [47, 117, 166], textColor: 255 },
    margin: { left: margin, right: margin },
    theme: "grid",
  });
  cursorY = (doc as any).lastAutoTable.finalY + 20;

  // Prep / Turnover
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Prep / Turnover Time", margin, cursorY);
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    head: [["Description", "# of Sessions", "Time", "Rate per hour", "Pay"]],
    body: [
      [
        "Room turnover after each session",
        String(input.turnoverSessions),
        fmtMinutes(input.turnoverMinutes),
        fmt$(input.turnoverRate),
        fmt$(totals.turnoverPay),
      ],
      [{ content: "Subtotal", colSpan: 4, styles: { fontStyle: "bold", halign: "right" } }, { content: fmt$(totals.turnoverPay), styles: { fontStyle: "bold" } }],
    ],
    headStyles: { fillColor: [47, 117, 166], textColor: 255 },
    margin: { left: margin, right: margin },
    theme: "grid",
  });
  cursorY = (doc as any).lastAutoTable.finalY + 20;

  const payoutTips = input.tips.filter(t => isPayoutTip(t.method) && t.amount > 0);
  const cashTips = input.tips.filter(t => !isPayoutTip(t.method) && t.amount > 0);
  const tipDate = (t: PayrollTipRow) => (t.date ? fmtDate(t.date) : "");

  const subtotalByMethod = (rows: PayrollTipRow[], m: TipMethod) =>
    rows.filter(r => r.method === m).reduce((s, r) => s + r.amount, 0);

  // Tips to be paid out
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Tips To Be Paid Out", margin, cursorY);
  cursorY += 8;

  const payoutMethodRows = (["card", "clover", "other"] as TipMethod[])
    .filter(m => payoutTips.some(t => t.method === m))
    .map(m => [
      { content: `${TIP_METHOD_LABELS[m]} tips subtotal`, colSpan: 3, styles: { fontStyle: "bold" as const, halign: "right" as const } },
      { content: fmt$(subtotalByMethod(payoutTips, m)), styles: { fontStyle: "bold" as const, halign: "right" as const } },
    ]);

  autoTable(doc, {
    startY: cursorY,
    head: [["Date", "Customer", "Paid By", "Tip"]],
    body: [
      ...payoutTips.map(t => [tipDate(t), t.customer, TIP_METHOD_LABELS[t.method], fmt$(t.amount)]),
      ...payoutMethodRows,
      [
        { content: "Total tips owed", colSpan: 3, styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [214, 234, 248] as [number, number, number] } },
        { content: fmt$(totals.tipsOwed), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [214, 234, 248] as [number, number, number] } },
      ],
    ],
    headStyles: { fillColor: [47, 117, 166], textColor: 255 },
    margin: { left: margin, right: margin },
    theme: "grid",
    columnStyles: { 3: { halign: "right" } },
  });
  cursorY = (doc as any).lastAutoTable.finalY + 20;

  // Cash Tips
  if (cashTips.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("Cash Tips (Already Received — Not Included in Payout)", margin, cursorY);
    cursorY += 8;

    autoTable(doc, {
      startY: cursorY,
      head: [["Date", "Customer", "Paid By", "Tip"]],
      body: [
        ...cashTips.map(t => [tipDate(t), t.customer, "Cash", fmt$(t.amount)]),
        [
          { content: "Cash tips total (already received)", colSpan: 3, styles: { fontStyle: "bold" as const, halign: "right" as const } },
          { content: fmt$(totals.cashTips), styles: { fontStyle: "bold" as const, halign: "right" as const } },
        ],
      ],
      headStyles: { fillColor: [140, 140, 140], textColor: 255 },
      margin: { left: margin, right: margin },
      theme: "grid",
      columnStyles: { 3: { halign: "right" } },
    });
    cursorY = (doc as any).lastAutoTable.finalY + 20;
  }

  // Total Pay Summary: keep the whole box on one page so the total is never split off.
  if (cursorY + 170 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    cursorY = 60;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Total Pay Summary", margin, cursorY);
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    head: [["Category", "Time", "Amount"]],
    body: [
      [`Service time @ ${fmt$(input.serviceRate)}/hr`, fmtMinutes(totals.serviceMinutes), fmt$(totals.servicePay)],
      [`Turnover time @ ${fmt$(input.turnoverRate)}/hr`, fmtMinutes(input.turnoverMinutes), fmt$(totals.turnoverPay)],
      ["Tips to be paid out (card/clover/other)", "—", fmt$(totals.tipsOwed)],
      [
        { content: "TOTAL TO PAY", styles: { fontStyle: "bold", fillColor: [214, 234, 248] } },
        { content: fmtMinutes(totals.totalMinutes), styles: { fontStyle: "bold", fillColor: [214, 234, 248], halign: "center" } },
        { content: fmt$(totals.total), styles: { fontStyle: "bold", fillColor: [214, 234, 248], halign: "right" } },
      ],
    ],
    headStyles: { fillColor: [47, 117, 166], textColor: 255 },
    margin: { left: margin, right: margin },
    theme: "grid",
    columnStyles: { 1: { halign: "center" }, 2: { halign: "right" } },
  });
  cursorY = (doc as any).lastAutoTable.finalY + 14;

  if (cashTips.length > 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    const names = cashTips.map(t => `${t.customer} ${fmt$(t.amount)}`).join(" + ");
    doc.text(
      `*Cash tips of ${fmt$(totals.cashTips)} (${names}) were received directly and are not included in the total above.`,
      margin,
      cursorY,
      { maxWidth: pageWidth - margin * 2 }
    );
  }

  return doc;
}

export function downloadPayrollPdf(input: PayrollPdfInput) {
  const doc = generatePayrollPdf(input);
  const safeName = input.therapistName.replace(/\s+/g, "_");
  const startStr = format(input.startDate, "M-d-yy");
  const endStr = format(input.endDate, "M-d-yy");
  doc.save(`pay_summary-${safeName}_${startStr}_TO_${endStr}.pdf`);
}
