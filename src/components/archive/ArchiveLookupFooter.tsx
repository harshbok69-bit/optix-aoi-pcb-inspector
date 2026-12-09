"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";

interface ArchiveLookupRecord {
  id: string;
  category: string;
  title: string;
  standard: string;
  footprints: string;
  summary: string;
}

const ARCHIVE_RECORDS: ArchiveLookupRecord[] = [
  {
    id: "REC-01",
    category: "Solder Bridge",
    title: "Solder Bridging · Fine-Pitch Lead Short",
    standard: "IPC-A-610 §8.3.2 (Class 3 Critical)",
    footprints: "LQFP-48, SOIC-8, TSSOP-16, QFN-24",
    summary:
      "Detected via lead-gap contrast inversion; rework via tacky no-clean flux and desoldering braid sweep.",
  },
  {
    id: "REC-02",
    category: "Tombstoning",
    title: "Tombstoning · Drawbridge Lift",
    standard: "IPC-A-610 §8.3.1 (Class 3 Critical)",
    footprints: "0402, 0603, 0805 MLCC & Chip Resistors",
    summary:
      "Caused by asymmetric pad thermal mass during reflow; inspect exposed gold pad and re-seat with hot-air tweezers.",
  },
  {
    id: "REC-03",
    category: "Missing Component",
    title: "Missing Component · Empty Silkscreen Land",
    standard: "IPC-A-610 §8.1.1 (Major Defect)",
    footprints: "D83, C4, R*, L* SMD Footprints",
    summary:
      "Flags unpopulated land patterns with bare ENIG gold or raw paste; excludes intentional fiducials and test points.",
  },
  {
    id: "REC-04",
    category: "Insufficient Solder",
    title: "Open Joint / Insufficient Solder Fillet",
    standard: "IPC-A-610 §8.3.3 (Major Defect)",
    footprints: "0603, 0805, SOT-23, SOIC Gull-Wing",
    summary:
      "Exposed gold termination without concave wetting meniscus; touch up with 0.3 mm rosin-core solder wire.",
  },
  {
    id: "REC-05",
    category: "Misalignment",
    title: "Component Shift · Rotational & Lateral Skew",
    standard: "IPC-A-610 §8.2.2 (Major Defect)",
    footprints: "Q1, R19, 0603, QFP / QFN Packages",
    summary:
      "Side overhang >25% of termination width or >15° rotation off pad axis; reflow and realign under macro scope.",
  },
  {
    id: "REV-24",
    category: "Board Spec",
    title: "OPTIX-SMT-REV2.4 Reference Assembly",
    standard: "FR-4 94V-0 · #0D5C36 Mask · ENIG Au",
    footprints: "LQFP-48 (U1), SOIC-8 (U2), QFN-16 (U3), 0603 Array",
    summary:
      "Reference hardware target calibrated for 10–15 cm OV2640 macro focal distance and 640×640 tiled inference.",
  },
];

export function ArchiveLookupFooter() {
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ARCHIVE_RECORDS.filter((r) =>
      `${r.id} ${r.category} ${r.title} ${r.standard} ${r.footprints} ${r.summary}`
        .toLowerCase()
        .includes(q),
    );
  }, [query]);

  return (
    <>
      {/* Section 5: Defect & Component Lookup (Research/Search Section) */}
      <section
        id="lookup"
        className="relative z-20 overflow-hidden bg-transparent py-24 text-[#fefdef]"
      >
        <div
          aria-hidden="true"
          className="archival-noise-overlay pointer-events-none absolute inset-0 z-0"
        />
        <div className="relative z-10 mx-auto max-w-4xl px-6 text-center sm:px-8">
          <span className="font-ui-outfit text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d4af37]">
            BENCHMARKS &amp; TECHNICAL ARCHIVE
          </span>
          <h2 className="mt-3 font-serif-editorial text-4xl font-bold text-[#fefdef] sm:text-5xl">
            Query Inspection Logs &amp; IPC Standards
          </h2>

          <form
            onSubmit={(e) => e.preventDefault()}
            className="mx-auto mt-10 max-w-3xl"
          >
            <div className="flex items-center border-b-2 border-[#d4af37] bg-[#eeedd9]/95 px-5 py-4 shadow-lg transition-colors focus-within:border-[#00604a]">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search defect classes, package footprints, or board revisions..."
                aria-label="Search defect classes, package footprints, or board revisions"
                className="w-full bg-transparent font-serif-editorial text-lg text-[#2c2c2c] outline-none placeholder:text-[#2c2c2c]/50 sm:text-2xl"
              />
              <button
                type="submit"
                aria-label="Search archive"
                className="ml-3 flex h-10 w-10 shrink-0 items-center justify-center text-[#00604a] transition-colors hover:text-[#bd264a]"
              >
                <Search className="h-5 w-5" />
              </button>
            </div>
          </form>

          {/* Quick Suggestion Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 font-mono-tech text-[11px]">
            {["Solder Bridge", "Tombstoning", "0603", "LQFP-48", "REV2.4"].map(
              (chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQuery(chip)}
                  className="border border-[#d4af37]/35 bg-[#eeedd9]/90 px-2.5 py-1 text-[#2c2c2c] transition-colors hover:border-[#d4af37] hover:bg-[#fefdef]"
                >
                  {chip}
                </button>
              ),
            )}
          </div>

          {/* Interactive Search Results */}
          {query.trim() !== "" && (
            <div className="mt-8 space-y-3 text-left">
              {matches.length === 0 ? (
                <div className="border border-[#00604a]/15 bg-[#eeedd9] p-5 text-center font-ui-outfit text-sm text-[#2c2c2c]/70">
                  No archival entries matched &ldquo;{query}&rdquo;. Try{" "}
                  <span className="font-mono-tech text-[#00604a]">
                    Solder Bridge
                  </span>
                  ,{" "}
                  <span className="font-mono-tech text-[#00604a]">0603</span>,
                  or{" "}
                  <span className="font-mono-tech text-[#00604a]">REV2.4</span>.
                </div>
              ) : (
                matches.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-col justify-between gap-3 border border-[#00604a]/15 bg-[#eeedd9] p-5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px] text-[#00604a]">
                        <span>{rec.id}</span>
                        <span>·</span>
                        <span>{rec.standard}</span>
                        <span>·</span>
                        <span className="text-[#2c2c2c]/65">
                          {rec.footprints}
                        </span>
                      </div>
                      <h3 className="font-serif-editorial text-xl font-bold text-[#2c2c2c]">
                        {rec.title}
                      </h3>
                      <p className="font-ui-outfit text-xs leading-relaxed text-[#2c2c2c]/80">
                        {rec.summary}
                      </p>
                    </div>
                    <Link
                      href="/inspect"
                      className="inline-flex shrink-0 items-center gap-1.5 border border-[#00604a] px-3.5 py-2 font-ui-outfit text-[11px] font-semibold uppercase tracking-wider text-[#00604a] transition-colors hover:bg-[#00604a] hover:text-[#fefdef]"
                    >
                      <span>Test Live</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* Institutional Footer */}
      <footer className="relative z-20 border-t border-[#d4af37]/30 bg-[#eeedd9]/92 text-[#2c2c2c] backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-6 py-16 sm:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
            {/* Column 1: Brand & Mission */}
            <div className="space-y-4">
              <div className="font-serif-editorial text-3xl font-bold tracking-tight text-[#2c2c2c]">
                CircuitSight AI
              </div>
              <p className="font-ui-outfit text-sm leading-relaxed text-[#2c2c2c]/75">
                Precision Automated Optical Inspection platform uniting
                surface-mount defect taxonomy with real-time bench macro vision
                for IPC-A-610 verification.
              </p>
              <div className="flex items-center gap-4 pt-1 font-ui-outfit text-xs font-semibold uppercase tracking-[0.1em] text-[#00604a]">
                <Link href="/inspect" className="hover:text-[#bd264a]">
                  Live Console
                </Link>
                <a href="#taxonomy" className="hover:text-[#bd264a]">
                  Archive Spec
                </a>
              </div>
            </div>

            {/* Column 2: INSPECTION MODULES */}
            <div>
              <h3 className="font-ui-outfit text-xs font-bold uppercase tracking-[0.12em] text-[#00604a]">
                INSPECTION MODULES
              </h3>
              <ul className="mt-4 space-y-2.5 font-ui-outfit text-sm text-[#2c2c2c]/80">
                <li>
                  <a href="#overview" className="hover:text-[#00604a]">
                    Hardware Archive
                  </a>
                </li>
                <li>
                  <Link href="/inspect" className="hover:text-[#00604a]">
                    Live AOI Workstation
                  </Link>
                </li>
                <li>
                  <a href="#pipeline" className="hover:text-[#00604a]">
                    Tiled SAHI Inference
                  </a>
                </li>
                <li>
                  <Link href="/inspect" className="hover:text-[#00604a]">
                    Batch Audit
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: STANDARDS & DOCS */}
            <div>
              <h3 className="font-ui-outfit text-xs font-bold uppercase tracking-[0.12em] text-[#00604a]">
                STANDARDS &amp; DOCS
              </h3>
              <ul className="mt-4 space-y-2.5 font-ui-outfit text-sm text-[#2c2c2c]/80">
                <li>
                  <a href="#taxonomy" className="hover:text-[#00604a]">
                    IPC-A-610 Criteria
                  </a>
                </li>
                <li>
                  <a href="#lookup" className="hover:text-[#00604a]">
                    Defect Dataset Spec
                  </a>
                </li>
                <li>
                  <a href="#pipeline" className="hover:text-[#00604a]">
                    Conveyor Telemetry API
                  </a>
                </li>
                <li>
                  <Link href="/inspect" className="hover:text-[#00604a]">
                    Calibration Guide
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Hardware & Model Specification Summary */}
            <div>
              <h3 className="font-ui-outfit text-xs font-bold uppercase tracking-[0.12em] text-[#00604a]">
                HARDWARE SPECIFICATION
              </h3>
              <div className="mt-4 space-y-2 border border-[#00604a]/15 bg-[#fefdef] p-4 font-mono-tech text-xs text-[#2c2c2c]">
                <div className="flex justify-between">
                  <span className="text-[#2c2c2c]/60">MODEL:</span>
                  <span className="font-semibold">YOLOv11m-SMT</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#2c2c2c]/60">TILE:</span>
                  <span className="font-semibold">640×640</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#2c2c2c]/60">BOARD:</span>
                  <span className="font-semibold text-[#00604a]">REV 2.4</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[#00604a]/15 pt-6">
            <p className="font-ui-outfit text-[10px] font-medium uppercase tracking-[0.14em] text-[#2c2c2c]/65">
              CircuitSight AI · SMT VISION LAB · BUILD REV 2.4 · IPC-A-610 ARCHIVAL
              SYSTEM
            </p>
            {/* Monochrome PCB Emblem */}
            <svg
              viewBox="0 0 32 32"
              className="h-6 w-6 text-[#2c2c2c]/60"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <rect x="7" y="7" width="18" height="18" />
              <rect x="12" y="12" width="8" height="8" />
              <path d="M16 2v5M16 25v5M2 16h5M25 16h5M10 2v5M22 2v5M10 25v5M22 25v5" />
            </svg>
          </div>
        </div>
      </footer>
    </>
  );
}
