import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function VisionPipelineSection() {
  return (
    <section
      id="pipeline"
      className="relative z-20 w-full border-y border-[#d4af37]/30 bg-[#002f24]/65 py-24 text-[#fefdef] backdrop-blur-[2px]"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-14 px-6 sm:px-8 lg:grid-cols-2 lg:gap-16">
        {/* Left: Editorial Heading, Narrative, Cream Square CTA */}
        <div className="max-w-xl">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-[#d4af37]" />
            <span className="font-ui-outfit text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d4af37]">
              EDGE HARDWARE &amp; INFERENCE PIPELINE
            </span>
          </div>

          <h2 className="mt-5 font-serif-editorial text-4xl font-bold leading-tight text-[#fefdef] sm:text-5xl">
            Real-Time Tile Inference &amp; Edge Sorting
          </h2>

          <p className="mt-6 font-serif-editorial text-lg italic leading-relaxed text-[#fefdef]/85 sm:text-xl">
            Each macro PCB capture is decomposed into overlapping{" "}
            <span className="not-italic font-mono-tech text-base text-[#d4af37]">
              640×640
            </span>{" "}
            SAHI inspection windows so fine-pitch 0.5 mm QFP bridges and 0402
            tombstones remain crisp at full sensor resolution—bridging live
            External USB Webcam macro frames directly to automated rework
            diagnostics and conveyor sorting.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 border-y border-[#fefdef]/15 py-4 font-mono-tech text-xs">
            <div>
              <span className="block text-[10px] text-[#fefdef]/55">
                TILE WINDOW
              </span>
              <span className="mt-0.5 block font-semibold text-[#d4af37]">
                640×640 PX
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#fefdef]/55">
                OPTICAL FOCUS
              </span>
              <span className="mt-0.5 block font-semibold text-[#fefdef]">
                10–15 CM MACRO
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#fefdef]/55">
                BRIDGE LINK
              </span>
              <span className="mt-0.5 block font-semibold text-emerald-300">
                USB CAM / HTTP
              </span>
            </div>
          </div>

          <div className="mt-9">
            <Link
              href="/inspect"
              className="inline-flex items-center gap-2.5 rounded-none border border-[#fefdef] bg-[#fefdef] px-6 py-3.5 font-ui-outfit text-xs font-bold uppercase tracking-[0.12em] text-[#002f24] transition-all hover:border-[#d4af37] hover:bg-[#d4af37] hover:text-[#0b0f10]"
            >
              <span>LAUNCH LIVE WORKSTATION</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Right: Rotating Thin Gold Circular Reticle Border + Floating Hardware Visualization */}
        <div className="flex items-center justify-center">
          <div className="relative flex h-[320px] w-[320px] items-center justify-center sm:h-[400px] sm:w-[400px]">
            {/* Rotating Thin Gold Circular Reticle Border */}
            <div
              aria-hidden="true"
              className="animate-reticle-slow absolute inset-0 rounded-full border border-dashed border-[#d4af37]/65"
            >
              <span className="absolute left-1/2 top-0 h-3 w-px -translate-x-1/2 bg-[#d4af37]" />
              <span className="absolute bottom-0 left-1/2 h-3 w-px -translate-x-1/2 bg-[#d4af37]" />
              <span className="absolute left-0 top-1/2 h-px w-3 -translate-y-1/2 bg-[#d4af37]" />
              <span className="absolute right-0 top-1/2 h-px w-3 -translate-y-1/2 bg-[#d4af37]" />
            </div>

            <div
              aria-hidden="true"
              className="absolute inset-5 rounded-full border border-[#d4af37]/30"
            />

            {/* Floating Real PCB Hardware Photo inside Rotating Gold Reticle */}
            <div className="animate-component-float relative flex h-[240px] w-[240px] items-center justify-center overflow-hidden rounded-full bg-[#0b0f10]/85 drop-shadow-[0_0_32px_rgba(254,253,239,0.18)] ring-2 ring-[#d4af37]/55 sm:h-[296px] sm:w-[296px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/pipeline-pcb.jpg"
                alt="SMT PCB hardware inspection target with QFP IC, passives, and solder-mask traces"
                className="h-full w-full object-cover object-center"
              />
              {/* Subtle Tile Inference Overlay */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061912]/75 via-transparent to-transparent" />
              <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap border border-[#d4af37]/50 bg-[#0b0f10]/85 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-[#d4af37] backdrop-blur-xs">
                TILE [1,2] · 98.4% LOCK
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
