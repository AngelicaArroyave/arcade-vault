"use client";

import { useEffect, useRef } from "react";
import {
  createAsteroidsGame,
  type AsteroidsCallbacks,
  type AsteroidsGame,
} from "../_games/asteroids/engine";
import { W, H } from "../_games/asteroids/constants";

type Props = AsteroidsCallbacks & {
  paused: boolean;
  restartToken: number;
};

export function AsteroidsCanvas({
  paused,
  restartToken,
  onScore,
  onLives,
  onLevel,
  onGameOver,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<AsteroidsGame | null>(null);
  const pausedRef = useRef(paused);
  const tokenRef = useRef(restartToken);
  const cbRef = useRef<AsteroidsCallbacks>({
    onScore,
    onLives,
    onLevel,
    onGameOver,
  });

  // Callbacks y pausa siempre actuales sin recrear el motor.
  useEffect(() => {
    cbRef.current = { onScore, onLives, onLevel, onGameOver };
    pausedRef.current = paused;
  });

  // El motor solo vive dentro del efecto: nada de Math.random/window en render.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = createAsteroidsGame(canvas, {
      onScore: (v) => cbRef.current.onScore(v),
      onLives: (v) => cbRef.current.onLives(v),
      onLevel: (v) => cbRef.current.onLevel(v),
      onGameOver: (v) => cbRef.current.onGameOver(v),
    });
    game.setPaused(pausedRef.current);
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    gameRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (tokenRef.current === restartToken) return;
    tokenRef.current = restartToken;
    gameRef.current?.restart();
  }, [restartToken]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
