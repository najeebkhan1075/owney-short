import React from "react";
import { Composition } from "remotion";
import { OwneyShort, OWNEY_FRAMES } from "./videos/owney/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="OwneyShort" component={OwneyShort} durationInFrames={OWNEY_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
