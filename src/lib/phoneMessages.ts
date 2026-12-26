export const PHONE_MESSAGE_STATUSES = [
  { value: 'message_forwarded', label: 'Message forwarded' },
  { value: 'transferred', label: 'Transferred' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'follow_up_pending', label: 'Follow-up pending' },
] as const;
export type PhoneMessageStatus = (typeof PHONE_MESSAGE_STATUSES)[number]['value'];

export interface PhoneMessage {
  id: string;
  call_at: string;
  staff_name: string;
  caller_name: string;
  callback_number: string | null;
  email: string | null;
  requested: string | null;
  reason: string;
  urgency: string | null;
  routed_to: string | null;
  action_taken: string | null;
  status: PhoneMessageStatus;
  is_pending: boolean;
  created_at: string;
  updated_at: string;
}
export interface PhoneMessageUpdate {
  id: string;
  message_id: string;
  status: PhoneMessageStatus;
  routed_to: string | null;
  action_taken: string | null;
  staff_name: string;
  recorded_at: string;
}
export interface PhoneMessageForm {
  staffName: string;
  callerName: string;
  callbackNumber: string;
  email: string;
  requested: string;
  reason: string;
  urgency: string;
  routedTo: string;
  actionTaken: string;
  status: PhoneMessageStatus | '';
  /** Michigan local time as yyyy-MM-ddTHH:mm; blank means "now". */
  callAt: string;
}
export const emptyPhoneMessageForm: PhoneMessageForm = {
  staffName: '', callerName: '', callbackNumber: '', email: '', requested: '', reason: '',
  urgency: '', routedTo: '', actionTaken: '', status: '', callAt: '',
};

export const phoneMessageStatusLabel = (status: string) =>
  PHONE_MESSAGE_STATUSES.find((s) => s.value === status)?.label ?? status;

/** Mirrors the rules the database enforces, so staff see the problem before saving. */
export function validatePhoneMessage(form: PhoneMessageForm, now = Date.now()): string | null {
  if (!form.staffName.trim()) return 'Enter your name';
  if (!form.callerName.trim()) return "Enter the caller's name";
  if (!form.reason.trim()) return 'Enter the reason for the call';
  if (!form.status) return 'Choose a status';
  if (!form.callbackNumber.trim() && form.status !== 'resolved' && form.status !== 'transferred') return 'Enter a callback number';
  if (form.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) return 'Enter a valid email';
  if (form.callAt && Date.parse(detroitInputToIso(form.callAt)) > now + 5 * 60_000) return 'The call time cannot be in the future';
  return null;
}

export function validatePhoneMessageUpdate(
  current: PhoneMessageStatus,
  update: { staffName: string; status: PhoneMessageStatus | ''; routedTo: string; actionTaken: string },
): string | null {
  if (!update.staffName.trim()) return 'Enter your name';
  if (!update.status) return 'Choose a status';
  if (!update.routedTo.trim() && !update.actionTaken.trim() && update.status === current) return 'Add a note or change the status';
  return null;
}

const detroitParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Detroit', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
/** A moment as Michigan wall-clock time, yyyy-MM-ddTHH:mm. */
export function detroitInputValue(date: Date): string {
  const p = Object.fromEntries(detroitParts.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
/** Michigan wall-clock time (yyyy-MM-ddTHH:mm) as an ISO instant. */
export function detroitInputToIso(value: string): string {
  const naive = Date.parse(`${value}:00Z`);
  const offset = (ts: number) => Date.parse(`${detroitInputValue(new Date(ts))}:00Z`) - ts;
  return new Date(naive - offset(naive - offset(naive))).toISOString();
}
export const phoneMessageStamp = (value: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/Detroit', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));

/** Search text made safe for a filter expression. */
export const phoneMessageSearchTerm = (q: string) => q.replace(/[,()%*\\"]/g, ' ').trim().slice(0, 80);
