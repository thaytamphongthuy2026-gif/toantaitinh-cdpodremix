import * as THREE from "three";
import { checkCamera } from "../../checkers/camera_check";
import { checkContacts, capsuleAir, plane, type P3 } from "../../checkers/contacts";
import { solvePose, DIM, type Pose3, type V3 } from "../../kit/character/skeleton";
import {
  cameraFor, fullCameraAt, DURATION, HEIGHT, DESK, D_SCALE, BEATS, FULL_FRAMES,
} from "./layout";
import { dadPoseFull, khoaPoseFull, HAND_R } from "./acting";
import { DAD, KHOA } from "./cast";

const m = (p: V3 | THREE.Vector3): P3 =>
  Array.isArray(p) ? [p[0] * D_SCALE, p[1] * D_SCALE, p[2] * D_SCALE] : [p.x * D_SCALE, p.y * D_SCALE, p.z * D_SCALE];

const joints = (pose: Pose3, fullF: number) => {
  const c = fullCameraAt(fullF).pos.map((v) => v / D_SCALE);
  return solvePose(
    pose,
    new THREE.Vector3(c[0] - pose.hips[0], c[1] - pose.hips[1] - 1.5, c[2] - pose.hips[2]).normalize()
  );
};

type Cap = { x: number; z: number; y0: number; y1: number; r: number };
const body = (pose: Pose3, width = 1, size = 1): Cap[] => {
  const s = D_SCALE * size;
  const x = pose.hips[0] * D_SCALE, z = pose.hips[2] * D_SCALE, y = pose.hips[1];
  const hr = DIM.headR + DIM.inkHead;
  return [
    { x, z, y0: y * s, y1: (y + 1.3) * s, r: 0.365 * width * s },
    { x, z, y0: (y + 1.5) * s, y1: (y + 2.2 - hr) * s, r: hr * s },
  ];
};

const air = (A: Cap[], B: Cap[]) => {
  let w = Infinity;
  for (const a of A) for (const b of B) w = Math.min(w, capsuleAir(a, b));
  return w;
};

const ANKLE = 0.034 * D_SCALE;

const camFull = checkCamera({ frames: DURATION.long, height: HEIGHT, shot: (F) => cameraFor("long", F), cuts: [], limits: { maxCuts: 0 } });
const camShort1 = checkCamera({ frames: DURATION.short1, height: HEIGHT, shot: (F) => cameraFor("short1", F), cuts: [], limits: { maxCuts: 4 } });
const camShort2 = checkCamera({ frames: DURATION.short2, height: HEIGHT, shot: (F) => cameraFor("short2", F), cuts: [], limits: { maxCuts: 4 } });

const con = checkContacts({
  frames: FULL_FRAMES,
  touches: [
    {
      name: "Dad right hand slam on desk",
      from: BEATS.slam,
      to: BEATS.dadPullsBack - 5,
      point: (F) => m(joints(dadPoseFull(F), F).handR),
      radius: HAND_R,
      surface: plane(DESK.top),
      maxGap: 0.015,
    },
    {
      name: "Dad left toe on floor",
      point: (F) => m(joints(dadPoseFull(F), F).toeL),
      surface: plane(ANKLE),
      maxGap: 0.015,
    },
  ],
  feet: [
    { name: "Dad right foot (weight)", foot: (F) => m(dadPoseFull(F).footR.p), ground: ANKLE },
    { name: "Khoa right foot", foot: (F) => m(khoaPoseFull(F).footR.p), ground: ANKLE },
    { name: "Khoa left foot", foot: (F) => m(khoaPoseFull(F).footL.p), ground: ANKLE },
  ],
  clear: [
    {
      name: "Dad ↔ Khoa clearance",
      air: (F) => air(body(dadPoseFull(F), DAD.style.width, DAD.style.size), body(khoaPoseFull(F), KHOA.style.width, KHOA.style.size)),
      minAir: 0.1,
    },
  ],
});

const allPass = camFull.pass && camShort1.pass && camShort2.pass && con.pass;
console.log(
  [
    "CAMERA (Full Video)", ...camFull.lines, "",
    "CAMERA (Short #1 Cut)", ...camShort1.lines, "",
    "CAMERA (Short #2 Cut)", ...camShort2.lines, "",
    "CONTACTS (Full Video)", ...con.lines, "",
    `RESULT: ${allPass ? "PASS" : "FAIL"}`,
  ].join("\n")
);
process.exit(allPass ? 0 : 1);
