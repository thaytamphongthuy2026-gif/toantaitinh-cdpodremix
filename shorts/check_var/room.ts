// Check VAR · THE 3D STUDY ROOM: painted wood floor, desk, chair, animated wall clock (9:30 / 7:30),
// glowing study lamp, hero math notebook with 3 torn eraser marks, bookshelf, window, backpack, and pencil.
import * as THREE from "three";
import { Builder } from "../../kit/builder";
import { paintedWood, paintedMetal } from "../../kit/painted_wood";
import { ROOM, DESK, CHAIR, NOTEBOOK, LAMP, CLOCK } from "./layout";

function flatMat(color: string, rough = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04 });
}

function makeNotebookTexture(): THREE.CanvasTexture {
  const W = 1024, H = 720;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;

  g.fillStyle = "#fbf7ec";
  g.fillRect(0, 0, W, H);

  const spine = g.createLinearGradient(W / 2 - 36, 0, W / 2 + 36, 0);
  spine.addColorStop(0, "rgba(60,40,25,0)");
  spine.addColorStop(0.5, "rgba(60,40,25,0.28)");
  spine.addColorStop(1, "rgba(60,40,25,0)");
  g.fillStyle = spine;
  g.fillRect(W / 2 - 36, 0, 72, H);

  g.strokeStyle = "rgba(110, 165, 220, 0.36)";
  g.lineWidth = 1.5;
  for (let y = 52; y < H - 30; y += 28) {
    g.beginPath(); g.moveTo(28, y); g.lineTo(W / 2 - 18, y); g.stroke();
    g.beginPath(); g.moveTo(W / 2 + 18, y); g.lineTo(W - 28, y); g.stroke();
  }
  for (let x = 56; x < W - 28; x += 28) {
    if (Math.abs(x - W / 2) < 20) continue;
    g.beginPath(); g.moveTo(x, 42); g.lineTo(x, H - 30); g.stroke();
  }

  g.strokeStyle = "rgba(218, 92, 92, 0.55)";
  g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(96, 36); g.lineTo(96, H - 28); g.stroke();
  g.beginPath(); g.moveTo(W / 2 + 82, 36); g.lineTo(W / 2 + 82, H - 28); g.stroke();

  g.fillStyle = "#26467a";
  g.font = "bold 32px sans-serif";
  g.fillText("TOÁN LỚP 4", 122, 86);
  g.font = "24px sans-serif";
  g.fillStyle = "#364d73";
  g.fillText("Bài 1:  24 × 3 = 72", 118, 154);
  g.fillText("Bài 2:  120 : 4 = 30", 118, 212);
  g.fillText("Bài 3:  (36 + 18) : 6 =", 118, 270);
  g.fillText("        = 54 : 6 = 9", 118, 312);

  g.fillStyle = "#243b68";
  g.font = "bold 30px sans-serif";
  g.fillText("Bài 4: Tính giá trị biểu thức", W / 2 + 94, 86);
  g.font = "bold 34px sans-serif";
  g.fillStyle = "#1e2e4f";
  g.fillText("48 + 24 : 6 = ?", W / 2 + 106, 152);

  const drawEraserMark = (cx: number, cy: number, rx: number, ry: number, ghostText: string, tearSeed: number) => {
    g.save();
    const grad = g.createRadialGradient(cx, cy, rx * 0.15, cx, cy, rx * 1.15);
    grad.addColorStop(0, "rgba(130, 122, 112, 0.52)");
    grad.addColorStop(0.55, "rgba(165, 156, 144, 0.36)");
    grad.addColorStop(1, "rgba(180, 174, 162, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx, cy, rx * 1.15, ry * 1.15, (tearSeed - 0.5) * 0.15, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "rgba(75, 72, 70, 0.32)";
    g.font = "italic 30px sans-serif";
    g.fillText(ghostText, cx - rx * 0.72, cy + 10);

    g.fillStyle = "rgba(232, 222, 204, 0.85)";
    g.beginPath();
    g.ellipse(cx, cy, rx * 0.55, ry * 0.42, 0.1, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "#5c4d42";
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(cx - rx * 0.38, cy - 3);
    g.lineTo(cx - rx * 0.12, cy + 5);
    g.lineTo(cx + rx * 0.08, cy - 6);
    g.lineTo(cx + rx * 0.32, cy + 2);
    g.stroke();

    g.strokeStyle = "rgba(110, 98, 86, 0.55)";
    g.lineWidth = 1.8;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(cx - rx * 0.65, cy + i * 7);
      g.lineTo(cx + rx * 0.65, cy + i * 7 + (i % 2 ? 4 : -4));
      g.stroke();
    }

    g.fillStyle = "#e8d6c8";
    for (let i = 0; i < 6; i++) {
      const a = tearSeed * 5 + i * 1.1;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * rx * 0.82, cy + Math.sin(a) * ry * 0.88, 5, 2.5, a, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  };

  drawEraserMark(W / 2 + 235, 252, 112, 34, "= 72 : 6 = 12", 0.2);
  drawEraserMark(W / 2 + 245, 368, 118, 36, "= 48 + 144", 0.7);
  drawEraserMark(W / 2 + 230, 486, 124, 38, "= 72 ...", 0.45);

  g.fillStyle = "#3a3840";
  g.font = "28px sans-serif";
  g.fillText("= 48 + ...", W / 2 + 112, 594);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeClockFaceTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const g = c.getContext("2d")!;
  const R = S / 2;

  g.fillStyle = "#fffaf0";
  g.beginPath(); g.arc(R, R, R - 4, 0, Math.PI * 2); g.fill();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    g.strokeStyle = major ? "#2b2024" : "#8b7d7a";
    g.lineWidth = major ? 6 : 2.5;
    const r0 = major ? R - 42 : R - 26;
    const r1 = R - 14;
    g.beginPath();
    g.moveTo(R + Math.cos(a) * r0, R + Math.sin(a) * r0);
    g.lineTo(R + Math.cos(a) * r1, R + Math.sin(a) * r1);
    g.stroke();
  }

  g.fillStyle = "#261b20";
  g.font = "bold 46px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let h = 1; h <= 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const rr = R - 78;
    g.fillText(String(h), R + Math.cos(a) * rr, R + Math.sin(a) * rr + 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWallDrawingTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff9e8";
  g.fillRect(0, 0, S, S);
  g.fillStyle = "#bde2f8"; g.fillRect(14, 14, S - 28, 150);
  g.fillStyle = "#7ec472"; g.fillRect(14, 164, S - 28, 78);
  g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(64, 62, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e8784e"; g.beginPath(); g.moveTo(118, 128); g.lineTo(164, 86); g.lineTo(210, 128); g.closePath(); g.fill();
  g.fillStyle = "#fff2d6"; g.fillRect(128, 128, 72, 62);
  g.fillStyle = "#6c4832"; g.fillRect(154, 154, 20, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildStudyRoom() {
  const g = new THREE.Group();

  const floorWood = paintedWood({ base: "#c89660", width: 0.22, metres: 2.2, grain: 0.8, variation: 0.08, seed: 11 });
  const deskWood = paintedWood({ base: "#b87c46", width: 0.18, metres: 1.5, grain: 0.7, variation: 0.07, seed: 23 });
  const darkWood = paintedWood({ base: "#7c4f2e", width: 0.16, metres: 1.4, grain: 0.6, variation: 0.06, seed: 37 });
  const chairWood = paintedWood({ base: "#d09b5e", width: 0.14, metres: 1.2, grain: 0.5, variation: 0.06, seed: 53 });
  const wallMat = flatMat("#ede2cc", 0.9);
  const trimMat = flatMat("#f6efe0", 0.72);
  const metalMat = paintedMetal("#435166");
  const brassMat = paintedMetal("#d9a944");
  const lampShadeMat = new THREE.MeshStandardMaterial({ color: "#2d6e7e", roughness: 0.45, metalness: 0.15 });
  const curtainMat = flatMat("#5b7fa6", 0.88);

  const B = new Builder();

  B.box(ROOM.width + 1.2, 0.08, ROOM.depth + 1.2, floorWood, 0, -0.04, 0, 0);
  B.box(ROOM.width + 1.2, ROOM.height, 0.12, wallMat, 0, ROOM.height / 2, ROOM.backWallZ - 0.06, 0);
  B.box(0.12, ROOM.height, ROOM.depth + 1.2, wallMat, ROOM.leftWallX - 0.06, ROOM.height / 2, 0, 0);
  B.box(0.12, ROOM.height, ROOM.depth + 1.2, wallMat, ROOM.rightWallX + 0.06, ROOM.height / 2, 0, 0);
  B.box(ROOM.width + 1.0, 0.14, 0.03, trimMat, 0, 0.07, ROOM.backWallZ + 0.015, 0.005);
  B.box(0.03, 0.14, ROOM.depth + 1.0, trimMat, ROOM.leftWallX + 0.015, 0.07, 0, 0.005);

  const winX = -1.25, winY = 1.65, winZ = ROOM.backWallZ + 0.02;
  const nightGlass = new THREE.MeshBasicMaterial({ color: "#1c366b" });
  B.box(0.92, 1.06, 0.04, nightGlass, winX, winY, winZ, 0);
  B.box(1.02, 0.07, 0.08, trimMat, winX, winY + 0.54, winZ + 0.02, 0.01);
  B.box(1.02, 0.07, 0.08, trimMat, winX, winY - 0.54, winZ + 0.02, 0.01);
  B.box(0.07, 1.12, 0.08, trimMat, winX - 0.48, winY, winZ + 0.02, 0.01);
  B.box(0.07, 1.12, 0.08, trimMat, winX + 0.48, winY, winZ + 0.02, 0.01);
  B.box(0.04, 1.06, 0.05, trimMat, winX, winY, winZ + 0.02, 0.005);
  B.box(0.92, 0.04, 0.05, trimMat, winX, winY + 0.05, winZ + 0.02, 0.005);
  B.box(0.22, 1.38, 0.09, curtainMat, winX - 0.56, winY - 0.06, winZ + 0.05, 0.04);
  B.box(0.22, 1.38, 0.09, curtainMat, winX + 0.56, winY - 0.06, winZ + 0.05, 0.04);
  B.cyl(0.016, 1.48, darkWood, winX, winY + 0.64, winZ + 0.06, [0, 0, Math.PI / 2], 12);
  const moonMat = new THREE.MeshBasicMaterial({ color: "#fff3c2" });
  B.ball(0.085, moonMat, winX - 0.22, winY + 0.24, winZ + 0.015, [1, 1, 0.2]);

  const [dx, , dz] = DESK.center;
  const dw = DESK.width, dd = DESK.depth, topY = DESK.top, th = DESK.thickness;
  B.box(dw, th, dd, deskWood, dx, topY - th / 2, dz, 0.012);
  B.box(dw - 0.14, 0.09, dd - 0.12, darkWood, dx, topY - th - 0.045, dz, 0.008);
  const lx = dw / 2 - 0.07, lz = dd / 2 - 0.07;
  const legH = topY - th;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      B.box(0.055, legH, 0.055, darkWood, dx + sx * lx, legH / 2, dz + sz * lz, 0.01);
    }
  }
  const drX = dx + dw / 2 - 0.24;
  B.box(0.36, 0.34, dd - 0.14, deskWood, drX, topY - th - 0.18, dz, 0.01);
  B.box(0.32, 0.13, 0.02, darkWood, drX, topY - th - 0.11, dz + (dd - 0.14) / 2 + 0.008, 0.005);
  B.box(0.32, 0.13, 0.02, darkWood, drX, topY - th - 0.26, dz + (dd - 0.14) / 2 + 0.008, 0.005);
  B.ball(0.018, brassMat, drX, topY - th - 0.11, dz + (dd - 0.14) / 2 + 0.025);
  B.ball(0.018, brassMat, drX, topY - th - 0.26, dz + (dd - 0.14) / 2 + 0.025);

  const [cx, , cz] = CHAIR.at;
  const sy = CHAIR.seatY;
  B.box(CHAIR.width, 0.036, CHAIR.depth, chairWood, cx, sy - 0.018, cz, 0.012);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      B.box(0.036, sy - 0.03, 0.036, darkWood, cx + sx * 0.17, (sy - 0.03) / 2, cz + sz * 0.16, 0.008);
    }
  }
  B.box(0.036, 0.44, 0.036, darkWood, cx - 0.17, sy + 0.21, cz - 0.18, 0.008);
  B.box(0.036, 0.44, 0.036, darkWood, cx + 0.17, sy + 0.21, cz - 0.18, 0.008);
  B.box(0.38, 0.08, 0.028, chairWood, cx, sy + 0.36, cz - 0.18, 0.008);
  B.box(0.36, 0.06, 0.024, chairWood, cx, sy + 0.20, cz - 0.18, 0.006);

  const [lbx, lby, lbz] = LAMP.base;
  const [bux, buy, buz] = LAMP.bulb;
  B.cyl(0.085, 0.024, metalMat, lbx, lby + 0.012, lbz, [0, 0, 0], 18);
  B.cyl(0.014, 0.28, metalMat, lbx, lby + 0.15, lbz, [0, 0, -0.18], 12);
  B.cyl(0.012, 0.26, metalMat, (lbx + bux) / 2 - 0.03, lby + 0.37, (lbz + buz) / 2, [0.42, 0, -0.78], 12);
  B.cyl(0.11, 0.14, lampShadeMat, bux, buy + 0.04, buz, [0.32, 0, -0.45], 20, 0.045);

  const cupX = -0.46, cupZ = -0.06;
  B.cyl(0.045, 0.11, flatMat("#d85a46", 0.6), cupX, topY + 0.055, cupZ, [0, 0, 0], 16, 0.05);
  B.cyl(0.006, 0.16, flatMat("#f2c230", 0.5), cupX - 0.012, topY + 0.10, cupZ + 0.008, [0.12, 0, 0.14], 8);
  B.cyl(0.006, 0.15, flatMat("#3b82c4", 0.5), cupX + 0.014, topY + 0.095, cupZ - 0.006, [-0.1, 0, -0.16], 8);
  B.cyl(0.006, 0.14, flatMat("#4ea860", 0.5), cupX, topY + 0.09, cupZ - 0.014, [-0.15, 0, 0.04], 8);

  const erX = 0.44, erZ = -0.14;
  B.box(0.052, 0.018, 0.028, flatMat("#e87a8c", 0.85), erX - 0.01, topY + 0.009, erZ, 0.003, [0, 0.42, 0]);
  B.box(0.022, 0.019, 0.029, flatMat("#457bc4", 0.85), erX + 0.024, topY + 0.0095, erZ - 0.014, 0.003, [0, 0.42, 0]);

  B.box(0.22, 0.032, 0.28, flatMat("#3968a6", 0.75), 0.56, topY + 0.016, -0.34, 0.005, [0, 0.12, 0]);
  B.box(0.20, 0.028, 0.26, flatMat("#d46a3c", 0.75), 0.55, topY + 0.046, -0.35, 0.005, [0, -0.08, 0]);

  const bsX = 1.56, bsZ = ROOM.backWallZ + 0.22;
  B.box(0.76, 1.85, 0.34, darkWood, bsX, 0.925, bsZ, 0.012);
  const bookColors = ["#d9534f", "#3a7ca5", "#f0b429", "#4f9a68", "#805ad5", "#e07a5f"];
  for (let row = 0; row < 4; row++) {
    const ry = 0.32 + row * 0.40;
    B.box(0.70, 0.028, 0.32, deskWood, bsX, ry, bsZ + 0.01, 0.005);
    for (let b = 0; b < 7; b++) {
      const bh = 0.20 + ((row * 3 + b * 7) % 5) * 0.018;
      B.box(0.068, bh, 0.22, flatMat(bookColors[(row * 5 + b) % bookColors.length], 0.75),
        bsX - 0.25 + b * 0.082, ry + 0.014 + bh / 2, bsZ + 0.03, 0.005);
    }
  }

  B.box(0.32, 0.40, 0.18, flatMat("#2d68b8", 0.8), 0.96, 0.20, -0.18, 0.06, [-0.14, -0.35, 0.08]);
  B.box(0.24, 0.18, 0.08, flatMat("#f2b63d", 0.8), 0.94, 0.14, -0.08, 0.03, [-0.14, -0.35, 0.08]);

  B.cyl(CLOCK.radius + 0.024, 0.05, darkWood, CLOCK.at[0], CLOCK.at[1], CLOCK.at[2] - 0.015, [Math.PI / 2, 0, 0], 28);
  B.box(0.46, 0.46, 0.03, darkWood, -0.12, 1.84, ROOM.backWallZ + 0.018, 0.008);

  g.add(B.done(true));

  const bulbMat = new THREE.MeshBasicMaterial({ color: "#fff4d2" });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), bulbMat);
  bulb.position.set(bux, buy - 0.01, buz);
  g.add(bulb);

  const nbTex = makeNotebookTexture();
  const nbMat = new THREE.MeshStandardMaterial({ map: nbTex, roughness: 0.85, metalness: 0.0 });
  const nbCoverMat = flatMat("#2c538a", 0.75);
  const nbGroup = new THREE.Group();
  nbGroup.position.set(...NOTEBOOK.at);
  nbGroup.rotation.y = NOTEBOOK.rotY;
  const cover = new THREE.Mesh(new THREE.BoxGeometry(NOTEBOOK.width + 0.018, 0.008, NOTEBOOK.depth + 0.014), nbCoverMat);
  cover.position.y = -0.004;
  cover.receiveShadow = true;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(NOTEBOOK.width, 0.01, NOTEBOOK.depth), [
    flatMat("#ebe4d5"), flatMat("#ebe4d5"), nbMat, flatMat("#ebe4d5"), flatMat("#ebe4d5"), flatMat("#ebe4d5"),
  ]);
  pages.position.y = 0.004;
  pages.receiveShadow = true;
  nbGroup.add(cover, pages);
  g.add(nbGroup);

  const drawMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.38),
    new THREE.MeshStandardMaterial({ map: makeWallDrawingTexture(), roughness: 0.88 })
  );
  drawMesh.position.set(-0.12, 1.84, ROOM.backWallZ + 0.036);
  g.add(drawMesh);

  const clockGroup = new THREE.Group();
  clockGroup.position.set(...CLOCK.at);
  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(CLOCK.radius, 32),
    new THREE.MeshStandardMaterial({ map: makeClockFaceTexture(), roughness: 0.6 })
  );
  dial.position.z = 0.012;
  clockGroup.add(dial);

  const handMat = new THREE.MeshBasicMaterial({ color: "#1c1518" });
  const hourPivot = new THREE.Group();
  hourPivot.position.z = 0.018;
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.018, CLOCK.radius * 0.56, 0.006), handMat);
  hourHand.position.y = CLOCK.radius * 0.24;
  hourPivot.add(hourHand);

  const minPivot = new THREE.Group();
  minPivot.position.z = 0.022;
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.012, CLOCK.radius * 0.78, 0.006), handMat);
  minHand.position.y = CLOCK.radius * 0.34;
  minPivot.add(minHand);

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#c93b32" }));
  pin.position.z = 0.026;
  clockGroup.add(hourPivot, minPivot, pin);
  g.add(clockGroup);

  const pencil = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 8), flatMat("#f4c430", 0.5));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.024, 8), flatMat("#f0d4a8", 0.7));
  tip.position.y = -0.092; tip.rotation.x = Math.PI;
  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.0028, 0.009, 8), flatMat("#222026", 0.4));
  lead.position.y = -0.104; lead.rotation.x = Math.PI;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.018, 8), flatMat("#e87a8c", 0.7));
  cap.position.y = 0.088;
  pencil.add(shaft, tip, lead, cap);
  g.add(pencil);

  return {
    g,
    pencil,
    bulbMat,
    setClock: (hours: number) => {
      const hNorm = ((hours % 12) + 12) % 12;
      const mNorm = ((hours * 60) % 60 + 60) % 60;
      hourPivot.rotation.z = -(hNorm / 12) * Math.PI * 2;
      minPivot.rotation.z = -(mNorm / 60) * Math.PI * 2;
    },
  };
}
