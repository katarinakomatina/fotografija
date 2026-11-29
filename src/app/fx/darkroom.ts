import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';

/**
 * "Mračna komora": glavna slika na početnoj se razvija kao fotografija u kadi sa razvijačem
 * (od praznog papira, preko sepije, do boja), a površina se talasa kao tečnost
 * kad pređeš mišem / prstom preko nje. Svaki klik pusti veći talas.
 *
 * WebGL2: talasi se računaju na maloj mreži (visinsko polje), a shader pomera piksele slike
 * po nagibu talasa i dodaje odsjaj. Ako uređaj nema WebGL2, ne radi ništa (vidi se obična slika).
 */
@Component({
  selector: 'app-fx-darkroom',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas aria-hidden="true"></canvas>`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class FxDarkroom {
  readonly src = input.required<string>();
  /** false = bez "razvijanja", samo voda (npr. za slike u galeriji) */
  readonly develop = input(true);

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const stop = start(host, host.querySelector('canvas')!, this.src(), { develop: this.develop(), ambient: this.develop() });
      destroy.onDestroy(stop);
    });
  }
}

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uImg;
uniform sampler2D uH;
uniform vec2 uTexel;
uniform float uDev;
uniform float uReady;

float h(vec2 uv) { return texture(uH, vec2(uv.x, 1.0 - uv.y)).r; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  vec2 uv = vUv;
  float hl = h(uv - vec2(uTexel.x, 0.0));
  float hr = h(uv + vec2(uTexel.x, 0.0));
  float hd = h(uv - vec2(0.0, uTexel.y));
  float hu = h(uv + vec2(0.0, uTexel.y));
  vec2 g = vec2(hr - hl, hu - hd);

  // tečnost lomi sliku: pomeri piksele po nagibu talasa
  vec3 col = texture(uImg, uv + g * 0.035).rgb;

  // odsjaj svetla na talasima
  vec3 n = normalize(vec3(-g * 7.0, 1.0));
  float spec = pow(clamp(dot(n, normalize(vec3(0.55, 0.65, 0.52))), 0.0, 1.0), 120.0);
  col += spec * 0.55;
  col *= 1.0 - clamp(dot(g, vec2(1.0)) * 2.0, -0.12, 0.12);

  // razvijanje: papir → sepija → boja, neravnomerno kao u pravoj kadi
  float nz = noise(uv * 5.0) * 0.6 + noise(uv * 17.0) * 0.4;
  float t = clamp(uDev * 1.5 - nz * 0.5, 0.0, 1.0) * uReady;
  vec3 paper = vec3(0.94, 0.90, 0.83);
  float gray = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 sepia = vec3(gray) * vec3(1.07, 0.93, 0.74);
  vec3 dev = mix(sepia, col, smoothstep(0.55, 1.0, t));
  col = mix(paper, dev, smoothstep(0.0, 0.55, t));

  outColor = vec4(col, 1.0);
}`;

export interface WaterOptions {
  /** razvijanje od papira do boje na početku */
  develop: boolean;
  /** povremene kapi same od sebe */
  ambient: boolean;
}

export function start(host: HTMLElement, canvas: HTMLCanvasElement, src: string, opt: WaterOptions = { develop: true, ambient: true }): () => void {
  const ctx = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
  if (!ctx) {
    host.remove();
    return () => {};
  }
  const gl: WebGL2RenderingContext = ctx;
  const sh = (type: number, code: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, code);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    host.remove();
    return () => {};
  }
  gl.useProgram(prog);
  let dead = false;
  let raf = 0;

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);

  // ---- visinsko polje talasa (računa se na procesoru, mala mreža) ----
  const W = 140;
  let H = 140;
  let cur = new Float32Array(W * H);
  let prev = new Float32Array(W * H);
  const linear = !!gl.getExtension('OES_texture_float_linear');
  const hTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, hTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U('uH'), 1);
  gl.uniform1i(U('uImg'), 0);

  // ---- slika ----
  let ready = 0;
  let devStart = 0;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    H = Math.max(40, Math.round((W * img.naturalHeight) / img.naturalWidth));
    cur = new Float32Array(W * H);
    prev = new Float32Array(W * H);
    gl.uniform2f(U('uTexel'), 1 / W, 1 / H);
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    ready = 1;
    devStart = performance.now();
    canvas.style.opacity = '1';
    // nekoliko kapi dok se razvija
    if (opt.develop) for (let i = 0; i < 4; i++) setTimeout(() => drop(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6, 3, 1.2), 300 + i * 450);
    wake();
  };
  img.src = src;

  // ---- veličina platna ----
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(host.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(host.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    wake();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // ---- kapi / talasi ----
  function drop(fx: number, fy: number, r: number, s: number) {
    const cx = Math.round(fx * (W - 1));
    const cy = Math.round(fy * (H - 1));
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d > r) continue;
        const X = cx + x;
        const Y = cy + y;
        if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue;
        cur[Y * W + X] += s * (1 - d / r);
      }
    wake();
  }

  const target = host.parentElement ?? host;
  let lastX = -1;
  let lastY = -1;
  const move = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return;
    // trag: više kapi duž puta miša
    const steps = lastX < 0 ? 1 : Math.min(6, Math.ceil(Math.hypot(fx - lastX, fy - lastY) * 60));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      drop(lastX < 0 ? fx : lastX + (fx - lastX) * t, lastY < 0 ? fy : lastY + (fy - lastY) * t, 2, 0.35);
    }
    lastX = fx;
    lastY = fy;
  };
  const leave = () => (lastX = lastY = -1);
  const down = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    drop((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 6, 2.2);
  };
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerleave', leave);
  target.addEventListener('pointerdown', down);

  // ---- petlja: radi samo dok se nešto dešava i dok je slika na ekranu ----
  let visible = true;
  let energy = 1;
  let lastAmbient = performance.now();
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
  });
  io.observe(host);

  function step() {
    // talasna jednačina: prosek suseda × 2 − prethodno stanje, uz prigušenje
    let e = 0;
    for (let y = 1; y < H - 1; y++) {
      const row = y * W;
      for (let x = 1; x < W - 1; x++) {
        const i = row + x;
        const v = ((cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W]) * 0.5 - prev[i]) * 0.975;
        prev[i] = v;
        e += v < 0 ? -v : v;
      }
    }
    const t = prev;
    prev = cur;
    cur = t;
    energy = e;
  }

  function frame(now: number) {
    raf = 0;
    if (!visible) return;
    // kada lagano "ljulja" s vremena na vreme
    if (opt.ambient && ready && now - lastAmbient > 2600) {
      lastAmbient = now;
      drop(0.15 + Math.random() * 0.7, 0.15 + Math.random() * 0.7, 3, 0.5);
    }
    step();
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, H, 0, gl.RED, gl.FLOAT, cur);
    const dev = !opt.develop ? 1 : ready ? Math.min(1, (now - devStart) / 2600) : 0;
    gl.uniform1f(U('uDev'), dev);
    gl.uniform1f(U('uReady'), ready);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // nastavi dok ima talasa ili dok se razvija (kapi uvek povremeno dolaze → lagano živi)
    if (energy > 0.02 || dev < 1 || !ready) wake();
    else if (opt.ambient) setTimeout(wake, 2700 - (now - lastAmbient));
  }

  function wake() {
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  }

  // pre nego što stigne slika: papir (kod "samo voda" platno je nevidljivo dok slika ne stigne)
  if (opt.develop) {
    gl.clearColor(0.94, 0.9, 0.83, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  } else canvas.style.opacity = '0';
  wake();

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    target.removeEventListener('pointermove', move);
    target.removeEventListener('pointerleave', leave);
    target.removeEventListener('pointerdown', down);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
