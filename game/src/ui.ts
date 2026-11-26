// DOM menus, HUD and overlays.
import type { HoleDef } from './types';
import { HOLES } from './holes';
import { THEMES } from './themes';
import { audio } from './audio';
import { type Game, type Player, PICKUP_SCORE } from './game';

export const BALL_COLORS = ['#ff3e6c', '#3b8cff', '#ffd23f', '#2fdd6f', '#b45cff', '#ff8c1a', '#20e3d2', '#f8f9fa'];
const FUN_NAMES = [
  'Tee Rex', 'Bogey Bandit', 'Sir Putts-a-Lot', 'Captain Putt', 'Hole Patrol', 'Lil’ Birdie', 'Fairway Fran',
  'Putt Pirate', 'Mister Mulligan', 'Wacky Wedge', 'Duchess of Divots', 'Chip Happens', 'Grip It', 'The Puttfather',
];
const THEME_EMOJI: Record<string, string> = {
  meadow: '🌼', windmill: '🌷', pirate: '🏴‍☠️', candy: '🍭', haunted: '👻', volcano: '🌋', space: '🚀', jungle: '🦖', carnival: '🤡',
};

interface Settings {
  count: number;
  names: string[];
  colors: string[];
  mode: 'full' | 'quick';
  music: boolean;
  sfx: boolean;
  best?: number;
}

const KEY = 'puttputt5000';

function loadSettings(): Settings {
  const def: Settings = {
    count: 2, names: ['Tee Rex', 'Bogey Bandit', 'Captain Putt', 'Hole Patrol'], colors: BALL_COLORS.slice(0, 4),
    mode: 'full', music: true, sfx: true,
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...def, ...JSON.parse(raw) };
  } catch {
    /* storage unavailable */
  }
  return def;
}

function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

function el(tag: string, cls = '', html = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function relPar(players: Player, holes: HoleDef[]): number {
  let r = 0;
  players.scores.forEach((s, i) => {
    if (s !== null) r += s - holes[i].par;
  });
  return r;
}

export function total(p: Player): number {
  return p.scores.reduce<number>((a, s) => a + (s ?? 0), 0);
}

const fmtRel = (r: number) => (r === 0 ? 'E' : r > 0 ? `+${r}` : `${r}`);

export class UI {
  game: Game;
  settings = loadSettings();
  private bannerTimer = 0;
  onLayout: () => void = () => {};

  constructor(game: Game) {
    this.game = game;
    game.ui = this;
    audio.setMusic(this.settings.music);
    audio.setSfx(this.settings.sfx);
    this.buildTitle();
    this.buildSetup();
    $('#btn-pause').addEventListener('click', () => this.pause());
    document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
    // generic click sound for buttons
    document.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) audio.play('click');
    });
  }

  // ------------------------------------------------------------ screens

  show(id: 'title' | 'setup' | 'game') {
    $('#screen-title').classList.toggle('hidden', id !== 'title');
    $('#screen-setup').classList.toggle('hidden', id !== 'setup');
    $('#hud').classList.toggle('hidden', id !== 'game');
    this.closeOverlay();
    this.onLayout();
  }

  private buildTitle() {
    const t = $('#screen-title');
    const letters = 'PUTT PUTT'.split('').map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    t.innerHTML = `
      <div class="logo">
        <div class="logo-line">${letters}</div>
        <div class="logo-5000">5000</div>
        <div class="logo-sub">WACKY MINI GOLF · 2 PLAYER PASS &amp; PLAY</div>
      </div>
      <div class="title-ball"><div class="ball-ico"></div></div>
      <div class="title-buttons">
        <button class="btn btn-big btn-go" id="btn-play">PLAY!</button>
        <button class="btn" id="btn-how">How to play</button>
        <div class="toggles">
          <button class="btn btn-small" id="btn-music"></button>
          <button class="btn btn-small" id="btn-sfx"></button>
        </div>
      </div>
      <div class="title-foot">9 bonkers holes · windmills · pirates · ghosts · lava · black holes · dinos · clowns</div>`;
    $('#btn-play').addEventListener('click', () => this.show('setup'));
    $('#btn-how').addEventListener('click', () => this.howTo());
    const sync = () => {
      $('#btn-music').textContent = this.settings.music ? '♪ Music: ON' : '♪ Music: OFF';
      $('#btn-sfx').textContent = this.settings.sfx ? '🔊 Sound: ON' : '🔇 Sound: OFF';
    };
    $('#btn-music').addEventListener('click', () => {
      this.settings.music = !this.settings.music;
      audio.setMusic(this.settings.music);
      saveSettings(this.settings);
      sync();
    });
    $('#btn-sfx').addEventListener('click', () => {
      this.settings.sfx = !this.settings.sfx;
      audio.setSfx(this.settings.sfx);
      saveSettings(this.settings);
      sync();
    });
    sync();
  }

  private howTo() {
    this.overlay(`
      <h2>How to play</h2>
      <ol class="howto">
        <li><b>Drag back</b> anywhere on the screen — like a slingshot. The further you pull, the harder you putt.</li>
        <li><b>Let go</b> to shoot. Slide your finger back to the start to cancel.</li>
        <li>Players take turns. Both balls stay on the course — <b>knock your rival</b> out of the way!</li>
        <li>Water, lava and black holes cost <b>+1 stroke</b> and put you back where you shot from.</li>
        <li>Max ${PICKUP_SCORE - 1} strokes per hole. Lowest total after the round wins!</li>
      </ol>
      <button class="btn btn-go" data-close>Got it!</button>`);
  }

  private buildSetup() {
    const s = $('#screen-setup');
    s.innerHTML = `
      <h2 class="setup-title">Who's playing?</h2>
      <div class="count-row" id="count-row"></div>
      <div id="player-rows"></div>
      <h3>Course</h3>
      <div class="mode-row">
        <button class="btn mode" data-mode="full">Full Course<small>9 holes</small></button>
        <button class="btn mode" data-mode="quick">Quick Round<small>3 random holes</small></button>
      </div>
      <div class="setup-actions">
        <button class="btn" id="btn-back">Back</button>
        <button class="btn btn-big btn-go" id="btn-start">TEE OFF!</button>
      </div>`;
    $('#btn-back').addEventListener('click', () => this.show('title'));
    $('#btn-start').addEventListener('click', () => this.startFromSetup());
    s.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.mode = b.dataset.mode as Settings['mode'];
        this.renderSetup();
      }),
    );
    this.renderSetup();
  }

  private renderSetup() {
    const st = this.settings;
    const cr = $('#count-row');
    cr.innerHTML = '';
    for (let n = 1; n <= 4; n++) {
      const b = el('button', `btn count ${n === st.count ? 'on' : ''}`, `${n}<small>${n === 1 ? 'solo' : 'players'}</small>`);
      b.addEventListener('click', () => {
        st.count = n;
        this.renderSetup();
      });
      cr.appendChild(b);
    }
    const rows = $('#player-rows');
    rows.innerHTML = '';
    for (let i = 0; i < st.count; i++) {
      const row = el('div', 'player-row');
      row.style.setProperty('--pc', st.colors[i]);
      row.innerHTML = `
        <div class="ball-ico" style="--bc:${st.colors[i]}"></div>
        <input maxlength="16" value="${esc(st.names[i] ?? `Player ${i + 1}`)}" aria-label="Player ${i + 1} name" />
        <button class="btn btn-icon dice" aria-label="Random name">🎲</button>
        <div class="swatches"></div>`;
      const input = row.querySelector('input')!;
      input.addEventListener('input', () => {
        st.names[i] = input.value;
        saveSettings(st);
      });
      row.querySelector('.dice')!.addEventListener('click', () => {
        const pool = FUN_NAMES.filter((n) => !st.names.includes(n));
        st.names[i] = pool[Math.floor(Math.random() * pool.length)];
        this.renderSetup();
      });
      const sw = row.querySelector('.swatches')!;
      for (const c of BALL_COLORS) {
        const takenBy = st.colors.slice(0, st.count).indexOf(c);
        const b = el('button', `swatch ${st.colors[i] === c ? 'on' : ''} ${takenBy >= 0 && takenBy !== i ? 'taken' : ''}`);
        b.style.background = c;
        b.setAttribute('aria-label', `colour ${c}`);
        b.addEventListener('click', () => {
          const other = st.colors.indexOf(c);
          if (other >= 0 && other !== i) st.colors[other] = st.colors[i];
          st.colors[i] = c;
          this.renderSetup();
        });
        sw.appendChild(b);
      }
      rows.appendChild(row);
    }
    document.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
    saveSettings(st);
  }

  private startFromSetup() {
    const st = this.settings;
    const players = Array.from({ length: st.count }, (_, i) => ({
      name: (st.names[i] || '').trim() || `Player ${i + 1}`,
      color: st.colors[i],
    }));
    let holes = HOLES;
    if (st.mode === 'quick') {
      const idx = HOLES.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3).sort((a, b) => a - b);
      holes = idx.map((i) => HOLES[i]);
    }
    saveSettings(st);
    this.lastMatch = { players, holes };
    this.show('game');
    this.game.startMatch(players, holes);
  }

  private lastMatch: { players: { name: string; color: string }[]; holes: HoleDef[] } | null = null;

  // ------------------------------------------------------------ HUD

  updateHud() {
    const g = this.game;
    if (!g.holes.length) return;
    const hole = g.hole;
    $('#hud-hole').textContent = `HOLE ${g.holeIdx + 1}/${g.holes.length}`;
    $('#hud-name').textContent = `${THEME_EMOJI[hole.theme] ?? ''} ${hole.name}`;
    $('#hud-par').innerHTML = `PAR<b>${hole.par}</b>`;
    const wrap = $('#hud-players');
    wrap.innerHTML = '';
    g.players.forEach((p, i) => {
      const chip = el('div', `chip ${i === g.current && !p.done ? 'on' : ''} ${p.done ? 'done' : ''}`);
      chip.style.setProperty('--pc', p.color);
      const rel = relPar(p, g.holes);
      chip.innerHTML = `
        <div class="ball-ico" style="--bc:${p.color}"></div>
        <div class="chip-text"><div class="chip-name">${esc(p.name)}</div>
        <div class="chip-sub">${p.done ? (p.scores[g.holeIdx] === PICKUP_SCORE ? 'picked up' : '⛳ in!') : `stroke ${p.strokes}`} · ${fmtRel(rel)}</div></div>`;
      wrap.appendChild(chip);
    });
    document.documentElement.style.setProperty('--sky1', THEMES[hole.theme].sky[0]);
    document.documentElement.style.setProperty('--sky2', THEMES[hole.theme].sky[1]);
  }

  showTurnBanner(p: Player, idx: number) {
    const b = $('#banner');
    b.style.setProperty('--pc', p.color);
    b.innerHTML = `<div class="ball-ico" style="--bc:${p.color}"></div><div><div class="banner-name">${esc(p.name)}</div><div class="banner-sub">${p.strokes === 0 ? 'Tee off!' : `Stroke ${p.strokes + 1}`} · pass the phone!</div></div>`;
    b.dataset.idx = String(idx);
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.hideTurnBanner(), 1600);
  }

  hideTurnBanner() {
    $('#banner').classList.remove('show');
  }

  // ------------------------------------------------------------ overlays

  overlay(html: string, onClose?: () => void, cls = '') {
    const o = $('#overlay');
    const card = $('#overlay-card');
    card.className = `card ${cls}`;
    card.innerHTML = html;
    o.classList.remove('hidden');
    o.classList.remove('pop');
    void o.offsetWidth;
    o.classList.add('pop');
    card.querySelectorAll('[data-close]').forEach((b) =>
      b.addEventListener('click', () => {
        this.closeOverlay();
        onClose?.();
      }),
    );
  }

  closeOverlay() {
    $('#overlay').classList.add('hidden');
  }

  overlayOpen() {
    return !$('#overlay').classList.contains('hidden');
  }

  showHoleIntro(idx: number, count: number, hole: HoleDef, onGo: () => void) {
    this.hideTurnBanner();
    const th = THEMES[hole.theme];
    this.overlay(
      `<div class="intro-num" style="--a:${th.accent}">HOLE ${idx + 1}<span>/${count}</span></div>
       <div class="intro-emoji">${THEME_EMOJI[hole.theme] ?? '⛳'}</div>
       <h2 class="intro-name">${hole.name}</h2>
       <div class="intro-par">PAR ${hole.par}</div>
       <p class="intro-tip">${hole.tip}</p>
       <button class="btn btn-big btn-go" data-close>LET'S GO!</button>`,
      onGo,
      'intro',
    );
  }

  showScorecard(players: Player[], holes: HoleDef[], holeIdx: number, last: boolean, onNext: () => void) {
    const winnerScore = Math.min(...players.map((p) => p.scores[holeIdx] ?? 99));
    const holeWinners = players.filter((p) => p.scores[holeIdx] === winnerScore);
    const headline = players.length === 1
      ? 'Hole complete!'
      : holeWinners.length > 1 ? 'Tied hole!' : `${esc(holeWinners[0].name)} takes the hole!`;
    this.overlay(
      `<h2>${headline}</h2>${this.scoreTable(players, holes, holeIdx)}
       <button class="btn btn-big btn-go" data-close>${last ? 'FINAL RESULTS' : 'NEXT HOLE ▶'}</button>`,
      onNext,
      'scorecard',
    );
  }

  private scoreTable(players: Player[], holes: HoleDef[], upto: number) {
    const head = holes.map((_, i) => `<th class="${i === upto ? 'cur' : ''}">${i + 1}</th>`).join('');
    const par = holes.map((h, i) => `<td class="${i === upto ? 'cur' : ''}">${h.par}</td>`).join('');
    const rows = players
      .map((p) => {
        const cells = holes
          .map((h, i) => {
            const s = p.scores[i];
            if (s === null) return `<td class="${i === upto ? 'cur' : ''}">·</td>`;
            const d = s - h.par;
            const cls = s === 1 ? 'ace' : d < 0 ? 'under' : d > 0 ? 'over' : '';
            return `<td class="${cls} ${i === upto ? 'cur' : ''}">${s}</td>`;
          })
          .join('');
        return `<tr><th class="pn"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</th>${cells}<td class="tot">${total(p)}<small>${fmtRel(relPar(p, holes))}</small></td></tr>`;
      })
      .join('');
    return `<div class="table-wrap"><table class="scores"><tr><th></th>${head}<th>TOT</th></tr>
      <tr class="par"><th class="pn">Par</th>${par}<td class="tot">${holes.reduce((a, h) => a + h.par, 0)}</td></tr>${rows}</table></div>`;
  }

  showFinal(players: Player[], holes: HoleDef[]) {
    const ranked = [...players].sort((a, b) => total(a) - total(b));
    const best = total(ranked[0]);
    const winners = ranked.filter((p) => total(p) === best);
    const aces = players.map((p) => ({ p, n: p.scores.filter((s) => s === 1).length })).filter((x) => x.n > 0);
    let title: string;
    if (players.length === 1) title = `You shot ${best} (${fmtRel(relPar(ranked[0], holes))})`;
    else if (winners.length > 1) title = `It's a tie at ${best}!`;
    else title = `${esc(winners[0].name)} WINS!`;
    const fullRound = holes.length === HOLES.length;
    const prevBest = this.settings.best;
    let record = '';
    if (fullRound && (prevBest === undefined || best < prevBest)) {
      this.settings.best = best;
      saveSettings(this.settings);
      record = `<div class="record">🏆 New course record: ${best}!</div>`;
    } else if (fullRound && prevBest !== undefined) {
      record = `<div class="record dim">Course record: ${prevBest}</div>`;
    }
    const podium = ranked
      .map((p, i) => `<div class="podium-row" style="--pc:${p.color}"><span class="rank">${i === 0 || total(p) === best ? '👑' : `#${i + 1}`}</span><div class="ball-ico" style="--bc:${p.color}"></div><span class="pname">${esc(p.name)}</span><span class="pscore">${total(p)} <small>${fmtRel(relPar(p, holes))}</small></span></div>`)
      .join('');
    this.overlay(
      `<div class="final-title">${title}</div>${record}
       <div class="podium">${podium}</div>
       ${aces.length ? `<div class="aces">${aces.map((a) => `⭐ ${esc(a.p.name)}: ${a.n} hole-in-one${a.n > 1 ? 's' : ''}!`).join('<br>')}</div>` : ''}
       ${this.scoreTable(players, holes, -1)}
       <div class="final-actions">
         <button class="btn" id="btn-menu">Menu</button>
         <button class="btn btn-big btn-go" id="btn-rematch">REMATCH!</button>
       </div>`,
      undefined,
      'final',
    );
    $('#btn-menu').addEventListener('click', () => {
      this.game.quitToMenu();
      this.show('title');
    });
    $('#btn-rematch').addEventListener('click', () => {
      if (!this.lastMatch) return;
      this.closeOverlay();
      this.game.startMatch(this.lastMatch.players, this.lastMatch.holes);
    });
    this.game.fx.confetti(200, 300, 160, 420);
  }

  pause() {
    const g = this.game;
    if (g.paused || this.overlayOpen()) return;
    g.paused = true;
    audio.suspend();
    this.overlay(
      `<h2>Paused</h2>
       <div class="pause-buttons">
         <button class="btn btn-big btn-go" id="p-resume">RESUME</button>
         <button class="btn" id="p-restart">Restart hole</button>
         <button class="btn" id="p-card">Scorecard</button>
         <div class="toggles">
           <button class="btn btn-small" id="p-music">${this.settings.music ? '♪ Music: ON' : '♪ Music: OFF'}</button>
           <button class="btn btn-small" id="p-sfx">${this.settings.sfx ? '🔊 Sound: ON' : '🔇 Sound: OFF'}</button>
         </div>
         <button class="btn btn-danger" id="p-quit">Quit to menu</button>
       </div>`,
      undefined,
      'pause',
    );
    const resume = () => {
      this.closeOverlay();
      g.paused = false;
      audio.resume();
    };
    $('#p-resume').addEventListener('click', resume);
    $('#p-restart').addEventListener('click', () => {
      resume();
      g.restartHole();
    });
    $('#p-card').addEventListener('click', () => {
      this.overlay(`<h2>Scorecard</h2>${this.scoreTable(g.players, g.holes, g.holeIdx)}<button class="btn btn-go" data-close>Back</button>`, () => {
        g.paused = false;
        this.pause();
        g.paused = true;
      });
      g.paused = true;
    });
    $('#p-music').addEventListener('click', (e) => {
      this.settings.music = !this.settings.music;
      audio.setMusic(this.settings.music);
      (e.target as HTMLElement).textContent = this.settings.music ? '♪ Music: ON' : '♪ Music: OFF';
      saveSettings(this.settings);
    });
    $('#p-sfx').addEventListener('click', (e) => {
      this.settings.sfx = !this.settings.sfx;
      audio.setSfx(this.settings.sfx);
      (e.target as HTMLElement).textContent = this.settings.sfx ? '🔊 Sound: ON' : '🔇 Sound: OFF';
      saveSettings(this.settings);
    });
    $('#p-quit').addEventListener('click', () => {
      this.closeOverlay();
      audio.resume();
      audio.stopMusic();
      g.quitToMenu();
      this.show('title');
    });
  }

  /** Android back button. Returns true when handled. */
  back(): boolean {
    const g = this.game;
    if (!$('#screen-setup').classList.contains('hidden')) {
      this.show('title');
      return true;
    }
    if (!$('#hud').classList.contains('hidden')) {
      if (g.paused) {
        this.closeOverlay();
        g.paused = false;
        audio.resume();
      } else if (!this.overlayOpen()) {
        this.pause();
      }
      return true;
    }
    if (this.overlayOpen()) {
      this.closeOverlay();
      return true;
    }
    return false;
  }
}
