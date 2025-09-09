export interface Player {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
}

export interface Enemy {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  type: "basic" | "fast" | "large";
  color: string;
  health: number;
  points: number;
}

export interface Bullet {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
}

export interface GameState {
  player: Player;
  enemies: Enemy[];
  bullets: Bullet[];
  score: number;
  gameOver: boolean;
  paused: boolean;
  lastShotTime: number;
  gameTime: number;
  difficultyLevel: number;
  lastEnemySpawnTime: number;
  enemiesDestroyed: number;
}
