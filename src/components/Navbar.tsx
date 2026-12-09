"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ModeToggleSwitch } from "@/components/ModeToggleSwitch";

interface NavbarProps {
  rightSlot?: React.ReactNode;
}

const NAV_LINKS = [
  { label: "OVERVIEW", href: "/#overview" },
  { label: "DEFECT TAXONOMY", href: "/#taxonomy" },
  { label: "BENCHMARKS", href: "/#benchmarks" },
  { label: "VISION PIPELINE", href: "/#pipeline" },
  { label: "LOOKUP", href: "/#lookup" },
];

export function Navbar({ rightSlot }: NavbarProps) {
  const pathname = usePathname();
  const isInspect = pathname === "/inspect";
  const isLightSurface = !isInspect;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 h-[76px] w-full border-b transition-colors duration-300 backdrop-blur-md ${
        isLightSurface
          ? "border-[#00604a]/15 bg-[#fefdef]/90 text-[#2c2c2c]"
          : "border-white/10 bg-[#0b0f10]/85 text-[#E6EDF6]"
      }`}
    >
      <div className="mx-auto flex h-full max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: 32px Square Brand Badge + Title */}
        <Link
          href="/"
          className="flex items-center gap-3 transition-opacity hover:opacity-90"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#00604a] ring-1 ring-[#d4af37]/60">
            <svg
              viewBox="0 0 24 24"
              className="h-4.5 w-4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect
                x="7"
                y="7"
                width="10"
                height="10"
                className="stroke-white"
              />
              <path
                d="M12 2v5M12 17v5M2 12h5M17 12h5"
                className="stroke-[#d4af37]"
              />
              <circle
                cx="12"
                cy="12"
                r="2"
                className="fill-[#d4af37] stroke-none"
              />
            </svg>
          </div>
          <div className="flex flex-col leading-none">
            <span
              className={`font-serif-editorial text-sm font-bold tracking-wider ${
                isLightSurface ? "text-[#2c2c2c]" : "text-white"
              }`}
            >
              CircuitSight AI
            </span>
            <span
              className={`mt-1 font-ui-outfit text-[10px] font-medium uppercase tracking-[0.14em] ${
                isLightSurface ? "text-[#00604a]" : "text-[#d4af37]"
              }`}
            >
              SMT VISION LAB
            </span>
          </div>
        </Link>

        {/* Center: Editorial Navigation Links */}
        <nav
          aria-label="Primary"
          className="hidden xl:flex items-center gap-7"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`font-ui-outfit text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                isLightSurface
                  ? "text-[#2c2c2c]/80 hover:text-[#00604a]"
                  : "text-[#C6D1DE] hover:text-[#d4af37]"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right: Slot + Mode Toggle Switch + Square CTA */}
        <div className="flex items-center gap-3.5">
          {rightSlot}

          <ModeToggleSwitch
            mode={isInspect ? "inspect" : "archive"}
            isLightSurface={isLightSurface}
          />

          {!isInspect && (
            <Link
              href="/inspect"
              className="inline-flex items-center justify-center rounded-none border border-[#00604a] bg-[#00604a] px-4 py-2 font-ui-outfit text-[11px] font-semibold uppercase tracking-[0.1em] text-[#fefdef] transition-all hover:bg-[#004c3b]"
            >
              LAUNCH INSPECTOR
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
