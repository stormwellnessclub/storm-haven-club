import { ContractualCommitmentAcknowledgment } from "@/components/membership/ContractualCommitmentAcknowledgment";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  useMembershipAgreement,
  useSignMembershipAgreement,
} from "@/hooks/useMembershipAgreement";
import {
  agreementStatusLabel,
  type AgreementAcceptance,
  type MembershipAgreementState,
} from "@/lib/membershipAgreement";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { SignaturePad } from "@/components/spa/SignaturePad";
import { formatInTimeZone } from "date-fns-tz";
import { resolvePdfUrl } from "@/lib/pdfAssets";
function AgreementRecord({ a }: { a: AgreementAcceptance }) {
  return (
          <div
            className="space-y-2 rounded border p-3 text-sm break-words"
          >
            <p>
              Signed:{" "}
              {a.signed_at
                ? formatInTimeZone(
                    a.signed_at,
                    "America/Detroit",
                    "MMM d, yyyy h:mm a zzz",
                  )
                : "Date not recorded"}
            </p>
            {a.document_url && (
              <a
                className="underline"
                href={resolvePdfUrl(a.document_url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Accepted agreement document
              </a>
            )}
            {a.document_sha256 && (
              <p className="text-xs break-all">
                Document SHA-256: {a.document_sha256}
              </p>
            )}
            {a.signature ? (
              a.signature_mode === "drawn" ? (
                <img
                  src={a.signature}
                  className="max-w-full max-h-32 border bg-background"
                  alt="Saved membership agreement signature"
                />
              ) : (
                <p className="font-serif text-xl">{a.signature}</p>
              )
            ) : (
              <p className="text-muted-foreground">
                An actual signature was not captured in this historical record.
              </p>
            )}
            {a.initials && (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {Object.entries(a.initials).map(([key, value]) => (
                  <span key={key} className="capitalize">
                    {key.replace(/_/g, " ")}: {value}
                  </span>
                ))}
              </div>
            )}
            {a.acknowledgment_text && <p className="whitespace-pre-line">{a.acknowledgment_text}</p>}
          </div>
  );
}
// The member's signed Membership Agreement only. Earlier agreements are never brought up here.
export function SignedAgreementRecord({
  state,
}: {
  state: MembershipAgreementState;
}) {
  const current = state.history.filter((a) => a.version_id === state.current.id);
  if (!state.signed || current.length === 0) return null;
  return (
    <div className="space-y-3" data-testid="signed-agreement-record">
      {current.map((a) => (
        <AgreementRecord key={a.id} a={a} />
      ))}
    </div>
  );
}
// Staff only: earlier signed agreements stay saved as the club's record, closed by default.
function RecordsOnFile({ state }: { state: MembershipAgreementState }) {
  const earlier = state.history.filter((a) => a.version_id !== state.current.id);
  if (earlier.length === 0) return null;
  return (
    <details data-testid="agreement-records-on-file" className="rounded border p-3">
      <summary className="cursor-pointer text-sm font-medium">Records on file</summary>
      <div className="mt-3 space-y-3">
        {earlier.map((a) => (
          <AgreementRecord key={a.id} a={a} />
        ))}
      </div>
    </details>
  );
}
export function MembershipAgreementHistory({ memberId }: { memberId: string }) {
  const q = useMembershipAgreement(memberId);
  if (q.isLoading) return <p>Loading Membership Agreement…</p>;
  if (q.error)
    return (
      <p role="alert">
        Membership Agreement could not be loaded. Please try again.
      </p>
    );
  if (!q.data) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Membership Agreement</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="font-medium">{agreementStatusLabel(q.data)}</p>
        {q.data.due_on && (
          <p>Annual membership term renewal: {q.data.due_on}</p>
        )}
        {q.data.overdue && (
          <p className="text-destructive">
            Signature missing at renewal — owner action required.
          </p>
        )}
        <SignedAgreementRecord state={q.data} />
        <RecordsOnFile state={q.data} />
      </CardContent>
    </Card>
  );
}
export function MembershipAgreementNotice() {
  const q = useMembershipAgreement();
  if (!q.data?.member_id || !q.data.notice || q.data.signed) return null;
  return (
    <Card>
      <CardContent className="pt-5 space-y-3">
        <p className="font-semibold">{agreementStatusLabel(q.data)}</p>
        {q.data.due_on && (
          <p className="text-sm">
            Please sign the Membership Agreement for your annual membership renewal on{" "}
            {q.data.due_on}.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/member/waivers#membership-agreement">Review and sign Membership Agreement</Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={resolvePdfUrl(q.data.current.document_url)} target="_blank" rel="noopener noreferrer">
              Open Membership Agreement
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
export function MembershipAgreementPanel() {
  const q = useMembershipAgreement();
  const save = useSignMembershipAgreement();
  const [mode, setMode] = useState<"typed" | "drawn">("typed");
  const [signature, setSignature] = useState("");
  const [initials, setInitials] = useState({
    membership_agreement: "",
    commitment: "",
  });
  const [independentAcknowledged, setIndependentAcknowledged] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  if (q.isLoading) return <p>Loading membership agreement…</p>;
  if (q.error)
    return (
      <p role="alert">
        Membership agreement could not be loaded. Please try again.
      </p>
    );
  const state = q.data;
  if (!state?.member_id) return null;
  const valid =
    Object.values(initials).every((v) => /^[A-Za-z]{1,10}$/.test(v)) &&
    acknowledged && independentAcknowledged &&
    (mode === "typed" ? signature.trim().length >= 2 : signature.length >= 100);
  return (
    <Card id="membership-agreement" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>Membership Agreement</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="font-semibold">{agreementStatusLabel(state)}</p>
        {state.due_on && (
          <p className="text-sm">
            Annual membership term renewal: {state.due_on}
          </p>
        )}
        <p className="text-sm">Membership Agreement</p>
        {state.signed && (
          <Button variant="outline" asChild>
            <a href={resolvePdfUrl(state.current.document_url)} target="_blank" rel="noopener noreferrer">
              Open Membership Agreement
            </a>
          </Button>
        )}
        {!state.signed && (
          <div className="space-y-4">
            <Button variant="outline" asChild>
              <a
                href={resolvePdfUrl(state.current.document_url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Membership Agreement
              </a>
            </Button>
            <div className="space-y-2">
              <Label htmlFor="member-agreement-initials">
                Membership Agreement initials *
              </Label>
              <Input
                id="member-agreement-initials"
                maxLength={10}
                className="max-w-32"
                value={initials.membership_agreement}
                onChange={(e) =>
                  setInitials({
                    ...initials,
                    membership_agreement: e.target.value.replace(
                      /[^a-z]/gi,
                      "",
                    ),
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="member-commitment-initials">
                Annual commitment initials *
              </Label>
              <p className="text-sm text-muted-foreground">
                Agreement sections 4.1–4.5: twelve (12) month commitment,
                installment structure, and restrictions on voluntary early
                termination.
              </p>
              <Input
                id="member-commitment-initials"
                maxLength={10}
                className="max-w-32"
                value={initials.commitment}
                onChange={(e) =>
                  setInitials({
                    ...initials,
                    commitment: e.target.value.replace(/[^a-z]/gi, ""),
                  })
                }
              />
            </div>
            <div className="flex gap-3 items-start">
              <Checkbox
                id="member-agreement-accept"
                checked={acknowledged}
                onCheckedChange={(v) => setAcknowledged(v === true)}
              />
              <Label
                htmlFor="member-agreement-accept"
                className="leading-relaxed"
              >
                I have reviewed the Membership Agreement and affirmatively
                accept it electronically.
              </Label>
            </div>
            <ContractualCommitmentAcknowledgment id="member-independent-commitment" checked={independentAcknowledged} onChange={setIndependentAcknowledged} />
            <div className="flex flex-wrap gap-2">
              <Button
                variant={mode === "typed" ? "default" : "outline"}
                onClick={() => {
                  setMode("typed");
                  setSignature("");
                }}
              >
                Type signature
              </Button>
              <Button
                variant={mode === "drawn" ? "default" : "outline"}
                onClick={() => {
                  setMode("drawn");
                  setSignature("");
                }}
              >
                Draw signature
              </Button>
            </div>
            {mode === "typed" ? (
              <div className="space-y-2">
                <Label htmlFor="member-agreement-signature">
                  Type your full name as your signature *
                </Label>
                <Input
                  id="member-agreement-signature"
                  maxLength={200}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                />
              </div>
            ) : (
              <SignaturePad
                value={signature || null}
                onChange={(v) => setSignature(v || "")}
                label="Draw your signature *"
              />
            )}
            <Button
              disabled={!valid || save.isPending}
              onClick={() =>
                save.mutate({
                  memberId: state.member_id!,
                  versionId: state.current.id,
                  mode,
                  signature,
                  initials: { ...initials, independent_acknowledged: independentAcknowledged ? "true" : "false" },
                  acknowledged,
                })
              }
            >
              {save.isPending
                ? "Saving signature…"
                : "Sign Membership Agreement"}
            </Button>
          </div>
        )}
        <SignedAgreementRecord state={state} />
      </CardContent>
    </Card>
  );
}
