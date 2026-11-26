export interface V {
  x: number;
  y: number;
}

export type Pt = [number, number];

export type ThemeId =
  | 'meadow'
  | 'windmill'
  | 'pirate'
  | 'candy'
  | 'haunted'
  | 'volcano'
  | 'space'
  | 'jungle'
  | 'carnival'
  | 'persian'
  | 'desert'
  | 'arctic'
  | 'reef'
  | 'western'
  | 'factory'
  | 'castle'
  | 'sky'
  | 'neon';

export type Shape =
  | { rect: [number, number, number, number] }
  | { circle: [number, number, number] }
  | { poly: Pt[] };

export type ZoneType =
  | 'sand'
  | 'mud'
  | 'ice'
  | 'water'
  | 'lava'
  | 'boost'
  | 'slope'
  | 'conveyor'
  | 'bridge'
  | 'void';

export interface ZoneDef {
  type: ZoneType;
  shape: Shape;
  /** Direction for boost / slope / conveyor (normalised at compile time). */
  dir?: Pt;
  /** Acceleration (boost, slope) or current speed (conveyor). */
  strength?: number;
}

export interface IslandDef {
  pts: Pt[];
  style?:
    | 'plain' | 'rock' | 'hedge' | 'stone' | 'candy' | 'metal' | 'log' | 'stripe' | 'hidden'
    | 'tile' | 'ice' | 'sandstone' | 'castle' | 'neon' | 'fountain' | 'crate' | 'coral';
}

export interface WallDef {
  a: Pt;
  b: Pt;
  style?: 'licorice' | 'plank' | 'fence' | 'metal' | 'bamboo' | 'stripe' | 'neon' | 'hedge';
}

export interface BumperDef {
  p: Pt;
  r: number;
  /** Extra outward speed added on contact. */
  kick?: number;
  style?:
    | 'flower' | 'gumdrop' | 'mushroom' | 'asteroid' | 'tomb' | 'rock' | 'ball' | 'barrel' | 'egg' | 'pumpkin'
    | 'fountain' | 'rose' | 'snowman' | 'cactus' | 'bubble' | 'neon' | 'pot' | 'coral' | 'shield' | 'pomegranate';
  color?: string;
}

export type ObstacleDef =
  | { type: 'windmill'; hub: Pt; door: [Pt, Pt]; body: [number, number, number, number]; speed: number; bladeLen: number }
  | { type: 'spinner'; c: Pt; len: number; arms: number; speed: number; style?: 'plain' | 'clown' | 'log' | 'octopus' | 'gear' | 'neon' }
  | {
      type: 'mover';
      size: [number, number];
      from: Pt;
      to: Pt;
      period: number;
      phase?: number;
      style: 'ship' | 'tomb' | 'block' | 'tongue' | 'airlock' | 'carpet' | 'scarab' | 'penguin' | 'cart' | 'piston' | 'knight' | 'fish';
    }
  | { type: 'boulder'; r: number; from: Pt; to: Pt; period: number; phase?: number; style?: 'rock' | 'tumbleweed' | 'stone' | 'snowball' }
  | { type: 'orbiter'; c: Pt; orbit: number; r: number; speed: number; phase?: number }
  | { type: 'jaws'; a: Pt; b: Pt; period: number; phase?: number; style: 'dino' | 'airlock' | 'clam' | 'saloon' | 'drawbridge' | 'ice' }
  | { type: 'portal'; a: Pt; b: Pt; r?: number; color?: string }
  | { type: 'blackhole'; c: Pt; R: number; core: number; strength: number };

export interface DecorDef {
  k: string;
  x: number;
  y: number;
  s?: number;
  r?: number;
  c?: string;
  /** Draw above the balls (e.g. facades, canopies). */
  over?: boolean;
}

export interface HoleDef {
  name: string;
  theme: ThemeId;
  par: number;
  tip: string;
  tee: Pt;
  cup: Pt;
  outer: Pt[];
  /** Additional disconnected playable areas (reachable e.g. via portals). */
  extraAreas?: { outer: Pt[] }[];
  islands?: IslandDef[];
  walls?: WallDef[];
  bumpers?: BumperDef[];
  zones?: ZoneDef[];
  obstacles?: ObstacleDef[];
  decor?: DecorDef[];
  /** Rolling friction on the base turf (units / s^2). */
  friction?: number;
}

export const WORLD_W = 400;
export const WORLD_H = 720;
