import { useEffect, useRef, type RefObject } from "react";

/** The sky behind the marketing team. One small shader draws the weather, a pearl for each specialist, and a current running from the director to anyone at work. */
export type Pearl = { key: string; color: [number, number, number]; state: "calm" | "ready" | "working" };
const MAX = 14;
const FRAG = `precision highp float;
uniform vec2 R; uniform float T; uniform vec2 M; uniform vec4 B[${MAX}]; uniform vec3 C[${MAX}]; uniform float H;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
  vec2 u=p/900.+(M-.5)*.03;
  float a=fbm(u*1.5+vec2(T*.012,-T*.006)),b=fbm(u*2.6+a*2.2+vec2(-T*.018,T*.01));
  vec3 col=mix(vec3(.075,.10,.52),vec3(.17,.26,.90),smoothstep(.2,.75,b));
  col=mix(col,vec3(.36,.33,.93),smoothstep(.45,.9,a)*.6);
  col=mix(col,vec3(.05,.42,.80),smoothstep(.5,.85,fbm(u*1.9-b+7.))*.55);
  vec4 d0=B[0]; float glow=exp(-length(p-d0.xy)/(d0.z*3.2)); col+=vec3(.20,.28,.55)*glow;
  for(int i=1;i<${MAX};i++){ vec4 q=B[i]; if(q.z<1.) continue;
    vec2 ab=q.xy-d0.xy; float L=length(ab); vec2 dir=ab/L; float t=clamp(dot(p-d0.xy,dir)/L,0.,1.);
    float side=dot(p-d0.xy,vec2(-dir.y,dir.x)), end=length(p-d0.xy-dir*L*t);
    col+=vec3(.5,.62,1.)*.12*step(900.,R.x)*smoothstep(1.6,.0,end);
    if(q.w>1.5){ float env=sin(t*3.1416), w=(n(vec2(t*9.,T*3.5+float(i)*9.))-.5)*46.*env+(n(vec2(t*30.,T*8.))-.5)*14.*env;
      float dd=abs(side-w)+step(1.,abs(t-.5)*2.)*end; float run=.55+.45*sin(t*14.-T*9.);
      col+=(C[i]*.6+.5)*(1.6/(dd+1.6)*.95+9./(dd+14.)*.22)*run*step(.001,t)*step(t,.999); }
    if(q.w>.5&&q.w<1.5){ float rr=q.z+7.+3.*sin(T*2.2); col+=C[i]*.75*smoothstep(2.2,.3,abs(length(p-q.xy)-rr)); } }
  for(int i=0;i<${MAX};i++){ vec4 q=B[i]; if(q.z<1.) continue; float sp=q.w>1.5?2.4:.5;
    vec2 c=q.xy+vec2(sin(T*.7+float(i)*2.1),cos(T*.6+float(i)*1.7))*3.; float r=q.z*(abs(H-float(i))<.5?1.12:1.);
    vec2 e=(p-c)/r; float k=length(e);
    if(k>1.) { col*=1.-.30*exp(-max(length((p-c-vec2(0,r*.30))/r)-.92,0.)*7.); }
    float m=smoothstep(1.,1.-2./r,k); if(m<=0.) continue;
    float z=sqrt(max(0.,1.-k*k)); vec3 N=vec3(e.x,-e.y,z);
    float swirl=fbm(e*1.7+vec2(T*.12*sp,-T*.09*sp)+float(i)*4.+z), f=pow(1.-z,2.2);
    vec3 film=.5+.5*cos(6.2832*(swirl*1.15+z*.55+vec3(.0,.28,.55))+float(i)); film.r=min(film.r,.35+.6*min(film.g,film.b));
    vec3 o=mix(C[i],vec3(1.),.24+.34*smoothstep(.35,.75,swirl));
    o=mix(o,film*C[i]*1.25+.18,.42); o*=.50+.62*clamp(dot(N,normalize(vec3(-.45,.75,.65))),0.,1.);
    o+=C[i]*f*.85+vec3(.55,.68,1.)*f*.42;
    vec3 hv=normalize(vec3(-.42+(M.x-.5)*.5,.62-(M.y-.5)*.5,1.35)); o+=pow(max(dot(N,hv),0.),70.)*1.1+pow(max(dot(N,hv),0.),9.)*.20;
    o+=smoothstep(.10,.0,abs(length(N.xy-vec2(.30,-.42))-.34))*.10*z;
    col=mix(col,o,m); }
  col+=(h(gl_FragCoord.xy+fract(T))-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`;

export function StormSky({ stage, pearls, hover }: { stage: RefObject<HTMLElement>; pearls: Pearl[]; hover: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null), live = useRef({ pearls, hover }), draw = useRef<() => void>();
  live.current = { pearls, hover };
  useEffect(() => { draw.current?.(); });
  useEffect(() => {
    const el = canvas.current, box = stage.current; if (!el || !box) return;
    const gl = el.getContext("webgl", { antialias: false, powerPreference: "low-power" }); if (!gl) { box.dataset.sky = "plain"; return; }
    const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!; gl.attachShader(prog, make(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}")); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { box.dataset.sky = "plain"; return; }
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = (k: string) => gl.getUniformLocation(prog, k), U = { R: u("R"), T: u("T"), M: u("M"), B: u("B[0]"), C: u("C[0]"), H: u("H") };
    const still = matchMedia("(prefers-reduced-motion: reduce)"); let scale = 1, spots: Record<string, [number, number, number]> = {}, raf = 0, seen = true, mx = .5, my = .5, tx = .5, ty = .5; const began = performance.now();
    const paint = () => {
      const { pearls: l, hover: on } = live.current, B = new Float32Array(MAX * 4), C = new Float32Array(MAX * 3);
      l.slice(0, MAX).forEach((p, i) => { const s = spots[p.key]; if (!s) return; B.set([s[0] * scale, s[1] * scale, s[2] * scale, p.state === "working" ? 2 : p.state === "ready" ? 1 : 0], i * 4); C.set(p.color, i * 3); });
      mx += (tx - mx) * .06; my += (ty - my) * .06;
      gl.uniform2f(U.R, el.width, el.height); gl.uniform1f(U.T, still.matches ? 8 : 8 + (performance.now() - began) / 1000); gl.uniform2f(U.M, mx, my); gl.uniform4fv(U.B, B); gl.uniform3fv(U.C, C); gl.uniform1f(U.H, l.findIndex((p) => p.key === on)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = () => { raf = 0; paint(); if (seen && !document.hidden && !still.matches) raf = requestAnimationFrame(loop); };
    const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const measure = () => {
      const r = box.getBoundingClientRect(); scale = Math.min(devicePixelRatio || 1, 1.5); el.width = Math.round(r.width * scale); el.height = Math.round(r.height * scale); gl.viewport(0, 0, el.width, el.height);
      spots = {}; box.querySelectorAll<HTMLElement>("[data-pearl]").forEach((s) => { const q = s.getBoundingClientRect(); spots[s.dataset.pearl!] = [q.left - r.left + q.width / 2, q.top - r.top + q.height / 2, q.width / 2]; }); go();
    };
    const move = (e: PointerEvent) => { const r = box.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; };
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(raf); box.dataset.sky = "plain"; };
    draw.current = go; measure(); const size = new ResizeObserver(measure); size.observe(box); const eye = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) go(); }); eye.observe(box);
    box.addEventListener("pointermove", move); document.addEventListener("visibilitychange", go); el.addEventListener("webglcontextlost", lost);
    return () => { cancelAnimationFrame(raf); draw.current = undefined; size.disconnect(); eye.disconnect(); box.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", go); el.removeEventListener("webglcontextlost", lost); };
  }, [stage]);
  return <canvas ref={canvas} className="mk-sky" aria-hidden="true" />;
}
