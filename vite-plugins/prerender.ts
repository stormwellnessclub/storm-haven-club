// After `vite build`, write every public page as its own HTML file and write
// the sitemap from the same list.
//
// Why: the site is a single-page app, so every URL used to return the same
// homepage HTML (same title, description and preview image, no page text).
// Google had to run an 8 MB script to see anything, and Bing, AI search tools
// and link previews never saw the real page at all.
//
// How: each public route in src/App.tsx is rendered once with React on the
// build machine (src/prerender/entry.tsx). Its <head> tags (from SEOHead /
// Helmet) and its HTML go into dist/<path>.html, which the host serves for
// /<path>. The app's JavaScript then starts as usual and replaces that HTML.
// Pages that need a signed-in user, need live data, or fail to render are left
// as normal app pages. Nothing here can fail the build.
import fs from "node:fs";
import path from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { createServer } from "vite";
import react from "@vitejs/plugin-react-swc";

const BASE_URL = "https://stormwellnessclub.com";

// Routes that are redirects, previews, one-off or private flows: never written
// as pages and never listed in the sitemap.
const SKIP_EXACT = new Set([
  "/sitemap.xml",
  "/robots.txt",
  "/mockup/milestones",
  "/black-friday",
  "/join",
  "/gift-cards",
  "/class-passes",
  "/sms-terms",
  "/.lovable/oauth/consent",
  "/card-added",
  "/add-card",
  "/guest-feedback",
  "/my-bookings",
  "/auth",
  "/reset-password",
  "/update-password",
  "/executive-assistant",
  "/assistant-invite",
  "/design-system",
  "/site-audit",
  "/gut-reset/success",
  "/mothers-day/success",
  "/mothers-day/redeem",
  "/mothers-day-pack-redeem",
  "/seasonal-edit/gifts",
  "/gifts/open",
  "/seasonal-edit/choose",
]);
const SKIP_PREFIX = ["/spa/preview", "/admin", "/member", "/portal", "/kiosk", "/frontdesk", "/instructor", "/therapist", "/team"];
const NON_PAGE_ELEMENTS = /^(Protected|Navigate|HashRedirect|SitemapRedirect|RobotsRedirect|SeasonalEditRedirect|SpaPreview\b)/;

function publicRoutesFromApp(appSource: string): string[] {
  const out: string[] = [];
  const re = /<Route\s+path="([^"]+)"\s+element=\{<([A-Za-z]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(appSource))) {
    const [, p, el] = m;
    if (p.includes(":") || p.includes("*")) continue;
    if (NON_PAGE_ELEMENTS.test(el)) continue;
    if (SKIP_EXACT.has(p) || SKIP_PREFIX.some((x) => p === x || p.startsWith(x + "/"))) continue;
    out.push(p);
  }
  return [...new Set(out)];
}

function robotsDisallows(robots: string): string[] {
  return robots
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^disallow:/i.test(l))
    .map((l) => l.slice(9).trim())
    .filter(Boolean);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Point /src/... asset URLs from the build machine's dev renderer at the built files. */
function rewriteAssetUrls(html: string, root: string, manifest: Record<string, { file: string }>) {
  return html.replace(/\/src\/[^"'\s)?#]+/g, (url) => {
    const key = url.slice(1);
    const hit = manifest[key];
    if (hit) return `/${hit.file}`;
    // Small assets are inlined into the JS bundle, so they have no file.
    const abs = path.join(root, key);
    if (fs.existsSync(abs)) {
      const ext = path.extname(abs).slice(1).toLowerCase();
      const mime =
        ext === "svg" ? "image/svg+xml" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
      return `data:${mime};base64,${fs.readFileSync(abs).toString("base64")}`;
    }
    return url;
  });
}

const HEAD_TAGS_FROM_PAGE = [
  /<title>[\s\S]*?<\/title>\s*/i,
  /<meta\s+name="description"[^>]*>\s*/gi,
  /<meta\s+property="og:[^"]+"[^>]*>\s*/gi,
  /<meta\s+name="twitter:[^"]+"[^>]*>\s*/gi,
  /<link\s+rel="canonical"[^>]*>\s*/gi,
  /<meta\s+name="robots"[^>]*>\s*/gi,
];

function compose(shell: string, head: string, body: string, isHome: boolean) {
  let out = shell;
  for (const re of HEAD_TAGS_FROM_PAGE) out = out.replace(re, "");
  out = out.replace("</head>", `${head}\n  </head>`);
  // index.html is also what the host sends for every URL that has no file of
  // its own (signed-in areas, unknown links). There, drop the homepage HTML
  // before it is drawn so those screens never flash the homepage.
  const guard = isHome
    ? `<script>if(location.pathname!=="/"){document.getElementById("root").innerHTML=""}</script>`
    : "";
  out = out.replace('<div id="root"></div>', `<div id="root">${body}</div>${guard}`);
  return out;
}

function canonicalOf(head: string): string | null {
  const m = head.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i) ?? head.match(/<link[^>]*href="([^"]+)"[^>]*rel="canonical"/i);
  return m ? m[1] : null;
}

async function fetchClassTypeUrls(env: Record<string, string>): Promise<string[]> {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  try {
    // Only classes that are actually on the schedule, so retired or internal
    // class types don't become thin pages in Google.
    const today = new Date().toISOString().slice(0, 10);
    const res = await fetch(
      `${url}/rest/v1/class_sessions?select=class_type_id&session_date=gte.${today}&limit=5000`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as { class_type_id: string | null }[];
    const ids = [...new Set(rows.map((r) => r.class_type_id).filter(Boolean))].sort();
    return ids.map((id) => `/classes/${id}`);
  } catch {
    return [];
  }
}

export function prerenderPages(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "storm-prerender-pages",
    apply: "build",
    configResolved(c) {
      config = c;
    },
    async closeBundle() {
      if (config.build.ssr) return;
      const root = config.root;
      const outDir = path.resolve(root, config.build.outDir);
      const log = (msg: string) => config.logger.info(`[prerender] ${msg}`);
      const warn = (msg: string) => config.logger.warn(`[prerender] ${msg}`);

      try {
        const shellPath = path.join(outDir, "index.html");
        const shell = fs.readFileSync(shellPath, "utf8");
        const manifestPath = path.join(outDir, ".vite", "manifest.json");
        const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
        const robots = fs.readFileSync(path.join(root, "public", "robots.txt"), "utf8");
        const disallowed = robotsDisallows(robots);
        // robots.txt prefix rules: "/admin" blocks /admin and /admin/...;
        // "/schedule/" blocks only pages under it, not /schedule itself.
        const blocked = (p: string) =>
          disallowed.some((d) => (d.endsWith("/") ? p.startsWith(d) : p === d || p.startsWith(d + "/")));

        const appSource = fs.readFileSync(path.join(root, "src", "App.tsx"), "utf8");
        const routes = publicRoutesFromApp(appSource).filter((p) => !blocked(p));

        // Render with a dev-mode Vite server on the build machine (TS, JSX and
        // the @/ alias handled exactly as in the app). Its JSX needs React's
        // development build, so switch NODE_ENV only while it runs.
        const prevNodeEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "development";
        const server = await createServer({
          configFile: false,
          root,
          mode: "development",
          define: Object.fromEntries(
            Object.entries(config.env).map(([k, v]) => [`import.meta.env.${k}`, JSON.stringify(v)]),
          ),
          logLevel: "error",
          appType: "custom",
          server: { middlewareMode: true, hmr: false, watch: null },
          resolve: { alias: config.resolve.alias },
          envPrefix: config.envPrefix,
          plugins: [react()],
          optimizeDeps: { noDiscovery: true, include: [] },
          ssr: { noExternal: [] },
        });

        const written: { path: string; indexable: boolean }[] = [];
        try {
          const spa = await server.ssrLoadModule("/src/lib/spa-content.ts");
          for (const cat of Object.values(spa.SPA_CATEGORIES) as any[]) {
            for (const s of cat.services ?? []) routes.push(`/spa/${cat.slug}/${s.slug}`);
          }
          const { render } = await server.ssrLoadModule("/src/prerender/entry.tsx");

          for (const route of routes) {
            try {
              const { html, head } = await render(route);
              const text = html.replace(/<[^>]+>/g, "").trim();
              if (text.length < 200 || !head.includes("<title")) {
                warn(`${route}: rendered almost nothing, left as an app page`);
                continue;
              }
              const page = compose(shell, rewriteAssetUrls(head, root, manifest), rewriteAssetUrls(html, root, manifest), route === "/");
              const file = route === "/" ? shellPath : path.join(outDir, `${route.slice(1)}.html`);
              fs.mkdirSync(path.dirname(file), { recursive: true });
              fs.writeFileSync(file, page);
              // The live host only serves "/x.html" for an address ending in
              // .html; "/x" gets index.html. Also write "x/index.html" (hosts
              // that serve a folder's index) and list "/x -> /x.html" in
              // _redirects below (hosts that read a _redirects file).
              if (route !== "/") {
                const dirIndex = path.join(outDir, route.slice(1), "index.html");
                fs.mkdirSync(path.dirname(dirIndex), { recursive: true });
                fs.writeFileSync(dirIndex, page);
              }
              const canonical = canonicalOf(head);
              const indexable = !/name="robots"[^>]*noindex/i.test(head) && canonical === `${BASE_URL}${route}`;
              written.push({ path: route, indexable });
            } catch (err) {
              warn(`${route}: ${(err as Error)?.message?.split("\n")[0] ?? err}; left as an app page`);
            }
          }
        } finally {
          await server.close();
          process.env.NODE_ENV = prevNodeEnv;
        }

        // Rewrites (status 200: same address, page file's content).
        const rewrites = written
          .filter((w) => w.path !== "/")
          .map((w) => `${w.path} ${w.path}.html 200`)
          .join("\n");
        const redirectsFile = path.join(outDir, "_redirects");
        const existing = fs.existsSync(redirectsFile) ? fs.readFileSync(redirectsFile, "utf8").trimEnd() + "\n" : "";
        fs.writeFileSync(redirectsFile, `${existing}${rewrites}\n`);

        // The manifest was only needed to map asset paths; don't publish it.
        fs.rmSync(path.join(outDir, ".vite"), { recursive: true, force: true });

        // Sitemap: every written page that is indexable and is its own
        // canonical URL, plus the live class pages.
        const env = { ...process.env, ...(config.env as Record<string, string>) } as Record<string, string>;
        const urls = written.filter((w) => w.indexable).map((w) => w.path);
        urls.push(...(await fetchClassTypeUrls(env)));
        const xml =
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          [...new Set(urls)].map((u) => `  <url><loc>${esc(BASE_URL + u)}</loc></url>`).join("\n") +
          `\n</urlset>\n`;
        fs.writeFileSync(path.join(outDir, "sitemap.xml"), xml);

        log(`wrote ${written.length} pages, sitemap with ${new Set(urls).size} URLs`);
      } catch (err) {
        warn(`skipped: ${(err as Error)?.stack ?? err}`);
      }
    },
  };
}
