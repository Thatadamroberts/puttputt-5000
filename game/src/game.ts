// Match / turn controller: glues the simulation, renderer, input, audio and UI together.
import type { HoleDef } from './types';
import { HOLES } from './holes';
import { THEMES } from './themes';
import { MAX_SHOT_SPEED, World, keyNoteAt, type WorldEvent } from './world';
import { Renderer, type Aim, type TouchMark } from './render';
import { Fx } from './fx';
import { audio, haptic } from './audio';
import type { UI } from './ui';
import { ReplayPlayer, earnsReplay, type ReplayEvent, type ReplayFrame } from './replay';
import { isNightNow, type NightMode } from './lighting';

export interface Rules {
  /** Add +1 stroke for water / lava / black hole / falling off. */
  penalties: boolean;
  /** Max strokes before a player is picked up; null = no limit. */
  maxStrokes: number | null;
}

export const DEFAULT_RULES: Rules = { penalties: true, maxStrokes: 6 };
export const MAX_STROKE_CHOICES: (number | null)[] = [6, 8, 10, 15, null];

export interface Player {
  name: string;
  color: string;
  scores: (number | null)[];
  pickedUp: boolean[];
  strokes: number;
  done: boolean;
  teed: boolean;
}

type Phase = 'idle' | 'intro' | 'aim' | 'rolling' | 'replay' | 'holeEnd' | 'final';

export function scoreLabel(strokes: number, par: number): { text: string; color: string; big: boolean } {
  if (strokes === 1) return { text: 'HOLE IN ONE!', color: '#ffd23f', big: true };
  const d = strokes - par;
  if (d <= -3) return { text: 'ALBATROSS!!', color: '#ff6fb5', big: true };
  if (d === -2) return { text: 'EAGLE!', color: '#5effe1', big: true };
  if (d === -1) return { text: 'BIRDIE!', color: '#7ee081', big: true };
  if (d === 0) return { text: 'PAR', color: '#ffffff', big: false };
  if (d === 1) return { text: 'BOGEY', color: '#ffb13a', big: false };
  if (d === 2) return { text: 'DOUBLE BOGEY', color: '#ff8c42', big: false };
  return { text: 'PHEW… SUNK IT!', color: '#ff6b6b', big: false };
}

export class Game {
  renderer: Renderer;
  ui!: UI;
  fx = new Fx();
  players: Player[] = [];
  holes: HoleDef[] = [];
  holeIdx = 0;
  world: World;
  phase: Phase = 'idle';
  paused = false;
  current = 0;
  t = 0;
  aim: Aim | null = null;
  rules: Rules = { ...DEFAULT_RULES };
  private touchMark: TouchMark | null = null;
  /** Frames of the shot in flight, kept so a great shot can be replayed. */
  private rec: { frames: ReplayFrame[]; events: ReplayEvent[] } | null = null;
  private pendingReplay: { focus: number; title: string; color: string; name: string } | null = null;
  replay: ReplayPlayer | null = null;
  /** Night mode setting and the smoothed 0..1 level actually drawn. */
  nightMode: NightMode = 'off';
  nightLevel = 0;
  private nightCheck = 0;
  private nightTarget = 0;
  private lightning = 0;
  private lightningTimer = 4;
  /** Use the 2D replay even when WebGL works (?replay2d in the URL). */
  force2dReplay = typeof location !== 'undefined' && new URLSearchParams(location.search).has('replay2d');
  private touchFade = 0;
  private drag: { id: number; sx: number; sy: number; x: number; y: number } | null = null;
  private inputLockUntil = 0;
  private endTimer = 0;
  private lastWallSound = 0;
  private lastBoostSound = 0;
  private shotHadTeleport = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    // an attract-mode world for the title screen background
    this.world = new World(HOLES[0], 0);
    this.bindInput(canvas);
  }

  get hole(): HoleDef {
    return this.holes[this.holeIdx];
  }

  setAttractHole(i: number) {
    this.world = new World(HOLES[i % HOLES.length], 0);
    this.renderer.resetTrails();
  }

  // ------------------------------------------------------------ match flow

  /** Score recorded when a player is picked up at the stroke limit. */
  get pickupScore(): number {
    return (this.rules.maxStrokes ?? 0) + 1;
  }

  startMatch(players: { name: string; color: string }[], holes: HoleDef[], rules: Rules = DEFAULT_RULES) {
    this.rules = { ...rules };
    this.players = players.map((p) => ({
      ...p, scores: holes.map(() => null), pickedUp: holes.map(() => false), strokes: 0, done: false, teed: false,
    }));
    this.holes = holes;
    this.holeIdx = 0;
    this.current = 0;
    this.startHole();
  }

  startHole() {
    const hole = this.hole;
    this.world = new World(hole, this.players.length);
    this.renderer.resetTrails();
    this.fx = new Fx();
    for (const p of this.players) {
      p.strokes = 0;
      p.done = false;
      p.teed = false;
    }
    // honours: best score on the previous hole tees off first
    if (this.holeIdx > 0) {
      let best = 0;
      this.players.forEach((p, i) => {
        if ((p.scores[this.holeIdx - 1] ?? 99) < (this.players[best].scores[this.holeIdx - 1] ?? 99)) best = i;
      });
      this.current = best;
    } else {
      this.current = 0;
    }
    this.phase = 'intro';
    audio.startMusic(THEMES[hole.theme]);
    this.ui.showHoleIntro(this.holeIdx, this.holes.length, hole, () => this.beginTurn());
    this.ui.updateHud();
  }

  restartHole() {
    for (const p of this.players) {
      p.scores[this.holeIdx] = null;
      p.pickedUp[this.holeIdx] = false;
    }
    this.startHole();
  }

  private beginTurn() {
    const p = this.players[this.current];
    if (!p.teed) {
      this.world.placeBall(this.current, this.hole.tee[0], this.hole.tee[1]);
      p.teed = true;
    }
    this.phase = 'aim';
    this.aim = null;
    this.drag = null;
    if (this.players.length > 1) {
      this.ui.showTurnBanner(p, this.current);
      audio.play('turn');
      this.inputLockUntil = this.t + 0.35;
    }
    this.ui.updateHud();
  }

  private nextTurn() {
    const n = this.players.length;
    for (let k = 1; k <= n; k++) {
      const i = (this.current + k) % n;
      if (!this.players[i].done) {
        this.current = i;
        this.beginTurn();
        return;
      }
    }
  }

  private shoot(dx: number, dy: number, power: number) {
    const p = this.players[this.current];
    this.world.shoot(this.current, dx * power * MAX_SHOT_SPEED, dy * power * MAX_SHOT_SPEED);
    p.strokes++;
    this.phase = 'rolling';
    this.shotHadTeleport = false;
    this.pendingReplay = null;
    this.rec = { frames: [this.snapshot()], events: [] };
    this.aim = null;
    audio.play('putt', 0.4 + power);
    haptic(12 + Math.round(power * 25));
    const b = this.world.balls[this.current];
    this.fx.burst(b.pos.x, b.pos.y, 6 + Math.round(power * 8), '#ffffff', 80 + power * 120, 1.8);
    if (power > 0.92) this.fx.popup('SMASH!', b.pos.x, b.pos.y - 26, '#ff6b6b', 22, 0.8);
    this.ui.updateHud();
  }

  private snapshot(): ReplayFrame {
    return {
      t: this.world.t,
      balls: this.world.balls.map((b) => ({ x: b.pos.x, y: b.pos.y, state: b.state, timer: b.timer, spin: b.spin })),
    };
  }

  private endShot() {
    const pending = this.pendingReplay;
    const rec = this.rec;
    this.pendingReplay = null;
    this.rec = null;
    if (pending && rec && rec.frames.length > 2) {
      // let the 2D celebration land for a beat, then roll the instant replay
      this.phase = 'replay';
      this.ui.hideTurnBanner();
      const data = {
        hole: this.hole, frames: rec.frames, events: rec.events, looks: this.players.map((p) => ({ color: p.color, name: p.name })),
        night: this.nightLevel > 0.5, ...pending,
      };
      setTimeout(() => {
        if (this.phase !== 'replay') return;
        this.replay = new ReplayPlayer(data, () => {
          this.replay = null;
          if (this.phase === 'replay') this.finishShot();
        }, this.force2dReplay);
        this.replay.forceLow = typeof location !== 'undefined' && new URLSearchParams(location.search).has('replaylow');
        void this.replay.start();
      }, 900);
      return;
    }
    this.finishShot();
  }

  private finishShot() {
    const p = this.players[this.current];
    const max = this.rules.maxStrokes;
    if (!p.done && max !== null && p.strokes >= max) {
      p.done = true;
      p.scores[this.holeIdx] = this.pickupScore;
      p.pickedUp[this.holeIdx] = true;
      const b = this.world.balls[this.current];
      this.fx.popup('MAX STROKES!', b.pos.x, b.pos.y - 24, '#ff8c42', 24);
      this.fx.ring(b.pos.x, b.pos.y, '#ffffff', 26);
      b.state = 'off';
      audio.play('whoosh');
    }
    this.ui.updateHud();
    if (this.players.every((pl) => pl.done)) {
      this.phase = 'holeEnd';
      this.endTimer = 1.6;
      return;
    }
    this.nextTurn();
  }

  private finishHole() {
    audio.play('cheer');
    const last = this.holeIdx === this.holes.length - 1;
    this.ui.showScorecard(this.players, this.holes, this.holeIdx, last, () => {
      if (last) {
        this.phase = 'final';
        this.ui.showFinal(this.players, this.holes);
      } else {
        this.holeIdx++;
        this.startHole();
      }
    });
  }

  quitToMenu() {
    const r = this.replay;
    this.replay = null;
    r?.close(true);
    this.phase = 'idle';
    this.paused = false;
    this.aim = null;
    this.drag = null;
    this.setAttractHole(Math.floor(Math.random() * HOLES.length));
  }

  // ------------------------------------------------------------ events

  private onEvent(e: WorldEvent) {
    const fx = this.fx;
    const isShooter = e.ball === this.current;
    const owner = this.players[e.ball];
    switch (e.type) {
      case 'wall':
      case 'mover': {
        const k = Math.min(1, e.power / 600);
        const note = e.type === 'wall' ? keyNoteAt(this.world.hole, e.x, e.y) : null;
        if (note !== null) {
          // piano keys sing when you hit them
          audio.note(note, k + 0.3);
          fx.popup(['♪', '♫', '♩'][Math.floor(Math.random() * 3)], e.x, e.y - 10, '#ffe08a', 18, 0.7);
        } else if (this.t - this.lastWallSound > 0.04) {
          audio.play('wall', k);
          this.lastWallSound = this.t;
        }
        fx.sparks(e.x, e.y, 2 + Math.round(k * 6));
        if (e.type === 'mover') {
          fx.shake(2 + 3 * k);
          haptic(10);
        } else if (k > 0.5) haptic(6);
        break;
      }
      case 'bumper':
        audio.play('bumper', Math.min(1, e.power / 500));
        fx.burst(e.x, e.y, 10, '#ffffff', 160, 2.4);
        fx.ring(e.x, e.y, '#ffffff', 22, 0.35);
        fx.shake(3);
        haptic(15);
        this.renderer.hitBumperNear(this.world, e.x, e.y, this.t);
        break;
      case 'ballhit':
        audio.play('ball', Math.min(1, e.power / 400));
        fx.stars(e.x, e.y, 6);
        if (e.power > 180) fx.popup(['BONK!', 'KAPOW!', 'BOINK!', 'SMACK!'][Math.floor(Math.random() * 4)], e.x, e.y - 18, '#ffd23f', 22, 0.9);
        fx.shake(3);
        haptic(20);
        break;
      case 'hazard': {
        const penalty = this.rules.penalties && isShooter && this.phase === 'rolling';
        if (penalty && owner) owner.strokes++;
        const suffix = penalty ? ' +1' : '';
        if (e.kind === 'water') {
          audio.play('splash');
          fx.splash(e.x, e.y);
          fx.popup(`SPLASH!${suffix}`, e.x, e.y - 20, '#7fd8ff', 26);
        } else if (e.kind === 'lava') {
          audio.play('lava');
          fx.burst(e.x, e.y, 26, '#ff7a1a', 160, 3, 0.8);
          fx.burst(e.x, e.y, 10, '#333333', 60, 4, 1);
          fx.popup(`TOASTY!${suffix}`, e.x, e.y - 20, '#ffb13a', 26);
        } else if (e.kind === 'void') {
          audio.play('whoosh');
          fx.ring(e.x, e.y, '#ffffff', 30, 0.7);
          fx.burst(e.x, e.y, 14, '#ffffff', 90, 3, 0.8);
          fx.popup(`BYE BYE!${suffix}`, e.x, e.y - 20, '#ffffff', 26);
        } else {
          audio.play('zap');
          fx.ring(e.x, e.y, '#c77dff', 40, 0.8);
          fx.ring(e.x, e.y, '#5effe1', 24, 0.6);
          fx.popup(`SPAGHETTIFIED!${suffix}`, e.x, e.y - 20, '#c77dff', 22);
        }
        fx.shake(4);
        haptic([40, 30, 40]);
        this.ui.updateHud();
        break;
      }
      case 'respawn':
        fx.ring(e.x, e.y, '#ffffff', 24, 0.5);
        fx.burst(e.x, e.y, 8, '#ffffff', 60, 1.6);
        break;
      case 'oob':
        fx.popup('WHOOPS!', e.x, e.y - 16, '#ffffff', 20);
        break;
      case 'sink': {
        if (!owner) break;
        owner.done = true;
        owner.scores[this.holeIdx] = owner.strokes;
        const label = scoreLabel(owner.strokes, this.hole.par);
        if (this.rec && this.phase === 'rolling' && earnsReplay(owner.strokes, this.hole.par)) {
          this.pendingReplay = { focus: e.ball, title: label.text, color: label.color, name: owner.name };
        }
        audio.play('sink');
        setTimeout(() => audio.play('fanfare'), 180);
        fx.confetti(e.x, e.y, label.big ? 110 : 50, label.big ? 340 : 230);
        fx.ring(e.x, e.y, '#ffffff', 34, 0.6);
        if (label.big) {
          fx.flash = 1;
          fx.shake(6, 0.4);
          fx.stars(e.x, e.y, 12);
        }
        const lucky = !isShooter ? `${owner.name}: LUCKY BOUNCE!` : this.shotHadTeleport && label.big ? `${label.text} (SPOOKY!)` : label.text;
        fx.popup(lucky, e.x, e.y - 36, label.color, label.big ? 34 : 28, 1.8);
        if (this.players.length > 1) fx.popup(owner.name, e.x, e.y - 4, owner.color, 18, 1.6);
        haptic([30, 40, 70]);
        this.ui.updateHud();
        break;
      }
      case 'lip':
        audio.play('lip');
        fx.popup('LIP OUT!', e.x, e.y - 18, '#ffffff', 20, 0.9);
        haptic(8);
        break;
      case 'teleport':
        this.shotHadTeleport = true;
        audio.play('teleport');
        fx.ring(e.x, e.y, '#c77dff', 30, 0.5);
        fx.ring(e.tx, e.ty, '#7dffb2', 30, 0.6);
        fx.burst(e.tx, e.ty, 12, '#e5d4ff', 120, 2);
        haptic(15);
        break;
      case 'boost':
        if (this.t - this.lastBoostSound > 0.4) {
          audio.play('boost');
          fx.sparks(e.x, e.y, 6, '#ffd23f');
          this.lastBoostSound = this.t;
        }
        break;
      case 'surface':
        if (e.surface === 'sand' || e.surface === 'mud') {
          audio.play('sand');
          fx.burst(e.x, e.y, 8, e.surface === 'sand' ? '#e8c77a' : '#5e3d22', 70, 2.2, 0.5);
        } else if (e.surface === 'ice') {
          fx.sparks(e.x, e.y, 4, '#e0f7ff');
        }
        break;
    }
  }

  // ------------------------------------------------------------ loop

  /** Is it (going to be) night right now? */
  get isNight(): boolean {
    return isNightNow(this.nightMode);
  }

  private updateNight(dt: number) {
    this.nightCheck -= dt;
    if (this.nightCheck <= 0) {
      this.nightTarget = this.isNight ? 1 : 0;
      this.nightCheck = 1;
    }
    this.nightLevel += (this.nightTarget - this.nightLevel) * Math.min(1, dt * 4);
    if (Math.abs(this.nightTarget - this.nightLevel) < 0.002) this.nightLevel = this.nightTarget;
    // stormy holes get lightning at night
    const stormy = this.world.hole.theme === 'tornado' || this.world.hole.theme === 'haunted';
    if (stormy && this.nightLevel > 0.5) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightning = 1;
        this.lightningTimer = 5 + Math.random() * 7;
        setTimeout(() => audio.play('thunder'), 250 + Math.random() * 500);
      }
    }
    // a quick double flicker as it fades
    this.lightning = Math.max(0, this.lightning - dt * 2.6);
  }

  /** Apply a night-mode setting now (skips the once-a-second clock check). */
  setNightMode(mode: NightMode) {
    this.nightMode = mode;
    this.nightCheck = 0;
  }

  update(dt: number) {
    this.updateNight(dt);
    if (this.paused) return;
    this.t += dt;
    if (this.phase === 'replay') {
      // the course holds still while the replay plays
      this.fx.update(dt);
      return;
    }
    this.world.step(dt);
    const events = this.world.drainEvents();
    if (this.rec && this.phase === 'rolling') {
      for (const e of events) this.rec.events.push({ t: this.world.t, type: e.type, power: 'power' in e ? e.power : 300 });
    }
    for (const e of events) if (this.phase !== 'idle') this.onEvent(e);
    if (this.rec && this.phase === 'rolling') this.rec.frames.push(this.snapshot());
    this.fx.update(dt);
    if (this.touchMark && !this.drag) {
      this.touchFade -= dt;
      this.touchMark.alpha = Math.max(0, Math.min(1, this.touchFade / 0.8));
      if (this.touchFade <= 0) this.touchMark = null;
    }

    if (this.phase === 'rolling' && this.world.allAtRest()) this.endShot();
    // a moving obstacle shoved the waiting player's ball into the cup (it happens!)
    if (this.phase === 'aim' && this.players[this.current]?.done && this.world.allAtRest()) this.endShot();
    if (this.phase === 'holeEnd') {
      this.endTimer -= dt;
      if (this.endTimer <= 0) {
        this.phase = 'final'; // placeholder until the card is dismissed
        this.finishHole();
      }
    }
  }

  draw() {
    this.renderer.render({
      world: this.world,
      fx: this.fx,
      t: this.t,
      looks: this.players.map((p) => ({ color: p.color, name: p.name })),
      current: this.phase === 'aim' ? this.current : -1,
      aim: this.aim,
      showTurnRing: this.phase === 'aim',
      touch: this.touchMark,
      night: this.nightLevel,
      lightning: this.lightning > 0.6 ? this.lightning : this.lightning > 0.35 ? 0 : this.lightning * 1.6,
    });
  }

  // ------------------------------------------------------------ input

  private bindInput(canvas: HTMLCanvasElement) {
    const maxDrag = () => Math.max(110, Math.min(190, window.innerWidth * 0.42));
    const updateAim = () => {
      if (!this.drag) return;
      const dx = this.drag.sx - this.drag.x;
      const dy = this.drag.sy - this.drag.y;
      const len = Math.hypot(dx, dy);
      const color = this.players[this.current]?.color ?? '#ffffff';
      if (len < 8) {
        this.aim = null;
        this.touchMark = { sx: this.drag.sx, sy: this.drag.sy, x: this.drag.x, y: this.drag.y, power: 0, alpha: 1, color };
        return;
      }
      const power = Math.min(1, (len - 8) / maxDrag());
      this.aim = { ball: this.current, dx: dx / len, dy: dy / len, power: Math.max(0.03, power) };
      this.touchMark = { sx: this.drag.sx, sy: this.drag.sy, x: this.drag.x, y: this.drag.y, power: this.aim.power, alpha: 1, color };
    };
    canvas.addEventListener('pointerdown', (ev) => {
      audio.unlock();
      if (this.paused || this.phase !== 'aim' || this.t < this.inputLockUntil || this.drag) return;
      canvas.setPointerCapture(ev.pointerId);
      this.drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: ev.clientX, y: ev.clientY };
      this.touchMark = { sx: ev.clientX, sy: ev.clientY, x: ev.clientX, y: ev.clientY, power: 0, alpha: 1, color: this.players[this.current]?.color ?? '#fff' };
      this.ui.hideTurnBanner();
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!this.drag || ev.pointerId !== this.drag.id) return;
      const prev = this.aim?.power ?? 0;
      this.drag.x = ev.clientX;
      this.drag.y = ev.clientY;
      updateAim();
      // subtle tick as power crosses each 10%
      const now = this.aim?.power ?? 0;
      if (Math.floor(now * 10) !== Math.floor(prev * 10) && now > prev) haptic(3);
    });
    const release = (ev: PointerEvent, cancel: boolean) => {
      if (!this.drag || ev.pointerId !== this.drag.id) return;
      const aim = this.aim;
      this.drag = null;
      this.aim = null;
      // leave the marker on screen briefly, fading out
      this.touchFade = cancel || !aim || aim.power < 0.05 ? 0.35 : 1.2;
      const ball = this.world.balls[this.current];
      if (cancel || !aim || aim.power < 0.05 || this.phase !== 'aim' || !ball.resting) return;
      this.shoot(aim.dx, aim.dy, aim.power);
    };
    canvas.addEventListener('pointerup', (ev) => release(ev, false));
    canvas.addEventListener('pointercancel', (ev) => release(ev, true));
  }
}
