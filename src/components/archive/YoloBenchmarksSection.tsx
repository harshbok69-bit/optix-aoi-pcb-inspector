import { OrnamentalDivider } from "@/components/archive/OrnamentalDivider";
import { YoloV11Badge, YoloV11Icon } from "@/components/YoloV11Badge";
import { Yolo3DSymbol } from "@/components/archive/Yolo3DSymbol";

interface ClassBenchmark {
  code: string;
  label: string;
  ap50: number;
}

const PER_CLASS_AP50: ClassBenchmark[] = [
  { code: "CAT-01", label: "Solder Bridging", ap50: 99.1 },
  { code: "CAT-02", label: "Tombstoning", ap50: 98.8 },
  { code: "CAT-03", label: "Missing Component", ap50: 99.4 },
  { code: "CAT-04", label: "Open Joint", ap50: 97.6 },
  { code: "CAT-05", label: "Component Shift", ap50: 98.1 },
];

function PlaqueCorners() {
  return (
    <>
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
    </>
  );
}

export function YoloBenchmarksSection() {
  return (
    <section
      id="benchmarks"
      className="relative z-20 overflow-hidden bg-transparent pb-24 pt-6 text-[#fefdef]"
    >
      {/* Subtle 6% opacity fractal noise overlay */}
      <div
        aria-hidden="true"
        className="archival-noise-overlay pointer-events-none absolute inset-0 z-0"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-6 sm:px-8">
        <OrnamentalDivider />

        {/* Section Header */}
        <div className="mx-auto mt-14 max-w-3xl text-center">
          <div className="inline-flex items-center justify-center gap-2.5">
            <YoloV11Icon className="h-6 w-6 shadow-sm" />
            <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d4af37]">
              COMPUTER VISION ENGINE · VALIDATION METRICS
            </span>
          </div>
          <h2 className="mt-3 font-serif-editorial text-4xl font-bold leading-tight text-[#fefdef] sm:text-5xl">
            YOLOv11m SMT Defect Localization
          </h2>
          <p className="mt-4 font-ui-outfit text-base font-light leading-relaxed text-[#fefdef]/80 sm:text-lg">
            Trained on 640×640 SAHI macro tiles for sub-millimeter IPC-A-610
            Class 3 defect detection.
          </p>
        </div>

        {/* Two-Column Clean Content Grid */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-stretch">
          {/* Left Column: Headline mAP Score & Core Specs */}
          <div
            style={{ animationDelay: "0ms" }}
            className="reveal-stagger relative flex flex-col justify-between border border-[#00604a]/20 bg-[#eeedd9]/95 p-8 text-[#2c2c2c] shadow-xl sm:p-10"
          >
            <PlaqueCorners />

            <div>
              <div className="flex items-center justify-between gap-3">
                <YoloV11Badge label="YOLOv11m-SMT" tone="light" />
                <span className="inline-flex items-center gap-1.5 bg-[#00604a] px-3 py-1 font-mono-tech text-[11px] font-semibold tracking-wider text-[#fefdef]">
                  mAP@50
                </span>
              </div>

              <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-baseline gap-4">
                  <span className="font-serif-editorial text-6xl font-bold leading-none tracking-tight text-[#2c2c2c] sm:text-7xl lg:text-[5.25rem]">
                    98.6%
                  </span>
                  <span className="font-serif-editorial text-base italic text-[#bd264a]">
                    IPC-A-610 Class 3
                  </span>
                </div>

                {/* Interactive 3D YOLOv11 Symbol */}
                <div className="flex flex-col items-center self-center sm:self-auto">
                  <Yolo3DSymbol />
                  <span className="mt-1 font-mono-tech text-[9px] uppercase tracking-[0.14em] text-[#00604a]/80">
                    3D YOLOv11 ENGINE
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 border-t border-[#00604a]/15 pt-6 font-mono-tech sm:grid-cols-3">
              <div>
                <span className="block text-[10px] tracking-wider text-[#2c2c2c]/60">
                  ARCHITECTURE
                </span>
                <span className="mt-1 block text-xs font-semibold text-[#2c2c2c]">
                  YOLOv11m-SMT
                </span>
              </div>
              <div>
                <span className="block text-[10px] tracking-wider text-[#2c2c2c]/60">
                  PRECISION / RECALL
                </span>
                <span className="mt-1 block text-xs font-semibold text-[#00604a]">
                  98.9% / 97.8%
                </span>
              </div>
              <div>
                <span className="block text-[10px] tracking-wider text-[#2c2c2c]/60">
                  TILE LATENCY
                </span>
                <span className="mt-1 block text-xs font-semibold text-[#2c2c2c]">
                  14.2 ms
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Per-Class Detection Accuracy */}
          <div
            style={{ animationDelay: "100ms" }}
            className="reveal-stagger relative flex flex-col justify-between border border-[#00604a]/20 bg-[#eeedd9]/95 p-8 text-[#2c2c2c] shadow-xl sm:p-10"
          >
            <PlaqueCorners />

            <div className="flex items-center justify-between gap-3 border-b border-[#00604a]/15 pb-4">
              <h3 className="font-serif-editorial text-2xl font-bold text-[#2c2c2c]">
                Per-Class Validation AP@50
              </h3>
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#00604a]">
                5-CLASS SUITE
              </span>
            </div>

            <div className="mt-6 space-y-5">
              {PER_CLASS_AP50.map((cls) => (
                <div key={cls.code} className="space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-ui-outfit text-sm font-medium text-[#2c2c2c]">
                      <span className="font-mono-tech text-xs font-semibold text-[#00604a]">
                        {cls.code}
                      </span>{" "}
                      · {cls.label}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[#00604a]">
                      {cls.ap50.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden bg-[#fefdef] ring-1 ring-[#00604a]/15">
                    <div
                      style={{ width: `${cls.ap50}%` }}
                      className="h-full bg-[#00604a]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
