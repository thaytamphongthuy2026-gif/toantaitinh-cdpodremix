// Check VAR · THE ROOM LIGHTS: three moods (lateNight 9:30 PM, varFreeze, earlyEvening 7:30 PM).
import * as THREE from "three";
import { palette, mountLight, type Light } from "../../kit/light";

export type Mood = "lateNight" | "varFreeze" | "earlyEvening";

export interface RoomMood {
  keyDir: [number, number, number];
  keyColor: string;
  keyStrength: number;
  fillSky: string;
  fillGround: string;
  fillStrength: number;
  lampColor: string;
  lampIntensity: number;
  bgColor: string;
  inkColor: string;
  character: {
    shadow: string;
    strength: number;
    length: number;
    color: string;
    ambient: string;
    lampStrength: number;
  };
}

export const MOODS: Record<Mood, RoomMood> = {
  lateNight: {
    keyDir: [-0.52, 0.78, 0.35],
    keyColor: "#ffdca8",
    keyStrength: 2.4,
    fillSky: "#6f8ec9",
    fillGround: "#3b476e",
    fillStrength: 1.15,
    lampColor: "#ffba64",
    lampIntensity: 4.8,
    bgColor: "#1f2e52",
    inkColor: "#1b1426",
    character: {
      shadow: "#1b2448",
      strength: 0.48,
      length: 1.1,
      color: "#ffecd4",
      ambient: "#8b9cc8",
      lampStrength: 0.95,
    },
  },
  varFreeze: {
    keyDir: [-0.36, 0.85, 0.42],
    keyColor: "#eef6ff",
    keyStrength: 2.7,
    fillSky: "#84a8e4",
    fillGround: "#3c507c",
    fillStrength: 1.3,
    lampColor: "#ffd292",
    lampIntensity: 3.4,
    bgColor: "#1c335e",
    inkColor: "#131a30",
    character: {
      shadow: "#16244a",
      strength: 0.45,
      length: 1.0,
      color: "#f2f6ff",
      ambient: "#8ea8d8",
      lampStrength: 0.6,
    },
  },
  earlyEvening: {
    keyDir: [-0.45, 0.80, 0.40],
    keyColor: "#fff0d2",
    keyStrength: 3.0,
    fillSky: "#dce6fa",
    fillGround: "#e8c8a2",
    fillStrength: 1.45,
    lampColor: "#ffc878",
    lampIntensity: 3.2,
    bgColor: "#334770",
    inkColor: "#261712",
    character: {
      shadow: "#363e68",
      strength: 0.42,
      length: 1.0,
      color: "#fff4e4",
      ambient: "#bfc8e0",
      lampStrength: 0.55,
    },
  },
};

const mixC = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;

export function mountRoomLights(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  const P = palette("#f3e6cf", "#3b6aa0", "#ffba64");
  const A0 = MOODS.lateNight;
  const light: Light = mountLight(scene, gl, P, {
    sun: A0.keyDir,
    strength: A0.keyStrength,
    fill: A0.fillStrength,
    warm: A0.keyColor,
    soft: 1.8,
    map: 2048,
    skyCol: A0.fillSky,
    groundCol: A0.fillGround,
  });

  const deskLamp = new THREE.PointLight(A0.lampColor, A0.lampIntensity, 4.2, 1.5);
  deskLamp.castShadow = false;
  scene.add(deskLamp);

  scene.background = new THREE.Color(A0.bgColor);

  return {
    light,
    deskLamp,
    blend: (a: Mood, b: Mood, k: number) => {
      const A = MOODS[a], B = MOODS[b];
      const t = Math.min(1, Math.max(0, k));
      const keyDir = new THREE.Vector3(...A.keyDir).normalize().lerp(new THREE.Vector3(...B.keyDir).normalize(), t).normalize();
      light.move(keyDir);
      light.sun.color.set(mixC(A.keyColor, B.keyColor, t));
      light.sun.intensity = mixN(A.keyStrength, B.keyStrength, t);
      light.sky.color.set(mixC(A.fillSky, B.fillSky, t));
      light.sky.groundColor.set(mixC(A.fillGround, B.fillGround, t));
      light.sky.intensity = mixN(A.fillStrength, B.fillStrength, t);

      deskLamp.color.set(mixC(A.lampColor, B.lampColor, t));
      deskLamp.intensity = mixN(A.lampIntensity, B.lampIntensity, t);
      (scene.background as THREE.Color).set(mixC(A.bgColor, B.bgColor, t));

      return {
        keyDir: [keyDir.x, keyDir.y, keyDir.z] as [number, number, number],
        inkColor: mixC(A.inkColor, B.inkColor, t),
        lampColor: mixC(A.lampColor, B.lampColor, t),
        character: {
          shadow: mixC(A.character.shadow, B.character.shadow, t),
          shadowStrength: mixN(A.character.strength, B.character.strength, t),
          shadowLength: mixN(A.character.length, B.character.length, t),
          color: mixC(A.character.color, B.character.color, t),
          ambient: mixC(A.character.ambient, B.character.ambient, t),
          lampStrength: mixN(A.character.lampStrength, B.character.lampStrength, t),
        },
      };
    },
  };
}
