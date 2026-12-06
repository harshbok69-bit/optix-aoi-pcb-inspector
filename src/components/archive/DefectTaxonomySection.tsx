import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { OrnamentalDivider } from "@/components/archive/OrnamentalDivider";
import { YoloV11Badge } from "@/components/YoloV11Badge";
import {
  PlaqueCard,
  type DefectPlaqueItem,
} from "@/components/archive/PlaqueCard";

const DEFECT_PLAQUES: DefectPlaqueItem[] = [
  {
    slug: "solder-bridge",
    code: "CAT-01",
    footprint: "SOIC / LQFP-48",
    title: "Solder Bridging",
    ipcMeta: "IPC-A-610 Class 3 · §8.3.2 Critical Fault",
    statusTone: "crimson",
    description:
      "Unwanted solder meniscus shorting two or more adjacent fine-pitch IC gull-wing leads or pads, creating immediate electrical continuity faults.",
  },
  {
    slug: "tombstoning",
    code: "CAT-02",
    footprint: "0402 / 0603 / 0805",
    title: "Tombstoning",
    ipcMeta: "IPC-A-610 Class 3 · §8.3.1 Critical Fault",
    statusTone: "crimson",
    imageSrc: "/images/defect-tombstoning.jpg",
    description:
      "Uneven reflow surface tension lifts one end of a passive MLCC or resistor vertically off its ENIG pad, leaving an open circuit.",
  },
  {
    slug: "missing-component",
    code: "CAT-03",
    footprint: "ALL SMD LANDS",
    title: "Missing Component",
    ipcMeta: "IPC-A-610 Class 3 · §8.1.1 Major Fault",
    statusTone: "gold",
    description:
      "Designated silkscreened footprint exhibits bare tinned pads or paste deposits with no populated package bridging the land pattern.",
  },
  {
    slug: "open-joint",
    code: "CAT-04",
    footprint: "MLCC / QFN / SOT",
    title: "Open Joint",
    ipcMeta: "IPC-A-610 Class 3 · §8.3.3 Major Fault",
    statusTone: "gold",
    description:
      "Insufficient solder volume, starved wetting, or cold joint exposing bare ENIG gold at the termination fillet edge.",
  },
  {
    slug: "component-shift",
    code: "CAT-05",
    footprint: "0603 / QFN / QFP",
    title: "Component Shift",
    ipcMeta: "IPC-A-610 Class 3 · §8.2.2 Major Fault",
    statusTone: "crimson",
    description:
      "Lateral displacement or rotational skew (>25% pad width overhang) misaligning component leads off their target copper land.",
  },
];

export function DefectTaxonomySection() {
  return (
    <div className="relative overflow-hidden bg-transparent text-[#fefdef]">
      {/* Subtle 6% opacity fractal noise overlay across archival section */}
      <div
        aria-hidden="true"
        className="archival-noise-overlay pointer-events-none absolute inset-0 z-10"
      />

      {/* Section 2: Editorial Overview & Ornamental Transition */}
      <section
        id="overview"
        className="relative z-20 mx-auto max-w-[1440px] px-6 pb-16 pt-16 sm:px-8 sm:pt-20"
      >
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-4">
            <span className="h-px w-10 bg-[#d4af37] sm:w-16" />
            <span className="font-serif-editorial text-sm italic tracking-wide text-[#d4af37] sm:text-base">
              Automated Optical Inspection — Precision Computer Vision
            </span>
            <span className="h-px w-10 bg-[#d4af37] sm:w-16" />
          </div>

          <h1 className="mt-7 font-serif-editorial text-4xl font-bold leading-[1.08] tracking-tight text-[#fefdef] drop-shadow-sm sm:text-6xl lg:text-7xl">
            <em className="font-semibold italic text-[#ff4d73]">
              Sub-Millimeter
            </em>{" "}
            Precision for{" "}
            <em className="font-semibold italic text-[#ff4d73]">
              Surface-Mount
            </em>{" "}
            Integrity
          </h1>

          <p className="mx-auto mt-7 max-w-3xl font-ui-outfit text-lg font-light leading-relaxed text-[#fefdef]/85 sm:text-2xl">
            An engineering archive and live optical verification bench pairing
            External USB Webcam macro acquisition with structured 5-class
            IPC-A-610 defect localization.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/inspect"
              className="inline-flex items-center gap-2.5 rounded-none border border-[#d4af37]/70 bg-[#00604a] px-6 py-3.5 font-ui-outfit text-xs font-semibold uppercase tracking-[0.12em] text-[#fefdef] shadow-md transition-all hover:border-[#d4af37] hover:bg-[#0d735a]"
            >
              <span>Launch Live AOI Inspector</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <YoloV11Badge label="YOLOv11m · 98.6% mAP@50" tone="light" />
          </div>
        </div>

        <div className="mt-16">
          <OrnamentalDivider />
        </div>
      </section>

      {/* Section 3: SMT Defect Taxonomy Gallery (Artifact Grid) */}
      <section
        id="taxonomy"
        className="relative z-20 mx-auto max-w-[1520px] px-6 pb-24 pt-6 sm:px-8"
      >
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[#d4af37]/25 pb-5">
          <div>
            <span className="font-ui-outfit text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d4af37]">
              ENGINEERING ARCHIVE · SPECIMEN CATALOG
            </span>
            <h2 className="mt-1.5 font-serif-editorial text-3xl font-bold text-[#fefdef] sm:text-4xl">
              SMT Defect Taxonomy
            </h2>
          </div>
          <p className="font-mono-tech text-xs text-[#fefdef]/75">
            5 PRIMARY CLASSES · HOVER PLAQUE TO ILLUMINATE OPTICAL INSPECTION
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {DEFECT_PLAQUES.map((item, idx) => (
            <PlaqueCard key={item.slug} item={item} delayMs={idx * 100} />
          ))}
        </div>
      </section>
    </div>
  );
}
