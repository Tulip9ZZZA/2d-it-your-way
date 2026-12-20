// DEPTH LANES — the 2D way to stage depth. A lane pins a ground baseline
// (screen y where feet meet ground) and a scale (farther = higher and
// smaller). Characters and props are placed by lane, never by free 3D z.
import { laneAt as laneAtImpl } from "./lanes.js";

export interface Lane {
  id: string;
  baselineY: number;
  scale: number;
}

export const laneAt = (lanes: Lane[], id: string): Lane => {
  const l = lanes.find((x) => x.id === id);
  if (!l) throw new Error(`unknown lane "${id}" (available: ${lanes.map((x) => x.id).join(", ")})`);
  return l;
};

export interface LanePlacement {
  feetY: number; // px on screen
  heightPx: number; // character height in px at this lane
}

export const lanePlacement = (lane: Lane, filmH: number, heightFrac: number): LanePlacement => ({
  feetY: lane.baselineY * filmH,
  heightPx: heightFrac * lane.scale * filmH,
});
