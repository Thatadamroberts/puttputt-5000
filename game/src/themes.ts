import type { ThemeId } from './types';

export interface Theme {
  id: ThemeId;
  bg: string;
  bg2: string;
  turf: string;
  turf2: string;
  wall: string;
  wallHi: string;
  wallLo: string;
  island: string;
  islandHi: string;
  flag: string;
  accent: string;
  /** Vertical gradient for the DOM chrome behind the canvas. */
  sky: [string, string];
  music: { root: number; scale: number[]; bpm: number; wave: OscillatorType };
}

const MAJOR = [0, 2, 4, 7, 9, 12];
const MINOR = [0, 3, 5, 7, 10, 12];

export const THEMES: Record<ThemeId, Theme> = {
  meadow: {
    id: 'meadow', bg: '#6fc25a', bg2: '#5db34b', turf: '#3fbf4f', turf2: '#36b046',
    wall: '#c98b52', wallHi: '#f0b878', wallLo: '#8a5a2f', island: '#a06a3a', islandHi: '#c98b52',
    flag: '#ff3e6c', accent: '#ffd23f', sky: ['#8fe3ff', '#d8f7ff'],
    music: { root: 60, scale: MAJOR, bpm: 112, wave: 'triangle' },
  },
  windmill: {
    id: 'windmill', bg: '#8fd16a', bg2: '#80c45c', turf: '#45c46a', turf2: '#3cb55f',
    wall: '#e8e2d0', wallHi: '#ffffff', wallLo: '#a89f86', island: '#d3c6a6', islandHi: '#efe4c8',
    flag: '#ff9f1c', accent: '#ff9f1c', sky: ['#9ad7ff', '#fff4d6'],
    music: { root: 62, scale: MAJOR, bpm: 104, wave: 'triangle' },
  },
  pirate: {
    id: 'pirate', bg: '#1f8fc9', bg2: '#2aa4dc', turf: '#3cc07a', turf2: '#34b06f',
    wall: '#8a5a32', wallHi: '#b67c48', wallLo: '#5a3a1e', island: '#e7cf8c', islandHi: '#f6e3a8',
    flag: '#111111', accent: '#ffd23f', sky: ['#4cc3ff', '#b9ecff'],
    music: { root: 57, scale: MINOR, bpm: 120, wave: 'square' },
  },
  candy: {
    id: 'candy', bg: '#ffb3d9', bg2: '#ffc4e1', turf: '#ff7cc0', turf2: '#ff6db6',
    wall: '#ffffff', wallHi: '#ffffff', wallLo: '#e3a0c9', island: '#ffe6f3', islandHi: '#ffffff',
    flag: '#7d4dff', accent: '#5ad1ff', sky: ['#ffd6f0', '#fff1d6'],
    music: { root: 67, scale: MAJOR, bpm: 132, wave: 'sine' },
  },
  haunted: {
    id: 'haunted', bg: '#241a3a', bg2: '#2c2046', turf: '#3f6b4a', turf2: '#386042',
    wall: '#55506b', wallHi: '#8b86a6', wallLo: '#2a2638', island: '#3b3650', islandHi: '#5c5675',
    flag: '#7dffb2', accent: '#c77dff', sky: ['#120b24', '#3a2457'],
    music: { root: 55, scale: [0, 1, 4, 5, 7, 8, 12], bpm: 92, wave: 'triangle' },
  },
  volcano: {
    id: 'volcano', bg: '#3a2622', bg2: '#46302a', turf: '#6b8f3a', turf2: '#617f34',
    wall: '#4b3b36', wallHi: '#7a645a', wallLo: '#241a17', island: '#5a4740', islandHi: '#7a645a',
    flag: '#ffcf33', accent: '#ff5e1a', sky: ['#2a0f0a', '#7a2a12'],
    music: { root: 52, scale: MINOR, bpm: 138, wave: 'sawtooth' },
  },
  space: {
    id: 'space', bg: '#0b0d24', bg2: '#11143a', turf: '#4a5873', turf2: '#435069',
    wall: '#b8c4d9', wallHi: '#eef3ff', wallLo: '#6a7690', island: '#8995ad', islandHi: '#c5cfe3',
    flag: '#5effe1', accent: '#5effe1', sky: ['#05061a', '#1b1050'],
    music: { root: 64, scale: [0, 2, 4, 6, 7, 11, 12], bpm: 100, wave: 'sine' },
  },
  jungle: {
    id: 'jungle', bg: '#1f6b34', bg2: '#22773a', turf: '#7cc04a', turf2: '#72b343',
    wall: '#8c6239', wallHi: '#b88a55', wallLo: '#563a1f', island: '#4f7a2f', islandHi: '#6d9c3f',
    flag: '#ff7a1a', accent: '#ffd23f', sky: ['#1b4d2b', '#4f9a4a'],
    music: { root: 58, scale: [0, 3, 5, 7, 10, 12], bpm: 116, wave: 'triangle' },
  },
  carnival: {
    id: 'carnival', bg: '#e8323f', bg2: '#fff3e0', turf: '#2fbf71', turf2: '#28ad66',
    wall: '#ffd23f', wallHi: '#fff19a', wallLo: '#c99400', island: '#ff4757', islandHi: '#ff7b86',
    flag: '#3b8cff', accent: '#ffd23f', sky: ['#341a6b', '#ff5e7e'],
    music: { root: 65, scale: MAJOR, bpm: 144, wave: 'square' },
  },
  persian: {
    id: 'persian', bg: '#7a1f2b', bg2: '#5a1420', turf: '#3f9e5a', turf2: '#37904f',
    wall: '#1fa6a6', wallHi: '#8ff0e6', wallLo: '#0b4f5f', island: '#f1e4c3', islandHi: '#fff6dc',
    flag: '#d4a017', accent: '#f2c14e', sky: ['#12205e', '#b8862b'],
    // Chahargah-flavoured scale, plucked like a santur
    music: { root: 62, scale: [0, 1, 4, 5, 7, 8, 11, 12], bpm: 96, wave: 'triangle' },
  },
  desert: {
    id: 'desert', bg: '#e9b864', bg2: '#dba653', turf: '#62b84a', turf2: '#58aa42',
    wall: '#d9a75a', wallHi: '#f6d38c', wallLo: '#8f6227', island: '#d9a75a', islandHi: '#f6d38c',
    flag: '#3b8cff', accent: '#ffd23f', sky: ['#ff9f43', '#ffe7a8'],
    music: { root: 57, scale: [0, 1, 4, 5, 7, 8, 10, 12], bpm: 118, wave: 'triangle' },
  },
  arctic: {
    id: 'arctic', bg: '#e3f4ff', bg2: '#cfeaf9', turf: '#bfe6f7', turf2: '#b2ddf0',
    wall: '#ffffff', wallHi: '#ffffff', wallLo: '#86afc9', island: '#e6f6ff', islandHi: '#ffffff',
    flag: '#ff3e6c', accent: '#5ad1ff', sky: ['#0b1d3a', '#3fb8b0'],
    music: { root: 69, scale: [0, 2, 4, 7, 9, 12], bpm: 104, wave: 'sine' },
  },
  reef: {
    id: 'reef', bg: '#0b4f7a', bg2: '#0e5f8f', turf: '#3ec1a6', turf2: '#37b49a',
    wall: '#ff7f6e', wallHi: '#ffb8ad', wallLo: '#a8402f', island: '#ff9a8b', islandHi: '#ffc2b8',
    flag: '#ffd23f', accent: '#ffd23f', sky: ['#03254c', '#1fa2c8'],
    music: { root: 60, scale: [0, 2, 4, 7, 9, 12], bpm: 92, wave: 'sine' },
  },
  western: {
    id: 'western', bg: '#d98b4a', bg2: '#c97a3c', turf: '#7fb04a', turf2: '#74a243',
    wall: '#8a5a32', wallHi: '#b67c48', wallLo: '#4f3119', island: '#a06a3a', islandHi: '#c98b52',
    flag: '#e03131', accent: '#ffd23f', sky: ['#ff8f4a', '#ffe0a3'],
    music: { root: 55, scale: [0, 2, 4, 7, 9, 12], bpm: 126, wave: 'square' },
  },
  factory: {
    id: 'factory', bg: '#3a3f4a', bg2: '#2e323b', turf: '#5d7f8f', turf2: '#54737f',
    wall: '#f2c14e', wallHi: '#ffe08a', wallLo: '#8a6a12', island: '#7d8a99', islandHi: '#a9b4c2',
    flag: '#ff5e1a', accent: '#ffd23f', sky: ['#14161c', '#4b5563'],
    music: { root: 50, scale: [0, 3, 5, 6, 7, 10, 12], bpm: 128, wave: 'sawtooth' },
  },
  castle: {
    id: 'castle', bg: '#6b8f4e', bg2: '#5f8244', turf: '#4caf50', turf2: '#43a047',
    wall: '#a3a3a3', wallHi: '#dadada', wallLo: '#575757', island: '#8d8d8d', islandHi: '#b5b5b5',
    flag: '#3b5bdb', accent: '#ffd23f', sky: ['#3d5f94', '#cfe3ff'],
    music: { root: 55, scale: [0, 2, 3, 5, 7, 8, 10, 12], bpm: 110, wave: 'square' },
  },
  sky: {
    id: 'sky', bg: '#8fd3ff', bg2: '#b5e3ff', turf: '#5cc96b', turf2: '#52bb60',
    wall: '#ffffff', wallHi: '#ffffff', wallLo: '#9dbdd6', island: '#c49a6c', islandHi: '#e0bb8c',
    flag: '#ff9f1c', accent: '#ffd23f', sky: ['#4aa8ff', '#e6f6ff'],
    music: { root: 67, scale: [0, 2, 4, 7, 9, 12], bpm: 100, wave: 'sine' },
  },
  neon: {
    id: 'neon', bg: '#0d0221', bg2: '#1a0640', turf: '#1b1446', turf2: '#211a55',
    wall: '#ff2bd6', wallHi: '#ffc2f5', wallLo: '#4a0a40', island: '#2b1d6b', islandHi: '#4a35a8',
    flag: '#00f0ff', accent: '#00f0ff', sky: ['#0d0221', '#3a0ca3'],
    music: { root: 64, scale: [0, 3, 5, 7, 10, 12], bpm: 140, wave: 'sawtooth' },
  },
  xmas: {
    id: 'xmas', bg: '#b3202a', bg2: '#9c1b24', turf: '#2e9e5b', turf2: '#278f51',
    wall: '#ffffff', wallHi: '#ffffff', wallLo: '#b8b8b8', island: '#8a5a32', islandHi: '#b07a45',
    flag: '#e03131', accent: '#ffd23f', sky: ['#0b2545', '#1d4e89'],
    music: { root: 67, scale: MAJOR, bpm: 132, wave: 'triangle' },
  },
  street: {
    id: 'street', bg: '#5c6370', bg2: '#4b515c', turf: '#58b368', turf2: '#4ea85e',
    wall: '#d9d9d9', wallHi: '#ffffff', wallLo: '#6f6f6f', island: '#9aa0a6', islandHi: '#c4c9ce',
    flag: '#ffd23f', accent: '#ffd23f', sky: ['#1e3a5f', '#87b5e0'],
    music: { root: 60, scale: [0, 2, 3, 5, 7, 10, 12], bpm: 124, wave: 'square' },
  },
  zen: {
    id: 'zen', bg: '#f4e3d7', bg2: '#ead2c2', turf: '#7cbf6a', turf2: '#72b260',
    wall: '#6b4423', wallHi: '#9c6b3c', wallLo: '#3d2412', island: '#8d8d7a', islandHi: '#b0b09a',
    flag: '#e8496f', accent: '#e8496f', sky: ['#ffb7c5', '#fff0f3'],
    music: { root: 62, scale: [0, 2, 5, 7, 9, 12], bpm: 84, wave: 'triangle' },
  },
  kitchen: {
    id: 'kitchen', bg: '#f5f0e6', bg2: '#e1d8c6', turf: '#55b86e', turf2: '#4dab65',
    wall: '#c0c6cc', wallHi: '#eef2f5', wallLo: '#5f6870', island: '#a06a3a', islandHi: '#c98b52',
    flag: '#e03131', accent: '#ffb13a', sky: ['#ffcf9f', '#fff5e6'],
    music: { root: 65, scale: MAJOR, bpm: 138, wave: 'square' },
  },
  hive: {
    id: 'hive', bg: '#f7b733', bg2: '#eba21a', turf: '#8cc152', turf2: '#82b44b',
    wall: '#e8a317', wallHi: '#ffd56b', wallLo: '#8a5a00', island: '#f5b81c', islandHi: '#ffd56b',
    flag: '#3b2a1a', accent: '#3b2a1a', sky: ['#ffb300', '#fff3c4'],
    music: { root: 64, scale: MAJOR, bpm: 120, wave: 'triangle' },
  },
  lab: {
    id: 'lab', bg: '#1d2b2a', bg2: '#16211f', turf: '#9fb8c4', turf2: '#93aebb',
    wall: '#7d8a99', wallHi: '#c5ced8', wallLo: '#333d48', island: '#546170', islandHi: '#7d8a99',
    flag: '#7dff5a', accent: '#7dff5a', sky: ['#0f2027', '#2c5364'],
    music: { root: 57, scale: [0, 1, 3, 6, 7, 8, 11, 12], bpm: 108, wave: 'sawtooth' },
  },
  tornado: {
    id: 'tornado', bg: '#7f9152', bg2: '#718348', turf: '#9ccc65', turf2: '#90c058',
    wall: '#8d6e63', wallHi: '#bcaaa4', wallLo: '#4e342e', island: '#a1887f', islandHi: '#c8b6ae',
    flag: '#ff7043', accent: '#ffca28', sky: ['#37474f', '#90a4ae'],
    music: { root: 55, scale: [0, 2, 3, 5, 7, 8, 10, 12], bpm: 116, wave: 'triangle' },
  },
  rock: {
    id: 'rock', bg: '#1a1a2e', bg2: '#16213e', turf: '#2f3e46', turf2: '#2a3840',
    wall: '#e94560', wallHi: '#ff8fa3', wallLo: '#6a1526', island: '#0f3460', islandHi: '#1f4f8a',
    flag: '#ffd23f', accent: '#ffd23f', sky: ['#0f0c29', '#302b63'],
    music: { root: 52, scale: [0, 3, 5, 6, 7, 10, 12], bpm: 150, wave: 'sawtooth' },
  },
  toy: {
    id: 'toy', bg: '#ffe8a3', bg2: '#ffd97a', turf: '#5ec26a', turf2: '#55b560',
    wall: '#3b8cff', wallHi: '#9cc4ff', wallLo: '#1d4fa3', island: '#ff3e6c', islandHi: '#ff8fab',
    flag: '#ffd23f', accent: '#ff3e6c', sky: ['#7ec8ff', '#fff3c4'],
    music: { root: 72, scale: MAJOR, bpm: 120, wave: 'triangle' },
  },
  tiki: {
    id: 'tiki', bg: '#1fa3c9', bg2: '#38b6d6', turf: '#f0d58c', turf2: '#e8cb7c',
    wall: '#8a5a32', wallHi: '#c08850', wallLo: '#4f3119', island: '#b5823c', islandHi: '#d9a35a',
    flag: '#ff5e7e', accent: '#ffd23f', sky: ['#ff7e5f', '#feb47b'],
    music: { root: 65, scale: [0, 2, 4, 7, 9, 12], bpm: 112, wave: 'triangle' },
  },
  alien: {
    id: 'alien', bg: '#3f6b2a', bg2: '#355d23', turf: '#c9b458', turf2: '#bea94e',
    wall: '#8d6e63', wallHi: '#bcaaa4', wallLo: '#4e342e', island: '#a1887f', islandHi: '#c8b6ae',
    flag: '#7dff5a', accent: '#7dff5a', sky: ['#0b1d3a', '#3a5f3a'],
    music: { root: 57, scale: [0, 1, 4, 6, 7, 10, 12], bpm: 104, wave: 'sine' },
  },
  raceway: {
    id: 'raceway', bg: '#4caf50', bg2: '#43a047', turf: '#4a4f57', turf2: '#454a51',
    wall: '#ffffff', wallHi: '#ffffff', wallLo: '#9aa0a6', island: '#2fbf71', islandHi: '#5ad68f',
    flag: '#ffffff', accent: '#e03131', sky: ['#4aa8ff', '#d6efff'],
    music: { root: 62, scale: [0, 2, 4, 5, 7, 9, 12], bpm: 156, wave: 'square' },
  },
  board: {
    id: 'board', bg: '#7a4a26', bg2: '#6b3f1f', turf: '#f3e3c3', turf2: '#d9534f',
    wall: '#5a3418', wallHi: '#8a5a32', wallLo: '#2e1a0c', island: '#e8a35a', islandHi: '#f6c78a',
    flag: '#3b8cff', accent: '#ffd23f', sky: ['#b36b3a', '#f3e3c3'],
    music: { root: 60, scale: MAJOR, bpm: 118, wave: 'triangle' },
  },
  maze: {
    id: 'maze', bg: '#e8dcc0', bg2: '#d9cba8', turf: '#8fbf6a', turf2: '#84b360',
    wall: '#2f7a35', wallHi: '#58a85c', wallLo: '#174d1d', island: '#f1ead8', islandHi: '#ffffff',
    flag: '#d4a017', accent: '#d4a017', sky: ['#5b8bd6', '#f1ead8'],
    music: { root: 57, scale: [0, 2, 3, 5, 7, 8, 10, 12], bpm: 100, wave: 'triangle' },
  },
  fairy: {
    id: 'fairy', bg: '#2e4d3a', bg2: '#27432f', turf: '#6fc28a', turf2: '#64b47e',
    wall: '#b88cff', wallHi: '#e2ccff', wallLo: '#5a3a8f', island: '#8a6440', islandHi: '#b08a60',
    flag: '#ff9ef5', accent: '#ff9ef5', sky: ['#1b1040', '#5a3a8f'],
    music: { root: 69, scale: [0, 2, 4, 6, 7, 9, 11, 12], bpm: 92, wave: 'sine' },
  },
  planets: {
    id: 'planets', bg: '#140a33', bg2: '#1d0f45', turf: '#2c2366', turf2: '#271f5c',
    wall: '#9b8cff', wallHi: '#d6ceff', wallLo: '#3f348f', island: '#4a3fa0', islandHi: '#6e62c8',
    flag: '#ffd23f', accent: '#5effe1', sky: ['#0a0520', '#3a1f7a'],
    music: { root: 60, scale: [0, 2, 4, 7, 9, 11, 12], bpm: 96, wave: 'sine' },
  },
  piano: {
    id: 'piano', bg: '#1b1b1f', bg2: '#25252b', turf: '#7a1f2b', turf2: '#701c27',
    wall: '#d4a017', wallHi: '#ffe08a', wallLo: '#6b5108', island: '#f8f9fa', islandHi: '#ffffff',
    flag: '#d4a017', accent: '#d4a017', sky: ['#121216', '#3a2a10'],
    music: { root: 60, scale: [0, 2, 4, 5, 7, 9, 11, 12], bpm: 108, wave: 'triangle' },
  },
  clock: {
    id: 'clock', bg: '#3b2a1a', bg2: '#33231a', turf: '#5c7a5a', turf2: '#557253',
    wall: '#b8860b', wallHi: '#f2c14e', wallLo: '#5c4305', island: '#8a6440', islandHi: '#b08a60',
    flag: '#e03131', accent: '#f2c14e', sky: ['#2a1d10', '#7a5a2a'],
    music: { root: 58, scale: [0, 2, 3, 5, 7, 9, 10, 12], bpm: 120, wave: 'square' },
  },
};

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
