"use client";

import { useEffect, useRef } from "react";
import type { GameCallbacks, GameEngine } from "../_games/types";
import type { SkinId } from "../_games/skins";

type Props = GameCallbacks & {
  create: (
    c: HTMLCanvasElement,
    cb: GameCallbacks,
    skinId?: SkinId,
  ) => GameEngine;
  skinId?: SkinId;
  width: number;
  height: number;
  paused: boolean;
  restartToken: number;
};

export function GameCanvas({
  create,
  width,
  height,
  paused,
  restartToken,
  skinId,
  onScore,
  onLives,
  onLevel,
  onGameOver,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameEngine | null>(null);
  const pausedRef = useRef(paused);
  const tokenRef = useRef(restartToken);
  const skinRef = useRef(skinId);
  const cbRef = useRef<GameCallbacks>({
    onScore,
    onLives,
    onLevel,
    onGameOver,
  });

  // Callbacks y pausa siempre actuales sin recrear el motor.
  useEffect(() => {
    cbRef.current = { onScore, onLives, onLevel, onGameOver };
    pausedRef.current = paused;
    skinRef.current = skinId;
  });

  // El motor solo vive dentro del efecto: nada de Math.random/window en render.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = create(canvas, {
      onScore: (v) => cbRef.current.onScore(v),
      onLives: (v) => cbRef.current.onLives(v),
      onLevel: (v) => cbRef.current.onLevel(v),
      onGameOver: (v) => cbRef.current.onGameOver(v),
    }, skinRef.current);
    game.setPaused(pausedRef.current);
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, [create]);

  useEffect(() => {
    gameRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (skinId) gameRef.current?.setSkin(skinId);
  }, [skinId]);

  useEffect(() => {
    if (tokenRef.current === restartToken) return;
    tokenRef.current = restartToken;
    gameRef.current?.restart();
  }, [restartToken]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
