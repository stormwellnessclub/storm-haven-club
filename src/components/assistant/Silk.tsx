import { useEffect, useRef } from "react";

/** The slowly turning line sculpture behind the greeting. It leans toward the pointer and stands still when paused. */
export function Silk({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d"), host = canvas?.parentElement;
    if (!canvas || !ctx || !host) return;
    let frame = 0, last = -99, lean = 0, goal = 0;
    const move = (e: PointerEvent) => { const box = host.getBoundingClientRect(); goal = (e.clientY - box.top) / box.height - 0.5; };
    const draw = (ms: number) => {
      if (!still) frame = requestAnimationFrame(draw);
      if (!still && ms - last < 34) return;
      last = ms;
      const w = canvas.clientWidth, h = canvas.clientHeight, r = Math.min(w * 0.146, h * 0.41), t = ms * 0.00032;
      lean += (goal - lean) * 0.055;
      if (canvas.width !== w * 2 || canvas.height !== h * 2) { canvas.width = w * 2; canvas.height = h * 2; }
      ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, w, h); ctx.translate(w * 0.78, h * 0.5); ctx.rotate(t * 0.15 + lean * 0.16);
      const ink = ctx.createLinearGradient(-r, -r, r, r);
      ["#c7f6e0", "#80c6b7", "#eff5da", "#f3b87f"].forEach((c, i) => ink.addColorStop(i / 3, c));
      ctx.strokeStyle = ink; ctx.lineWidth = 0.7;
      for (let j = 0; j < 62; j++) {
        const a = (j / 62) * 6.283;
        ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const b = (i / 160) * 6.283185, x = r * (0.89 + 0.155 * Math.sin(b * 4 + a + t) + 0.11 * Math.cos(2 * b - a + t * 0.65) + 0.06 * Math.sin(b * 6 + a + lean));
          ctx.lineTo(x * Math.cos(b), x * Math.sin(b));
        }
        ctx.globalAlpha = 0.21 + 0.17 * Math.cos(a + t); ctx.stroke();
      }
      ctx.fillStyle = "#d4ffdf";
      for (let j = 0; j < 70; j++) {
        ctx.globalAlpha = Math.max(0, 0.38 + 0.31 * Math.sin(j + t));
        ctx.beginPath(); ctx.arc(r * 1.7 * Math.cos(j * 32 + t * 0.1), r * 1.5 * Math.sin(j * 16 + t * 0.12), (j % 4) * 0.3 + 0.4, 0, 7); ctx.fill();
      }
    };
    const redraw = () => { if (still) draw(performance.now()); };
    draw(performance.now());
    host.addEventListener("pointermove", move); addEventListener("resize", redraw);
    return () => { cancelAnimationFrame(frame); host.removeEventListener("pointermove", move); removeEventListener("resize", redraw); };
  }, [still]);
  return <canvas ref={ref} aria-hidden="true" />;
}
