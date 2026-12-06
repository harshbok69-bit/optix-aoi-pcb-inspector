"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Crosshair, ScanLine } from "lucide-react";
import { YoloV11Icon } from "@/components/YoloV11Badge";

export function PcbHeroBanner() {
  const [showReticle, setShowReticle] = useState(false);

  return (
    <section
      id="hero"
      className="relative flex min-h-[calc(100vh-76px)] w-full flex-col justify-between overflow-hidden border-b border-[#d4af37]/25 bg-transparent"
    >
      {/* Subtle ENIG Gold Studio Grid (#d4af37 at 5% opacity) over global PCB background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(212, 175, 55, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(212, 175, 55, 0.05) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      {/* Top HUD Bar inside Upper Hero */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-wrap items-start justify-between gap-4 px-4 pt-6 sm:px-8">
        {/* Top-Left Light Frosted Glass Telemetry Card */}
        <div className="flex flex-col gap-1.5 border border-[#00604a]/15 bg-[#fefdef]/85 px-4 py-3 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#00604a] shadow-[0_0_8px_rgba(0,96,74,0.45)]" />
            <span className="font-mono-tech text-[11px] font-semibold tracking-widest text-[#2c2c2c]">
              OPTIX-SMT-REV2.4
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono-tech text-[10px] text-[#2c2c2c]/70">
            <span>MASK: #0D5C36</span>
            <span className="font-medium text-[#00604a]">FINISH: ENIG Au</span>
            <span>OPTICS: MACRO</span>
            <span className="font-semibold text-[#00604a]">
              TARGETS: U3 / U5
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 border-t border-[#00604a]/15 pt-1 font-mono-tech text-[10px] font-medium text-[#2c2c2c]/80">
            <YoloV11Icon className="h-3.5 w-3.5 shrink-0 text-[#00604a]" />
            <span>
              MODEL: YOLOv11m ·{" "}
              <span className="font-semibold text-[#00604a]">mAP@50: 98.6%</span>
            </span>
          </div>
        </div>

        {/* Top-Right Light Frosted Glass Toggle Control */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReticle((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-1.5 font-mono-tech text-[11px] font-medium shadow-xs backdrop-blur-md transition-colors ${
              showReticle
                ? "border-[#00604a] bg-[#00604a] text-[#fefdef]"
                : "border-[#00604a]/15 bg-[#fefdef]/85 text-[#2c2c2c] hover:border-[#00604a]/45 hover:text-[#00604a]"
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>{showReticle ? "HIDE AOI RETICLE" : "AOI TARGET OVERLAY"}</span>
          </button>
        </div>
      </div>

      {/* Full Uncropped Uploaded Macro PCB Image Centered in Upper Stage */}
      <div className="relative z-10 mx-auto my-6 flex w-full max-w-[1520px] flex-1 items-center justify-center px-4 sm:px-8">
        <div className="relative w-full overflow-hidden border border-[#00604a]/20 bg-[#0b1914] p-2 shadow-[0_28px_60px_rgba(11,25,20,0.22)] sm:p-3">
          {/* Four 16px ENIG Gold Corner Brackets */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1.5 top-1.5 z-20 h-4 w-4 border-l-[1.5px] border-t-[1.5px] border-[#d4af37]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1.5 top-1.5 z-20 h-4 w-4 border-r-[1.5px] border-t-[1.5px] border-[#d4af37]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1.5 z-20 h-4 w-4 border-b-[1.5px] border-l-[1.5px] border-[#d4af37]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 h-4 w-4 border-b-[1.5px] border-r-[1.5px] border-[#d4af37]"
          />

          <div className="relative w-full">
            {/* Full 1024x341 Uploaded PCB Photo without cropping */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-pcb.jpg"
              alt="Full SMT PCB macro hardware photograph showing U3 QFP, U5 SOIC-8, passives, copper traces, and gold ENIG mounting holes"
              className="block h-auto w-full object-contain"
            />

            {/* Optional Interactive AOI Target Overlay */}
            {showReticle && (
              <div className="pointer-events-none absolute inset-0">
                <div
                  style={{ top: "24%", left: "12.5%", width: "14%", height: "39%" }}
                  className="absolute border-2 border-[#d4af37] bg-[#d4af37]/10"
                >
                  <span className="absolute -top-5 left-0 bg-[#0b0f10]/90 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#d4af37]">
                    U3 · QFP LEADS OK
                  </span>
                </div>
                <div
                  style={{ top: "36%", left: "81.5%", width: "10%", height: "28%" }}
                  className="absolute border-2 border-emerald-400 bg-emerald-400/10"
                >
                  <span className="absolute -top-5 left-0 bg-[#0b0f10]/90 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-300">
                    U5 · SOIC-8 OK
                  </span>
                </div>
                <div
                  style={{ top: "22%", left: "32.5%", width: "7%", height: "16%" }}
                  className="absolute border border-emerald-400/80 bg-emerald-400/10"
                >
                  <span className="absolute -top-5 left-0 bg-[#0b0f10]/90 px-1.5 py-0.5 font-mono-tech text-[10px] text-emerald-300">
                    C8 MLCC
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Floating Dock */}
      <div className="relative z-10 mx-auto mb-6 flex w-full max-w-[1600px] justify-center px-4">
        <div className="flex flex-wrap items-center justify-center gap-3 border border-[#00604a]/15 bg-[#fefdef]/90 px-4 py-2.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2 pr-2 font-mono-tech text-[10px] sm:text-[11px] text-[#2c2c2c]/80">
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#00604a]" />
            <span>
              FULL SMT REFERENCE BOARD (U3 / U5 / ENIG Au) · SCROLL FOR ARCHIVE &amp; BENCHMARKS
            </span>
          </div>

          <Link
            href="/inspect"
            className="inline-flex items-center gap-2 border border-[#00604a] bg-[#00604a] px-5 py-2.5 font-ui-outfit text-xs font-semibold uppercase tracking-[0.1em] text-[#fefdef] shadow-sm transition-all hover:bg-[#004c3b]"
          >
            <span>Launch Live AOI Inspector</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
