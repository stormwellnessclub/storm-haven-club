// Build-time only: renders one public page to HTML so search engines, AI search
// tools and link previews (Facebook, iMessage, X) see that page's own title,
// description, preview image and text without running the app's JavaScript.
// Loaded by vite-plugins/prerender.ts; never shipped to the browser.
import "./serverGlobals";
import { renderToPipeableStream } from "react-dom/server";
import { Writable } from "node:stream";
import { StaticRouter } from "react-router-dom/server";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppRoutes } from "@/App";

export interface RenderResult {
  html: string;
  head: string;
  /** "<html ...>" attributes Helmet collected, unused for now. */
  htmlAttributes: string;
}

export function render(url: string): Promise<RenderResult> {
  const helmetContext: { helmet?: any } = {};
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, enabled: false } },
  });

  const tree = (
    <HelmetProvider context={helmetContext}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <StaticRouter location={url}>
              <Suspense fallback={null}>
                <AppRoutes />
              </Suspense>
            </StaticRouter>
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );

  return new Promise((resolve, reject) => {
    let html = "";
    const sink = new Writable({
      write(chunk, _enc, cb) {
        html += chunk.toString();
        cb();
      },
    });
    const timer = setTimeout(() => {
      stream.abort();
      reject(new Error(`timed out rendering ${url}`));
    }, 20000);
    const stream = renderToPipeableStream(tree, {
      onAllReady() {
        stream.pipe(sink);
      },
      onShellError(err) {
        clearTimeout(timer);
        reject(err);
      },
      onError(err) {
        // A component threw while rendering; fail this page (it stays a
        // normal app page) instead of writing half a page.
        clearTimeout(timer);
        reject(err);
      },
    });
    sink.on("finish", () => {
      clearTimeout(timer);
      const h = helmetContext.helmet;
      const head = h
        ? [h.title, h.meta, h.link, h.script].map((x: any) => x?.toString() ?? "").join("\n")
        : "";
      resolve({ html, head, htmlAttributes: h?.htmlAttributes?.toString() ?? "" });
    });
  });
}
