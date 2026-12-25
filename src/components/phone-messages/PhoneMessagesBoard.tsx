import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, FileText, Phone, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  PHONE_MESSAGE_STATUSES, emptyPhoneMessageForm, phoneMessageStamp, phoneMessageStatusLabel,
  validatePhoneMessage, validatePhoneMessageUpdate, type PhoneMessage, type PhoneMessageForm, type PhoneMessageStatus,
} from '@/lib/phoneMessages';
import {
  usePhoneEtiquetteLink, usePhoneMessageHistory, usePhoneMessagePendingCount, usePhoneMessages,
  useRecordPhoneMessage, useUpdatePhoneMessage,
} from '@/hooks/usePhoneMessages';

const NOTE_REMINDER = 'Document facts, not impressions. Do not record payment card details in call notes.';

function StatusPicker({ value, onChange, name }: { value: string; onChange: (v: PhoneMessageStatus) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label="Status" className="flex flex-wrap gap-2">
      {PHONE_MESSAGE_STATUSES.map((s) => (
        <button
          key={s.value} type="button" role="radio" aria-checked={value === s.value} data-testid={`${name}-${s.value}`}
          onClick={() => onChange(s.value)}
          className={cn('rounded-md border px-3 py-2 text-sm font-medium transition-colors',
            value === s.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-ops-tint')}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

function Field({ id, label, required, children, className }: { id: string; label: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id} className="text-xs uppercase tracking-wide text-muted-foreground">{label}{required && <span aria-hidden> *</span>}</Label>
      {children}
    </div>
  );
}

function NewMessageForm() {
  const [form, setForm] = useState<PhoneMessageForm>(emptyPhoneMessageForm);
  const [error, setError] = useState<string | null>(null);
  const record = useRecordPhoneMessage();
  const set = (k: keyof PhoneMessageForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validatePhoneMessage(form);
    setError(problem);
    if (problem) return;
    record.mutate(form, { onSuccess: () => setForm(emptyPhoneMessageForm) });
  };
  return (
    <form onSubmit={submit} className="rounded-lg border bg-card p-4 sm:p-5 space-y-4" aria-label="New phone message">
      <h2 className="text-lg font-semibold">New phone message</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="pm-staff" label="Staff name" required><Input id="pm-staff" value={form.staffName} onChange={set('staffName')} maxLength={80} autoComplete="off" /></Field>
        <Field id="pm-call-at" label="Date / time (leave blank for now)"><Input id="pm-call-at" type="datetime-local" value={form.callAt} onChange={set('callAt')} /></Field>
        <Field id="pm-caller" label="Caller name" required><Input id="pm-caller" value={form.callerName} onChange={set('callerName')} maxLength={120} autoComplete="off" /></Field>
        <Field id="pm-callback" label="Callback number"><Input id="pm-callback" type="tel" value={form.callbackNumber} onChange={set('callbackNumber')} maxLength={40} autoComplete="off" /></Field>
        <Field id="pm-email" label="Email (if relevant)"><Input id="pm-email" type="email" value={form.email} onChange={set('email')} maxLength={255} autoComplete="off" /></Field>
        <Field id="pm-requested" label="Department / person requested"><Input id="pm-requested" value={form.requested} onChange={set('requested')} maxLength={200} autoComplete="off" /></Field>
        <Field id="pm-reason" label="Reason for call / exact request" required className="sm:col-span-2">
          <Textarea id="pm-reason" value={form.reason} onChange={set('reason')} maxLength={2000} rows={3} />
          <p className="text-xs text-muted-foreground">{NOTE_REMINDER}</p>
        </Field>
        <Field id="pm-urgency" label="Requested timing / urgency"><Input id="pm-urgency" value={form.urgency} onChange={set('urgency')} maxLength={300} autoComplete="off" /></Field>
        <Field id="pm-routed" label="Routed to / time"><Input id="pm-routed" value={form.routedTo} onChange={set('routedTo')} maxLength={300} autoComplete="off" /></Field>
        <Field id="pm-action" label="Action taken / follow-up (if confirmed)" className="sm:col-span-2"><Textarea id="pm-action" value={form.actionTaken} onChange={set('actionTaken')} maxLength={2000} rows={2} /></Field>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Status *</p>
        <StatusPicker name="new-status" value={form.status} onChange={(status) => setForm((f) => ({ ...f, status }))} />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-ops-danger">{error}</p>}
      <Button type="submit" disabled={record.isPending}>{record.isPending ? 'Saving…' : 'Save phone message'}</Button>
    </form>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm whitespace-pre-wrap break-words">{value || '—'}</dd>
    </div>
  );
}

function MessageDetail({ message }: { message: PhoneMessage }) {
  const history = usePhoneMessageHistory(message.id);
  const update = useUpdatePhoneMessage();
  const blank = { staffName: '', status: message.status as PhoneMessageStatus | '', routedTo: '', actionTaken: '' };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validatePhoneMessageUpdate(message.status, form);
    setError(problem);
    if (problem) return;
    update.mutate({ id: message.id, ...form, status: form.status as PhoneMessageStatus }, { onSuccess: () => setForm({ ...blank, status: form.status }) });
  };
  return (
    <div className="border-t bg-ops-paper/60 p-4 grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Detail label="Date / time" value={phoneMessageStamp(message.call_at)} />
          <Detail label="Staff name" value={message.staff_name} />
          <Detail label="Caller name" value={message.caller_name} />
          <Detail label="Callback number" value={message.callback_number} />
          <Detail label="Email" value={message.email} />
          <Detail label="Department / person requested" value={message.requested} />
          <div className="sm:col-span-2"><Detail label="Reason for call / exact request" value={message.reason} /></div>
          <Detail label="Requested timing / urgency" value={message.urgency} />
          <Detail label="Routed to / time" value={message.routed_to} />
          <div className="sm:col-span-2"><Detail label="Action taken / follow-up" value={message.action_taken} /></div>
        </dl>
        <div>
          <h4 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">History</h4>
          {history.isLoading && <p className="text-sm text-muted-foreground">Loading history…</p>}
          {history.isError && <p className="text-sm text-ops-danger">Could not load the history.</p>}
          <ol className="space-y-2">
            {(history.data || []).map((h, i) => (
              <li key={h.id} className="rounded-md border bg-card p-2.5 text-sm">
                <div className="font-medium">{phoneMessageStatusLabel(h.status)} <span className="font-normal text-muted-foreground">· {h.staff_name} · {phoneMessageStamp(h.recorded_at)}{i === 0 ? ' · message taken' : ''}</span></div>
                {h.routed_to && <div>Routed to: {h.routed_to}</div>}
                {h.action_taken && <div className="whitespace-pre-wrap break-words">Action: {h.action_taken}</div>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <form onSubmit={submit} className="space-y-3 self-start rounded-lg border bg-card p-4" aria-label={`Update message from ${message.caller_name}`}>
        <h4 className="font-semibold">Add an update</h4>
        <Field id={`up-staff-${message.id}`} label="Your name" required><Input id={`up-staff-${message.id}`} value={form.staffName} onChange={(e) => setForm((f) => ({ ...f, staffName: e.target.value }))} maxLength={80} autoComplete="off" /></Field>
        <Field id={`up-routed-${message.id}`} label="Routed to / time"><Input id={`up-routed-${message.id}`} value={form.routedTo} onChange={(e) => setForm((f) => ({ ...f, routedTo: e.target.value }))} maxLength={300} autoComplete="off" /></Field>
        <Field id={`up-action-${message.id}`} label="Action taken / follow-up (if confirmed)">
          <Textarea id={`up-action-${message.id}`} value={form.actionTaken} onChange={(e) => setForm((f) => ({ ...f, actionTaken: e.target.value }))} maxLength={2000} rows={3} />
          <p className="text-xs text-muted-foreground">{NOTE_REMINDER}</p>
        </Field>
        <StatusPicker name={`up-status-${message.id}`} value={form.status} onChange={(status) => setForm((f) => ({ ...f, status }))} />
        {error && <p role="alert" className="text-sm font-medium text-ops-danger">{error}</p>}
        <Button type="submit" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save update'}</Button>
      </form>
    </div>
  );
}

export function PhoneMessagesBoard({ management = false }: { management?: boolean }) {
  const [params, setParams] = useSearchParams();
  const filters = { q: params.get('q') || '', status: params.get('status') || '', from: params.get('from') || '', to: params.get('to') || '' };
  const open = params.get('open');
  const setParam = (key: string, value: string) => setParams((prev) => { const next = new URLSearchParams(prev); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const list = usePhoneMessages(filters);
  const pending = usePhoneMessagePendingCount();
  const etiquette = usePhoneEtiquetteLink();
  const messages = list.data?.pages.flat() || [];

  return (
    <div className="operations-surface min-h-full bg-ops-paper text-ops-ink p-4 sm:p-6 space-y-5">
      <header className="flex flex-wrap items-center gap-3">
        <Phone className="h-6 w-6" />
        <div>
          <h1 className="text-2xl font-semibold">Phone Messages</h1>
          <p className="text-sm text-muted-foreground">Use one record for every request that cannot be resolved during the call.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {!!pending.data && <Badge className="bg-ops-warning text-ops-ink hover:bg-ops-warning">{pending.data} follow-up pending</Badge>}
          {etiquette.data && (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={etiquette.data} target="_blank" rel="noopener noreferrer"><FileText className="h-4 w-4" />Phone etiquette</a>
            </Button>
          )}
        </div>
      </header>

      {!management && <NewMessageForm />}

      <section aria-label="Saved phone messages" className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input aria-label="Search by caller name or phone number" placeholder="Search caller name or phone number" className="pl-8 bg-card" value={filters.q} onChange={(e) => setParam('q', e.target.value)} />
          </div>
          <Select value={filters.status || 'all'} onValueChange={(v) => setParam('status', v === 'all' ? '' : v)}>
            <SelectTrigger aria-label="Filter by status" className="w-[190px] bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {PHONE_MESSAGE_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {management && (
            <>
              <div className="space-y-1"><Label htmlFor="pm-from" className="text-xs text-muted-foreground">From</Label><Input id="pm-from" type="date" className="bg-card" value={filters.from} onChange={(e) => setParam('from', e.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="pm-to" className="text-xs text-muted-foreground">To</Label><Input id="pm-to" type="date" className="bg-card" value={filters.to} onChange={(e) => setParam('to', e.target.value)} /></div>
            </>
          )}
        </div>

        {list.isLoading && <p className="text-sm text-muted-foreground">Loading phone messages…</p>}
        {list.isError && <p role="alert" className="text-sm text-ops-danger">Could not load phone messages. <button type="button" className="underline" onClick={() => list.refetch()}>Try again</button></p>}
        {!list.isLoading && !list.isError && messages.length === 0 && (
          <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground text-center">
            {filters.q || filters.status || filters.from || filters.to ? 'No phone messages match these filters.' : 'No phone messages have been saved yet.'}
          </p>
        )}

        <ul className="space-y-2">
          {messages.map((m) => {
            const isOpen = open === m.id;
            return (
              <li key={m.id} className={cn('rounded-lg border bg-card overflow-hidden', m.is_pending && 'border-ops-warning border-l-4')}>
                <button type="button" aria-expanded={isOpen} onClick={() => setParam('open', isOpen ? '' : m.id)} className="w-full text-left p-3 sm:p-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">{m.caller_name}{m.callback_number && <span className="font-normal text-muted-foreground"> · {m.callback_number}</span>}</div>
                    <div className="text-sm text-muted-foreground truncate">{m.reason}</div>
                  </div>
                  <div className="text-xs text-muted-foreground text-right">
                    <div>{phoneMessageStamp(m.call_at)}</div>
                    <div>Taken by {m.staff_name}</div>
                  </div>
                  <Badge variant="outline" className={cn(m.is_pending ? 'border-ops-warning bg-ops-warning/20' : m.status === 'resolved' ? 'border-ops-success text-ops-success' : '')}>{phoneMessageStatusLabel(m.status)}</Badge>
                  <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && <MessageDetail message={m} />}
              </li>
            );
          })}
        </ul>
        {list.hasNextPage && <Button variant="outline" onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>{list.isFetchingNextPage ? 'Loading…' : 'Show more'}</Button>}
      </section>
    </div>
  );
}
