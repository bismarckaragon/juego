import React from 'react';
import { Button } from '@/components/ui/button';

interface TouchControlsProps {
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onShoot: () => void;
  onStopMove: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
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
        FIRE
      </Button>
    </div>
  );
};