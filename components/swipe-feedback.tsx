type SwipeFeedbackProps = { direction: "left" | "right" };

/** One-shot tint over the next picture after a like (green) or a skip (white). */
export function SwipeFeedback({ direction }: SwipeFeedbackProps) {
  return (
    <div
      aria-hidden="true"
      className={`swipe-feedback pointer-events-none absolute inset-0 z-20 m-auto rounded-[22px] ${
        direction === "right" ? "bg-accent/55" : "bg-white/55"
      }`}
    />
  );
}
