import type { SkinId } from "./skins";

export type GameCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void; // ~2 s después de perder la última vida
};

export type GameEngine = {
  setPaused: (paused: boolean) => void; // pausa del reproductor (PAUSA / FIN / modal)
  restart: () => void; // vuelve al estado inicial
  destroy: () => void; // cancela rAF y quita listeners
  setSkin: (skinId: SkinId) => void; // cambio de skin en caliente
};
