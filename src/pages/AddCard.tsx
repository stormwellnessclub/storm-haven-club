import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Landing spot for a private "add a card on file" link. It shows no wording of its own:
 * it hands the visitor to Stripe's card page, or to the existing confirmation page once the card is saved.
 */
export default function AddCard() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("t") ?? "";

  useEffect(() => {
    let active = true;
    (async () => {
      if (!/^[0-9a-f]{48}$/.test(token)) return navigate("/", { replace: true });
      const { data } = await supabase.functions.invoke("card-link", { body: { action: "open", token } });
      if (!active) return;
      if (data?.go === "stripe" && typeof data.url === "string") window.location.replace(data.url);
      else if (data?.go === "done") navigate("/card-added", { replace: true });
      else navigate("/", { replace: true });
    })();
    return () => { active = false; };
  }, [token, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary/30">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
