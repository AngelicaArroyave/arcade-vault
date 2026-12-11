import type { GameSkin, SkinId } from "../skins";

export type FroggerColors = GameSkin<{
  goalZone: string;
  river: string;
  riverLine: string;
  safe: string;
  road: string;
  roadLine: string;
  mouth: string;
  mouthBorder: string;
  frog: string;
  frogDark: string;
  eyeWhite: string;
  pupil: string;
  log: string;
  logLine: string;
  turtle: string;
  turtleScale: string;
  turtleSunk: string;
  vehicles: string[];
  truck: string;
  truckCab: string;
  wheel: string;
  windshield: string;
  hudStroke: string;
  hudBand: string;
  timeHigh: string;
  timeMid: string;
  timeLow: string;
}>;

// background/textDim/accent cumplen el contrato base; el tablero se pinta por zonas.
export const SKINS: Record<SkinId, FroggerColors> = {
  classic: {
    background: "#000",
    text: "#fff",
    textDim: "rgba(255,255,255,0.65)",
    accent: "#39ff14",
    overlay: "rgba(0, 0, 0, 0.6)",
    goalZone: "#0b3d1f",
    river: "#0a2a5a",
    riverLine: "rgba(120, 180, 255, 0.12)",
    safe: "#14532d",
    road: "#15151c",
    roadLine: "rgba(255, 255, 255, 0.25)",
    mouth: "#052e16",
    mouthBorder: "#f5c542",
    frog: "#39ff14",
    frogDark: "#1f9e0a",
    eyeWhite: "#fff",
    pupil: "#000",
    log: "#8a5a2b",
    logLine: "#5e3b17",
    turtle: "#2e9e5b",
    turtleScale: "#1d6e3e",
    turtleSunk: "rgba(46, 158, 91, 0.35)",
    vehicles: ["#e63946", "#f5c542", "#3a86ff"],
    truck: "#8d99ae",
    truckCab: "#ef6c00",
    wheel: "#111",
    windshield: "rgba(255,255,255,0.55)",
    hudStroke: "#000",
    hudBand: "rgba(0, 0, 0, 0.55)",
    timeHigh: "#39ff14",
    timeMid: "#ffd60a",
    timeLow: "#ff3b30",
  },
  neon: {
    background: "#0a0a0f",
    text: "#e8faff",
    textDim: "rgba(232,250,255,0.6)",
    accent: "#b6ff00",
    overlay: "rgba(10, 10, 15, 0.75)",
    goalZone: "#0a1a14",
    river: "#0a0f2e",
    riverLine: "rgba(0, 240, 255, 0.22)",
    safe: "#12082a",
    road: "#0a0a0f",
    roadLine: "rgba(255, 43, 214, 0.45)",
    mouth: "#05050a",
    mouthBorder: "#00f0ff",
    frog: "#b6ff00",
    frogDark: "#5fa800",
    eyeWhite: "#e8faff",
    pupil: "#0a0a0f",
    log: "#ff2bd6",
    logLine: "#7a0f66",
    turtle: "#00f0ff",
    turtleScale: "#00798a",
    turtleSunk: "rgba(0, 240, 255, 0.35)",
    vehicles: ["#ff2bd6", "#00f0ff", "#b6ff00"],
    truck: "#7b5cff",
    truckCab: "#ff9100",
    wheel: "#0a0a0f",
    windshield: "rgba(232,250,255,0.6)",
    hudStroke: "#0a0a0f",
    hudBand: "rgba(10, 10, 15, 0.8)",
    timeHigh: "#b6ff00",
    timeMid: "#ffe600",
    timeLow: "#ff2bd6",
  },
  retro: {
    background: "#1a1a0a",
    text: "#d4c896",
    textDim: "rgba(212,200,150,0.65)",
    accent: "#c8a832",
    overlay: "rgba(26, 26, 10, 0.7)",
    goalZone: "#232310",
    river: "#14140a",
    riverLine: "rgba(200, 168, 50, 0.22)",
    safe: "#2a2810",
    road: "#1a1a0a",
    roadLine: "rgba(212, 200, 150, 0.3)",
    mouth: "#0e0e05",
    mouthBorder: "#c8a832",
    frog: "#d4c896",
    frogDark: "#8f7d24",
    eyeWhite: "#1a1a0a",
    pupil: "#d4c896",
    log: "#8f7d24",
    logLine: "#4d4212",
    turtle: "#a88f28",
    turtleScale: "#5c4f14",
    turtleSunk: "rgba(168, 143, 40, 0.35)",
    vehicles: ["#c8a832", "#d4c896", "#9a8420"],
    truck: "#7a7040",
    truckCab: "#c8a832",
    wheel: "#0e0e05",
    windshield: "rgba(26,26,10,0.7)",
    hudStroke: "#1a1a0a",
    hudBand: "rgba(26, 26, 10, 0.8)",
    timeHigh: "#d4c896",
    timeMid: "#c8a832",
    timeLow: "#a0541e",
  },
};
