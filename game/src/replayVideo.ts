// Turning an instant replay into a shareable vertical video: a 1080×1920 "director" canvas
// composites the 3D view with titles and branding, MediaRecorder encodes it with the game's sound,
// and the Android app (or the Web Share API) hands it to TikTok, Instagram, WhatsApp, Photos…

export const VIDEO_W = 1080;
export const VIDEO_H = 1920;
const END_CARD_SECONDS = 1.6;

export interface VideoInfo {
  title: string; // "HOLE IN ONE!" / "EAGLE!"
  titleColor: string;
  name: string;
  playerColor: string;
  hole: string;
  holeNo: number;
}

export interface VideoResult {
  blob: Blob;
  mime: string;
  ext: 'mp4' | 'webm';
}

/** Native helper exposed by the Android shell as `window.AndroidBridge`. */
export interface VideoBridge {
  beginVideo(name: string, mime: string): boolean;
  appendVideo(b64: string): boolean;
  shareVideo(text: string): boolean;
  saveVideo(): boolean;
  canSaveVideo(): boolean;
}

const MIME_PREFS: { mime: string; ext: 'mp4' | 'webm' }[] = [
  { mime: 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', ext: 'mp4' },
  { mime: 'video/mp4;codecs=avc1,mp4a', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
];

/** Best recording format: MP4 (what social apps like best) when available, else WebM. */
export function pickMime(isSupported: (m: string) => boolean): { mime: string; ext: 'mp4' | 'webm' } | null {
  for (const p of MIME_PREFS) {
    try {
      if (isSupported(p.mime)) return p;
    } catch {
      /* ignore */
    }
  }
  return null;
}

/**
 * Split bytes into base64 strings for the Android bridge. Chunk sizes are multiples of 3 bytes so
 * every piece decodes on its own (no padding in the middle of the stream).
 */
export function base64Chunks(bytes: Uint8Array, chunkBytes = 384 * 1024): string[] {
  const size = Math.max(3, chunkBytes - (chunkBytes % 3));
  const out: string[] = [];
  for (let off = 0; off < bytes.length; off += size) {
    const part = bytes.subarray(off, Math.min(bytes.length, off + size));
    let bin = '';
    for (let i = 0; i < part.length; i += 0x8000) bin += String.fromCharCode(...part.subarray(i, i + 0x8000));
    out.push(btoa(bin));
  }
  return out;
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype &&
    pickMime((m) => MediaRecorder.isTypeSupported(m)) !== null;
}

function bridge(): VideoBridge | null {
  const b = (globalThis as unknown as { AndroidBridge?: Partial<VideoBridge> }).AndroidBridge;
  return b && typeof b.beginVideo === 'function' ? (b as VideoBridge) : null;
}

export function fileName(info: VideoInfo, ext: string): string {
  const slug = `${info.title}-${info.hole}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `puttputt5000-${slug}.${ext}`;
}

export function shareText(info: VideoInfo): string {
  return `${info.title} ${info.name} on hole ${info.holeNo}, ${info.hole}, in Putt Putt 5000 ⛳`;
}

async function sendToBridge(b: VideoBridge, v: VideoResult, info: VideoInfo): Promise<boolean> {
  if (!b.beginVideo(fileName(info, v.ext), v.mime.split(';')[0])) return false;
  const bytes = new Uint8Array(await v.blob.arrayBuffer());
  for (const chunk of base64Chunks(bytes)) if (!b.appendVideo(chunk)) return false;
  return true;
}

function download(v: VideoResult, info: VideoInfo) {
  const url = URL.createObjectURL(v.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName(info, v.ext);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Open the share sheet with the replay video. */
export async function shareVideo(v: VideoResult, info: VideoInfo): Promise<'shared' | 'downloaded' | 'failed'> {
  const b = bridge();
  if (b) return (await sendToBridge(b, v, info)) && b.shareVideo(shareText(info)) ? 'shared' : 'failed';
  const file = new File([v.blob], fileName(info, v.ext), { type: v.mime.split(';')[0] });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Putt Putt 5000', text: shareText(info) });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  download(v, info);
  return 'downloaded';
}

/** Can the video go straight into the phone's gallery? */
export function canSaveToGallery(): boolean {
  const b = bridge();
  return b ? b.canSaveVideo() : true; // browsers fall back to a download
}

export async function saveVideo(v: VideoResult, info: VideoInfo): Promise<'saved' | 'downloaded' | 'failed'> {
  const b = bridge();
  if (b) return (await sendToBridge(b, v, info)) && b.saveVideo() ? 'saved' : 'failed';
  download(v, info);
  return 'downloaded';
}

// ------------------------------------------------------------------ recorder

const FONT = '"Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif';

export class ReplayRecorder {
  readonly director: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private fmt: { mime: string; ext: 'mp4' | 'webm' } | null = null;
  private t0 = 0;
  private sunkAt = -1;
  private endAt = -1;
  private done: Promise<VideoResult | null> | null = null;
  private resolveDone: ((v: VideoResult | null) => void) | null = null;
  private lastSrc: HTMLCanvasElement | null = null;
  private endTimer = 0;

  constructor(private info: VideoInfo, private audio: MediaStream | null) {
    this.director = document.createElement('canvas');
    this.director.width = VIDEO_W;
    this.director.height = VIDEO_H;
    this.ctx = this.director.getContext('2d')!;
  }

  /** Begin recording. Returns false when this device can't record video. */
  start(): boolean {
    if (!canRecord()) return false;
    this.fmt = pickMime((m) => MediaRecorder.isTypeSupported(m));
    if (!this.fmt) return false;
    const stream = this.director.captureStream(30);
    for (const tr of this.audio?.getAudioTracks() ?? []) stream.addTrack(tr);
    try {
      this.rec = new MediaRecorder(stream, { mimeType: this.fmt.mime, videoBitsPerSecond: 9_000_000, audioBitsPerSecond: 128_000 });
    } catch {
      try {
        this.rec = new MediaRecorder(stream);
      } catch {
        return false;
      }
    }
    this.done = new Promise((res) => (this.resolveDone = res));
    this.rec.ondataavailable = (e) => {
      if (e.data && e.data.size) this.chunks.push(e.data);
    };
    this.rec.onstop = () => {
      const mime = this.rec?.mimeType || this.fmt!.mime;
      const blob = new Blob(this.chunks, { type: mime.split(';')[0] });
      this.resolveDone?.(blob.size ? { blob, mime, ext: mime.includes('mp4') ? 'mp4' : 'webm' } : null);
    };
    this.paint(null);
    this.rec.start(500);
    this.t0 = performance.now();
    return true;
  }

  get recording(): boolean {
    return !!this.rec && this.rec.state === 'recording';
  }

  /** The ball has dropped: titles pop in. */
  markSunk() {
    if (this.sunkAt < 0) this.sunkAt = performance.now();
  }

  /** Composite one frame from the replay's canvas (call right after it renders). */
  frame(src: HTMLCanvasElement) {
    this.lastSrc = src;
    if (this.recording && this.endAt < 0) this.paint(src);
  }

  /** Add the end card, stop, and resolve with the finished video. */
  finish(): Promise<VideoResult | null> {
    if (!this.rec || !this.done) return Promise.resolve(null);
    if (this.endAt < 0 && this.recording) {
      this.endAt = performance.now();
      // the end card is drawn on a timer so it records even if the 3D view stops
      this.endTimer = window.setInterval(() => {
        const k = (performance.now() - this.endAt) / 1000;
        this.paintEndCard(k);
        if (k >= END_CARD_SECONDS) {
          clearInterval(this.endTimer);
          if (this.rec?.state === 'recording') this.rec.stop();
        }
      }, 1000 / 30);
    }
    return this.done;
  }

  /** Abandon the recording (replay skipped). */
  cancel() {
    clearInterval(this.endTimer);
    if (this.rec && this.rec.state !== 'inactive') {
      this.rec.onstop = null;
      this.rec.stop();
    }
    this.resolveDone?.(null);
  }

  private paint(src: HTMLCanvasElement | null) {
    const g = this.ctx;
    g.fillStyle = '#000';
    g.fillRect(0, 0, VIDEO_W, VIDEO_H);
    if (src && src.width && src.height) {
      // cover-fit the replay into 9:16
      const s = Math.max(VIDEO_W / src.width, VIDEO_H / src.height);
      const w = src.width * s;
      const h = src.height * s;
      g.drawImage(src, (VIDEO_W - w) / 2, (VIDEO_H - h) / 2, w, h);
    }
    const now = performance.now();
    this.overlay(now);
  }

  private pill(text: string, x: number, y: number, bg: string, fg: string, size: number, align: 'left' | 'center' | 'right' = 'center') {
    const g = this.ctx;
    g.font = `${size}px ${FONT}`;
    const w = g.measureText(text).width + size * 1.1;
    const h = size * 1.5;
    const left = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(left, y - h / 2, w, h, h / 2);
    g.fill();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, left + w / 2, y + size * 0.05);
  }

  private overlay(now: number) {
    const g = this.ctx;
    const info = this.info;
    // cinematic bars
    g.fillStyle = '#000';
    g.fillRect(0, 0, VIDEO_W, 150);
    g.fillRect(0, VIDEO_H - 170, VIDEO_W, 170);
    // REC tag
    const blink = Math.floor((now - this.t0) / 500) % 2 === 0;
    this.pill('    INSTANT REPLAY', 60, 230, 'rgba(0,0,0,0.5)', '#ffffff', 40, 'left');
    if (blink) {
      g.fillStyle = '#ff2b2b';
      g.beginPath();
      g.arc(96, 230, 14, 0, Math.PI * 2);
      g.fill();
    }
    // title pops in once the ball drops
    if (this.sunkAt >= 0) {
      const age = (now - this.sunkAt) / 1000;
      const pop = age < 0.35 ? 0.3 + (age / 0.35) * 0.85 : 1.15 - Math.min(0.15, (age - 0.35) * 0.5);
      g.save();
      g.translate(VIDEO_W / 2, 420);
      g.rotate(-0.05);
      g.scale(pop, pop);
      g.font = `150px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 22;
      g.strokeStyle = '#2b1d3a';
      g.strokeText(info.title, 0, 0);
      g.fillStyle = info.titleColor;
      g.fillText(info.title, 0, 0);
      g.restore();
      this.pill(info.name, VIDEO_W / 2, 560, info.playerColor, '#ffffff', 52);
    }
    // footer: hole + branding
    g.font = `44px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(`⛳ Hole ${info.holeNo} · ${info.hole}`, 50, VIDEO_H - 85);
    g.textAlign = 'right';
    g.fillStyle = '#ffd23f';
    g.fillText('PUTT PUTT 5000', VIDEO_W - 50, VIDEO_H - 85);
  }

  private paintEndCard(k: number) {
    const g = this.ctx;
    if (this.lastSrc) this.paint(this.lastSrc);
    const a = Math.min(1, k / 0.4);
    const grad = g.createLinearGradient(0, 0, 0, VIDEO_H);
    grad.addColorStop(0, `rgba(43,29,58,${0.92 * a})`);
    grad.addColorStop(1, `rgba(20,10,40,${0.96 * a})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIDEO_W, VIDEO_H);
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `170px ${FONT}`;
    g.lineWidth = 20;
    g.strokeStyle = '#2b1d3a';
    g.strokeText('PUTT PUTT', VIDEO_W / 2, 760);
    g.fillStyle = '#ffd23f';
    g.fillText('PUTT PUTT', VIDEO_W / 2, 760);
    g.font = `200px ${FONT}`;
    g.strokeText('5000', VIDEO_W / 2, 950);
    g.fillStyle = '#5effe1';
    g.fillText('5000', VIDEO_W / 2, 950);
    g.font = `70px ${FONT}`;
    g.fillStyle = this.info.titleColor;
    g.fillText(`${this.info.title} ${this.info.name}`, VIDEO_W / 2, 1160);
    g.font = `50px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(`Hole ${this.info.holeNo} · ${this.info.hole}`, VIDEO_W / 2, 1260);
    g.font = '90px serif';
    g.fillText('⛳', VIDEO_W / 2, 1420);
    g.globalAlpha = 1;
  }
}
