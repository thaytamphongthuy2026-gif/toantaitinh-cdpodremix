// Check VAR · MASTER ACTING: pure functions of the Full Video master frame `fullF`.
import { local, DIM, type Pose3, type V3, type Face } from "../../kit/character/skeleton";
import { talk, blinkAt, faceChange, ramp, mix, mix3 } from "../../kit/character/motion";
import {
  DAD, KHOA,
  DAD_ANGRY, DAD_FRUSTRATED, DAD_REGRET, DAD_WARM,
  KHOA_TIRED, KHOA_STARTLED, KHOA_PEEK_DAD, KHOA_THINKING, KHOA_CURIOUS,
} from "./cast";
import {
  DAD_AT, KHOA_AT, DESK, SLAM_POINT, WRITE_POINT, D_SCALE, m2D,
  BEATS, DAD_WORDS, KHOA_WORDS,
  type WordCue,
} from "./layout";
import type { MoodMix } from "./world";

export const HAND_R = DIM.hand * D_SCALE;
const D2 = (p: [number, number]): [number, number] => [m2D(p[0]), m2D(p[1])];
const dl = (turn: number, right: number, up: number, front: number): V3 => local([0, 0, 0], turn, right, up, front);

const DAD_D = D2(DAD_AT);
const KHOA_D = D2(KHOA_AT);
const DAD_TURN = 0.42;
const KHOA_TURN = 0.06;

export const DAD_SLAM_HAND_D: V3 = [m2D(SLAM_POINT[0]), m2D(DESK.top + HAND_R + 0.001), m2D(SLAM_POINT[2])];
export const DAD_CALM_HAND_D: V3 = [m2D(-0.30), m2D(DESK.top + HAND_R + 0.001), m2D(-0.42)];

const FREE_TOE = 0.42;
const FREE_TOE_LIFT = DIM.foot * Math.sin(FREE_TOE);

const speaking = (base: Face, f: number, words: WordCue[]): Face => {
  const s = talk(f, words);
  return s.talking ? { ...base, mouth: "talk", talk: s.mouth } : base;
};

const DAD_BLINKS = Array.from({ length: 42 }, (_, i) => 55 + i * 112);
const KHOA_BLINKS = Array.from({ length: 45 }, (_, i) => 28 + i * 104);

function dadStance(o: {
  lean?: [number, number];
  bend?: [number, number];
  head?: Pose3["head"];
  handR: V3;
  handL: V3;
  face: Face;
}): Pose3 {
  const g = DAD_TURN;
  const c = local([DAD_D[0], 1.21, DAD_D[1]], g, 0.08, 0, 0);
  const floor: V3 = [DAD_D[0], 0.034, DAD_D[1]];
  const footR = { p: local(floor, g, 0.28, 0, 0.02), heading: g - 0.35 };
  const footL = { p: local(floor, g, -0.34, FREE_TOE_LIFT, 0.16), heading: g + 0.42, toe: FREE_TOE };
  return {
    hips: c, turn: g, lean: o.lean, bend: o.bend, head: o.head, footR, footL,
    kneePoleR: dl(g, 0.55, 0, 0.8), kneePoleL: dl(g, -0.35, 0, 0.9),
    handR: o.handR, handL: o.handL,
    elbowPoleR: dl(g, 0.9, -0.15, -0.45), elbowPoleL: dl(g, -0.95, -0.25, -0.3),
    face: o.face,
  };
}

function khoaSeated(o: {
  lean?: [number, number];
  bend?: [number, number];
  head?: Pose3["head"];
  handR: V3;
  handL: V3;
  face: Face;
  jumpY?: number;
}): Pose3 {
  const g = KHOA_TURN;
  const c: V3 = [KHOA_D[0], 1.04 + (o.jumpY ?? 0), KHOA_D[1]];
  const floor: V3 = [KHOA_D[0], 0.034, KHOA_D[1]];
  const footR = { p: local(floor, g, 0.22, 0, 0.52), heading: g - 0.15 };
  const footL = { p: local(floor, g, -0.22, 0, 0.52), heading: g + 0.15 };
  return {
    hips: c, turn: g, lean: o.lean, bend: o.bend, head: o.head, footR, footL,
    kneePoleR: dl(g, 0.15, 0.25, 1.0), kneePoleL: dl(g, -0.15, 0.25, 1.0),
    handR: o.handR, handL: o.handL,
    elbowPoleR: dl(g, 0.85, -0.35, -0.25), elbowPoleL: dl(g, -0.85, -0.35, -0.25),
    face: o.face,
  };
}

const KHOA_SZ = KHOA.style.size ?? 1;
function khoaWorldToD(worldM: [number, number, number]): V3 {
  const tx = m2D(worldM[0]), ty = m2D(worldM[1]), tz = m2D(worldM[2]);
  return [
    KHOA_D[0] + (tx - KHOA_D[0]) / KHOA_SZ,
    ty / KHOA_SZ,
    KHOA_D[1] + (tz - KHOA_D[1]) / KHOA_SZ,
  ];
}

export function moodAtFull(F: number): MoodMix {
  const B = BEATS;
  if (F >= B.nextEvening) return { a: "varFreeze", b: "earlyEvening", k: ramp(F, B.nextEvening, B.nextEvening + 42) };
  if (F >= B.pauseVar) return { a: "lateNight", b: "varFreeze", k: ramp(F, B.pauseVar, B.pauseVar + 28) };
  return { a: "lateNight" };
}

export function clockAtFull(F: number): number {
  const k = ramp(F, BEATS.nextEvening, BEATS.nextEvening + 42);
  return mix(9.5, 7.5, k);
}

export function dadPoseFull(F: number): Pose3 {
  const B = BEATS;
  const breathe = 0.012 * Math.sin(F * 0.11);
  const blink = blinkAt(F, DAD_BLINKS);

  const baseHips = local([DAD_D[0], 1.21, DAD_D[1]], DAD_TURN, 0.08, 0, 0);
  const handLRest = local(baseHips, DAD_TURN, -0.46, 0.12, 0.16);
  const handLHip = local(baseHips, DAD_TURN, -0.42, 0.20, 0.05);
  const handRRaised = local(baseHips, DAD_TURN, 0.45, 1.32, 0.25);
  const handRRest = local(baseHips, DAD_TURN, 0.48, 0.18, 0.18);

  const raise = ramp(F, B.slam - 14, B.slam - 5);
  const slam = ramp(F, B.slam - 4, B.slam);
  const liftAfterSlam = ramp(F, B.dadPullsBack, B.dadPullsBack + 26);
  const varRewind = ramp(F, B.rewindIntro, B.rewindIntro + 36);
  const warm = ramp(F, B.nextEvening, B.nextEvening + 40);
  const surge = ramp(F, B.dadPause, B.dadPause + 18) * (1 - ramp(F, B.dadPause + 36, B.dadPause + 64));
  const soft = ramp(F, B.dadApology - 12, B.dadApology + 22);

  let handR = mix3(mix3(handRRest, handRRaised, raise), DAD_SLAM_HAND_D, slam);
  handR = mix3(handR, handRRest, liftAfterSlam);
  handR = mix3(handR, local(baseHips, DAD_TURN, 0.42, 0.92, 0.22), surge);
  handR = mix3(handR, DAD_CALM_HAND_D, soft);

  const handL = mix3(mix3(handLRest, handLHip, slam), handLRest, Math.max(varRewind, warm));

  let face: Face = DAD_ANGRY;
  if (F >= B.nextEvening) {
    const baseNext = faceChange(DAD_REGRET, DAD_WARM, ramp(F, B.dadApology - 12, B.dadApology + 16));
    face = surge > 0.15 ? faceChange(baseNext, DAD_FRUSTRATED, surge) : baseNext;
  } else if (F >= B.rewindIntro) {
    face = faceChange(DAD_ANGRY, DAD_REGRET, varRewind);
  }
  face = speaking({ ...face, blink: Math.max(face.blink ?? 0, blink) }, F, DAD_WORDS);

  const recoil = Math.sin(Math.PI * ramp(F, B.slam, B.slam + 10)) * 0.08;
  return dadStance({
    lean: [
      0.06 * slam * (1 - liftAfterSlam) + 0.05 * soft,
      0.15 * slam * (1 - liftAfterSlam) + 0.08 * soft + breathe,
    ],
    bend: [0.02, -0.02 + recoil],
    head: {
      turn: mix(0.46, 0.34, warm),
      tilt: mix(-0.07, 0.06, Math.max(varRewind * 0.5, soft)) - 0.08 * surge,
      dy: -0.03 * recoil,
    },
    handR,
    handL,
    face,
  });
}

export function khoaPoseFull(F: number): Pose3 {
  const B = BEATS;
  const breathe = 0.01 * Math.sin(F * 0.13 + 1.2);
  const blink = blinkAt(F, KHOA_BLINKS);

  const handRWrite = khoaWorldToD(WRITE_POINT);
  const handLPage = khoaWorldToD([0.05, DESK.top + 0.035, -0.22]);
  const handRClench = khoaWorldToD([0.26, DESK.top + 0.14, -0.44]);
  const handLClench = khoaWorldToD([0.08, DESK.top + 0.12, -0.44]);
  const handRChew = khoaWorldToD([0.22, DESK.top + 0.25, -0.56]);
  const handRScratch = khoaWorldToD([0.36, DESK.top + 0.52, -0.72]);

  const jolt = Math.sin(Math.PI * ramp(F, B.khoaJump, B.khoaJump + 14));
  const tense = ramp(F, B.khoaJump, B.khoaJump + 10) * (1 - ramp(F, B.nextEvening, B.nextEvening + 36));
  const chew = ramp(F, B.dadPause - 45, B.dadPause - 15) * (1 - ramp(F, B.dadApology + 10, B.dadApology + 36));
  const scratch = ramp(F, B.khoaTry + 70, B.khoaTry + 105) * (1 - ramp(F, B.khoaAsks - 24, B.khoaAsks + 4));
  const engaged = ramp(F, B.dadApology + 30, B.dadApology + 75);

  let handR = mix3(handRWrite, handRClench, tense);
  handR = mix3(handR, handRChew, chew);
  handR = mix3(handR, handRScratch, scratch);
  const handL = mix3(handLPage, handLClench, tense);

  let face: Face = KHOA_TIRED;
  if (F >= B.nextEvening) {
    face = faceChange(KHOA_THINKING, KHOA_CURIOUS, engaged);
  } else if (F >= B.khoaJump) {
    face = faceChange(KHOA_STARTLED, KHOA_PEEK_DAD, ramp(F, B.khoaJump + 16, B.khoaJump + 34));
  }
  face = speaking({ ...face, blink: Math.max(face.blink ?? 0, blink) }, F, KHOA_WORDS);

  return khoaSeated({
    jumpY: 0.10 * jolt,
    lean: [0.06 * tense, -0.09 * tense + 0.07 * engaged + breathe],
    head: {
      turn: mix(0.02, -0.30, tense) + mix(0, -0.14, ramp(F, B.khoaAsks - 8, B.khoaAsks + 14)),
      tilt: 0.08 * tense - 0.05 * scratch,
      dy: 0.06 * jolt,
    },
    handR,
    handL,
    face,
  });
}

export function pencilWorldPos(pose: Pose3): { pos: [number, number, number]; rot: [number, number, number] } {
  const hr = pose.handR;
  const wx = (KHOA_D[0] + (hr[0] - KHOA_D[0]) * KHOA_SZ) * D_SCALE;
  const wy = hr[1] * KHOA_SZ * D_SCALE;
  const wz = (KHOA_D[1] + (hr[2] - KHOA_D[1]) * KHOA_SZ) * D_SCALE;
  return { pos: [wx + 0.01, wy + 0.02, wz + 0.01], rot: [0.35, 0.2, -0.45] };
}
