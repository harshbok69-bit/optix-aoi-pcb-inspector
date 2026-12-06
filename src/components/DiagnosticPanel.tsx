"use client";

import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Wrench,
  Eye,
  MapPin,
  Filter,
} from "lucide-react";
import {
  AOI_MODE_LABELS,
  DEFECT_METADATA,
  DEFECT_TYPES,
  countDefectsByCategory,
  getSeverityColor,
  type AoiEngineId,
  type AoiModelMode,
  type DefectType,
  type InspectionResult,
} from "@/lib/aoi-types";

interface DiagnosticPanelProps {
  result: InspectionResult | null;
  model: AoiModelMode | null;
  engine: AoiEngineId | null;
  latencyMs: number | null;
  selectedDefectIndex: number | null;
  activeCategoryFilter: DefectType | null;
  onSelectDefect: (index: number | null) => void;
  onToggleCategoryFilter: (category: DefectType) => void;
}

export function DiagnosticPanel({
  result,
  model,
  engine,
  latencyMs,
  selectedDefectIndex,
  activeCategoryFilter,
  onSelectDefect,
  onToggleCategoryFilter,
}: DiagnosticPanelProps) {
  const counts = result
    ? countDefectsByCategory(result.defects)
    : countDefectsByCategory([]);

  const visibleDefects = result
    ? result.defects
        .map((d, idx) => ({ defect: d, originalIndex: idx }))
        .filter(
          ({ defect }) =>
            !activeCategoryFilter ||
            defect.defect_type === activeCategoryFilter,
        )
    : [];

  return (
    <div className="flex h-full min-h-[460px] flex-col rounded-lg border border-[#232D3B] bg-[#131922] overflow-hidden">
      {/* Top Status Banner */}
      <div className="border-b border-[#232D3B] bg-[#0F141C] px-4 py-3.5">
        {result ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {result.board_status === "INVALID" ? (
                  <span className="inline-flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/15 px-3 py-1 font-mono-tech text-sm font-bold tracking-wider text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.2)]">
                    <AlertTriangle className="h-4 w-4" />
                    NOT A PCB BOARD
                  </span>
                ) : result.board_status === "PASS" ? (
                  <span className="inline-flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono-tech text-sm font-bold tracking-wider text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.2)]">
                    <CheckCircle2 className="h-4 w-4" />
                    PASS
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-md border border-red-500/50 bg-red-500/15 px-3 py-1 font-mono-tech text-sm font-bold tracking-wider text-red-400 shadow-[0_0_16px_rgba(239,68,68,0.2)]">
                    <XCircle className="h-4 w-4" />
                    FAIL
                  </span>
                )}
                <div>
                  <div className="font-mono-tech text-xs font-semibold text-[#E6EDF6]">
                    {result.board_status === "INVALID"
                      ? "INVALID OBJECT DETECTED"
                      : `${result.total_defects} DEFECT${
                          result.total_defects === 1 ? "" : "S"
                        } DETECTED`}
                  </div>
                  <div className="font-mono-tech text-[10px] text-[#8B9BB0]">
                    {engine === "yolov11m-usb"
                      ? "YOLOv11m-SMT · USB LIVE"
                      : `${AOI_MODE_LABELS[model ?? "aoi-fast"]} · ${
                          engine === "hybrid-yolo" ? "HYBRID YOLO" : "VISION AOI"
                        }`}
                    {latencyMs !== null ? ` · ${latencyMs} ms` : ""}
                  </div>
                </div>
              </div>
            </div>

            <p className="rounded border border-[#232D3B] bg-[#0B0F14] px-3 py-2 text-xs leading-relaxed text-[#C6D1DE]">
              {result.inspection_summary}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E6EDF6]">
                5-Defect Diagnostic Report
              </h2>
              <p className="mt-0.5 text-[11px] text-[#8B9BB0]">
                Capture or upload a PCB frame to run structured AOI analysis.
              </p>
            </div>
            <span className="rounded border border-[#232D3B] bg-[#18202B] px-2.5 py-1 font-mono-tech text-[11px] text-[#8B9BB0]">
              STANDBY
            </span>
          </div>
        )}
      </div>

      {/* Dedicated 5-Defect Category Counter Pills */}
      <div className="border-b border-[#232D3B] bg-[#131922] px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#8B9BB0]">
            Primary SMT Defect Taxonomy (5 Classes)
          </span>
          {activeCategoryFilter && (
            <button
              type="button"
              onClick={() => onToggleCategoryFilter(activeCategoryFilter)}
              className="inline-flex items-center gap-1 font-mono-tech text-[10px] text-emerald-400 hover:text-emerald-300"
            >
              <Filter className="h-3 w-3" />
              <span>CLEAR FILTER</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-5">
          {DEFECT_TYPES.map((type) => {
            const count = counts[type];
            const isFiltered = activeCategoryFilter === type;
            const hasDefects = count > 0;
            const meta = DEFECT_METADATA[type];

            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleCategoryFilter(type)}
                title={meta.description}
                className={`flex flex-col items-start justify-between rounded border px-2.5 py-2 text-left transition-all ${
                  isFiltered
                    ? "border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/50"
                    : hasDefects
                      ? "border-red-500/35 bg-red-500/10 hover:border-red-400/60"
                      : "border-[#232D3B] bg-[#0F141C] hover:border-[#344256]"
                }`}
              >
                <span className="leading-tight text-[11px] font-medium text-[#E6EDF6]">
                  {type}
                </span>
                <div className="mt-1.5 flex w-full items-center justify-between">
                  <span className="font-mono-tech text-[9px] uppercase text-[#8B9BB0]">
                    {meta.shortLabel}
                  </span>
                  <span
                    className={`font-mono-tech text-xs font-bold ${
                      hasDefects ? "text-red-400" : "text-emerald-400"
                    }`}
                  >
                    {count}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Defect Cards List */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {!result ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded border border-dashed border-[#232D3B] bg-[#0B0F14]/50 p-6 text-center">
            <p className="font-mono-tech text-xs text-[#8B9BB0]">
              AWAITING OPTICAL FRAME
            </p>
            <p className="mt-1 max-w-xs text-[11px] text-[#6E7E94]">
              Every detected Solder Bridge, Tombstoning, Missing Component,
              Misalignment, or Insufficient Solder joint will appear here with
              bounding coordinates and rework guidance.
            </p>
          </div>
        ) : result.board_status === "INVALID" ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded border border-amber-500/40 bg-amber-500/10 p-6 text-center">
            <AlertTriangle className="mb-2 h-8 w-8 text-amber-400" />
            <p className="font-mono-tech text-xs font-semibold text-amber-300">
              INVALID — NOT A PCB BOARD
            </p>
            <p className="mt-1 max-w-xs text-[11px] text-[#C6D1DE]">
              No printed circuit board was recognized in the captured frame. Place
              a real green/blue SMT PCB board in front of the webcam, retake, and
              scan again.
            </p>
          </div>
        ) : result.defects.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded border border-emerald-500/25 bg-emerald-500/5 p-6 text-center">
            <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-400" />
            <p className="font-mono-tech text-xs font-semibold text-emerald-300">
              ZERO PRIMARY SMT DEFECTS FOUND
            </p>
            <p className="mt-1 max-w-xs text-[11px] text-[#8B9BB0]">
              All visible solder joints and SMD component placements passed
              inspection across the 5 monitored defect classes.
            </p>
          </div>
        ) : visibleDefects.length === 0 ? (
          <div className="rounded border border-[#232D3B] bg-[#0B0F14] p-5 text-center text-xs text-[#8B9BB0]">
            No defects match the active{" "}
            <span className="font-semibold text-[#E6EDF6]">
              {activeCategoryFilter}
            </span>{" "}
            filter.
          </div>
        ) : (
          visibleDefects.map(({ defect, originalIndex }) => {
            const isSelected = selectedDefectIndex === originalIndex;
            const sevColor = getSeverityColor(defect.severity);

            return (
              <button
                key={`${originalIndex}-${defect.defect_type}-${defect.component_ref}`}
                type="button"
                onClick={() =>
                  onSelectDefect(isSelected ? null : originalIndex)
                }
                className={`w-full rounded-md border p-3.5 text-left transition-all ${
                  isSelected
                    ? "border-emerald-400 bg-[#182230] shadow-[0_0_20px_rgba(16,185,129,0.14)]"
                    : "border-[#232D3B] bg-[#0F141C] hover:border-[#344256] hover:bg-[#151C27]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      style={{
                        borderColor: `${sevColor}66`,
                        backgroundColor: `${sevColor}1F`,
                        color: sevColor,
                      }}
                      className="rounded border px-1.5 py-0.5 font-mono-tech text-[10px] font-bold"
                    >
                      #{originalIndex + 1}
                    </span>
                    <span className="text-xs font-semibold text-[#E6EDF6]">
                      {defect.defect_type}
                    </span>
                    <span
                      style={{
                        borderColor: `${sevColor}55`,
                        color: sevColor,
                      }}
                      className="rounded border px-1.5 py-0.5 font-mono-tech text-[10px] uppercase"
                    >
                      {defect.severity}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono-tech text-[11px]">
                    <span className="rounded border border-[#232D3B] bg-[#131922] px-1.5 py-0.5 text-[#C6D1DE]">
                      {defect.component_ref}
                    </span>
                    <span className="text-emerald-400">
                      {Math.round(defect.confidence)}%
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1.5 font-mono-tech text-[10px] text-[#8B9BB0]">
                  <MapPin className="h-3 w-3 shrink-0 text-[#6E7E94]" />
                  <span>
                    BBOX [{defect.bounding_box.join(", ")}]
                  </span>
                </div>

                <div className="mt-2.5 flex items-start gap-2 text-xs text-[#C6D1DE]">
                  <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <p className="leading-relaxed">{defect.visual_observation}</p>
                </div>

                <div className="mt-2.5 flex items-start gap-2 rounded border border-[#232D3B] bg-[#0B0F14] px-2.5 py-2 text-xs text-[#E6EDF6]">
                  <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <div>
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-amber-400">
                      Rework Action:{" "}
                    </span>
                    <span className="text-[#C6D1DE]">
                      {defect.rework_action}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
