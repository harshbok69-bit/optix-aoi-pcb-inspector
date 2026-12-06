"use client";

import Link from "next/link";

export type PlaqueDefectSlug =
  | "solder-bridge"
  | "tombstoning"
  | "missing-component"
  | "open-joint"
  | "component-shift";

export interface DefectPlaqueItem {
  slug: PlaqueDefectSlug;
  title: string;
  ipcMeta: string;
  statusTone: "crimson" | "gold";
  description: string;
  footprint: string;
  code: string;
  imageSrc?: string;
}

function MacroDefectArtwork({ slug }: { slug: PlaqueDefectSlug }) {
  return (
    <svg
      viewBox="0 0 320 240"
      className="h-full w-full select-none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Classic #0d5c36 Solder-Mask Substrate */}
      <rect width="320" height="240" fill="#0d5c36" />
      <rect
        x="10"
        y="10"
        width="300"
        height="220"
        fill="none"
        stroke="rgba(254,253,239,0.22)"
        strokeWidth="1"
      />
      {/* Copper traces under mask */}
      <g stroke="#147a49" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M20 70 H92 L118 96" />
        <path d="M20 120 H88" />
        <path d="M20 170 H92 L118 144" />
        <path d="M300 70 H228 L202 96" />
        <path d="M300 120 H232" />
        <path d="M300 170 H228 L202 144" />
      </g>

      {/* Vias */}
      {[
        [46, 46],
        [274, 46],
        [46, 194],
        [274, 194],
      ].map(([vx, vy], i) => (
        <g key={i}>
          <circle cx={vx} cy={vy} r="6" fill="#d4af37" />
          <circle cx={vx} cy={vy} r="2.6" fill="#0b0f10" />
        </g>
      ))}

      {slug === "solder-bridge" && (
        <g>
          {/* SOIC-8 / QFP leads + gold ENIG pads */}
          {[78, 106, 134, 162].map((y, idx) => (
            <g key={idx}>
              <rect x="86" y={y - 6} width="32" height="12" fill="#d4af37" />
              <rect x="202" y={y - 6} width="32" height="12" fill="#d4af37" />
              <rect x="94" y={y - 4} width="26" height="8" fill="#cbd5e1" />
              <rect x="200" y={y - 4} width="26" height="8" fill="#cbd5e1" />
            </g>
          ))}
          {/* Molten Solder Bridge connecting pins 2 & 3 on right */}
          <rect
            x="202"
            y="99"
            width="28"
            height="42"
            rx="10"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth="1.5"
          />
          <rect x="208" y="106" width="10" height="26" rx="4" fill="#ffffff" opacity="0.6" />
          {/* IC Body */}
          <rect x="118" y="58" width="84" height="124" rx="3" fill="#171b22" stroke="#334155" />
          <circle cx="132" cy="72" r="4" fill="#475569" />
          <text
            x="160"
            y="124"
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize="14"
            fontFamily="monospace"
            fontWeight="bold"
          >
            U2-SOIC
          </text>
          {/* Crimson highlight callout */}
          <rect
            x="196"
            y="94"
            width="42"
            height="52"
            fill="none"
            stroke="#bd264a"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        </g>
      )}

      {slug === "tombstoning" && (
        <g>
          <rect x="88" y="84" width="144" height="72" fill="none" stroke="#fefdef" strokeWidth="1.5" opacity="0.8" />
          {/* Left bare ENIG pad */}
          <rect x="96" y="96" width="38" height="48" fill="#d4af37" />
          {/* Right pad with solder fillet */}
          <rect x="186" y="96" width="38" height="48" fill="#d4af37" />
          <rect x="186" y="100" width="26" height="40" fill="#cbd5e1" />
          {/* Lifted resistor body tilted vertically */}
          <g transform="translate(198, 120) rotate(-14)">
            <rect x="-14" y="-76" width="32" height="80" rx="2" fill="#171b22" stroke="#334155" />
            <rect x="-14" y="-78" width="32" height="14" fill="#cbd5e1" />
            <rect x="-14" y="-8" width="32" height="12" fill="#94a3b8" />
          </g>
          <text x="160" y="72" textAnchor="middle" fill="#fefdef" fontSize="14" fontFamily="monospace" fontWeight="bold">
            R12 · 0805
          </text>
          <rect x="88" y="42" width="144" height="114" fill="none" stroke="#bd264a" strokeWidth="2" strokeDasharray="4 2" />
        </g>
      )}

      {slug === "missing-component" && (
        <g>
          {/* Crisp white silkscreen footprint with empty ENIG pads */}
          <rect x="92" y="86" width="136" height="68" fill="none" stroke="#fefdef" strokeWidth="2" />
          <rect x="102" y="96" width="40" height="48" fill="#d4af37" />
          <rect x="178" y="96" width="40" height="48" fill="#d4af37" />
          {/* Subtle solder paste deposits on bare pads */}
          <rect x="107" y="102" width="30" height="36" fill="#cbd5e1" opacity="0.65" />
          <rect x="183" y="102" width="30" height="36" fill="#cbd5e1" opacity="0.65" />
          <text x="160" y="72" textAnchor="middle" fill="#fefdef" fontSize="14" fontFamily="monospace" fontWeight="bold">
            D83 · UNPOPULATED
          </text>
          <rect x="84" y="78" width="152" height="84" fill="none" stroke="#d4af37" strokeWidth="2" strokeDasharray="4 2" />
        </g>
      )}

      {slug === "open-joint" && (
        <g>
          <rect x="88" y="86" width="144" height="68" fill="none" stroke="#fefdef" strokeWidth="1.5" opacity="0.8" />
          {/* Left pad starved / bare gold exposed */}
          <rect x="96" y="96" width="40" height="48" fill="#d4af37" />
          {/* Right pad healthy silver fillet */}
          <rect x="184" y="96" width="40" height="48" fill="#d4af37" />
          <rect x="182" y="100" width="26" height="40" fill="#cbd5e1" />
          {/* Tan MLCC Capacitor body */}
          <rect x="122" y="100" width="66" height="40" fill="#c49158" />
          <rect x="114" y="100" width="14" height="40" fill="#94a3b8" />
          <rect x="182" y="100" width="14" height="40" fill="#cbd5e1" />
          <text x="160" y="72" textAnchor="middle" fill="#fefdef" fontSize="14" fontFamily="monospace" fontWeight="bold">
            C148 · OPEN FILLET
          </text>
          <rect x="90" y="90" width="46" height="60" fill="none" stroke="#d4af37" strokeWidth="2" strokeDasharray="4 2" />
        </g>
      )}

      {slug === "component-shift" && (
        <g>
          {/* Fixed gold ENIG pads */}
          <rect x="94" y="96" width="38" height="48" fill="#d4af37" />
          <rect x="188" y="96" width="38" height="48" fill="#d4af37" />
          <rect x="86" y="86" width="148" height="68" fill="none" stroke="#fefdef" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.8" />
          {/* Skewed/rotated 0603 resistor */}
          <g transform="translate(166, 114) rotate(22)">
            <rect x="-46" y="-18" width="18" height="36" fill="#cbd5e1" />
            <rect x="28" y="-18" width="18" height="36" fill="#cbd5e1" />
            <rect x="-28" y="-18" width="56" height="36" fill="#171b22" stroke="#334155" />
            <text x="0" y="5" textAnchor="middle" fill="#fefdef" fontSize="13" fontFamily="monospace" fontWeight="bold">
              103
            </text>
          </g>
          <text x="160" y="70" textAnchor="middle" fill="#fefdef" fontSize="14" fontFamily="monospace" fontWeight="bold">
            Q1 / R19 · SKEW 22°
          </text>
          <rect x="98" y="78" width="134" height="86" fill="none" stroke="#bd264a" strokeWidth="2" strokeDasharray="4 2" />
        </g>
      )}
    </svg>
  );
}

interface PlaqueCardProps {
  item: DefectPlaqueItem;
  delayMs?: number;
}

export function PlaqueCard({ item, delayMs = 0 }: PlaqueCardProps) {
  return (
    <Link
      href="/inspect"
      style={{ animationDelay: `${delayMs}ms` }}
      className="group relative flex aspect-[4/5] flex-col justify-between border border-[#00604a]/12 bg-[#eeedd9] p-4 transition-all duration-700 hover:border-[#00604a]/35 hover:shadow-[0_20px_44px_rgba(0,96,74,0.16)] reveal-stagger"
    >
      {/* Four 16px ENIG Gold (#d4af37) Ornamental Corner Brackets */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-2 h-[16px] w-[16px] border-l-[1.5px] border-t-[1.5px] border-[#d4af37]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-2 h-[16px] w-[16px] border-r-[1.5px] border-t-[1.5px] border-[#d4af37]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2 h-[16px] w-[16px] border-b-[1.5px] border-l-[1.5px] border-[#d4af37]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-2 h-[16px] w-[16px] border-b-[1.5px] border-r-[1.5px] border-[#d4af37]"
      />

      {/* Top Specimen Index Header */}
      <div className="flex items-center justify-between px-1 pt-0.5 font-mono-tech text-[10px] text-[#2c2c2c]/65">
        <span>{item.code}</span>
        <span>{item.footprint}</span>
      </div>

      {/* Centered Macro PCB Inspection Visual (grayscale -> color + 1.08x over 700ms) */}
      <div className="my-3 flex flex-1 items-center justify-center overflow-hidden border border-[#00604a]/15 bg-[#0b0f10]">
        <div className="h-full w-full grayscale transition-all duration-700 ease-out group-hover:scale-[1.08] group-hover:grayscale-0 group-hover:drop-shadow-[0_10px_22px_rgba(0,96,74,0.25)]">
          {item.imageSrc ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={item.imageSrc}
              alt={`${item.title} macro PCB defect specimen`}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <MacroDefectArtwork slug={item.slug} />
          )}
        </div>
      </div>

      {/* Metadata + Playfair Display Title + Outfit Description */}
      <div className="space-y-1.5 px-1 pb-1">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              item.statusTone === "crimson" ? "bg-[#bd264a]" : "bg-[#d4af37]"
            }`}
          />
          <span className="font-serif-editorial text-xs italic text-[#2c2c2c]/75">
            {item.ipcMeta}
          </span>
        </div>

        <h3 className="font-serif-editorial text-2xl font-bold leading-snug text-[#2c2c2c] transition-colors group-hover:text-[#00604a]">
          {item.title}
        </h3>

        <p className="font-ui-outfit text-xs leading-relaxed text-[#2c2c2c]/75">
          {item.description}
        </p>
      </div>
    </Link>
  );
}
