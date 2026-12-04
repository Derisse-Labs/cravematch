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

  const confetti: Confetti;
  export default confetti;
}
