import { CONTRACTUAL_COMMITMENT } from "@/lib/contractualCommitment";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
export function ContractualCommitmentAcknowledgment({ checked, onChange, id }: { checked: boolean; onChange: (value: boolean) => void; id: string }) {
  const [heading, ...paragraphs] = CONTRACTUAL_COMMITMENT.split("\n\n");
  return <section aria-labelledby={`${id}-heading`} className="space-y-4 border border-border p-4 sm:p-6">
    <h3 id={`${id}-heading`} className="font-semibold">{heading}</h3>
    {paragraphs.map(p => <p key={p} className="text-sm leading-relaxed">{p}</p>)}
    <div className="flex items-start gap-3"><Checkbox id={id} checked={checked} onCheckedChange={v => onChange(v === true)} required />
      <Label htmlFor={id} className="leading-relaxed">{heading} *</Label></div>
  </section>;
}
