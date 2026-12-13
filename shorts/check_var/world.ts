// Check VAR · THE WORLD: mounts the painted 3D study room, lighting moods, ink outlines, and character group.
import * as THREE from "three";
import { inkOutline, INK } from "../../kit/ink";
import { applySiteLight, type Lamp } from "../../kit/character/paint";
import { mountRoomLights, type Mood } from "./lights";
import { buildStudyRoom } from "./room";
import { D_SCALE, LAMP } from "./layout";

export type MoodMix = { a: Mood; b?: Mood; k?: number };

export function mountCheckVarWorld(scene: THREE.Scene, gl: THREE.WebGLRenderer) {
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1.0;
  gl.localClippingEnabled = true;

  const root = new THREE.Group();
  const L = mountRoomLights(scene, gl);
  L.deskLamp.position.set(...LAMP.bulb);

  const room = buildStudyRoom();
  root.add(room.g);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).receiveShadow = true;
  });

  inkOutline(room.g, { width: 0.011, min: 1.6, max: 4.6 });
  scene.add(root);

  const chars = new THREE.Group();
  chars.scale.setScalar(D_SCALE);
  root.add(chars);

  return {
    root,
    room,
    chars,
    L,
    update: (cam: THREE.PerspectiveCamera, mood: MoodMix, clockHours: number) => {
      const e = L.blend(mood.a, mood.b ?? mood.a, mood.k ?? 0);
      L.light.fit(cam, 8, 5);
      scene.userData.camera = cam;
      room.setClock(clockHours);
      INK.color.set(e.inkColor);
      return e;
    },
    siteLight: (group: THREE.Object3D, e: { lampColor: string; character: { color: string; ambient: string; lampStrength: number } }) => {
      const lp = group.worldToLocal(new THREE.Vector3(...LAMP.bulb));
      const lamps: Lamp[] = [
        {
          pos: [lp.x, lp.y, lp.z],
          color: e.lampColor,
          strength: e.character.lampStrength,
          reach: 2.6 / D_SCALE,
        },
      ];
      applySiteLight(group, { color: e.character.color, ambient: e.character.ambient, lamps });
    },
  };
}
