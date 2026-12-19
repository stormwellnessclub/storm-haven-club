import { useEffect } from "react";
import { useParams } from "react-router-dom";

/** Short link from a campaign text: records the tap, then sends the person on to the club page. */
export default function TextLink() {
  const { code = "" } = useParams();
  useEffect(() => {
    let done = false;
    const go = (url: string) => { if (!done) { done = true; window.location.replace(url); } };
    const timer = setTimeout(() => go("/"), 4000);
    fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/campaign-track?t=s&k=${encodeURIComponent(code)}`)
      .then((r) => r.json())
      .then((d) => go(typeof d?.url === "string" && d.url.startsWith("https://") ? d.url : "/"))
      .catch(() => go("/"));
    return () => clearTimeout(timer);
  }, [code]);
  return <div className="min-h-screen bg-background" aria-busy="true" />;
}
