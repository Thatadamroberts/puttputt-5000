import { afterEach, describe, expect, it } from 'vitest';
import { base64Chunks, fileName, pickMime, saveVideo, shareText, shareVideo, type VideoInfo } from '../src/replayVideo';

/** Decode base64 pieces back to bytes (atob is a standard global). */
const decode = (chunks: string[]) => {
  const parts = chunks.map((c) => Uint8Array.from(atob(c), (ch) => ch.charCodeAt(0)));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
};
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

const info: VideoInfo = { title: 'HOLE IN ONE!', titleColor: '#ffd23f', name: 'Tee Rex', playerColor: '#ff3e6c', hole: 'Sunny Meadow', holeNo: 1 };

describe('replay video', () => {
  afterEach(() => {
    delete (globalThis as { AndroidBridge?: unknown }).AndroidBridge;
  });

  it('prefers MP4 (what social apps like) and falls back to WebM', () => {
    expect(pickMime(() => true)?.ext).toBe('mp4');
    expect(pickMime((m) => m.startsWith('video/webm'))?.mime).toBe('video/webm;codecs=vp9,opus');
    expect(pickMime((m) => m === 'video/webm')?.ext).toBe('webm');
    expect(pickMime(() => false)).toBeNull();
    expect(pickMime(() => { throw new Error('nope'); })).toBeNull();
  });

  it('splits the video into base64 pieces that each decode on their own', () => {
    const bytes = new Uint8Array(1_000_003);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + 7) & 255;
    const chunks = base64Chunks(bytes, 100_000);
    expect(chunks.length).toBe(Math.ceil(bytes.length / 99_999));
    expect(same(decode(chunks), bytes)).toBe(true);
    // no padding except possibly at the very end
    chunks.slice(0, -1).forEach((c) => expect(c.endsWith('=')).toBe(false));
  });

  it('names and captions the video nicely', () => {
    expect(fileName(info, 'mp4')).toBe('puttputt5000-hole-in-one-sunny-meadow.mp4');
    expect(shareText(info)).toContain('HOLE IN ONE!');
    expect(shareText(info)).toContain('Sunny Meadow');
  });

  it('hands the video to the Android app piece by piece, then opens the share sheet', async () => {
    const calls: string[] = [];
    const got: string[] = [];
    (globalThis as { AndroidBridge?: unknown }).AndroidBridge = {
      beginVideo: (n: string, m: string) => (calls.push(`begin ${n} ${m}`), true),
      appendVideo: (b: string) => (got.push(b), calls.push('append'), true),
      shareVideo: (t: string) => (calls.push(`share ${t}`), true),
      saveVideo: () => (calls.push('save'), true),
      canSaveVideo: () => true,
    };
    const bytes = new Uint8Array(900_000).map((_, i) => i & 255);
    const v = { blob: new Blob([bytes], { type: 'video/mp4' }), mime: 'video/mp4;codecs=avc1', ext: 'mp4' as const };
    expect(await shareVideo(v, info)).toBe('shared');
    expect(calls[0]).toBe('begin puttputt5000-hole-in-one-sunny-meadow.mp4 video/mp4');
    expect(calls.filter((c) => c === 'append').length).toBe(3);
    expect(calls[calls.length - 1]).toMatch(/^share HOLE IN ONE!/);
    expect(same(decode(got), bytes)).toBe(true);
    calls.length = 0;
    expect(await saveVideo(v, info)).toBe('saved');
    expect(calls[calls.length - 1]).toBe('save');
  });

  it('reports failure if the app refuses the file', async () => {
    (globalThis as { AndroidBridge?: unknown }).AndroidBridge = {
      beginVideo: () => false, appendVideo: () => true, shareVideo: () => true, saveVideo: () => true, canSaveVideo: () => false,
    };
    const v = { blob: new Blob([new Uint8Array(10)]), mime: 'video/mp4', ext: 'mp4' as const };
    expect(await shareVideo(v, info)).toBe('failed');
  });
});
