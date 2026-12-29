/** Play and pause as one shape: the triangle splits into two bars. */
export function PlayButton({
  playing,
  what,
  onClick,
}: {
  playing: boolean;
  what: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${playing ? 'Pause' : 'Play'} ${what}`}
      onClick={onClick}
      className="-my-2 -mr-2.5 grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-desk"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
        <path
          className="transition-[d] duration-300 ease-(--ease)"
          style={{
            d: `path("${playing ? 'M7 5L10.500 5L10.500 19L7 19Z' : 'M8 5L13.500 8.500L13.500 15.500L8 19Z'}")`,
          }}
        />
        <path
          className="transition-[d] duration-300 ease-(--ease)"
          style={{
            d: `path("${playing ? 'M13.500 5L17 5L17 19L13.500 19Z' : 'M13.400 8.440L19 12L19 12L13.400 15.560Z'}")`,
          }}
        />
      </svg>
    </button>
  );
}
