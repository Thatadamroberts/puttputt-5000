// DOM menus, HUD and overlays.
import type { HoleDef } from './types';
import { BACK9, BONUS9, EXTRA9, FRONT9, HOLES } from './holes';
import { THEMES } from './themes';
import { audio } from './audio';
import { type Game, type Player, type Rules, MAX_STROKE_CHOICES } from './game';
import type { NightMode } from './lighting';

export const BALL_COLORS = ['#ff3e6c', '#3b8cff', '#ffd23f', '#2fdd6f', '#b45cff', '#ff8c1a', '#20e3d2', '#f8f9fa'];
const FUN_NAMES = [
  'Tee Rex', 'Bogey Bandit', 'Sir Putts-a-Lot', 'Captain Putt', 'Hole Patrol', 'Lil’ Birdie', 'Fairway Fran',
  'Putt Pirate', 'Mister Mulligan', 'Wacky Wedge', 'Duchess of Divots', 'Chip Happens', 'Grip It', 'The Puttfather',
];
const THEME_EMOJI: Record<string, string> = {
  meadow: '🌼', windmill: '🌷', pirate: '🏴‍☠️', candy: '🍭', haunted: '👻', volcano: '🌋', space: '🚀', jungle: '🦖', carnival: '🤡',
  persian: '🕌', desert: '🐫', arctic: '🐧', reef: '🐠', western: '🤠', factory: '🤖', castle: '🏰', sky: '🎈', neon: '🕹️',
  xmas: '🎄', street: '🚗', zen: '🌸', kitchen: '🍳', hive: '🐝', lab: '🧪', tornado: '🌪️', rock: '🎸', toy: '🚂',
  tiki: '🏝️', alien: '🛸', raceway: '🏎️', board: '🎲', maze: '🏛️', fairy: '🍄', planets: '🪐', piano: '🎹', clock: '⏰',
};

type CourseMode = 'front' | 'back' | 'bonus' | 'extra' | 'all36' | 'quick';
const COURSES: { mode: CourseMode; label: string; sub: string }[] = [
  { mode: 'front', label: 'Front 9', sub: 'holes 1–9' },
  { mode: 'back', label: 'Back 9', sub: 'holes 10–18' },
  { mode: 'bonus', label: 'Bonus 9', sub: 'holes 19–27' },
  { mode: 'extra', label: 'Extra 9', sub: 'holes 28–36' },
  { mode: 'all36', label: 'Full 36', sub: 'the whole lot!' },
  { mode: 'quick', label: 'Quick 3', sub: 'random holes' },
];

interface Settings {
  count: number;
  names: string[];
  colors: string[];
  mode: CourseMode;
  music: boolean;
  sfx: boolean;
  penalties: boolean;
  maxStrokes: number | null;
  records: Partial<Record<CourseMode, number>>;
  night: NightMode;
}

const NIGHT_LABEL: Record<NightMode, string> = { off: '🌙 Night: OFF', on: '🌙 Night: ON', auto: '🌙 Night: AUTO' };
const NEXT_NIGHT: Record<NightMode, NightMode> = { off: 'on', on: 'auto', auto: 'off' };

const KEY = 'puttputt5000';

function loadSettings(): Settings {
  const def: Settings = {
    count: 2, names: ['Tee Rex', 'Bogey Bandit', 'Captain Putt', 'Hole Patrol'], colors: BALL_COLORS.slice(0, 4),
    mode: 'front', music: true, sfx: true, penalties: true, maxStrokes: 6, records: {}, night: 'off',
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // migrate the v1 settings ('full' course + single best score)
      if (saved.mode === 'full') saved.mode = 'front';
      // v2 'all' meant 18 holes; that course no longer exists, so its record is dropped
      if (saved.mode === 'all') saved.mode = 'all36';
      if (saved.records) delete saved.records.all;
      // the 27-hole course grew to 36 holes, so its record no longer applies
      if (saved.mode === 'all27') saved.mode = 'all36';
      if (saved.records) delete saved.records.all27;
      if (typeof saved.best === 'number') saved.records = { front: saved.best, ...(saved.records ?? {}) };
      delete saved.best;
      return { ...def, ...saved };
    }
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
const fmtMax = (m: number | null) => (m === null ? 'No limit' : `${m}`);

function rulesText(r: Rules) {
  return `${r.penalties ? 'Penalty strokes ON' : 'No penalty strokes'} · Max shots: ${fmtMax(r.maxStrokes)}`;
}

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
    game.setNightMode(this.settings.night);
    this.buildTitle();
    this.buildSetup();
    $('#btn-pause').addEventListener('click', () => this.pause());
    // quick in-game day/night flip
    $('#btn-night').addEventListener('click', () => this.setNight(this.game.isNight ? 'off' : 'on'));
    this.syncNightButton();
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
        <button class="btn btn-small" id="btn-night-title"></button>
      </div>
      <div class="title-foot">36 bonkers holes · windmills · pirates · ghosts · lava · dinos · a Persian garden · castles · neon pinball · Santa's workshop · lasers · a tornado · tides · UFOs · a hedge maze · piano keys · a clock tower</div>`;
    $('#btn-play').addEventListener('click', () => this.show('setup'));
    $('#btn-how').addEventListener('click', () => this.howTo());
    const sync = () => {
      $('#btn-music').textContent = this.settings.music ? '♪ Music: ON' : '♪ Music: OFF';
      $('#btn-sfx').textContent = this.settings.sfx ? '🔊 Sound: ON' : '🔇 Sound: OFF';
      $('#btn-night-title').textContent = NIGHT_LABEL[this.settings.night];
    };
    $('#btn-night-title').addEventListener('click', () => {
      this.setNight(NEXT_NIGHT[this.settings.night]);
      sync();
    });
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
        <li>Water, lava, black holes and open sky put you back where you shot from${this.settings.penalties ? ' and cost <b>+1 stroke</b>' : ' (penalty strokes are <b>off</b>)'}.</li>
        <li>${this.settings.maxStrokes === null ? 'No shot limit per hole' : `Max ${this.settings.maxStrokes} shots per hole, then you're picked up and score ${this.settings.maxStrokes + 1}`}. Change both under <b>House Rules</b>. Lowest total wins!</li>
        <li>A ring marks where your finger went down; the band shows how far you've pulled.</li>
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
        ${COURSES.map((c) => `<button class="btn mode" data-mode="${c.mode}">${c.label}<small>${c.sub}</small></button>`).join('')}
      </div>
      <h3>House Rules</h3>
      <div class="rules">
        <div class="rule-row">
          <div class="rule-label">Penalty strokes<small>+1 for water, lava, black hole, falling off</small></div>
          <div class="seg" id="seg-pen">
            <button class="btn seg-btn" data-pen="1">On</button>
            <button class="btn seg-btn" data-pen="0">Off</button>
          </div>
        </div>
        <div class="rule-row col">
          <div class="rule-label">Max shots per hole<small>after that you're picked up (max + 1)</small></div>
          <div class="seg" id="seg-max">
            ${MAX_STROKE_CHOICES.map((m) => `<button class="btn seg-btn" data-max="${m ?? 'none'}">${m === null ? '∞' : m}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="setup-actions">
        <button class="btn" id="btn-back">Back</button>
        <button class="btn btn-big btn-go" id="btn-start">TEE OFF!</button>
      </div>`;
    $('#btn-back').addEventListener('click', () => this.show('title'));
    $('#btn-start').addEventListener('click', () => this.startFromSetup());
    s.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.mode = b.dataset.mode as CourseMode;
        this.renderSetup();
      }),
    );
    s.querySelectorAll<HTMLButtonElement>('[data-pen]').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.penalties = b.dataset.pen === '1';
        this.renderSetup();
      }),
    );
    s.querySelectorAll<HTMLButtonElement>('[data-max]').forEach((b) =>
      b.addEventListener('click', () => {
        this.settings.maxStrokes = b.dataset.max === 'none' ? null : Number(b.dataset.max);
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
    document.querySelectorAll<HTMLButtonElement>('[data-pen]').forEach((b) => b.classList.toggle('on', (b.dataset.pen === '1') === st.penalties));
    document.querySelectorAll<HTMLButtonElement>('[data-max]').forEach((b) =>
      b.classList.toggle('on', (b.dataset.max === 'none' ? null : Number(b.dataset.max)) === st.maxStrokes),
    );
    saveSettings(st);
  }

  private startFromSetup() {
    const st = this.settings;
    const players = Array.from({ length: st.count }, (_, i) => ({
      name: (st.names[i] || '').trim() || `Player ${i + 1}`,
      color: st.colors[i],
    }));
    let holes = st.mode === 'back' ? BACK9 : st.mode === 'bonus' ? BONUS9 : st.mode === 'extra' ? EXTRA9 : st.mode === 'all36' ? HOLES : FRONT9;
    if (st.mode === 'quick') {
      const idx = HOLES.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3).sort((a, b) => a - b);
      holes = idx.map((i) => HOLES[i]);
    }
    saveSettings(st);
    const rules: Rules = { penalties: st.penalties, maxStrokes: st.maxStrokes };
    this.lastMatch = { players, holes, rules, mode: st.mode };
    this.show('game');
    this.game.startMatch(players, holes, rules);
  }

  private lastMatch: { players: { name: string; color: string }[]; holes: HoleDef[]; rules: Rules; mode: CourseMode } | null = null;

  // ------------------------------------------------------------ HUD

  updateHud() {
    const g = this.game;
    if (!g.holes.length) return;
    const hole = g.hole;
    $('#hud-hole').textContent = `HOLE ${HOLES.indexOf(hole) + 1} · ${g.holeIdx + 1} of ${g.holes.length}`;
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
        <div class="chip-sub">${p.done ? (p.pickedUp[g.holeIdx] ? 'picked up' : '⛳ in!') : `stroke ${p.strokes}${g.rules.maxStrokes !== null ? `/${g.rules.maxStrokes}` : ''}`} · ${fmtRel(rel)}</div></div>`;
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
      `<div class="intro-num" style="--a:${th.accent}">HOLE ${HOLES.indexOf(hole) + 1}<span> · ${idx + 1} of ${count}</span></div>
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

  /** Scorecard; rounds longer than 9 holes are split into OUT / IN tables. */
  private scoreTable(players: Player[], holes: HoleDef[], upto: number) {
    const chunks: number[][] = [];
    for (let i = 0; i < holes.length; i += 9) chunks.push(holes.map((_, k) => k).slice(i, i + 9));
    const split = chunks.length > 1;
    const sumRange = (p: Player, idx: number[]) => idx.reduce((a, i) => a + (p.scores[i] ?? 0), 0);
    const tables = chunks.map((idx, ci) => {
      const last = ci === chunks.length - 1;
      const label = split ? (['OUT', 'IN', 'BONUS', 'EXTRA'][ci] ?? `#${ci + 1}`) : 'TOT';
      const head = idx.map((i) => `<th class="${i === upto ? 'cur' : ''}">${HOLES.indexOf(holes[i]) + 1}</th>`).join('');
      const par = idx.map((i) => `<td class="${i === upto ? 'cur' : ''}">${holes[i].par}</td>`).join('');
      const parSum = idx.reduce((a, i) => a + holes[i].par, 0);
      const rows = players
        .map((p) => {
          const cells = idx
            .map((i) => {
              const s = p.scores[i];
              const cur = i === upto ? 'cur' : '';
              if (s === null) return `<td class="${cur}">·</td>`;
              const d = s - holes[i].par;
              const cls = p.pickedUp[i] ? 'pick' : s === 1 ? 'ace' : d < 0 ? 'under' : d > 0 ? 'over' : '';
              return `<td class="${cls} ${cur}">${s}</td>`;
            })
            .join('');
          const sub = split ? `<td class="tot">${sumRange(p, idx)}</td>` : '';
          const grand = last ? `<td class="tot">${total(p)}<small>${fmtRel(relPar(p, holes))}</small></td>` : split ? '<td class="tot blank"></td>' : '';
          return `<tr><th class="pn"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</th>${cells}${sub}${grand}</tr>`;
        })
        .join('');
      const subHead = split ? `<th>${label}</th>` : '';
      const grandHead = last || split ? `<th>TOT</th>` : '';
      const subPar = split ? `<td class="tot">${parSum}</td>` : '';
      const grandPar = last ? `<td class="tot">${holes.reduce((a, h) => a + h.par, 0)}</td>` : split ? '<td class="tot blank"></td>' : '';
      return `<div class="table-wrap"><table class="scores"><tr><th></th>${head}${subHead}${grandHead}</tr>
        <tr class="par"><th class="pn">Par</th>${par}${subPar}${grandPar}</tr>${rows}</table></div>`;
    });
    const legend = players.some((p) => p.pickedUp.some(Boolean)) ? '<div class="legend"><span class="pick-key"></span> picked up at the shot limit</div>' : '';
    return tables.join('') + legend;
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
    const mode = this.lastMatch?.mode ?? 'front';
    const rules = this.game.rules;
    // records only count for fixed courses under the standard rules
    const recordable = mode !== 'quick' && rules.penalties && rules.maxStrokes === 6;
    const prevBest = this.settings.records[mode];
    const courseName = COURSES.find((c) => c.mode === mode)?.label ?? '';
    let record = '';
    if (recordable && (prevBest === undefined || best < prevBest)) {
      this.settings.records[mode] = best;
      saveSettings(this.settings);
      record = `<div class="record">🏆 New ${courseName} record: ${best}!</div>`;
    } else if (recordable && prevBest !== undefined) {
      record = `<div class="record dim">${courseName} record: ${prevBest}</div>`;
    } else if (!recordable && mode !== 'quick') {
      record = `<div class="record dim">House rules on: ${rulesText(rules)}</div>`;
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
      let holes = this.lastMatch.holes;
      if (this.lastMatch.mode === 'quick') {
        const idx = HOLES.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3).sort((a, b) => a - b);
        holes = idx.map((i) => HOLES[i]);
        this.lastMatch.holes = holes;
      }
      this.game.startMatch(this.lastMatch.players, holes, this.lastMatch.rules);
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
       <div class="rules-note">🏠 ${rulesText(g.rules)}</div>
       <div class="pause-buttons">
         <button class="btn btn-big btn-go" id="p-resume">RESUME</button>
         <button class="btn" id="p-restart">Restart hole</button>
         <button class="btn" id="p-card">Scorecard</button>
         <div class="toggles">
           <button class="btn btn-small" id="p-music">${this.settings.music ? '♪ Music: ON' : '♪ Music: OFF'}</button>
           <button class="btn btn-small" id="p-sfx">${this.settings.sfx ? '🔊 Sound: ON' : '🔇 Sound: OFF'}</button>
         </div>
         <button class="btn btn-small" id="p-night">${NIGHT_LABEL[this.settings.night]}</button>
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
    $('#p-night').addEventListener('click', (e) => {
      this.setNight(NEXT_NIGHT[this.settings.night]);
      (e.target as HTMLElement).textContent = NIGHT_LABEL[this.settings.night];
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

  setNight(mode: NightMode) {
    this.settings.night = mode;
    this.game.setNightMode(mode);
    saveSettings(this.settings);
    this.syncNightButton();
  }

  private syncNightButton() {
    const night = this.game.isNight;
    const b = $('#btn-night');
    b.textContent = night ? '☀️' : '🌙';
    b.setAttribute('aria-label', night ? 'Switch to day' : 'Switch to night');
  }

  /** Android back button. Returns true when handled. */
  back(): boolean {
    const g = this.game;
    if (g.replay?.open) {
      g.replay.close();
      return true;
    }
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
