import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { GameState, Player, Enemy, Bullet } from '@/types/game';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// --- Embedded hook: useKeyboard ---
const useKeyboard = () => {
  const [keys, setKeys] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      setKeys(prev => ({ ...prev, [event.code]: true }));
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      setKeys(prev => ({ ...prev, [event.code]: false }));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return keys;
};

// --- Embedded component: TouchControls ---
interface TouchControlsProps {
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onShoot: () => void;
  onStopMove: () => void;
}

const TouchControls: React.FC<TouchControlsProps> = ({
  onMoveLeft,
  onMoveRight,
  onShoot,
  onStopMove
}) => {
  return (
    <div className="flex justify-center items-center gap-4 p-4 bg-card/50 rounded-lg backdrop-blur-sm">
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="lg"
          className="w-16 h-16 text-2xl font-mono neon-glow border-primary text-primary"
          onTouchStart={onMoveLeft}
          onTouchEnd={onStopMove}
          onMouseDown={onMoveLeft}
          onMouseUp={onStopMove}
        >
          ←
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="w-16 h-16 text-2xl font-mono neon-glow border-primary text-primary"
          onTouchStart={onMoveRight}
          onTouchEnd={onStopMove}
          onMouseDown={onMoveRight}
          onMouseUp={onStopMove}
        >
          →
        </Button>
      </div>
      <Button
        size="lg"
        className="w-20 h-16 text-lg font-mono bg-accent text-accent-foreground neon-glow"
        onTouchStart={onShoot}
        onMouseDown={onShoot}
      >
        DISPARAR
      </Button>
    </div>
  );
};


// --- Game constants ---
const getCanvasSize = () => {
  const isMobile = window.innerWidth < 768;
  return {
    width: isMobile ? Math.min(350, window.innerWidth - 40) : 800,
    height: isMobile ? Math.min(500, window.innerHeight - 200) : 600
  };
};
const PLAYER_SPEED = 5;
const BULLET_SPEED = 7;
const BASE_ENEMY_SPEED = 0.5;
const SPAWN_INTERVAL_BASE = 2000; // milliseconds
const DIFFICULTY_INCREASE_INTERVAL = 10000; // 10 seconds

// Enemy definitions
const ENEMY_TYPES = {
  basic: { type: 'basic' as const, size: { mobile: 20, desktop: 25 }, speed: BASE_ENEMY_SPEED, color: '#ff4d4d', points: 10, health: 1 }, // Red
  fast: { type: 'fast' as const, size: { mobile: 15, desktop: 20 }, speed: BASE_ENEMY_SPEED * 1.5, color: '#ff9a00', points: 20, health: 1 }, // Orange
  large: { type: 'large' as const, size: { mobile: 30, desktop: 40 }, speed: BASE_ENEMY_SPEED * 0.7, color: '#ff00ff', points: 30, health: 3 } // Magenta
};


const SpaceInvadersComponent: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);
  const keys = useKeyboard();
  const isMobile = useIsMobile();
  
  const [canvasSize, setCanvasSize] = useState(getCanvasSize());
  const [touchControls, setTouchControls] = useState({
    left: false,
    right: false,
  });

  const getInitialState = useCallback((): GameState => ({
    player: {
      x: canvasSize.width / 2 - (isMobile ? 15 : 20),
      y: canvasSize.height - 60,
      width: isMobile ? 30 : 40,
      height: isMobile ? 20 : 30,
      speed: PLAYER_SPEED
    },
    enemies: [],
    bullets: [],
    score: 0,
    gameOver: false,
    paused: true, // Start paused
    lastShotTime: 0,
    gameTime: 0,
    difficultyLevel: 1,
    lastEnemySpawnTime: 0,
    enemiesDestroyed: 0,
  }), [canvasSize, isMobile]);

  const [gameState, setGameState] = useState<GameState>(getInitialState());

  // Handle screen resize
  useEffect(() => {
    const handleResize = () => {
      const newSize = getCanvasSize();
      setCanvasSize(newSize);
      setGameState(prev => ({
        ...prev,
        player: {
          ...prev.player,
          x: newSize.width / 2 - prev.player.width / 2,
          y: newSize.height - 60,
        }
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  const resetGame = useCallback(() => {
    setGameState(getInitialState());
    toast.success("Juego Reiniciado", { description: "Sobrevive el mayor tiempo posible." });
  }, [getInitialState]);

  const startGame = () => {
    if (gameState.gameOver) {
      resetGame();
    }
    setGameState(prev => ({ ...prev, paused: false }));
    lastTimeRef.current = performance.now();
    if (gameState.gameTime === 0) { // Only show on first start
        toast.info("¡Comienza la supervivencia!", { description: "¡Cuidado con los enemigos!" });
    }
  };


  const gameLoop = useCallback((timestamp: number) => {
    animationRef.current = requestAnimationFrame(gameLoop);

    if (!lastTimeRef.current) {
      lastTimeRef.current = timestamp;
    }
    const deltaTime = timestamp - lastTimeRef.current;
    lastTimeRef.current = timestamp;

    if (gameState.paused || gameState.gameOver) {
        return;
    }

    setGameState(prevState => {
      if (prevState.gameOver || prevState.paused) return prevState;

      let newState = { ...prevState };
      newState.gameTime += deltaTime;

      // --- DIFFICULTY PROGRESSION ---
      if (newState.gameTime > newState.difficultyLevel * DIFFICULTY_INCREASE_INTERVAL) {
        newState.difficultyLevel++;
        toast.warning(`¡Nivel de dificultad ${newState.difficultyLevel}!`);
      }

      // --- PLAYER MOVEMENT ---
      if ((keys.ArrowLeft || touchControls.left) && newState.player.x > 0) {
        newState.player.x -= newState.player.speed;
      }
      if ((keys.ArrowRight || touchControls.right) && newState.player.x < canvasSize.width - newState.player.width) {
        newState.player.x += newState.player.speed;
      }

      // --- PLAYER SHOOTING ---
      if (keys.Space) {
        const now = Date.now();
        if (now - newState.lastShotTime > 300) { // Cooldown
          newState.bullets = [...newState.bullets, {
            x: newState.player.x + newState.player.width / 2 - 2,
            y: newState.player.y,
            width: 4,
            height: 10,
            speed: BULLET_SPEED
          }];
          newState.lastShotTime = now;
        }
      }

      // --- ENEMY SPAWNING ---
      const spawnInterval = SPAWN_INTERVAL_BASE / (1 + (newState.difficultyLevel - 1) * 0.2);
      if (newState.gameTime - newState.lastEnemySpawnTime > spawnInterval) {
        const enemyConfigTypes = [ENEMY_TYPES.basic];
        if (newState.difficultyLevel >= 3) enemyConfigTypes.push(ENEMY_TYPES.fast);
        if (newState.difficultyLevel >= 5) enemyConfigTypes.push(ENEMY_TYPES.large);

        const enemyConfig = enemyConfigTypes[Math.floor(Math.random() * enemyConfigTypes.length)];
        const speedMultiplier = 1 + (newState.difficultyLevel - 1) * 0.3;
        
        newState.enemies = [...newState.enemies, {
          x: Math.random() * (canvasSize.width - enemyConfig.size[isMobile ? 'mobile' : 'desktop']),
          y: -enemyConfig.size[isMobile ? 'mobile' : 'desktop'],
          width: enemyConfig.size[isMobile ? 'mobile' : 'desktop'],
          height: enemyConfig.size[isMobile ? 'mobile' : 'desktop'],
          speed: enemyConfig.speed * speedMultiplier,
          type: enemyConfig.type,
          color: enemyConfig.color,
          health: enemyConfig.health,
          points: enemyConfig.points
        }];
        newState.lastEnemySpawnTime = newState.gameTime;
      }
      
      // --- UPDATE POSITIONS ---
      newState.bullets = newState.bullets
        .map(b => ({ ...b, y: b.y - b.speed }))
        .filter(b => b.y > -b.height);

      // Update enemy positions
      newState.enemies = newState.enemies.map(e => ({ ...e, y: e.y + e.speed }));

      // Check for escaped enemies BEFORE filtering them out
      if (!newState.gameOver) {
        const escapedEnemy = newState.enemies.find(e => e.y > canvasSize.height);
        if (escapedEnemy) {
          newState.gameOver = true;
          toast.error("¡Invasión Imparable!", { description: `Un enemigo ha llegado a la base. Puntuación: ${newState.score}` });
        }
      }

      // Filter out enemies that are off-screen
      newState.enemies = newState.enemies.filter(e => e.y < canvasSize.height);

      // --- COLLISION DETECTION ---
      const newBullets = [...newState.bullets];
      let newEnemies = [...newState.enemies];
      let scoreToAdd = 0;
      let killsToAdd = 0;

      for (let i = newBullets.length - 1; i >= 0; i--) {
        for (let j = newEnemies.length - 1; j >= 0; j--) {
          const bullet = newBullets[i];
          const enemy = newEnemies[j];
          if (bullet && enemy && checkCollision(bullet, enemy)) {
            newBullets.splice(i, 1);
            enemy.health -= 1;
            if (enemy.health <= 0) {
              scoreToAdd += enemy.points * newState.difficultyLevel;
              killsToAdd += 1;
              newEnemies.splice(j, 1);
            }
            break; 
          }
        }
      }

      newState.bullets = newBullets;
      newState.enemies = newEnemies;
      newState.score += scoreToAdd;
      newState.enemiesDestroyed += killsToAdd;

      // Player-enemy collision
      if (!newState.gameOver) {
          for (const enemy of newState.enemies) {
            if (checkCollision(newState.player, enemy)) {
              newState.gameOver = true;
              toast.error("¡Nave Destruida!", { description: `Has sido alcanzado. Puntuación: ${newState.score}` });
              break;
            }
          }
      }

      return newState;
    });
  }, [canvasSize, keys, touchControls, isMobile, gameState.paused, gameState.gameOver]);
  
  // Drawing logic
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = 'rgba(0, 0, 10, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw everything
    if (!gameState.gameOver) {
        drawPlayer(ctx, gameState.player);
    }
    gameState.enemies.forEach(enemy => drawEnemy(ctx, enemy));
    gameState.bullets.forEach(bullet => drawBullet(ctx, bullet));
    
  }, [gameState]);


  useEffect(() => {
    animationRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [gameLoop]);

  // Touch handlers
  const handleMoveLeft = () => setTouchControls(prev => ({ ...prev, left: true, right: false }));
  const handleMoveRight = () => setTouchControls(prev => ({ ...prev, right: true, left: false }));
  const handleStopMove = () => setTouchControls(prev => ({ ...prev, left: false, right: false }));
  const handleShoot = () => {
    setGameState(prevState => {
        if(prevState.paused || prevState.gameOver) return prevState;
        const now = Date.now();
        if (now - prevState.lastShotTime > 300) {
          const newBullets = [...prevState.bullets, {
            x: prevState.player.x + prevState.player.width / 2 - 2,
            y: prevState.player.y,
            width: 4,
            height: 10,
            speed: BULLET_SPEED
          }];
          return { ...prevState, bullets: newBullets, lastShotTime: now };
        }
        return prevState;
    });
  };

  const togglePause = () => {
    setGameState(prev => {
      if(prev.gameOver) return prev;
      const isNowPaused = !prev.paused;
      if (!isNowPaused) {
        lastTimeRef.current = performance.now(); // Reset timer on unpause
      }
      return { ...prev, paused: isNowPaused };
    });
  };

  const drawPlayer = (ctx: CanvasRenderingContext2D, player: Player) => {
    ctx.fillStyle = '#00ff41';
    ctx.shadowColor = '#00ff41';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2, player.y);
    ctx.lineTo(player.x, player.y + player.height);
    ctx.lineTo(player.x + player.width, player.y + player.height);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  
  const drawEnemy = (ctx: CanvasRenderingContext2D, enemy: Enemy) => {
    ctx.fillStyle = enemy.color;
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
    if(enemy.health > 1) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        const maxHealth = ENEMY_TYPES[enemy.type].health;
        ctx.fillRect(enemy.x, enemy.y - 4, enemy.width * (enemy.health / maxHealth), 2);
    }
    ctx.shadowBlur = 0;
  };
  
  const drawBullet = (ctx: CanvasRenderingContext2D, bullet: Bullet) => {
    ctx.fillStyle = '#00ffff';
    ctx.shadowColor = '#00ffff';
    ctx.shadowBlur = 5;
    ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
    ctx.shadowBlur = 0;
  };
  
  const checkCollision = (rect1: any, rect2: any) => {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
  };


  return (
    <div className="flex flex-col items-center gap-4 p-4 bg-background min-h-screen text-foreground">
      <div className="text-center">
        <h1 className={`font-mono text-primary animate-neon-flicker ${isMobile ? 'text-3xl' : 'text-6xl'}`}>
          Proyecto Evangelin
        </h1>
        <p className={`retro-text text-secondary mb-2 ${isMobile ? 'text-md' : 'text-lg'}`}>Capitán Alan al rescate</p>
        <div className={`score-display ${isMobile ? 'text-lg' : 'text-xl'}`}>
          PUNTAJE: {gameState.score.toString().padStart(6, '0')}
        </div>
        <div className={`retro-text text-secondary ${isMobile ? 'text-sm' : 'text-lg'}`}>
          NIVEL: {gameState.difficultyLevel} | ELIMINADOS: {gameState.enemiesDestroyed}
        </div>
      </div>

      <div className="relative scanlines">
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          className="game-canvas max-w-full"
        />
        
        {(gameState.gameOver || gameState.paused) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-75">
            {gameState.gameOver ? (
              <div className="text-center">
                <div className="game-over mb-4">FIN DEL JUEGO</div>
                <div className="retro-text text-secondary text-xl mb-4">
                  Puntuación Final: {gameState.score}
                </div>
                <Button onClick={startGame} className="retro-text">
                  JUGAR DE NUEVO
                </Button>
              </div>
            ) : (
                <div className="text-center">
                    <div className="retro-text text-primary text-4xl animate-pulse mb-4">
                        {gameState.gameTime === 0 ? "¿LISTO?" : "PAUSA"}
                    </div>
                    <Button onClick={startGame} className="retro-text">
                        {gameState.gameTime === 0 ? "INICIAR JUEGO" : "REANUDAR"}
                    </Button>
                </div>
            )}
          </div>
        )}
      </div>
      
      {isMobile && !gameState.gameOver && (
        <TouchControls
          onMoveLeft={handleMoveLeft}
          onMoveRight={handleMoveRight}
          onShoot={handleShoot}
          onStopMove={handleStopMove}
        />
      )}

      <div className="flex gap-4">
        <Button onClick={togglePause} disabled={gameState.gameOver || gameState.gameTime === 0} className="retro-text">
          {gameState.paused ? 'REANUDAR' : 'PAUSA'}
        </Button>
        <Button onClick={resetGame} className="retro-text">
          REINICIAR
        </Button>
      </div>
      
      <div className="retro-text text-muted-foreground text-center max-w-md text-sm mt-4">
          <p className="font-bold text-primary mb-2">INSTRUCCIONES</p>
          {isMobile ? (
            <p>¡Usa los controles táctiles para moverte y disparar! ¡Sobrevive tanto como puedas!</p>
          ) : (
            <p>← → para mover • ESPACIO para disparar. ¡Sobrevive a la embestida sin fin!</p>
          )}
          <div className="mt-2 space-y-1">
              <p><span className="text-[#ff4d4d]">■ Básico (10pts):</span> Enemigo estándar.</p>
              <p><span className="text-[#ff9a00]">■ Rápido (20pts):</span> Pequeño y veloz. Aparece en el Nivel 3.</p>
              <p><span className="text-[#ff00ff]">■ Grande (30pts):</span> Lento pero resistente. Aparece en el Nivel 5.</p>
          </div>
      </div>

    </div>
  );
};


export default SpaceInvadersComponent;