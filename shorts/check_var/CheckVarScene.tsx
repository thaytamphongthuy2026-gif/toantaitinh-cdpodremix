// Check VAR · THE SCENE: Full Video master + true Shorts cuts with real Gemini 3.8 Flash TTS (Fenrir Southern Vietnamese Saigon) audio.
import React, { useLayoutEffect, useMemo } from "react";
import { Sequence, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildCharacter, disposeCharacter, type Env } from "../../kit/character/build";
import { addSkeletonOverlay, skeletonDebugDefault } from "../../kit/character/debug";
import { mountCheckVarWorld } from "./world";
import { DAD, KHOA } from "./cast";
import { dadPoseFull, khoaPoseFull, moodAtFull, clockAtFull, pencilWorldPos } from "./acting";
import {
  BEATS, CLIPS_BY_MODE, FULL_CAPTION_LINES, SFX_SLAM_FILE, VOICE_AUDIO_READY,
  WIDTH, HEIGHT, fullCameraAt, mapToFullFrame,
  type ScriptMode,
} from "./layout";

export type CheckVarProps = {
  mode: ScriptMode;
  skeleton?: boolean;
  captions?: boolean;
};

const FILL: React.CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column",
};

const Inner: React.FC<{ mode: ScriptMode; skeleton: boolean }> = ({ mode, skeleton }) => {
  const localF = useCurrentFrame();
  const fullF = mapToFullFrame(mode, localF);
  const { camera, scene, gl, invalidate } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const W = useMemo(() => mountCheckVarWorld(scene, gl), [scene, gl]);

  const s = fullCameraAt(fullF);
  const cp = new THREE.Vector3(...s.pos);
  const tp = new THREE.Vector3(...s.target);
  const fwd = tp.clone().sub(cp).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(fwd, THREE.MathUtils.degToRad(s.roll));
  cam.position.copy(cp);
  cam.up.copy(up);
  cam.lookAt(tp);
  cam.fov = s.fov;
  cam.near = 0.05;
  cam.far = 60;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  const mood = moodAtFull(fullF);
  const clockHours = clockAtFull(fullF);
  const e = W.update(cam, mood, clockHours);

  const camD = W.chars.worldToLocal(cam.position.clone());
  const env: Env = {
    cam: [camD.x, camD.y, camD.z],
    light: e.keyDir,
    shadow: e.character.shadow,
    shadowStrength: e.character.shadowStrength,
    shadowLength: e.character.shadowLength,
  };

  useLayoutEffect(() => {
    const pDad = dadPoseFull(fullF);
    const pKhoa = khoaPoseFull(fullF);
    const gDad = buildCharacter(pDad, DAD.style, env);
    const gKhoa = buildCharacter(pKhoa, KHOA.style, env);
    if (skeleton) {
      addSkeletonOverlay(gDad);
      addSkeletonOverlay(gKhoa);
    }
    W.chars.add(gDad, gKhoa);
    W.siteLight(W.chars, e);

    const pen = pencilWorldPos(pKhoa);
    W.room.pencil.position.set(...pen.pos);
    W.room.pencil.rotation.set(...pen.rot);

    invalidate();
    return () => {
      W.chars.remove(gDad, gKhoa);
      disposeCharacter(gDad);
      disposeCharacter(gKhoa);
    };
  });

  return null;
};

const Captions: React.FC<{ mode: ScriptMode }> = ({ mode }) => {
  const localF = useCurrentFrame();
  const fullF = mapToFullFrame(mode, localF);
  const line = FULL_CAPTION_LINES.find((l) => fullF >= l[0].f0 - 2 && fullF < l[l.length - 1].f1 + 4);
  if (!line) return null;

  return (
    <div style={{ ...FILL, justifyContent: "flex-end", alignItems: "center", paddingBottom: 320, pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: 940,
          paddingLeft: 32,
          paddingRight: 32,
          textAlign: "center",
          fontFamily: '"Noto Sans", "Segoe UI", "Roboto", "DejaVu Sans", Arial, sans-serif',
          fontSize: 60,
          lineHeight: 1.24,
          fontWeight: 900,
        }}
      >
        {line.map((w, i) => {
          const on = fullF >= w.f0 && fullF < w.f1 + 2;
          const shown = fullF >= w.f0;
          const highlight = w.speaker === "dad" ? "#ff7a45" : w.speaker === "khoa" ? "#6be5ff" : "#ffd23a";
          return (
            <span
              key={i}
              style={{
                color: on ? highlight : "#ffffff",
                opacity: shown ? 1 : 0,
                WebkitTextStroke: "9px #181018",
                paintOrder: "stroke",
                marginRight: 15,
                display: "inline-block",
                transform: `scale(${on ? 1.07 : 1})`,
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const AudioTrack: React.FC<{ mode: ScriptMode }> = ({ mode }) => {
  const clips = CLIPS_BY_MODE[mode];
  const slamClip = clips.find((c) => BEATS.slam >= c.fullStart && BEATS.slam < c.fullEnd);
  const slamLocalFrame = slamClip ? slamClip.localStart + (BEATS.slam - slamClip.fullStart) : null;

  return (
    <>
      {VOICE_AUDIO_READY &&
        clips.map((clip) => (
          <Sequence
            key={`${mode}-${clip.seg.id}`}
            from={clip.localStart}
            durationInFrames={clip.durationFrames}
            layout="none"
          >
            <Audio src={staticFile(clip.seg.audioFile)} volume={1} />
          </Sequence>
        ))}
      {slamLocalFrame !== null && (
        <Sequence from={slamLocalFrame} durationInFrames={20} layout="none">
          <Audio src={staticFile(SFX_SLAM_FILE)} volume={0.72} />
        </Sequence>
      )}
    </>
  );
};

export const CheckVarScene: React.FC<CheckVarProps> = ({ mode, skeleton, captions = true }) => (
  <div style={{ ...FILL, backgroundColor: "#1f2e52" }}>
    <AudioTrack mode={mode} />
    <ThreeCanvas
      width={WIDTH}
      height={HEIGHT}
      shadows
      gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 48, near: 0.05, far: 60 }}
    >
      <Inner mode={mode} skeleton={skeleton ?? skeletonDebugDefault()} />
    </ThreeCanvas>
    <div
      style={{
        ...FILL,
        background: "radial-gradient(ellipse 84% 74% at 50% 48%, rgba(0,0,0,0) 60%, rgba(12,14,28,0.34) 100%)",
        pointerEvents: "none",
      }}
    />
    {captions && <Captions mode={mode} />}
  </div>
);
