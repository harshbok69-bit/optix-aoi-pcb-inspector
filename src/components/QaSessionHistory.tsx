"use client";

import { Download, Trash2, History } from "lucide-react";
import {
  AOI_MODE_LABELS,
  countDefectsByCategory,
  type InspectionLogEntry,
} from "@/lib/aoi-types";
import { exportQaReportCsv, exportQaReportJson } from "@/lib/export-qa";

interface QaSessionHistoryProps {
  history: InspectionLogEntry[];
  activeId: string | null;
  onSelectEntry: (entry: InspectionLogEntry) => void;
  onClearHistory: () => void;
}

export function QaSessionHistory({
  history,
  activeId,
  onSelectEntry,
  onClearHistory,
}: QaSessionHistoryProps) {
  const passCount = history.filter(
    (h) => h.result.board_status === "PASS",
  ).length;
  const failCount = history.length - passCount;

  return (
    <section className="rounded-lg border border-[#232D3B] bg-[#131922] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232D3B] bg-[#0F141C] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E6EDF6]">
              Session QA Inspection Log
            </h2>
          </div>
          <div className="flex items-center gap-2 font-mono-tech text-[11px]">
            <span className="rounded border border-[#232D3B] bg-[#18202B] px-2 py-0.5 text-[#C6D1DE]">
              TOTAL: {history.length}
            </span>
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-400">
              PASS: {passCount}
            </span>
            <span className="rounded border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-red-400">
              FAIL: {failCount}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={() => exportQaReportJson(history)}
            className="inline-flex items-center gap-1.5 rounded border border-[#232D3B] bg-[#18202B] px-3 py-1.5 font-mono-tech text-[11px] font-medium text-[#E6EDF6] transition-colors hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download QA Report (JSON)</span>
          </button>
          <button
            type="button"
            disabled={history.length === 0}
            onClick={() => exportQaReportCsv(history)}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono-tech text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download QA Report (CSV)</span>
          </button>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 rounded border border-[#232D3B] px-2.5 py-1.5 font-mono-tech text-[11px] text-[#8B9BB0] transition-colors hover:border-red-500/40 hover:text-red-400"
              title="Clear session log"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>CLEAR</span>
            </button>
          )}
        </div>
      </div>

      {history.length === 0 ? (
        <div className="px-4 py-6 text-center font-mono-tech text-xs text-[#6E7E94]">
          No inspections recorded in this session yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#232D3B] bg-[#0B0F14]/70 font-mono-tech text-[10px] uppercase tracking-wider text-[#8B9BB0]">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-3 py-2.5">Source</th>
                <th className="px-3 py-2.5">Mode</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-center">Total</th>
                <th className="px-2.5 py-2.5 text-center">Bridge</th>
                <th className="px-2.5 py-2.5 text-center">Tombstone</th>
                <th className="px-2.5 py-2.5 text-center">Missing</th>
                <th className="px-2.5 py-2.5 text-center">Misalign</th>
                <th className="px-2.5 py-2.5 text-center">Insuff.</th>
                <th className="px-4 py-2.5 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232D3B]/70 font-mono-tech text-[11px]">
              {history.map((entry) => {
                const counts = countDefectsByCategory(entry.result.defects);
                const isActive = entry.id === activeId;
                const isPass = entry.result.board_status === "PASS";

                return (
                  <tr
                    key={entry.id}
                    onClick={() => onSelectEntry(entry)}
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? "bg-emerald-500/10"
                        : "hover:bg-[#18202B]/70"
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-[#C6D1DE]">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#8B9BB0]">
                      {entry.source}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#8B9BB0]">
                      {AOI_MODE_LABELS[entry.model] ?? entry.model}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                          isPass
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                            : entry.result.board_status === "INVALID"
                              ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                              : "border-red-500/40 bg-red-500/15 text-red-400"
                        }`}
                      >
                        {entry.result.board_status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold text-[#E6EDF6]">
                      {entry.result.total_defects}
                    </td>
                    <td className="px-2.5 py-2.5 text-center text-[#C6D1DE]">
                      {counts["Solder Bridge"]}
                    </td>
                    <td className="px-2.5 py-2.5 text-center text-[#C6D1DE]">
                      {counts.Tombstoning}
                    </td>
                    <td className="px-2.5 py-2.5 text-center text-[#C6D1DE]">
                      {counts["Missing Component"]}
                    </td>
                    <td className="px-2.5 py-2.5 text-center text-[#C6D1DE]">
                      {counts.Misalignment}
                    </td>
                    <td className="px-2.5 py-2.5 text-center text-[#C6D1DE]">
                      {counts["Insufficient Solder"]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-[#8B9BB0]">
                      {entry.latencyMs} ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
