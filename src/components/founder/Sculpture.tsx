import { useEffect, useRef, useState } from "react";

const KEY = "founder-motion";
const stillByChoice = () => { try { const v = localStorage.getItem(KEY); if (v) return v === "off"; } catch { /* use the system setting */ } return matchMedia("(prefers-reduced-motion: reduce)").matches; };
/** The one moving thing on the page. It turns slowly when all is calm, faster while agents work, and holds more light the more is waiting. */
export function Sculpture({ working, waiting }: { working: number; waiting: number }) {
  const box = useRef<HTMLCanvasElement>(null), [still, setStill] = useState(false), live = useRef({ working, waiting }); live.current = { working, waiting };
  useEffect(() => setStill(stillByChoice()), []);
  useEffect(() => {
    const c = box.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let frame = 0, last = -100, clock = 6, x = 0, y = 0, mx = 0, my = 0, seen = true;
    const move = (e: PointerEvent) => { const b = c.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - 0.5; my = (e.clientY - b.top) / b.height - 0.5; };
    const paint = () => {
      const w = c.clientWidth, h = c.clientHeight, small = w < 700, r = Math.min(h * 0.39, w * (small ? 0.24 : 0.135)), t = clock, n = live.current;
      if (!w || !h) return;
      if (c.width !== w * 2 || c.height !== h * 2) { c.width = w * 2; c.height = h * 2; }
      ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, w, h); ctx.translate(w * (small ? 0.72 : 0.773), h * (small ? 0.3 : 0.47)); ctx.rotate(-0.38 + 0.18 * Math.sin(t) + y * 0.3);
      const g = ctx.createLinearGradient(-r, -r, r, r); ["#b68bff", "#ffd1c2", "#ff9e62", "#ffe0b3", "#ae83ef"].forEach((v, i) => g.addColorStop(i / 4, v)); ctx.strokeStyle = g; ctx.lineWidth = 0.75;
      const f = 0.66 + Math.sin(t) * 0.2 + x * 0.5, cf = Math.cos(f), sf = Math.sin(f);
      for (let k = 0; k < 94; k++) {
        const a = (k / 94) * Math.PI * 2 + t * 0.38; ctx.beginPath();
        for (let j = 0; j <= 104; j++) { const b = (j / 104) * Math.PI * 2, u = b * 3 + a + t, v = 0.79 + 0.31 * Math.cos(u) + 0.14 * Math.cos(2 * b - t), z = 0.48 * Math.sin(u) + 0.28 * Math.sin(2 * b + t); ctx.lineTo(r * v * Math.cos(b) * 1.4, r * (v * Math.sin(b) * cf - z * sf)); }
        ctx.globalAlpha = Math.max(0.03, 0.18 + 0.17 * Math.cos(a * 2 + t)); ctx.stroke();
      }
      ctx.fillStyle = "#ffdbbe";
      for (let j = 0, m = 45 + Math.min(12, n.waiting) * 6; j < m; j++) { ctx.globalAlpha = Math.max(0, 0.32 + 0.29 * Math.sin(j + t * 3)); ctx.beginPath(); ctx.arc(Math.sin(j * 45 + t * 0.3) * r * 2.2, Math.cos(j * 7 + t * 0.35) * r * 1.32, (j % 4) * 0.32 + 0.35, 0, 7); ctx.fill(); }
    };
    const loop = (ms: number) => { frame = requestAnimationFrame(loop); if (ms - last < 32 || !seen || document.hidden) return; const d = Math.min(64, ms - last); last = ms; clock += d * 0.00028 * (live.current.working ? 2.4 : 1); x += (mx - x) * 0.05; y += (my - y) * 0.05; paint(); };
    const parent = c.parentElement!, eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }), size = new ResizeObserver(() => paint());
    eye.observe(c); size.observe(c); paint();
    if (!still) { parent.addEventListener("pointermove", move); frame = requestAnimationFrame(loop); }
    return () => { cancelAnimationFrame(frame); eye.disconnect(); size.disconnect(); parent.removeEventListener("pointermove", move); };
  }, [still]);
  const flip = () => { const v = !still; setStill(v); try { localStorage.setItem(KEY, v ? "off" : "on"); } catch { /* lasts until reload */ } };
  return <><canvas ref={box} className="fd-orb" aria-hidden="true" /><button className="fd-motion" onClick={flip}>{still ? "Play motion" : "Pause motion"}</button></>;
}
