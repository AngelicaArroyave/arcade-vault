export type SkinId = "classic" | "neon" | "retro";

export type BaseSkinColors = {
  background: string;
  text: string;
  textDim: string;
  accent: string;
  overlay: string;
};

export type GameSkin<
  T extends Record<string, unknown> = Record<string, never>,
> = BaseSkinColors & T;

export const DEFAULT_SKIN: SkinId = "classic";
export const SKIN_IDS: SkinId[] = ["classic", "neon", "retro"];
