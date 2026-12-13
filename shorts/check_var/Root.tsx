import React from "react";
import { Composition } from "remotion";
import { CheckVarScene } from "./CheckVarScene";
import { DURATION, FPS, WIDTH, HEIGHT } from "./layout";

export const Root: React.FC = () => (
  <>
    <Composition
      id="CheckVarFull"
      component={CheckVarScene}
      durationInFrames={DURATION.long}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ mode: "long" as const, skeleton: false, captions: true }}
    />
    <Composition
      id="CheckVarShort1"
      component={CheckVarScene}
      durationInFrames={DURATION.short1}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ mode: "short1" as const, skeleton: false, captions: true }}
    />
    <Composition
      id="CheckVarShort2"
      component={CheckVarScene}
      durationInFrames={DURATION.short2}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ mode: "short2" as const, skeleton: false, captions: true }}
    />
    <Composition
      id="CheckVarFullNoCaptions"
      component={CheckVarScene}
      durationInFrames={DURATION.long}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ mode: "long" as const, skeleton: false, captions: false }}
    />
    <Composition
      id="CheckVarSkeleton"
      component={CheckVarScene}
      durationInFrames={DURATION.short1}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ mode: "short1" as const, skeleton: true, captions: true }}
    />
  </>
);
