// Check VAR · THE CAST: Vietnamese father (Ba) and 4th-grade son (Khoa).
import type { Style3 } from "../../kit/character/build";
import type { Face } from "../../kit/character/skeleton";

const SKIN_WARM = "#FFEEDB";
const SKIN_SHADE: [number, number, number] = [0.84, 0.76, 0.88];

const BASE = {
  stripeA: "#2E6F9E",
  stripeB: "#F9F3EA",
  bandana: "#2E6F9E",
  dots: "#FFF8EE",
  skin: SKIN_WARM,
  skinShade: SKIN_SHADE,
};

export interface CastMember {
  id: string;
  style: Style3;
  face: Face;
}

export const DAD: CastMember = {
  id: "dad",
  style: {
    ...BASE,
    width: 1.12,
    size: 1.0,
    hat: null,
    hair: { color: "#231B1A", theta: 0.92, amp: 0.08, spikes: 7, vol: 0.06 },
    clothes: [
      { t: "plain", color: "#2C4D6E" },
      { t: "open", s0: 0.88, s1: 1.28, a0: 0.06, a1: 0.24, inner: "#F7F1E5" },
      { t: "buttons", ang: 0.0, s0: 0.90, s1: 1.10, n: 2, r: 0.032, color: "#E8D7B8" },
      { t: "band", s0: 0.16, s1: 0.26, color: "#1C2E42" },
    ],
    mark: { t: "mustache" },
    seed: 41,
  },
  face: { eyes: "moon", lid: 0.45, mouth: "line", brows: { ang: -0.22, height: -0.02 }, eyesY: 0.03 },
};

export const KHOA: CastMember = {
  id: "khoa",
  style: {
    ...BASE,
    width: 0.92,
    size: 0.82,
    hat: null,
    hair: { color: "#201818", theta: 1.02, amp: 0.14, spikes: 9, tufts: 5, vol: 0.08 },
    clothes: [
      { t: "plain", color: "#F2B63D" },
      { t: "band", s0: 1.06, s1: 1.22, color: "#FFFFFF" },
      { t: "band", s0: 0.14, s1: 0.30, color: "#2C5E9E" },
    ],
    seed: 17,
  },
  face: { eyes: "big", look: [0, 0.35], mouth: "line", brows: { ang: 0.06, height: 0.01 }, eyesY: 0.03 },
};

export const DAD_ANGRY: Face = {
  eyes: "moon", lid: 0.62, mouth: "teeth", mouthTilt: -0.08, mouthScale: 1.12,
  brows: { ang: -0.34, height: -0.05 }, eyesY: 0.03,
};
export const DAD_FRUSTRATED: Face = {
  eyes: "moon", lid: 0.5, mouth: "wavy", mouthTilt: -0.05,
  brows: { ang: -0.24, height: -0.02 }, eyesY: 0.03,
};
export const DAD_REGRET: Face = {
  eyes: "moon", lid: 0.36, mouth: "line", mouthScale: 0.85,
  brows: { ang: 0.22, height: 0.05 }, eyesY: 0.035,
};
export const DAD_WARM: Face = {
  eyes: "arc", mouth: "smile", mouthScale: 1.0,
  brows: { ang: 0.12, height: 0.04 }, eyesY: 0.03,
};
export const KHOA_TIRED: Face = {
  eyes: "moon", lid: 0.35, mouth: "wavy",
  brows: { ang: 0.18, height: 0.03 }, eyesY: 0.04,
};
export const KHOA_STARTLED: Face = {
  eyes: "O", mouth: "o", mouthOpen: 0.7,
  brows: { ang: 0.26, height: 0.08 }, eyesY: 0.02,
};
export const KHOA_PEEK_DAD: Face = {
  eyes: "big", look: [-0.72, -0.58], mouth: "wavy", mouthScale: 0.82,
  brows: { ang: 0.28, height: 0.06 }, eyesY: 0.03,
};
export const KHOA_THINKING: Face = {
  eyes: "big", look: [0.15, 0.45], mouth: "o", mouthScale: 0.65,
  brows: { ang: 0.10, height: 0.03 }, eyesY: 0.03,
};
export const KHOA_CURIOUS: Face = {
  eyes: "big", look: [-0.35, -0.10], mouth: "smile", mouthScale: 0.95,
  brows: { ang: 0.14, height: 0.05 }, eyesY: 0.025,
};
