import { useState } from "react";
import { Loader2, Mail, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import stormLogo from "@/assets/storm-logo-gold.png";

interface UnlinkedMemberData {
  id: string;
  email: string;
  status: string;
  first_name: string;
  last_name: string;
}

interface UnlinkedMemberFixProps {
  memberData: UnlinkedMemberData;
  onSuccess: () => void;
}

const CALL_US = "Please call us and we'll connect your membership for you.";

// A membership is attached to an account only after the person enters a code
// emailed to the address on the membership.
export function UnlinkedMemberFix({ memberData, onSuccess }: UnlinkedMemberFixProps) {
  const [sending, setSending] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [linked, setLinked] = useState(false);

  const sendCode = async () => {
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("member-link-verify", { body: {} });
      const status = (data as { status?: string } | null)?.status;
      if (error || !status) {
        toast.error(`We couldn't send the code. ${CALL_US}`);
      } else if (status === "sent") {
        setCodeSent(true);
        setCode("");
        toast.success("We emailed you a 6-digit code.");
      } else if (status === "wait") {
        setCodeSent(true);
        toast.message("A code was just sent. Please wait a minute before asking for another.");
      } else if (status === "limit") {
        toast.error(`Too many codes were requested today. ${CALL_US}`);
      } else {
        toast.error(`We couldn't find a membership to connect. ${CALL_US}`);
      }
    } finally {
      setSending(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      toast.error("Enter the 6-digit code from the email.");
      return;
    }
    setChecking(true);
    try {
      const { data, error } = await (supabase as any).rpc("confirm_member_link", { _code: code });
      if (error) {
        toast.error(`Something went wrong. ${CALL_US}`);
      } else if (data === "linked") {
        setLinked(true);
        // Close any other open sessions on this account.
        await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
        setTimeout(() => onSuccess(), 1500);
      } else if (data === "wrong") {
        toast.error("That code isn't right. Please check the email and try again.");
      } else if (data === "expired") {
        toast.error("That code has expired. Please send a new one.");
        setCodeSent(false);
      } else if (data === "locked") {
        toast.error("Too many wrong tries. Please send a new code.");
        setCodeSent(false);
      } else {
        toast.error(`We couldn't connect your membership. ${CALL_US}`);
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto">
            <img src={stormLogo} alt="Storm Wellness Club" className="h-16 mx-auto" />
          </div>
          {linked ? (
            <div className="flex flex-col items-center gap-4">
              <CheckCircle className="w-12 h-12 text-primary" />
              <CardTitle className="text-xl font-serif">Membership connected</CardTitle>
              <CardDescription>Taking you to your portal...</CardDescription>
            </div>
          ) : (
            <div>
              <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                <Mail className="w-6 h-6 text-primary" />
              </div>
              <CardTitle className="text-xl font-serif">Confirm it's you</CardTitle>
              <CardDescription className="mt-2">
                We found a membership for {memberData.email}. To connect it to this account, we'll email a
                6-digit code to that address.
              </CardDescription>
            </div>
          )}
        </CardHeader>

        {!linked && (
          <CardContent className="space-y-6">
            {codeSent ? (
              <form onSubmit={confirm} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="member-link-code">6-digit code</Label>
                  <Input
                    id="member-link-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="text-center text-2xl tracking-[0.4em]"
                  />
                </div>
                <Button type="submit" className="w-full" size="lg" disabled={checking}>
                  {checking && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Connect my membership
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={sendCode} disabled={sending}>
                  {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send a new code
                </Button>
              </form>
            ) : (
              <Button className="w-full" size="lg" onClick={sendCode} disabled={sending}>
                {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Email me a code
              </Button>
            )}
            <p className="text-xs text-center text-muted-foreground">
              The code works for 15 minutes. If it doesn't arrive, check your spam folder or call us.
            </p>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
