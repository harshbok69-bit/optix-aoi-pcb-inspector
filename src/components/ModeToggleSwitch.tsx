"use client";

import { useRouter } from "next/navigation";

interface ModeToggleSwitchProps {
  mode: "archive" | "inspect";
  isLightSurface?: boolean;
}

export function ModeToggleSwitch({
  mode,
  isLightSurface = false,
}: ModeToggleSwitchProps) {
  const router = useRouter();
  const isLive = mode === "inspect";

  const handleToggle = () => {
    router.push(isLive ? "/" : "/inspect");
  };

  return (
    <div className="hidden md:flex items-center gap-2.5">
      <button
        type="button"
        onClick={() => router.push("/")}
        className={`font-ui-outfit text-[10px] font-semibold uppercase tracking-widest transition-colors ${
          !isLive
            ? isLightSurface
              ? "text-[#00604a]"
              : "text-white"
            : isLightSurface
              ? "text-[#2c2c2c]/55 hover:text-[#2c2c2c]"
              : "text-[#8B9BB0] hover:text-white"
        }`}
      >
        Archive
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={isLive}
        aria-label="Toggle between Archive and Live AOI mode"
        onClick={handleToggle}
        className={`relative inline-flex h-[18px] w-[36px] shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          isLightSurface
            ? "bg-[#2c2c2c]/15 ring-1 ring-[#00604a]/20"
            : "bg-white/15 ring-1 ring-white/20"
        }`}
      >
        <span
          className={`inline-block h-[10px] w-[10px] rounded-full bg-[#00604a] shadow-xs transition-transform duration-300 ${
            isLive ? "translate-x-[22px]" : "translate-x-[4px]"
          } ${!isLightSurface ? "ring-1 ring-[#d4af37]/60" : ""}`}
        />
      </button>

      <button
        type="button"
        onClick={() => router.push("/inspect")}
        className={`font-ui-outfit text-[10px] font-semibold uppercase tracking-widest transition-colors ${
          isLive
            ? "text-emerald-400"
            : isLightSurface
              ? "text-[#2c2c2c]/55 hover:text-[#2c2c2c]"
              : "text-[#8B9BB0] hover:text-white"
        }`}
      >
        Live AOI
      </button>
    </div>
  );
}
