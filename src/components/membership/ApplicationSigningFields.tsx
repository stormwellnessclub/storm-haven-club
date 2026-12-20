import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { SignaturePad } from '@/components/spa/SignaturePad';
import type { ApplicationSigning, InitialKey } from '@/lib/applicationSigning';
export function ApplicationInitials({ name, label, value, onChange }: { name: InitialKey; label: string; value: string; onChange: (value: string) => void }) {
  return <div className="mt-3 space-y-2"><Label htmlFor={`initial-${name}`}>{label} initials *</Label><Input id={`initial-${name}`} value={value} onInput={e => onChange(e.currentTarget.value.replace(/[^a-z]/gi, '').slice(0, 10))} maxLength={10} autoComplete="off" required className="max-w-32" /></div>;
}
export function ApplicationSignature({ value, onChange }: { value: ApplicationSigning; onChange: (value: ApplicationSigning) => void }) {
  return <div className="space-y-4 border-t pt-6"><h3 className="font-serif text-xl">Application Signature</h3><p className="text-sm text-muted-foreground">By signing electronically, I confirm my initials and acknowledgments above and agree to the Membership Agreement and Liability Waiver.</p><div className="flex flex-wrap gap-2"><Button type="button" variant={value.mode === 'typed' ? 'default' : 'outline'} onClick={() => onChange({ ...value, mode: 'typed', signature: '' })}>Type signature</Button><Button type="button" variant={value.mode === 'drawn' ? 'default' : 'outline'} onClick={() => onChange({ ...value, mode: 'drawn', signature: '' })}>Draw signature</Button></div>{value.mode === 'typed' ? <div className="space-y-2"><Label htmlFor="application-signature">Type your full name as your signature *</Label><Input id="application-signature" value={value.signature} onInput={e => onChange({ ...value, signature: e.currentTarget.value })} maxLength={200} required autoComplete="name" /></div> : <SignaturePad value={value.signature || null} onChange={signature => onChange({ ...value, signature: signature || '' })} label="Draw your signature *" />}</div>;
}
