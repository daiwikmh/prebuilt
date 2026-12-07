const MAX_TEARS = 18;

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uOpen;
uniform float uMode;
uniform float uSplit;
uniform vec2 uPar;
uniform vec4 uTears[${MAX_TEARS}];
uniform sampler2D uSky;
uniform sampler2D uUnder;
uniform vec2 uSkyAR;
uniform vec2 uUnderAR;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.,a=.5;
  for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+17.1;a*=.5;}
  return v;
}
float smax(float a,float b,float k){
  float h=clamp(.5+.5*(a-b)/k,0.,1.);
  return mix(b,a,h)+k*h*(1.-h);
}
vec2 cover(vec2 p,float aspect,vec2 ar,float zoom,vec2 off){
  float ia=ar.x/ar.y;
  vec2 s=aspect>ia?vec2(1.,ia/aspect):vec2(aspect/ia,1.);
  vec2 uv=p/vec2(aspect,1.);
  return (uv*s)/zoom+.5+off;
}

void main(){
  float aspect=uRes.x/uRes.y;
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float f=-1.;
  if(uMode<.5){
    vec2 q=p-vec2(0.,-.03);
    q.x/=.86;
    float r=.235*uOpen;
    f=r-length(q)+(fbm(p*3.+7.)-.5)*.16*uOpen;
  }else{
    float xl=.1*aspect+p.y*.12+(fbm(vec2(p.y*2.2,3.3))-.5)*.34;
    float edge=mix(aspect*.75,xl,uSplit);
    f=p.x-edge;
  }
  for(int i=0;i<${MAX_TEARS};i++){
    vec4 t=uTears[i];
    if(t.z>0.){f=smax(f,t.z-length(p-t.xy),.045);}
  }
  f+=(noise(p*13.)-.5)*.1+(noise(p*42.)-.5)*.044+(noise(p*120.)-.5)*.012;

  vec2 skyUv=cover(p,aspect,uSkyAR,1.06,vec2(sin(uTime/19.)*.012,0.)+uPar*.006+(vec2(fbm(p*2.+uTime*.02),fbm(p*2.+9.-uTime*.02))-.5)*.006);
  vec3 sky=texture2D(uSky,skyUv).rgb;
  vec3 under=texture2D(uUnder,cover(p,aspect,uUnderAR,1.1,-uPar*.016)).rgb;

  float w=mix(.007,.023,noise(p*30.));
  vec3 col;
  if(f>0.){
    col=under*mix(.42,1.,smoothstep(0.,.075,f));
  }else{
    float dOut=-f;
    if(dOut<w){
      float fibre=noise(p*vec2(260.,90.))*.04+noise(p*500.)*.02;
      vec3 paper=vec3(.984,.980,.965)-fibre;
      col=paper*mix(.9,1.,smoothstep(0.,.004,dOut));
    }else{
      float dd=dOut-w;
      col=sky*(1.-.13*(1.-smoothstep(0.,.05,dd)));
      col+=.08*(1.-smoothstep(0.,.006,dd));
    }
  }
  col+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`;

interface Tear {
  x: number;
  y: number;
  born: number;
  life: number;
  radius: number;
}

export interface TearOptions {
  canvas: HTMLCanvasElement;
  mode: "hero" | "band";
  skyUrl: string;
  underUrl?: string;
  underCanvas?: HTMLCanvasElement;
  tearLife: number;
  reduced: boolean;
  onReady?: () => void;
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });

export const startTear = async (opts: TearOptions): Promise<(() => void) | null> => {
  const { canvas, mode, reduced } = opts;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (n: string) => gl.getUniformLocation(prog, n);
  const upload = (unit: number, source: TexImageSource) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  let sky: HTMLImageElement;
  let under: HTMLImageElement | HTMLCanvasElement;
  try {
    sky = await loadImage(opts.skyUrl);
    under = opts.underCanvas ?? (await loadImage(opts.underUrl!));
  } catch {
    return null;
  }
  upload(0, sky);
  upload(1, under);
  const dims = (s: HTMLImageElement | HTMLCanvasElement) =>
    s instanceof HTMLImageElement ? [s.naturalWidth, s.naturalHeight] : [s.width, s.height];
  gl.uniform1i(u("uSky"), 0);
  gl.uniform1i(u("uUnder"), 1);
  gl.uniform2f(u("uSkyAR"), dims(sky)[0], dims(sky)[1]);
  gl.uniform2f(u("uUnderAR"), dims(under)[0], dims(under)[1]);
  gl.uniform1f(u("uMode"), mode === "hero" ? 0 : 1);

  const tears: Tear[] = [];
  const ptr = { x: 0, y: 0, inside: false, lastX: 0, lastY: 0, nx: 0, ny: 0, has: false };
  let visible = true;
  let raf = 0;
  let disposed = false;
  const t0 = performance.now();
  const openDelay = 350;
  const openDuration = mode === "hero" ? 1500 : 1700;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };

  const toUnits = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left - r.width / 2) / r.height),
      y: -((e.clientY - r.top - r.height / 2) / r.height),
      nx: ((e.clientX - r.left) / r.width) * 2 - 1,
      ny: ((e.clientY - r.top) / r.height) * 2 - 1,
    };
  };

  const onMove = (e: PointerEvent) => {
    const p = toUnits(e);
    ptr.x = p.x;
    ptr.y = p.y;
    ptr.nx = p.nx;
    ptr.ny = p.ny;
    ptr.inside = true;
    if (!ptr.has) {
      ptr.has = true;
      ptr.lastX = p.x;
      ptr.lastY = p.y;
    }
    if (Math.hypot(p.x - ptr.lastX, p.y - ptr.lastY) >= 0.055) {
      ptr.lastX = p.x;
      ptr.lastY = p.y;
      tears.push({ x: p.x, y: p.y, born: performance.now(), life: opts.tearLife * 1000, radius: 0.085 + Math.random() * 0.03 });
      if (tears.length > MAX_TEARS - 1) tears.shift();
    }
  };
  const onLeave = () => {
    ptr.inside = false;
  };
  const onDown = (e: PointerEvent) => {
    const p = toUnits(e);
    tears.push({ x: p.x, y: p.y, born: performance.now(), life: 4200, radius: 0.17 });
    if (tears.length > MAX_TEARS - 1) tears.shift();
  };

  const data = new Float32Array(MAX_TEARS * 4);
  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    resize();
    const elapsed = now - t0;
    let open = 1;
    if (!reduced) {
      const k = Math.min(1, Math.max(0, (elapsed - openDelay) / openDuration));
      open = 1 - Math.pow(1 - k, 4) + 0.05 * Math.sin(Math.PI * k);
      if (mode === "band") open = Math.min(1, open);
    }
    data.fill(0);
    let n = 0;
    if (ptr.inside && !reduced) {
      data[n * 4] = ptr.x;
      data[n * 4 + 1] = ptr.y;
      data[n * 4 + 2] = 0.075;
      n++;
    }
    for (let i = tears.length - 1; i >= 0; i--) {
      const t = tears[i];
      const age = now - t.born;
      if (age >= t.life) {
        tears.splice(i, 1);
        continue;
      }
    }
    for (const t of tears) {
      if (n >= MAX_TEARS) break;
      const age = now - t.born;
      const grow = Math.min(1, age / (t.life * 0.07));
      const fade = 1 - smooth(age / t.life);
      data[n * 4] = t.x;
      data[n * 4 + 1] = t.y;
      data[n * 4 + 2] = t.radius * grow * fade;
      n++;
    }
    gl.uniform2f(u("uRes"), canvas.width, canvas.height);
    gl.uniform1f(u("uTime"), reduced ? 0 : elapsed / 1000);
    gl.uniform1f(u("uOpen"), open);
    gl.uniform1f(u("uSplit"), mode === "band" ? Math.min(1, Math.max(0, open)) : 1);
    gl.uniform2f(u("uPar"), ptr.nx, -ptr.ny);
    gl.uniform4fv(u("uTears"), data);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  io.observe(canvas);
  if (!reduced) {
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onDown);
  }
  raf = requestAnimationFrame(frame);
  opts.onReady?.();

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    io.disconnect();
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("pointerdown", onDown);
  };
};
