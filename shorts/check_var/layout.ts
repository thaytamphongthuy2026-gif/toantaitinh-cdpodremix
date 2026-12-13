// Check VAR · MASTER LAYOUT & TIMELINE: driven directly by the real Gemini TTS audio manifest (voice_manifest.json).
// Full Video ("long") is the master continuous story; Short #1 and Short #2 are true cuts directly from the Full Video!
import manifest from "./voice_manifest.json";

export const FPS = manifest.fps;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const D_SCALE = 0.5;
export const m2D = (m: number) => m / D_SCALE;

export type ScriptMode = "long" | "short1" | "short2";

export interface VoiceSegment {
  id: string;
  speaker: "dad" | "khoa" | "narrator";
  text: string;
  audioFile: string;
  durationSec: number;
  audioFrames: number;
  startFrame: number;
  endFrame: number;
}

export const FULL_SEGMENTS: VoiceSegment[] = manifest.segments as VoiceSegment[];
export const VOICE_AUDIO_READY: boolean = Boolean(manifest.audioReady);
export const SFX_SLAM_FILE: string = manifest.sfxSlam;
export const FULL_FRAMES: number = manifest.totalFrames;

const segById = (id: string): VoiceSegment => {
  const s = FULL_SEGMENTS.find((x) => x.id === id);
  if (!s) throw new Error(`Missing voice segment: ${id}`);
  return s;
};

export const BEATS = {
  hookStart: segById("s01_hook").startFrame,
  slam: segById("s01_hook").startFrame + 36,
  khoaJump: segById("s01_hook").startFrame + 39,
  slamRecount: segById("s02_slam").startFrame + 16,
  dadPullsBack: segById("s02_slam").endFrame - 75,
  pauseVar: segById("s03_pause_var").startFrame,
  rewindIntro: segById("s04_rewind_intro").startFrame,
  var1Clock: segById("s05_var1_clock").startFrame,
  var2Eraser: segById("s06_var2_eraser").startFrame,
  var3Eyes: segById("s07_var3_eyes").startFrame,
  nextEvening: segById("s08_next_night").startFrame,
  dadPause: segById("s08_next_night").endFrame - 135,
  dadApology: segById("s09_dad_apology").startFrame,
  khoaTry: segById("s10_khoa_try").startFrame,
  khoaAsks: segById("s11_khoa_question").startFrame,
  ending: segById("s12_ending").startFrame,
  end: FULL_FRAMES,
};

export interface CutClip {
  seg: VoiceSegment;
  fullStart: number;
  fullEnd: number;
  localStart: number;
  durationFrames: number;
}

function buildCutClips(ids: string[]): CutClip[] {
  let cursor = 0;
  return ids.map((id) => {
    const seg = segById(id);
    const durationFrames = seg.endFrame - seg.startFrame;
    const clip: CutClip = {
      seg,
      fullStart: seg.startFrame,
      fullEnd: seg.endFrame,
      localStart: cursor,
      durationFrames,
    };
    cursor += durationFrames;
    return clip;
  });
}

export const CLIPS_BY_MODE: Record<ScriptMode, CutClip[]> = {
  long: FULL_SEGMENTS.map((seg) => ({
    seg,
    fullStart: seg.startFrame,
    fullEnd: seg.endFrame,
    localStart: seg.startFrame,
    durationFrames: seg.endFrame - seg.startFrame,
  })),
  short1: buildCutClips(manifest.short1Ids),
  short2: buildCutClips(manifest.short2Ids),
};

export const DURATION: Record<ScriptMode, number> = {
  long: FULL_FRAMES,
  short1: CLIPS_BY_MODE.short1.reduce((acc, c) => acc + c.durationFrames, 0),
  short2: CLIPS_BY_MODE.short2.reduce((acc, c) => acc + c.durationFrames, 0),
};

export function mapToFullFrame(mode: ScriptMode, localF: number): number {
  if (mode === "long") return Math.max(0, Math.min(FULL_FRAMES - 1, localF));
  const clips = CLIPS_BY_MODE[mode];
  for (const c of clips) {
    if (localF >= c.localStart && localF < c.localStart + c.durationFrames) {
      return c.fullStart + (localF - c.localStart);
    }
  }
  const last = clips[clips.length - 1];
  return last ? last.fullEnd - 1 : 0;
}

export const ROOM = { width: 4.8, depth: 4.2, height: 3.1, backWallZ: -1.35, leftWallX: -2.2, rightWallX: 2.4 };
export const DESK = { center: [0.0, 0.0, -0.18] as [number, number, number], width: 1.48, depth: 0.74, top: 0.74, thickness: 0.045 };
export const NOTEBOOK = { at: [0.18, DESK.top + 0.008, -0.22] as [number, number, number], width: 0.38, depth: 0.27, rotY: -0.06 };
export const LAMP = { base: [-0.56, DESK.top, -0.40] as [number, number, number], bulb: [-0.34, DESK.top + 0.44, -0.26] as [number, number, number] };
export const CLOCK = { at: [0.68, 1.88, ROOM.backWallZ + 0.045] as [number, number, number], radius: 0.21 };
export const CHAIR = { at: [0.18, 0.0, -0.74] as [number, number, number], seatY: 0.42, width: 0.42, depth: 0.40 };
export const DAD_AT: [number, number] = [-0.62, -0.84];
export const KHOA_AT: [number, number] = [0.18, -0.74];
export const SLAM_POINT: [number, number, number] = [-0.36, DESK.top, -0.44];
export const WRITE_POINT: [number, number, number] = [0.22, DESK.top + 0.045, -0.22];

export type WordCue = { t: string; f0: number; f1: number; speaker: "dad" | "khoa" | "narrator" };

function buildChunkedCaptions(segments: VoiceSegment[]): WordCue[][] {
  const chunks: WordCue[][] = [];
  for (const seg of segments) {
    const words = seg.text.trim().split(/\s+/);
    const weights = words.map((w) => Math.max(2, w.replace(/[.,!?…—":]/g, "").length) + (/[.,!?—:]$/.test(w) ? 3.5 : 0));
    const totalW = weights.reduce((a, b) => a + b, 0);
    const fStart = seg.startFrame;
    const fSpan = Math.max(words.length * 2, seg.audioFrames);

    let cur = fStart;
    const timed: WordCue[] = words.map((t, i) => {
      const next = i === words.length - 1 ? fStart + fSpan : Math.round(cur + (fSpan * weights[i]) / totalW);
      const cue: WordCue = { t, f0: cur, f1: Math.max(cur + 2, next), speaker: seg.speaker };
      cur = cue.f1;
      return cue;
    });

    let buf: WordCue[] = [];
    for (let i = 0; i < timed.length; i++) {
      buf.push(timed[i]);
      const endsClause = /[.!?—]$/.test(timed[i].t) || (buf.length >= 8 && /[,;:]$/.test(timed[i].t));
      if (buf.length >= 11 || (buf.length >= 6 && endsClause) || i === timed.length - 1) {
        chunks.push(buf);
        buf = [];
      }
    }
  }
  return chunks;
}

export const FULL_CAPTION_LINES: WordCue[][] = buildChunkedCaptions(FULL_SEGMENTS);
export const DAD_WORDS: WordCue[] = FULL_CAPTION_LINES.flat().filter((w) => w.speaker === "dad");
export const KHOA_WORDS: WordCue[] = FULL_CAPTION_LINES.flat().filter((w) => w.speaker === "khoa");

export type Shot = { pos: [number, number, number]; target: [number, number, number]; fov: number; roll: number };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => { const u = clamp01(t); return u * u * (3 - 2 * u); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t),
];

type CamKey = { f: number; pos: [number, number, number]; target: [number, number, number]; fov: number; roll: number };

const atSeg = (id: string, frac: number) => {
  const s = segById(id);
  return Math.round(s.startFrame + (s.endFrame - s.startFrame) * clamp01(frac));
};

const FULL_CAM_KEYS: CamKey[] = [
  { f: 0,                               pos: [0.68, 1.50, 1.88], target: [-0.14, 1.02, -0.54], fov: 48, roll: 0.4 },
  { f: atSeg("s01_hook", 0.45),         pos: [0.42, 1.38, 1.44], target: [-0.08, 0.96, -0.46], fov: 45, roll: -1.1 },
  { f: atSeg("s02_slam", 0.35),         pos: [0.36, 1.24, 1.06], target: [0.10, 1.02, -0.64],  fov: 43, roll: 0.7 },
  { f: atSeg("s02_slam", 0.85),         pos: [0.64, 1.44, 1.66], target: [-0.16, 1.06, -0.62], fov: 47, roll: -0.5 },
  { f: atSeg("s03_pause_var", 0.50),    pos: [0.18, 1.42, 1.68], target: [-0.06, 1.04, -0.60], fov: 46, roll: 0.6 },
  { f: atSeg("s04_rewind_intro", 0.45), pos: [0.58, 1.48, 1.64], target: [-0.04, 1.06, -0.58], fov: 46, roll: -0.4 },
  { f: atSeg("s05_var1_clock", 0.16),   pos: [0.58, 1.78, 0.46], target: [0.68, 1.86, -1.25],  fov: 40, roll: 0.9 },
  { f: atSeg("s05_var1_clock", 0.58),   pos: [0.82, 1.72, 0.66], target: [0.64, 1.82, -1.25],  fov: 42, roll: -0.5 },
  { f: atSeg("s05_var1_clock", 0.96),   pos: [0.62, 1.46, 1.52], target: [0.02, 1.02, -0.58],  fov: 46, roll: 0.5 },
  { f: atSeg("s06_var2_eraser", 0.16),  pos: [0.36, 1.24, 0.56], target: [0.18, 0.76, -0.22],  fov: 39, roll: 1.0 },
  { f: atSeg("s06_var2_eraser", 0.58),  pos: [-0.02, 1.18, 0.48], target: [0.18, 0.75, -0.22], fov: 37, roll: -0.7 },
  { f: atSeg("s06_var2_eraser", 0.96),  pos: [0.30, 1.24, 0.62], target: [0.16, 0.78, -0.24],  fov: 40, roll: 0.5 },
  { f: atSeg("s07_var3_eyes", 0.16),    pos: [0.34, 1.18, 0.88], target: [0.14, 1.06, -0.72],  fov: 40, roll: 0.8 },
  { f: atSeg("s07_var3_eyes", 0.58),    pos: [0.04, 1.22, 0.96], target: [0.00, 1.08, -0.72],  fov: 42, roll: -0.6 },
  { f: atSeg("s07_var3_eyes", 0.96),    pos: [0.56, 1.42, 1.56], target: [-0.08, 1.06, -0.64], fov: 46, roll: 0.4 },
  { f: atSeg("s08_next_night", 0.25),   pos: [0.64, 1.54, 1.72], target: [0.06, 1.16, -0.68],  fov: 47, roll: -0.4 },
  { f: atSeg("s08_next_night", 0.78),   pos: [0.32, 1.38, 1.38], target: [-0.12, 1.04, -0.62], fov: 45, roll: 0.5 },
  { f: atSeg("s09_dad_apology", 0.25),  pos: [0.46, 1.36, 1.32], target: [-0.14, 1.06, -0.64], fov: 44, roll: 0.6 },
  { f: atSeg("s09_dad_apology", 0.88),  pos: [0.16, 1.32, 1.18], target: [-0.06, 1.02, -0.58], fov: 43, roll: -0.4 },
  { f: atSeg("s10_khoa_try", 0.55),     pos: [0.38, 1.26, 1.08], target: [0.10, 1.00, -0.58],  fov: 42, roll: 0.5 },
  { f: atSeg("s11_khoa_question", 0.45), pos: [0.24, 1.24, 0.98], target: [0.12, 1.04, -0.64], fov: 41, roll: -0.3 },
  { f: atSeg("s12_ending", 0.35),       pos: [0.48, 1.38, 1.44], target: [-0.04, 1.02, -0.58], fov: 45, roll: 0.4 },
  { f: FULL_FRAMES,                     pos: [0.62, 1.46, 1.66], target: [-0.06, 1.04, -0.60], fov: 47, roll: -0.3 },
];

export function fullCameraAt(fullF: number): Shot {
  let i = 0;
  while (i < FULL_CAM_KEYS.length - 2 && fullF >= FULL_CAM_KEYS[i + 1].f) i++;
  const a = FULL_CAM_KEYS[i], b = FULL_CAM_KEYS[i + 1];
  const t = smooth((fullF - a.f) / Math.max(1, b.f - a.f));
  const pos = lerp3(a.pos, b.pos, t);
  const target = lerp3(a.target, b.target, t);
  const w = fullF * 0.042;
  pos[0] += Math.sin(w) * 0.038;
  pos[1] += Math.cos(w * 0.72) * 0.018;
  return {
    pos,
    target,
    fov: lerp(a.fov, b.fov, t),
    roll: lerp(a.roll, b.roll, t) + 0.3 * Math.sin(w * 0.8),
  };
}

export const cameraFor = (mode: ScriptMode, localF: number): Shot => fullCameraAt(mapToFullFrame(mode, localF));
