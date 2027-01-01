import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { savedAppFor } from "@/lib/savedApp";

/** Keeps the page's saved-icon settings right while moving around the site. index.html sets them on first load. */
export function SavedAppSettings() {
  const { pathname } = useLocation();
  useEffect(() => {
    const { manifest, title } = savedAppFor(pathname);
    // The build adds a second manifest tag; browsers use the first, and all are kept the same.
    document.querySelectorAll('link[rel="manifest"]').forEach((l) => l.setAttribute("href", manifest));
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content", title);
  }, [pathname]);
  return null;
}
