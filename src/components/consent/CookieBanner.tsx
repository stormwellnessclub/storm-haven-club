import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { needsAnswer, onConsentChange, readChoice, saveChoices, type Purpose } from "@/lib/consent";

const PURPOSES: Purpose[] = ["analytics", "advertising"];
export const OPEN_COOKIE_SETTINGS = "open-cookie-settings";

/** Opens Cookie settings from any link on the site. */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS));
}

export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      Cookie settings
    </button>
  );
}

const gpcOn = () =>
  typeof navigator !== "undefined" &&
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [draft, setDraft] = useState<Record<Purpose, boolean>>({ analytics: false, advertising: false });
  const panelRef = useRef<HTMLDivElement>(null);
  const panelHeight = useRef(0);
  const location = useLocation();
  const onPolicy = location.pathname === "/privacy";
  const modal = open && !onPolicy;

  const loadDraft = useCallback(() => {
    setDraft({
      analytics: readChoice("analytics") === "granted",
      advertising: readChoice("advertising") === "granted",
    });
  }, []);

  useEffect(() => {
    let alive = true;
    void needsAnswer(PURPOSES).then((needed) => {
      if (alive && needed) setOpen(true);
    });
    const openSettings = () => {
      loadDraft();
      setSettings(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS, openSettings);
    const off = onConsentChange(loadDraft);
    return () => {
      alive = false;
      window.removeEventListener(OPEN_COOKIE_SETTINGS, openSettings);
      off();
    };
  }, [loadDraft]);

  // Block the page while asking, except on the privacy policy so it can be read.
  useEffect(() => {
    const root = document.getElementById("root");
    if (!open) return;
    if (modal) {
      root?.setAttribute("inert", "");
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      panelRef.current?.querySelector<HTMLElement>("button, a, [role=switch]")?.focus();
      return () => {
        root?.removeAttribute("inert");
        document.body.style.overflow = prev;
      };
    }
    const h = panelRef.current?.offsetHeight ?? 0;
    panelHeight.current = h;
    const prevPad = document.body.style.paddingBottom;
    document.body.style.paddingBottom = `${h}px`;
    return () => {
      document.body.style.paddingBottom = prevPad;
    };
  }, [open, modal, settings]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.preventDefault();
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]"));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modal]);

  if (!open) return null;

  const all = (choice: "granted" | "denied") => {
    saveChoices({ analytics: choice, advertising: choice });
    setOpen(false);
    setSettings(false);
  };
  const save = () => {
    saveChoices({
      analytics: draft.analytics ? "granted" : "denied",
      advertising: draft.advertising ? "granted" : "denied",
    });
    setOpen(false);
    setSettings(false);
  };
  const gpc = gpcOn();

  const panel = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={modal ? true : undefined}
      aria-labelledby="cookie-title"
      className={
        modal
          ? "w-full max-w-lg rounded-sm border border-border bg-background p-6 shadow-xl"
          : "fixed inset-x-0 bottom-0 z-[100] border-t border-border bg-background p-5 shadow-xl"
      }
    >
      <div className={modal ? "" : "mx-auto max-w-3xl"}>
        <h2 id="cookie-title" className="font-serif text-2xl text-foreground">
          {settings ? "Cookie settings" : "Your privacy choices"}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          We count visits without identifying you. If you accept, we also measure clicks and other actions, and use
          advertising cookies to see which ads bring people to us. This helps us improve the site and measure our
          advertising. Read our{" "}
          <Link to="/privacy" className="underline underline-offset-2 text-foreground">
            Privacy Policy
          </Link>
          .
        </p>

        {settings && (
          <div className="mt-5 space-y-4">
            {gpc && (
              <p className="text-sm text-foreground">
                Your browser's privacy signal is on, so analytics and advertising stay off.
              </p>
            )}
            <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
              <div>
                <p className="text-sm font-medium text-foreground">Necessary</p>
                <p className="text-xs text-muted-foreground">Keeps the site working, like signing in. Always on.</p>
              </div>
              <span className="text-xs text-muted-foreground">Always on</span>
            </div>
            {(
              [
                ["analytics", "Analytics, provided by Lovable and Google", "Measures clicks and how the site is used. Without it, we count visits without identifying you."],
                ["advertising", "Advertising, provided by Google and Meta", "Tells us which ads led to a booking or purchase."],
              ] as const
            ).map(([purpose, label, help]) => (
              <div key={purpose} className="flex items-start justify-between gap-4 border-t border-border pt-4">
                <div>
                  <label htmlFor={`consent-${purpose}`} className="text-sm font-medium text-foreground">
                    {label}
                  </label>
                  <p className="text-xs text-muted-foreground">{help}</p>
                </div>
                <Switch
                  id={`consent-${purpose}`}
                  checked={!gpc && draft[purpose]}
                  disabled={gpc}
                  onCheckedChange={(v) => setDraft((d) => ({ ...d, [purpose]: v }))}
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="outline" className="flex-1 min-w-[8rem]" onClick={() => all("denied")}>
            Reject all
          </Button>
          <Button variant="outline" className="flex-1 min-w-[8rem]" onClick={() => all("granted")}>
            Accept all
          </Button>
          {settings ? (
            <Button variant="default" className="w-full" onClick={save}>
              Save choices
            </Button>
          ) : (
            <button
              type="button"
              className="w-full text-xs text-muted-foreground underline underline-offset-2"
              onClick={() => {
                loadDraft();
                setSettings(true);
              }}
            >
              Cookie settings
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // Rendered outside #root so making the page inert never disables the banner.
  if (!modal) return createPortal(panel, document.body);
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">{panel}</div>,
    document.body,
  );
}
