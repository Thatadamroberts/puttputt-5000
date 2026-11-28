import '@fontsource/lilita-one/400.css';
import './style.css';
import { Game } from './game';
import { UI } from './ui';
import { audio } from './audio';
import { HOLES } from './holes';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game(canvas);
const ui = new UI(game);

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const hud = document.getElementById('hud')!;
  const inGame = !hud.classList.contains('hidden');
  const top = inGame ? hud.getBoundingClientRect().height + 4 : 0;
  game.renderer.resize(w, h, dpr, top, inGame ? 10 : 0);
}
ui.onLayout = layout;
window.addEventListener('resize', layout);
layout();

// attract mode: cycle holes behind the title screen
let attract = 0;
game.setAttractHole(attract);
setInterval(() => {
  if (game.phase === 'idle') game.setAttractHole(++attract % HOLES.length);
}, 6000);

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  game.update(dt);
  if (!game.replay?.open) game.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.suspend();
    if (game.phase !== 'idle' && game.phase !== 'replay' && !game.paused) ui.pause();
  } else if (!game.paused) {
    audio.resume();
  }
});

// Hook for the Android back button (called from the native shell).
(window as unknown as { __onBack: () => boolean }).__onBack = () => ui.back();

// expose for automated tests
(window as unknown as { __game: Game; __holes: typeof HOLES }).__game = game;
(window as unknown as { __holes: typeof HOLES }).__holes = HOLES;

document.fonts?.load('20px "Lilita One"').then(() => layout());
