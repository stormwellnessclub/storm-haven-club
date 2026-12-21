import { useQuery } from "@tanstack/react-query";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  agreementStatusLabel,
  type MembershipAgreementState,
} from "@/lib/membershipAgreement";
import { clubTodayDateStr } from "@/lib/clubTime";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
export function MembershipAgreementAlerts() {
  const [params, setParams] = useSearchParams();
  const filter = params.get("agreementFilter") || "attention";
  const offset = Math.max(0, Number(params.get("agreementOffset")) || 0);
  const q = useQuery({
    queryKey: [
      "membership-agreement-alerts",
      filter,
      offset,
      clubTodayDateStr(),
    ],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "membership_agreement_alerts",
        { p_filter: filter, p_offset: offset, p_limit: 10 },
      );
      if (error) throw error;
      return data as unknown as {
        total: number;
        rows: {
          id: string;
          first_name: string;
          last_name: string;
          s: MembershipAgreementState;
        }[];
      };
    },
  });
  const update = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(key, value);
      if (key === "agreementFilter") next.delete("agreementOffset");
      return next;
    });
  return (
    <Card
      className={
        q.data?.total && filter === "attention" ? "border-destructive" : ""
      }
    >
      <CardHeader>
        <CardTitle>Membership agreement signatures</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            ["attention", "Needs attention"],
            ["upcoming", "Upcoming renewals"],
            ["all", "All unsigned"],
          ].map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={key === filter ? "default" : "outline"}
              onClick={() => update("agreementFilter", key)}
            >
              {label}
            </Button>
          ))}
        </div>
        {q.isLoading ? (
          <p>Loading agreement alerts…</p>
        ) : q.error ? (
          <p role="alert">Agreement alerts could not be loaded.</p>
        ) : (
          <>
            <p className="text-sm">
              {q.data?.total || 0} member(s) · Missing renewal signatures do not
              automatically change access or charges.
            </p>
            {q.data?.rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap justify-between gap-3 border-t pt-3"
              >
                <div>
                  <p className="font-semibold">
                    {row.first_name} {row.last_name}
                  </p>
                  <p className="text-sm">{agreementStatusLabel(row.s)}</p>
                  {row.s.due_on && (
                    <p className="text-sm text-muted-foreground">
                      Annual membership term renewal: {row.s.due_on}
                    </p>
                  )}
                </div>
                <Button variant="outline" asChild>
                  <Link to={`/admin/members/${row.id}`}>Review member</Link>
                </Button>
              </div>
            ))}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={offset === 0}
                onClick={() =>
                  update("agreementOffset", String(Math.max(0, offset - 10)))
                }
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={offset + 10 >= (q.data?.total || 0)}
                onClick={() => update("agreementOffset", String(offset + 10))}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
