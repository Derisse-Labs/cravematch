declare module "canvas-confetti" {
  type Options = {
    particleCount?: number;
    spread?: number;
    startVelocity?: number;
    gravity?: number;
    ticks?: number;
    scalar?: number;
    colors?: string[];
    disableForReducedMotion?: boolean;
    origin?: {
      x?: number;
      y?: number;
    };
  };

  interface Confetti {
    (options?: Options): Promise<null> | null;
    reset(): void;
  }

  interface ConfettiModule extends Confetti {
    create(canvas: HTMLCanvasElement, options?: { resize?: boolean; disableForReducedMotion?: boolean }): Confetti;
  }

  const confetti: ConfettiModule;
  export default confetti;
}
