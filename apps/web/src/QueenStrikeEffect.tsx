export function QueenStrikeEffect({
  index,
  impact,
  finish,
}: {
  index: number;
  impact?: () => void;
  finish: () => void;
}) {
  return (
    <span
      className="queen-strike"
      aria-hidden="true"
      style={{
        left: `${((index % 8) + 0.5) * 12.5}%`,
        top: `${(Math.floor(index / 8) + 0.5) * 12.5}%`,
      }}
    >
      <span className="queen-strike-dim" />
      <span className="queen-strike-flash" onAnimationStart={impact} />
      <span className="queen-strike-shadow" onAnimationEnd={finish} />
      <span className="queen-strike-streak horizontal" />
      <span className="queen-strike-streak vertical" />
    </span>
  );
}
