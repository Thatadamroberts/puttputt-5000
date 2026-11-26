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
