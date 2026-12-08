import { lazy, type ComponentType } from "react";

// Pages load on demand so visitors (and Google) don't download the whole app,
// admin and front desk included, to see one public page.
//
// After a new deploy, a tab opened on the old version may ask for a page file
// that no longer exists. Reload once to pick up the new version instead of
// showing a broken page; the flag stops a reload loop if the file is truly gone.
const RELOAD_FLAG = "lazy-page-reloaded";

export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load();
      sessionStorage.removeItem(RELOAD_FLAG);
      return mod;
    } catch (err) {
      if (typeof window !== "undefined" && !sessionStorage.getItem(RELOAD_FLAG)) {
        sessionStorage.setItem(RELOAD_FLAG, "1");
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}

/** Shown for the moment a page's code is loading: the page background, no spinner flash. */
export function PageLoadingFallback() {
  return <div className="min-h-screen bg-background" aria-busy="true" />;
}
