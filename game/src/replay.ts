// Instant replays for holes-in-one and eagles: a cinematic 3D re-run of the recorded shot
// (Three.js, loaded on demand), with a 2D slow-motion fallback when WebGL isn't available.
import type * as THREE_NS from 'three';
import type { HoleDef, ObstacleDef } from './types';
import { THEMES } from './themes';
import { BALL_R, CUP_R, World, type BallState } from './world';
import { Renderer, renderCourseTexture, type BallLook } from './render';
import { Fx } from './fx';
import { audio } from './audio';

export interface ReplayBall {
  x: number;
  y: number;
  state: BallState;
  timer: number;
  spin: number;
}

export interface ReplayFrame {
  t: number;
  balls: ReplayBall[];
}

export interface ReplayEvent {
  t: number;
  type: string;
  power: number;
}

export interface ReplayData {
  hole: HoleDef;
  frames: ReplayFrame[];
  events: ReplayEvent[];
  looks: BallLook[];
  /** Ball (player index) that dropped in. */
  focus: number;
  title: string;
  color: string;
  name: string;
  /** Replay under night lighting. */
  night?: boolean;
}

type THREE = typeof THREE_NS;

const TEX_X0 = -70;
const TEX_Y0 = -70;
const TEX_W = 540;
const TEX_H = 860;
const WALL_H = 12;

/** Interpolated state of every ball at replay time t. */
function sample(frames: ReplayFrame[], t: number): { balls: ReplayBall[]; cut: boolean; idx: number } {
  let lo = 0;
  let hi = frames.length - 1;
  if (t <= frames[0].t) return { balls: frames[0].balls, cut: false, idx: 0 };
  if (t >= frames[hi].t) return { balls: frames[hi].balls, cut: false, idx: hi };
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const k = (t - a.t) / (b.t - a.t || 1);
  let cut = false;
  const balls = a.balls.map((ba, i) => {
    const bb = b.balls[i];
    const jump = Math.hypot(bb.x - ba.x, bb.y - ba.y) > 30; // teleport / respawn: don't smear
    if (jump) cut = true;
    return {
      x: jump ? bb.x : ba.x + (bb.x - ba.x) * k,
      y: jump ? bb.y : ba.y + (bb.y - ba.y) * k,
      state: k < 0.5 ? ba.state : bb.state,
      timer: ba.timer + (bb.timer - ba.timer) * k,
      spin: ba.spin + (bb.spin - ba.spin) * k,
    };
  });
  return { balls, cut, idx: lo };
}

/** First recorded time the focus ball starts dropping into the cup. */
function sinkTime(d: ReplayData): number {
  for (const f of d.frames) {
    const b = f.balls[d.focus];
    if (b && (b.state === 'sinking' || b.state === 'sunk')) return f.t;
  }
  return d.frames[d.frames.length - 1].t;
}

function buildOverlay(d: ReplayData) {
  const root = document.createElement('div');
  root.className = 'replay';
  root.innerHTML = `
    <canvas class="replay-canvas"></canvas>
    <div class="replay-bar top"></div><div class="replay-bar bottom"></div>
    <div class="replay-tag"><span class="rec"></span>INSTANT REPLAY</div>
    <div class="replay-title" style="--rc:${d.color}">${d.title}<small style="--pc:${d.looks[d.focus]?.color ?? '#fff'}">${escapeHtml(d.name)}</small></div>
    <div class="replay-actions">
      <button class="btn" data-act="skip">Skip ⏭</button>
      <button class="btn hidden" data-act="again">↺ Watch again</button>
      <button class="btn btn-go hidden" data-act="done">Continue ▶</button>
    </div>`;
  document.getElementById('app')!.appendChild(root);
  return root;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const SFX: Record<string, Parameters<typeof audio.play>[0]> = {
  wall: 'wall', mover: 'wall', bumper: 'bumper', ballhit: 'ball', teleport: 'teleport', lip: 'lip', boost: 'boost', sink: 'sink',
};

/** Timeline shared by the 3D and 2D players. */
class Timeline {
  tr: number;
  speed = 1;
  intro = 1.1; // seconds of establishing shot before the ball moves
  celebrate = 0;
  phase: 'intro' | 'play' | 'celebrate' | 'done' = 'intro';
  private evIdx = 0;
  readonly t0: number;
  readonly tEnd: number;
  readonly tSink: number;

  constructor(private d: ReplayData) {
    this.t0 = d.frames[0].t;
    this.tEnd = d.frames[d.frames.length - 1].t;
    this.tSink = sinkTime(d);
    this.tr = this.t0;
  }

  reset() {
    this.tr = this.t0;
    this.speed = 1;
    this.intro = 1.1;
    this.celebrate = 0;
    this.phase = 'intro';
    this.evIdx = 0;
  }

  /** Advance by real dt; returns true on the frame the ball drops. */
  tick(dt: number, focusNearCup: boolean): boolean {
    let sankNow = false;
    if (this.phase === 'intro') {
      this.intro -= dt;
      if (this.intro <= 0) this.phase = 'play';
      return false;
    }
    const long = this.tSink - this.t0 > 7;
    const target = this.phase === 'celebrate' ? 0.5 : focusNearCup ? 0.3 : long ? 1.6 : 1;
    this.speed += (target - this.speed) * Math.min(1, dt * 5);
    const prev = this.tr;
    this.tr = Math.min(this.tEnd, this.tr + dt * this.speed);
    while (this.evIdx < this.d.events.length && this.d.events[this.evIdx].t <= this.tr) {
      const e = this.d.events[this.evIdx++];
      const sfx = SFX[e.type];
      if (sfx) audio.play(sfx, Math.min(1, e.power / 600));
    }
    if (this.phase === 'play' && prev < this.tSink && this.tr >= this.tSink) {
      this.phase = 'celebrate';
      sankNow = true;
    }
    if (this.phase === 'play' && this.tr >= this.tEnd) {
      this.phase = 'celebrate';
      sankNow = true;
    }
    if (this.phase === 'celebrate') {
      this.celebrate += dt;
      if (this.celebrate > 3.4) this.phase = 'done';
    }
    return sankNow;
  }
}

export class ReplayPlayer {
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private raf = 0;
  private closed = false;
  private cleanup: (() => void)[] = [];
  private tl: Timeline;
  private last = 0;

  constructor(private d: ReplayData, private onDone: () => void, private force2d = false) {
    this.root = buildOverlay(d);
    this.canvas = this.root.querySelector('canvas')!;
    this.tl = new Timeline(d);
    this.root.querySelector('[data-act="skip"]')!.addEventListener('click', () => this.close());
    this.root.querySelector('[data-act="done"]')!.addEventListener('click', () => this.close());
    // swallow touches so they never reach the course underneath
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.querySelector('[data-act="again"]')!.addEventListener('click', () => this.restart());
  }

  get open() {
    return !this.closed;
  }

  async start() {
    let draw: ((dt: number) => void) | null = null;
    if (!this.force2d) {
      try {
        draw = await this.setup3d();
        this.root.classList.add('is3d');
      } catch (err) {
        console.warn('3D replay unavailable, using 2D', err);
        draw = null;
      }
    }
    if (!draw) draw = this.setup2d();
    if (this.closed) return;
    this.root.classList.add('show');
    this.last = performance.now();
    const loop = (now: number) => {
      if (this.closed) return;
      const dt = Math.min(1 / 30, (now - this.last) / 1000);
      this.last = now;
      draw!(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private restart() {
    this.tl.reset();
    this.root.classList.remove('sunk', 'finished');
    this.setButtons(false);
    this.onRestart?.();
  }

  private onRestart: (() => void) | null = null;

  private setButtons(finished: boolean) {
    this.root.querySelector('[data-act="skip"]')!.classList.toggle('hidden', finished);
    this.root.querySelector('[data-act="again"]')!.classList.toggle('hidden', !finished);
    this.root.querySelector('[data-act="done"]')!.classList.toggle('hidden', !finished);
  }

  private afterTick(sankNow: boolean) {
    if (sankNow) {
      this.root.classList.add('sunk');
      audio.play('fanfare');
      setTimeout(() => audio.play('cheer'), 450);
    }
    if (this.tl.phase === 'done' && !this.root.classList.contains('finished')) {
      this.root.classList.add('finished');
      this.setButtons(true);
    }
  }

  /** Close the replay; `silent` skips the continue-the-game callback (e.g. quitting to the menu). */
  close(silent = false) {
    if (this.closed) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
    this.root.remove();
    if (!silent) this.onDone();
  }

  private size() {
    return { w: window.innerWidth, h: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, 2) };
  }

  // ------------------------------------------------------------------ 2D fallback

  private setup2d() {
    const d = this.d;
    const r = new Renderer(this.canvas);
    const world = new World(d.hole, d.looks.length);
    const fx = new Fx();
    const resize = () => {
      const { w, h, dpr } = this.size();
      r.resize(w, h, dpr, 40, 70);
    };
    resize();
    window.addEventListener('resize', resize);
    this.cleanup.push(() => window.removeEventListener('resize', resize));
    let t = 0;
    this.onRestart = () => {
      r.resetTrails();
      fx.parts = [];
    };
    return (dt: number) => {
      t += dt;
      const s = sample(d.frames, this.tl.tr);
      const focus = s.balls[d.focus];
      const near = !!focus && Math.hypot(focus.x - world.cup.x, focus.y - world.cup.y) < 85;
      const sank = this.tl.tick(dt, near);
      if (sank) {
        fx.confetti(world.cup.x, world.cup.y, 140, 360);
        fx.flash = 1;
      }
      fx.update(dt);
      world.setTime(this.tl.tr);
      s.balls.forEach((b, i) => {
        const wb = world.balls[i];
        wb.pos = { x: b.x, y: b.y };
        wb.state = b.state === 'hazard' ? 'off' : b.state;
        wb.timer = b.timer;
        wb.spin = b.spin;
        wb.resting = false;
        wb.vel = { x: 100, y: 0 };
      });
      r.render({ world, fx, t, looks: d.looks, current: -1, aim: null, showTurnRing: false, touch: null });
      this.afterTick(sank);
    };
  }

  // ------------------------------------------------------------------ 3D

  private async setup3d() {
    const T: THREE = await import('three');
    const d = this.d;
    const theme = THEMES[d.hole.theme];
    const { w, h, dpr } = this.size();
    const renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no webgl');
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;

    const night = !!d.night;
    const scene = new T.Scene();
    const skyCol = night ? '#070a24' : theme.sky[0];
    scene.background = new T.Color(skyCol);
    scene.fog = new T.Fog(new T.Color(skyCol), night ? 450 : 650, night ? 1100 : 1500);
    const camera = new T.PerspectiveCamera(52, w / h, 1, 4000);

    scene.add(new T.HemisphereLight(night ? 0x5566cc : 0xffffff, new T.Color(night ? '#0a0c1e' : theme.bg), night ? 0.45 : 1.6));
    // the sun by day, a cool moon by night
    const sun = new T.DirectionalLight(night ? 0x9fb4ff : 0xffffff, night ? 0.55 : 2.4);
    sun.position.set(-120, 420, 120);
    sun.target.position.set(200, 0, 380);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -360, right: 360, top: 480, bottom: -480, near: 50, far: 1200 });
    sun.shadow.bias = -0.0008;
    scene.add(sun, sun.target);

    // ---- floor: the hole's own 2D artwork as a texture
    const tex = new T.CanvasTexture(renderCourseTexture(d.hole, TEX_X0, TEX_Y0, TEX_W, TEX_H, 2));
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floor = new T.Mesh(new T.PlaneGeometry(TEX_W, TEX_H), new T.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(TEX_X0 + TEX_W / 2, 0, TEX_Y0 + TEX_H / 2);
    floor.receiveShadow = true;
    scene.add(floor);
    // far ground so the horizon isn't empty
    const ground = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: new T.Color(theme.bg), roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(200, -0.5, 360);
    scene.add(ground);

    const world = new World(d.hole, d.looks.length);
    const std = (color: string, extra: Partial<THREE_NS.MeshStandardMaterialParameters> = {}) =>
      new T.MeshStandardMaterial({ color: new T.Color(color), roughness: 0.6, ...extra });

    // ---- walls (raised from the same segments the physics uses)
    const wallMat = std(theme.wall, { roughness: 0.5 });
    const joints = new Set<string>();
    const jointGeo = new T.CylinderGeometry(5, 5, WALL_H, 12);
    const isWindmill = (d.hole.obstacles ?? []).find((o) => o.type === 'windmill') as Extract<ObstacleDef, { type: 'windmill' }> | undefined;
    for (const s of world.walls) {
      const len = Math.hypot(s.bx - s.ax, s.by - s.ay);
      if (len < 0.5) continue;
      const m = new T.Mesh(new T.BoxGeometry(len, WALL_H, s.hw * 2), wallMat);
      m.position.set((s.ax + s.bx) / 2, WALL_H / 2, (s.ay + s.by) / 2);
      m.rotation.y = -Math.atan2(s.by - s.ay, s.bx - s.ax);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      for (const [x, y] of [[s.ax, s.ay], [s.bx, s.by]]) {
        const key = `${Math.round(x)},${Math.round(y)}`;
        if (joints.has(key)) continue;
        joints.add(key);
        const j = new T.Mesh(jointGeo, wallMat);
        j.position.set(x, WALL_H / 2, y);
        j.castShadow = true;
        scene.add(j);
      }
    }

    // ---- islands as solid blocks (the windmill's are a tall red building)
    for (const isl of d.hole.islands ?? []) {
      const shape = new T.Shape(isl.pts.map(([x, y]) => new T.Vector2(x, -y)));
      const inMill = isWindmill && isl.pts.every(([x, y]) => x >= isWindmill.body[0] - 1 && x <= isWindmill.body[0] + isWindmill.body[2] + 1 && y >= isWindmill.body[1] - 1 && y <= isWindmill.body[1] + isWindmill.body[3] + 1);
      const height = inMill ? 70 : WALL_H + 1;
      const geo = new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const m = new T.Mesh(geo, std(inMill ? '#e94f37' : isl.style === 'hidden' ? theme.island : theme.island));
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    }
    let blades: THREE_NS.Group | null = null;
    if (isWindmill) {
      const [bx, by, bw, bh] = isWindmill.body;
      const roof = new T.Mesh(new T.ConeGeometry(bw * 0.62, 60, 4), std('#5a3a6b'));
      roof.rotation.y = Math.PI / 4;
      roof.position.set(bx + bw / 2, 70 + 30, by + bh / 2);
      roof.castShadow = true;
      scene.add(roof);
      blades = new T.Group();
      const bladeMat = std('#fff8e6');
      for (let i = 0; i < 4; i++) {
        const arm = new T.Mesh(new T.BoxGeometry(62, 14, 2), bladeMat);
        arm.position.x = 36;
        const holder = new T.Group();
        holder.rotation.z = (i * Math.PI) / 2;
        holder.add(arm);
        blades.add(holder);
      }
      const hub = new T.Mesh(new T.CylinderGeometry(6, 6, 6, 16), std('#8a5a32'));
      hub.rotation.x = Math.PI / 2;
      blades.add(hub);
      blades.position.set(isWindmill.hub[0], 68, by + bh + 5);
      blades.traverse((o) => (o.castShadow = true));
      scene.add(blades);
    }

    // ---- bumpers
    const ROUND = new Set(['ball', 'bubble', 'gumdrop', 'duck', 'tomato', 'pomegranate', 'snowman', 'egg', 'asteroid', 'rock', 'pumpkin', 'neon']);
    for (const b of d.hole.bumpers ?? []) {
      const col = b.color ?? theme.accent;
      const round = ROUND.has(b.style ?? '');
      const geo = round ? new T.SphereGeometry(b.r, 24, 16) : new T.CylinderGeometry(b.r, b.r, 13, 24);
      const glow = night ? (b.kick ? 1.1 : 0.6) : b.kick ? 0.15 : 0;
      const m = new T.Mesh(geo, std(col, { roughness: 0.35, emissive: new T.Color(glow ? col : '#000000'), emissiveIntensity: glow }));
      m.position.set(b.p[0], round ? b.r * 0.85 : 6.5, b.p[1]);
      if (round) m.scale.y = 0.85;
      m.castShadow = true;
      scene.add(m);
    }

    // ---- static set pieces: cup, flag, portals, black holes, tornado funnels
    const cupDisk = new T.Mesh(new T.CircleGeometry(CUP_R, 32), new T.MeshBasicMaterial({ color: 0x050505 }));
    cupDisk.rotation.x = -Math.PI / 2;
    cupDisk.position.set(world.cup.x, 0.25, world.cup.y);
    const cupRing = new T.Mesh(new T.RingGeometry(CUP_R, CUP_R + 2.5, 32), new T.MeshBasicMaterial({ color: 0xffffff }));
    cupRing.rotation.x = -Math.PI / 2;
    cupRing.position.set(world.cup.x, 0.3, world.cup.y);
    scene.add(cupDisk, cupRing);
    const pole = new T.Mesh(new T.CylinderGeometry(1, 1, 60, 8), std('#f8f9fa'));
    pole.position.set(world.cup.x, 30, world.cup.y);
    pole.castShadow = true;
    const flagGeo = new T.PlaneGeometry(30, 18, 12, 4);
    flagGeo.translate(15, 0, 0);
    const flagBase = Float32Array.from(flagGeo.attributes.position.array as Float32Array);
    const flag = new T.Mesh(flagGeo, std(theme.flag, { side: T.DoubleSide, roughness: 0.8 }));
    flag.position.set(world.cup.x + 1, 51, world.cup.y);
    flag.castShadow = true;
    scene.add(pole, flag);

    if (night) {
      // glowing cup beacon + warm lamp posts on the course corners
      const beacon = new T.PointLight(new T.Color(theme.flag), 90, 160, 1.2);
      beacon.position.set(world.cup.x, 26, world.cup.y);
      scene.add(beacon);
      (flag.material as THREE_NS.MeshStandardMaterial).emissive.set(theme.flag);
      (flag.material as THREE_NS.MeshStandardMaterial).emissiveIntensity = 0.7;
      const postMat = std('#3a3226');
      const bulbMat = new T.MeshBasicMaterial({ color: 0xffe2a8 });
      const corners = [d.hole.outer, ...(d.hole.extraAreas ?? []).map((a) => a.outer)].flat();
      corners.forEach(([x, y], n) => {
        const post = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 26, 8), postMat);
        post.position.set(x, 13, y);
        const bulb = new T.Mesh(new T.SphereGeometry(4, 12, 8), bulbMat);
        bulb.position.set(x, 28, y);
        scene.add(post, bulb);
        if (n % 2 === 0) {
          const lamp = new T.PointLight(0xffd59a, 45, 140, 1.3);
          lamp.position.set(x, 30, y);
          scene.add(lamp);
        }
      });
    }

    const spinners: { obj: THREE_NS.Object3D; speed: number }[] = [];
    for (const o of d.hole.obstacles ?? []) {
      if (o.type === 'portal') {
        for (const [p, k] of [[o.a, 1], [o.b, 0.6]] as const) {
          const ring = new T.Mesh(new T.TorusGeometry(o.r ?? 16, 2.2, 8, 32), new T.MeshBasicMaterial({ color: new T.Color(o.color ?? '#7dffb2'), transparent: true, opacity: k }));
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(p[0], 1.5, p[1]);
          scene.add(ring);
          spinners.push({ obj: ring, speed: k === 1 ? 3 : -2 });
        }
      } else if (o.type === 'blackhole') {
        const core = new T.Mesh(new T.SphereGeometry(o.core * 1.1, 24, 16), new T.MeshBasicMaterial({ color: 0x000000 }));
        core.position.set(o.c[0], 2, o.c[1]);
        const disk = new T.Mesh(new T.TorusGeometry(o.core * 2.2, 3, 8, 48), new T.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0.7 }));
        disk.rotation.x = -Math.PI / 2 + 0.3;
        disk.position.copy(core.position);
        scene.add(core, disk);
        spinners.push({ obj: disk, speed: 1.2 });
      } else if (o.type === 'vortex') {
        const funnel = new T.Group();
        for (let k = 0; k < 3; k++) {
          const cone = new T.Mesh(
            new T.ConeGeometry(o.R * (0.95 - k * 0.22), 150 - k * 25, 28, 1, true),
            new T.MeshStandardMaterial({ color: 0xdfe6ec, transparent: true, opacity: 0.22 + k * 0.08, side: T.DoubleSide, depthWrite: false }),
          );
          cone.rotation.x = Math.PI; // tip down
          cone.position.y = 75 - k * 10;
          funnel.add(cone);
        }
        funnel.position.set(o.c[0], 0, o.c[1]);
        scene.add(funnel);
        spinners.push({ obj: funnel, speed: Math.sign(o.spin) * -3 });
      }
    }

    // ---- moving obstacles: pooled meshes re-posed each frame from the simulation
    const boxGeo = new T.BoxGeometry(1, 1, 1);
    const cylGeo = new T.CylinderGeometry(1, 1, 1, 20);
    const sphGeo = new T.SphereGeometry(1, 20, 14);
    const pools = { box: [] as THREE_NS.Mesh[], cyl: [] as THREE_NS.Mesh[], sph: [] as THREE_NS.Mesh[] };
    const used = { box: 0, cyl: 0, sph: 0 };
    const take = (kind: 'box' | 'cyl' | 'sph') => {
      let m = pools[kind][used[kind]];
      if (!m) {
        m = new T.Mesh(kind === 'box' ? boxGeo : kind === 'cyl' ? cylGeo : sphGeo, std('#ffffff'));
        m.castShadow = true;
        pools[kind].push(m);
        scene.add(m);
      }
      used[kind]++;
      m.visible = true;
      return m;
    };
    const STYLE_COL: Record<string, string> = {
      ship: '#7a4a26', tomb: '#9a9ab0', tongue: '#ff7aa2', carpet: '#a3243b', scarab: '#1f6f6b', penguin: '#22252b', cart: '#5c6670',
      piston: '#ffd23f', knight: '#b8c0c8', gift: '#b45cff', car: '#e03131', truck: '#ff8c1a', bee: '#ffd23f', block: theme.island, airlock: '#c5cfe3',
    };
    const poseObstacles = () => {
      used.box = used.cyl = used.sph = 0;
      for (const o of world.obstacles) {
        const def = o.def;
        if (def.type === 'windmill') continue;
        const laser = def.type === 'laser';
        const col = def.type === 'mover' ? STYLE_COL[def.style] ?? theme.accent
          : def.type === 'spinner' ? (def.style === 'clown' || def.style === 'candycane' ? '#ffffff' : def.style === 'octopus' ? '#b14fd1' : '#c98b52')
          : def.type === 'jaws' ? (def.style === 'dino' ? '#5fae4a' : def.style === 'clam' ? '#ffb3c6' : def.style === 'saloon' ? '#b67c48' : '#c5cfe3')
          : laser ? (def.color ?? '#ff2b2b') : theme.accent;
        for (const s of o.segs) {
          const m = take('box');
          const len = Math.hypot(s.bx - s.ax, s.by - s.ay) + s.hw * 2;
          const hgt = laser ? 4 : def.type === 'mover' ? 16 : 11;
          m.scale.set(len, hgt, laser ? 3 : s.hw * 2);
          m.position.set((s.ax + s.bx) / 2, laser ? 7 : hgt / 2, (s.ay + s.by) / 2);
          m.rotation.set(0, -Math.atan2(s.by - s.ay, s.bx - s.ax), 0);
          const mat = m.material as THREE_NS.MeshStandardMaterial;
          mat.color.set(col);
          mat.emissive.set(laser ? col : '#000000');
          mat.emissiveIntensity = laser ? 2.5 : 0;
        }
        for (const c of o.circs) {
          const round = def.type === 'boulder' || def.type === 'orbiter' || def.type === 'pendulum';
          const m = take(round ? 'sph' : 'cyl');
          if (round) {
            m.scale.set(c.r, c.r, c.r);
            m.position.set(c.x, c.r, c.y);
            m.rotation.set(o.angle, 0, 0);
          } else {
            m.scale.set(c.r, def.type === 'train' ? 18 : 13, c.r);
            m.position.set(c.x, def.type === 'train' ? 9 : 6.5, c.y);
          }
          const mat = m.material as THREE_NS.MeshStandardMaterial;
          const trainCols = ['#e03131', '#3b8cff', '#ffd23f', '#2fdd6f', '#b45cff'];
          mat.color.set(def.type === 'train' ? trainCols[o.circs.indexOf(c) % 5] : def.type === 'boulder' ? (def.style === 'meatball' ? '#7a3e1d' : def.style === 'tumbleweed' ? '#a0763c' : '#8a7a70') : col);
          mat.emissive.set('#000000');
          mat.emissiveIntensity = 0;
        }
      }
      for (const k of ['box', 'cyl', 'sph'] as const) for (let i = used[k]; i < pools[k].length; i++) pools[k][i].visible = false;
      if (blades && isWindmill) blades.rotation.z = -world.obstacles.find((o) => o.def.type === 'windmill')!.angle;
    };

    // ---- balls: shiny spheres with a stripe so you can see them roll
    const balls = d.looks.map((look) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const g = c.getContext('2d')!;
      g.fillStyle = look.color;
      g.fillRect(0, 0, 128, 64);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 27, 128, 10);
      g.beginPath();
      g.arc(32, 16, 6, 0, Math.PI * 2);
      g.fill();
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      const m = new T.Mesh(new T.SphereGeometry(BALL_R, 32, 20), new T.MeshStandardMaterial({ map: t, roughness: 0.22, metalness: 0.05 }));
      m.castShadow = true;
      if (night) {
        // each ball carries its own light across the course
        const glow = new T.PointLight(new T.Color(look.color), 120, 170, 1.2);
        glow.position.set(0, 0, 0); // centred, so the ball's spin doesn't swing it about
        m.add(glow);
        (m.material as THREE_NS.MeshStandardMaterial).emissive.set(look.color);
        (m.material as THREE_NS.MeshStandardMaterial).emissiveIntensity = 0.35;
      }
      scene.add(m);
      const trailGeo = new T.BufferGeometry();
      trailGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(40 * 3), 3));
      const trail = new T.Line(trailGeo, new T.LineBasicMaterial({ color: new T.Color(look.color), transparent: true, opacity: 0.7 }));
      trail.frustumCulled = false;
      scene.add(trail);
      return { mesh: m, trail, hist: [] as THREE_NS.Vector3[], last: null as { x: number; y: number } | null };
    });

    // ---- confetti
    const CONF = 240;
    const confetti = new T.InstancedMesh(new T.PlaneGeometry(6.5, 4), new T.MeshBasicMaterial({ side: T.DoubleSide }), CONF);
    const confCols = ['#ff3e6c', '#ffd23f', '#3bd4ff', '#7ee081', '#b88cff', '#ff8c42', '#ffffff'];
    for (let i = 0; i < CONF; i++) confetti.setColorAt(i, new T.Color(confCols[i % confCols.length]));
    const cp = new Float32Array(CONF * 3);
    const cv = new Float32Array(CONF * 3);
    const cr = new Float32Array(CONF * 3);
    let confOn = false;
    const dummy = new T.Object3D();
    const burst = () => {
      confOn = true;
      for (let i = 0; i < CONF; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 10 + Math.random() * 45;
        const rr = Math.random() * 20;
        cp.set([world.cup.x + Math.cos(a) * rr, 4, world.cup.y + Math.sin(a) * rr], i * 3);
        cv.set([Math.cos(a) * sp, 110 + Math.random() * 130, Math.sin(a) * sp], i * 3);
        cr.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3);
      }
    };
    const updateConfetti = (dt: number) => {
      for (let i = 0; i < CONF; i++) {
        const j = i * 3;
        if (confOn) {
          cv[j + 1] -= 190 * dt;
          cv[j] *= 1 - dt * 0.9;
          cv[j + 2] *= 1 - dt * 0.9;
          if (cv[j + 1] < -32) cv[j + 1] = -32; // flutter down slowly
          cv[j] += Math.sin(wall * 3 + i) * 12 * dt;
          cp[j] += cv[j] * dt;
          cp[j + 1] = Math.max(0.5, cp[j + 1] + cv[j + 1] * dt);
          cp[j + 2] += cv[j + 2] * dt;
          cr[j] += dt * 5;
          cr[j + 1] += dt * 4;
        }
        dummy.position.set(cp[j], confOn ? cp[j + 1] : -100, cp[j + 2]);
        dummy.rotation.set(cr[j], cr[j + 1], cr[j + 2]);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
    };
    confetti.frustumCulled = false; // instances fly far from the mesh's origin bounds
    scene.add(confetti);

    // ---- camera choreography
    const cup = new T.Vector3(world.cup.x, 0, world.cup.y);
    const tee = new T.Vector3(d.hole.tee[0], 0, d.hole.tee[1]);
    const first = d.frames[0].balls[d.focus] ?? { x: tee.x, y: tee.z };
    const start = new T.Vector3(first.x, 0, first.y);
    const camPos = new T.Vector3();
    const camLook = new T.Vector3();
    const dir = new T.Vector3();
    let orbitA = 0;
    let wall = 0;
    const establish = () => {
      // high crane shot from behind the shooter, looking down the hole
      const back = new T.Vector3().subVectors(start, cup).setY(0).normalize();
      camPos.copy(start).addScaledVector(back, 170).setY(230);
      camLook.copy(start).lerp(cup, 0.45);
      dir.copy(back).negate();
      orbitA = Math.atan2(start.z - cup.z, start.x - cup.x);
    };
    establish();
    this.onRestart = () => {
      establish();
      confOn = false;
      balls.forEach((b) => {
        b.hist.length = 0;
        b.last = null;
      });
    };

    const resize = () => {
      const s = this.size();
      renderer.setPixelRatio(s.dpr);
      renderer.setSize(s.w, s.h, false);
      camera.aspect = s.w / s.h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    this.cleanup.push(() => {
      window.removeEventListener('resize', resize);
      scene.traverse((o) => {
        const m = o as THREE_NS.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE_NS.Material | THREE_NS.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
          (x as THREE_NS.MeshStandardMaterial).map?.dispose();
          x.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
    });

    return (dt: number) => {
      wall += dt;
      const s = sample(d.frames, this.tl.tr);
      const fb = s.balls[d.focus];
      const near = !!fb && Math.hypot(fb.x - cup.x, fb.y - cup.z) < 85 && this.tl.phase === 'play';
      const sank = this.tl.tick(dt, near);
      if (sank) burst();

      world.setTime(this.tl.tr);
      poseObstacles();

      // balls
      s.balls.forEach((b, i) => {
        const v = balls[i];
        const visible = b.state === 'live' || b.state === 'sinking';
        v.mesh.visible = visible;
        if (!visible) {
          v.last = null;
          return;
        }
        const k = b.state === 'sinking' ? Math.max(0.05, b.timer / 0.4) : 1;
        v.mesh.scale.setScalar(k);
        v.mesh.position.set(b.x, BALL_R * k - (1 - k) * 4, b.y);
        if (v.last && !s.cut) {
          const dx = b.x - v.last.x;
          const dz = b.y - v.last.y;
          const dist = Math.hypot(dx, dz);
          if (dist > 1e-4) {
            const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(dz / dist, 0, -dx / dist), dist / BALL_R);
            v.mesh.quaternion.premultiply(q);
          }
        }
        v.last = { x: b.x, y: b.y };
        // trail
        if (s.cut) v.hist.length = 0;
        v.hist.push(new T.Vector3(b.x, 2.5, b.y));
        if (v.hist.length > 40) v.hist.shift();
        const arr = v.trail.geometry.attributes.position.array as Float32Array;
        for (let n = 0; n < 40; n++) {
          const p = v.hist[Math.max(0, Math.min(v.hist.length - 1, n - (40 - v.hist.length)))] ?? v.hist[0];
          if (p) arr.set([p.x, p.y, p.z], n * 3);
        }
        v.trail.geometry.attributes.position.needsUpdate = true;
        v.trail.visible = this.tl.phase === 'play' && v.hist.length > 2;
      });

      // flag ripple
      const pos = flagGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = flagBase[i];
        pos[i + 2] = Math.sin(wall * 6 - x * 0.25) * (x / 30) * 3;
      }
      flagGeo.attributes.position.needsUpdate = true;
      for (const sp of spinners) sp.obj.rotation.y += dt * sp.speed;
      updateConfetti(dt);

      // camera
      const ease = 1 - Math.exp(-dt * 3.2);
      if (this.tl.phase === 'intro') {
        // hold the crane shot
      } else if (this.tl.phase === 'play' && fb) {
        const bp = new T.Vector3(fb.x, 0, fb.y);
        const ahead = sample(d.frames, this.tl.tr + 0.12).balls[d.focus];
        const vel = new T.Vector3(ahead.x - fb.x, 0, ahead.y - fb.y);
        const want = vel.lengthSq() > 4 ? vel.normalize() : new T.Vector3().subVectors(cup, bp).setY(0).normalize();
        dir.lerp(want, 1 - Math.exp(-dt * 2.5)).normalize();
        const toCup = bp.distanceTo(cup);
        const close = Math.max(0, Math.min(1, (160 - toCup) / 120));
        const back = 95 - close * 35;
        const up = 70 - close * 38;
        const target = bp.clone().addScaledVector(dir, -back).setY(up);
        if (s.cut) camPos.copy(target);
        else camPos.lerp(target, ease);
        camLook.lerp(bp.clone().addScaledVector(dir, 40 - close * 25).setY(4), s.cut ? 1 : ease * 1.6);
        orbitA = Math.atan2(camPos.z - cup.z, camPos.x - cup.x);
      } else {
        // orbit the cup in triumph
        orbitA += dt * 0.6;
        const target = new T.Vector3(cup.x + Math.cos(orbitA) * 118, 62 + Math.sin(wall * 0.8) * 8, cup.z + Math.sin(orbitA) * 118);
        camPos.lerp(target, ease);
        camLook.lerp(cup.clone().setY(26), ease);
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      renderer.render(scene, camera);
      this.afterTick(sank);
    };
  }
}

/** Does this result earn an instant replay? Holes-in-one and eagles (or better). */
export function earnsReplay(strokes: number, par: number): boolean {
  return strokes === 1 || strokes - par <= -2;
}
