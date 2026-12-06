export function OrnamentalDivider() {
  return (
    <div
      className="mx-auto flex w-full max-w-[1440px] items-center px-6"
      aria-hidden="true"
    >
      <div className="h-px flex-1 bg-[#d4af37]/40" />
      <div className="flex items-center gap-[12px] px-3">
        <span className="block h-px w-[48px] bg-[#d4af37]" />
        <svg
          viewBox="0 0 16 16"
          className="h-3.5 w-3.5 text-[#d4af37]"
          fill="none"
        >
          <path
            d="M8 1L15 8L8 15L1 8L8 1Z"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <circle cx="8" cy="8" r="1.8" fill="currentColor" />
        </svg>
        <span className="block h-px w-[48px] bg-[#d4af37]" />
      </div>
      <div className="h-px flex-1 bg-[#d4af37]/40" />
    </div>
  );
}
