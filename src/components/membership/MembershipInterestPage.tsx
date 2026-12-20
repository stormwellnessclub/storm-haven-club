import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Layout } from "@/components/Layout";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { INTEREST_TIERS, membershipInterestSchema } from "@/lib/membershipInterest";
import gymArea2 from "@/assets/gym-area-2.jpg";

const empty = { first_name: "", last_name: "", email: "", phone: "", membership_tier: "", referred_by_member: "", note: "", trap: "" };

/** Shown at /apply while membership applications are closed. */
export function MembershipInterestPage() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const parsed = membershipInterestSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setSending(true);
    const { data, error } = await supabase.functions.invoke("membership-interest", {
      body: { ...parsed.data, referral_code: searchParams.get("ref")?.slice(0, 60) || null, trap: form.trap },
    });
    setSending(false);
    if (error || !data?.ok) {
      toast.error("We couldn't save your form. Please try again.");
      return;
    }
    setDone(true);
  };

  const fieldError = (key: string) =>
    errors[key] ? <p className="text-sm text-destructive mt-1">{errors[key]}</p> : null;

  return (
    <Layout>
      <SEOHead
        title="Membership Invitation"
        description="Membership at Storm Wellness Club is by invitation only. Submit a membership invitation form. A current member referral is highly recommended."
        path="/apply"
      />
      <section className="relative pt-20 min-h-[40vh] flex items-center">
        <div className="absolute inset-0">
          <img src={gymArea2} alt="Gym" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-charcoal/90 via-charcoal/70 to-charcoal/50" />
        </div>
        <div className="relative z-10 container mx-auto px-6 py-20">
          <div className="max-w-xl">
            <p className="text-gold-light text-sm uppercase tracking-widest mb-4">Membership</p>
            <h1 className="heading-display text-primary-foreground mb-6">Membership by invitation only.</h1>
            <p className="text-primary-foreground/90 mb-6">
              Submit a membership invitation form. A referral from a current Storm Wellness Club member is highly recommended.
            </p>
            <Link to="/memberships" className="inline-block max-w-full">
              <Button variant="gold" size="lg" className="max-w-full h-auto min-h-11 py-3 whitespace-normal text-left">
                View Membership Tiers & Amenities
                <ExternalLink className="ml-2 w-4 h-4 shrink-0" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12 bg-background">
        <div className="container mx-auto px-3 sm:px-6 max-w-2xl">
          {done ? (
            <div className="card-luxury p-8 sm:p-12 text-center" role="status">
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-accent/10 flex items-center justify-center">
                <Check className="w-8 h-8 text-accent" />
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl mb-3">Thank You</h2>
              <p className="text-muted-foreground">Your membership invitation form has been received.</p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="card-luxury p-4 sm:p-8 space-y-4">
              <h2 className="font-serif text-xl sm:text-2xl text-gold">Membership Invitation Form</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="mi-first">First Name *</Label>
                  <Input id="mi-first" value={form.first_name} onChange={set("first_name")} maxLength={80} autoComplete="given-name" className="mt-1" />
                  {fieldError("first_name")}
                </div>
                <div>
                  <Label htmlFor="mi-last">Last Name *</Label>
                  <Input id="mi-last" value={form.last_name} onChange={set("last_name")} maxLength={80} autoComplete="family-name" className="mt-1" />
                  {fieldError("last_name")}
                </div>
              </div>
              <div>
                <Label htmlFor="mi-email">Email *</Label>
                <Input id="mi-email" type="email" value={form.email} onChange={set("email")} maxLength={255} autoComplete="email" className="mt-1" />
                {fieldError("email")}
              </div>
              <div>
                <Label htmlFor="mi-phone">Phone *</Label>
                <Input id="mi-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" className="mt-1" />
                {fieldError("phone")}
              </div>
              <div>
                <Label htmlFor="mi-tier">Which Membership Plan You Are Interested In?</Label>
                <select
                  id="mi-tier"
                  value={form.membership_tier}
                  onChange={set("membership_tier")}
                  className="mt-1 w-full h-11 px-3 rounded-sm border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Please Choose</option>
                  {INTEREST_TIERS.map((tier) => (
                    <option key={tier} value={tier}>{tier}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="mi-referral">Current Member Referral (optional)</Label>
                <p className="text-sm text-muted-foreground mb-1">
                  A referral from a current Storm Wellness Club member is highly recommended. Please include their full name below.
                </p>
                <Input id="mi-referral" value={form.referred_by_member} onChange={set("referred_by_member")} maxLength={100} autoComplete="off" placeholder="Member's full name (optional)" />
              </div>
              <div>
                <Label htmlFor="mi-note">Note (optional)</Label>
                <Textarea id="mi-note" value={form.note} onChange={set("note")} maxLength={1000} rows={3} className="mt-1" />
              </div>
              {/* Left empty by people; filled by bots. */}
              <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.trap} onChange={set("trap")} className="hidden" name="company_website" />
              <Button type="submit" variant="gold" size="lg" className="w-full" disabled={sending}>
                {sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Submit
              </Button>
            </form>
          )}
        </div>
      </section>
    </Layout>
  );
}
