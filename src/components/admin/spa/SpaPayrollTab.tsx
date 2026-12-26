import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, addDays, startOfDay } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, Loader2, Trash2, Plus, FileDown, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { downloadCsv } from "@/lib/ptExport";
import { useSpaTherapists } from "@/hooks/useSpaManagement";
import {
  downloadPayrollPdf,
  fmtMinutes,
  rowPay,
  sheetTotals,
  TIP_METHOD_LABELS,
  type PayrollTipRow,
  type PayrollServiceRow,
  type PayrollMassageRow,
} from "@/lib/spaPayrollPdf";
import { payPeriod, positiveRate, TIP_METHODS, tipMethodOf, type TipMethod } from "@/lib/payroll";
import { toast } from "sonner";

interface PayrollAppointment {
  id: string;
  appointment_date: string;
  appointment_time: string;
  service_name: string;
  duration_minutes: number;
  turnover_minutes: number;
  status: string;
  tip_amount: number | null;
  tip_payment_method: string | null;
  payment_method: string | null;
  customer_name: string;
  review_reason: "cancelled_but_charged" | "not_checked_out" | null;
}

interface PayrollData {
  therapist_id: string;
  therapist_name: string;
  service_rate: number | null;
  turnover_rate: number | null;
  start_date: string;
  end_date: string;
  appointments: PayrollAppointment[];
  needs_review: PayrollAppointment[];
}

const REVIEW_TEXT = {
  not_checked_out: "Not checked out yet, so it is not on this sheet.",
  cancelled_but_charged: "Cancelled or no-show, but the client was charged. Not on this sheet. Add a row if the therapist should be paid for it.",
} as const;

const fmtTime = (t: string) => {
  const [h, m] = t.split(":");
  const hh = parseInt(h, 10);
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${m} ${ampm}`;
};

export function SpaPayrollTab() {
  const { data: therapists, isLoading: therapistsLoading } = useSpaTherapists();
  const [therapistId, setTherapistId] = useState<string>("");
  const [startDate, setStartDate] = useState(() => payPeriod(0).start);
  const [endDate, setEndDate] = useState(() => payPeriod(0).end);

  const { data: payroll, isLoading, refetch, isFetching, error } = useQuery({
    queryKey: ["therapist-payroll", therapistId, startDate, endDate],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_therapist_payroll", {
        _therapist_id: therapistId,
        _start_date: startDate,
        _end_date: endDate,
      });
      if (error) throw error;
      return data as unknown as PayrollData;
    },
    enabled: !!therapistId,
  });

  // Editable state
  const [massages, setMassages] = useState<PayrollMassageRow[]>([]);
  const [serviceRows, setServiceRows] = useState<PayrollServiceRow[]>([]);
  const [tips, setTips] = useState<PayrollTipRow[]>([]);
  // Blank until a saved rate loads or someone types one: never a guessed number.
  const [serviceRate, setServiceRate] = useState<string>("");
  const [turnoverRate, setTurnoverRate] = useState<string>("");
  const [turnoverSessions, setTurnoverSessions] = useState<number>(0);
  const [turnoverMinutes, setTurnoverMinutes] = useState<number>(0);

  // Initialize state from payroll data
  useEffect(() => {
    if (!payroll) return;
    setServiceRate(String(positiveRate(payroll.service_rate) ?? ""));
    setTurnoverRate(String(positiveRate(payroll.turnover_rate) ?? ""));
    const appts = payroll.appointments || [];

    setMassages(appts.map(a => ({
      id: a.id,
      date: a.appointment_date,
      time: a.appointment_time,
      customer: a.customer_name,
      service: a.service_name,
      durationMinutes: a.duration_minutes,
      turnoverMinutes: a.turnover_minutes,
    })));

    // Group by duration bucket
    const buckets = new Map<number, PayrollAppointment[]>();
    appts.forEach(a => {
      const arr = buckets.get(a.duration_minutes) || [];
      arr.push(a);
      buckets.set(a.duration_minutes, arr);
    });

    const rows: PayrollServiceRow[] = Array.from(buckets.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([dur, items]) => ({ label: `${dur}-min Services`, count: items.length, minutes: items.length * dur }));
    setServiceRows(rows);

    setTurnoverSessions(appts.length);
    setTurnoverMinutes(appts.reduce((sum, a) => sum + a.turnover_minutes, 0));

    setTips(
      appts
        .filter(a => Number(a.tip_amount) > 0)
        .map(a => ({
          appointmentId: a.id,
          customer: a.customer_name,
          amount: Number(a.tip_amount) || 0,
          method: tipMethodOf(a),
          date: a.appointment_date,
          service: a.service_name,
        }))
    );
  }, [payroll]);

  const sheet = useMemo(
    () => ({ serviceRate: positiveRate(serviceRate) ?? 0, turnoverRate: positiveRate(turnoverRate) ?? 0, serviceRows, turnoverSessions, turnoverMinutes, tips }),
    [serviceRate, turnoverRate, serviceRows, turnoverSessions, turnoverMinutes, tips],
  );
  const totals = useMemo(() => sheetTotals(sheet), [sheet]);
  const ratesMissing = (totals.serviceMinutes > 0 && !sheet.serviceRate) || (turnoverMinutes > 0 && !sheet.turnoverRate);

  const setQuickRange = (days: number) => {
    const end = startOfDay(new Date());
    setStartDate(format(addDays(end, -days), "yyyy-MM-dd"));
    setEndDate(format(end, "yyyy-MM-dd"));
  };

  const [periodOffset, setPeriodOffset] = useState(0);
  const applyPeriod = (offset: number) => {
    const { start, end } = payPeriod(offset);
    setPeriodOffset(offset);
    setStartDate(start);
    setEndDate(end);
  };

  const updateTip = (idx: number, patch: Partial<PayrollTipRow>) =>
    setTips(rows => rows.map((x, j) => (j === idx ? { ...x, ...patch } : x)));

  const handleDownload = () => {
    if (!canDownload || !therapists) return;
    const t = therapists.find(x => x.id === therapistId);
    if (!t) return;

    downloadPayrollPdf({
      ...sheet,
      therapistName: t.full_name,
      startDate: new Date(startDate + "T00:00:00"),
      endDate: new Date(endDate + "T00:00:00"),
      massages,
    });
    toast.success("Pay summary downloaded");
  };

  const therapistName = therapists?.find(x => x.id === therapistId)?.full_name ?? "";
  const canDownload = !!payroll && !!therapistName && !ratesMissing;

  const handleDownloadCsv = () => {
    if (!canDownload) return;
    const blank = { Date: "", Time: "", Client: "", Service: "", Minutes: "", TurnoverMinutes: "", Amount: "", TipAmount: "", TipPaidBy: "" };
    const rows: Record<string, unknown>[] = [
      ...massages.map(m => ({
        ...blank, Section: "Massage", Date: m.date, Time: m.time, Client: m.customer, Service: m.service,
        Minutes: m.durationMinutes, TurnoverMinutes: m.turnoverMinutes,
      })),
      ...serviceRows.map(r => ({
        ...blank, Section: "Service time", Service: r.label, Minutes: r.minutes, Amount: rowPay(r.minutes, sheet.serviceRate).toFixed(2),
      })),
      {
        ...blank, Section: "Turnover time", Service: `${turnoverSessions} sessions`,
        TurnoverMinutes: turnoverMinutes, Amount: totals.turnoverPay.toFixed(2),
      },
      ...tips.map(t => ({
        ...blank, Section: t.method === "cash" ? "Cash tip (already received)" : "Tip owed", Date: t.date ?? "", Client: t.customer,
        Service: t.service ?? "", TipAmount: t.amount.toFixed(2), TipPaidBy: TIP_METHOD_LABELS[t.method],
      })),
      {
        ...blank, Section: "TOTAL TO PAY", Date: startDate, Client: therapistName,
        Service: `Massage $${sheet.serviceRate.toFixed(2)}/hr, turnover $${sheet.turnoverRate.toFixed(2)}/hr`,
        Minutes: totals.serviceMinutes, TurnoverMinutes: turnoverMinutes, Amount: totals.total.toFixed(2),
        TipAmount: totals.tipsOwed.toFixed(2), TipPaidBy: "Owed",
      },
    ];

    downloadCsv(
      `payroll-${therapistName.replace(/\s+/g, "_")}_${startDate}_to_${endDate}.csv`,
      rows,
      ["Section", "Date", "Time", "Client", "Service", "Minutes", "TurnoverMinutes", "Amount", "TipAmount", "TipPaidBy"]
    );
    toast.success("CSV downloaded");
  };



  const updateServiceRow = (idx: number, patch: Partial<PayrollServiceRow>) =>
    setServiceRows(rows => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Generate Pay Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-5">
            <div>
              <Label>Therapist</Label>
              <Select value={therapistId} onValueChange={setTherapistId}>
                <SelectTrigger><SelectValue placeholder="Select therapist" /></SelectTrigger>
                <SelectContent>
                  {therapists?.filter(t => t.is_active).map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div>
              <Label>End Date</Label>
              <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="sheet-service-rate">Massage, $ per hour</Label>
              <Input id="sheet-service-rate" type="number" min="0" step="0.01" value={serviceRate} onChange={e => setServiceRate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="sheet-turnover-rate">Turnover, $ per hour</Label>
              <Input id="sheet-turnover-rate" type="number" min="0" step="0.01" value={turnoverRate} onChange={e => setTurnoverRate(e.target.value)} />
            </div>
          </div>
          {payroll && (payroll.service_rate == null || payroll.turnover_rate == null) && (
            <p className="text-sm text-destructive">
              This therapist's pay rates are not saved yet. Type both here to make the sheet. To save them for good, an admin can enter them on the Payroll page under this therapist.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => applyPeriod(periodOffset - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant={periodOffset === 0 ? "default" : "outline"} onClick={() => applyPeriod(0)}>This pay period</Button>
            <Button size="sm" variant={periodOffset === -1 ? "default" : "outline"} onClick={() => applyPeriod(-1)}>Previous pay period</Button>
            <Button size="sm" variant="outline" onClick={() => applyPeriod(periodOffset + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setQuickRange(13)}>Last 14 days</Button>
            <Button size="sm" variant="outline" onClick={() => refetch()} disabled={!therapistId}>Refresh from DB</Button>
            <div className="ml-auto flex gap-2">
              <Button size="sm" onClick={handleDownload} disabled={!canDownload}>
                <FileDown className="h-4 w-4 mr-1" />Download PDF
              </Button>
              <Button size="sm" variant="outline" onClick={handleDownloadCsv} disabled={!canDownload}>
                <Download className="h-4 w-4 mr-1" />Export CSV
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <Card className="border-destructive">
          <CardContent className="py-6 text-destructive text-sm">
            Could not load payroll: {(error as Error).message}
          </CardContent>
        </Card>
      ) : null}

      {therapistsLoading || isLoading || isFetching ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : !therapistId ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Select a therapist to begin.</CardContent></Card>
      ) : !payroll ? null : (
        <>
          {(payroll.needs_review ?? []).length > 0 && (
            <Card className="border-destructive/50">
              <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" />Check before paying ({payroll.needs_review.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {payroll.needs_review.map(a => (
                  <div key={a.id}>
                    <div className="font-medium">{format(new Date(`${a.appointment_date}T00:00:00`), "EEE M/d")} {fmtTime(a.appointment_time)} · {a.customer_name} · {a.service_name} · {a.duration_minutes} min</div>
                    <div className="text-muted-foreground">{a.review_reason ? REVIEW_TEXT[a.review_reason] : ""}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Massages Performed</CardTitle></CardHeader>
            <CardContent>
              {massages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No completed massages in this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Length</TableHead>
                      <TableHead>Turnover</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {massages.map((m, i) => (
                      <TableRow key={i}>
                        <TableCell>{format(new Date(`${m.date}T00:00:00`), "EEE M/d/yy")}</TableCell>
                        <TableCell>{fmtTime(m.time)}</TableCell>
                        <TableCell className="font-medium">{m.customer}</TableCell>
                        <TableCell>{m.service}</TableCell>
                        <TableCell>{m.durationMinutes} min</TableCell>
                        <TableCell>{m.turnoverMinutes} min</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Service Time</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service Type</TableHead>
                    <TableHead>Count</TableHead>
                    <TableHead>Minutes</TableHead>
                    <TableHead>Pay</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {serviceRows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Input value={r.label} onChange={e => updateServiceRow(i, { label: e.target.value })} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" className="w-20" value={r.count} onChange={e => updateServiceRow(i, { count: parseInt(e.target.value) || 0 })} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min="0" className="w-24" value={r.minutes} onChange={e => updateServiceRow(i, { minutes: parseFloat(e.target.value) || 0 })} />
                      </TableCell>
                      <TableCell className="font-medium">${rowPay(r.minutes, sheet.serviceRate).toFixed(2)}</TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" onClick={() => setServiceRows(rows => rows.filter((_, j) => j !== i))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={3} className="text-right font-bold">Subtotal</TableCell>
                    <TableCell colSpan={2} className="font-bold">${totals.servicePay.toFixed(2)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => setServiceRows(r => [...r, { label: "Other", count: 0, minutes: 0 }])}>
                <Plus className="h-4 w-4 mr-1" />Add Row
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Turnover Time</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div>
                <Label># of Sessions</Label>
                <Input type="number" value={turnoverSessions} onChange={e => setTurnoverSessions(parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <Label>Total Minutes</Label>
                <Input type="number" min="0" value={turnoverMinutes} onChange={e => setTurnoverMinutes(parseFloat(e.target.value) || 0)} />
              </div>
              <div>
                <Label>Pay</Label>
                <div className="h-10 flex items-center font-medium">${totals.turnoverPay.toFixed(2)}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Tips</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Paid by</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tips.map((t, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Input value={t.customer} onChange={e => updateTip(i, { customer: e.target.value })} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {t.date ? format(new Date(`${t.date}T00:00:00`), "M/d/yy") : "—"}
                      </TableCell>
                      <TableCell>
                        <Input type="number" step="0.01" className="w-28" value={t.amount} onChange={e => updateTip(i, { amount: parseFloat(e.target.value) || 0 })} />
                      </TableCell>
                      <TableCell>
                        <Select value={t.method} onValueChange={(v) => updateTip(i, { method: v as TipMethod })}>
                          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {TIP_METHODS.map(m => (
                              <SelectItem key={m} value={m}>{TIP_METHOD_LABELS[m]}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" onClick={() => setTips(rows => rows.filter((_, j) => j !== i))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {totals.byMethod.map(x => (
                    <TableRow key={x.method}>
                      <TableCell colSpan={2} className="text-right font-medium">{TIP_METHOD_LABELS[x.method]} tips subtotal</TableCell>
                      <TableCell colSpan={3} className="font-medium">${x.total.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={2} className="text-right font-bold">Tips owed in payout</TableCell>
                    <TableCell colSpan={3} className="font-bold">${totals.tipsOwed.toFixed(2)}</TableCell>
                  </TableRow>
                  {totals.cashTips > 0 && (
                    <TableRow>
                      <TableCell colSpan={2} className="text-right text-muted-foreground">Cash tips already received</TableCell>
                      <TableCell colSpan={3} className="text-muted-foreground">${totals.cashTips.toFixed(2)}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => setTips(r => [...r, { customer: "", amount: 0, method: "card" }])}>
                <Plus className="h-4 w-4 mr-1" />Add Tip
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Total Pay Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between"><span>Service time, {fmtMinutes(totals.serviceMinutes)}</span><span>${totals.servicePay.toFixed(2)}</span></div>
                <div className="flex justify-between"><span>Turnover time, {fmtMinutes(turnoverMinutes)}</span><span>${totals.turnoverPay.toFixed(2)}</span></div>
                <div className="flex justify-between"><span>Tips to be paid out</span><span>${totals.tipsOwed.toFixed(2)}</span></div>
                <div className="flex justify-between border-t pt-2 text-lg font-bold bg-blue-50 dark:bg-blue-950/30 px-3 py-2 rounded">
                  <span>TOTAL TO PAY, {fmtMinutes(totals.totalMinutes)}</span>
                  <span>{ratesMissing ? "Enter both pay rates" : `$${totals.total.toFixed(2)}`}</span>
                </div>
                {totals.cashTips > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Cash tips of ${totals.cashTips.toFixed(2)} were received directly and are not included above.
                  </p>
                )}
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1" size="lg" onClick={handleDownload} disabled={!canDownload}>
                  <FileDown className="h-4 w-4 mr-2" />Download PDF
                </Button>
                <Button className="flex-1" size="lg" variant="outline" onClick={handleDownloadCsv} disabled={!canDownload}>
                  <Download className="h-4 w-4 mr-2" />Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
