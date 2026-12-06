export const DEFECT_TYPES = [
  "Solder Bridge",
  "Tombstoning",
  "Missing Component",
  "Misalignment",
  "Insufficient Solder",
] as const;

export type DefectType = (typeof DEFECT_TYPES)[number];

export type DefectSeverity = "Critical" | "Major" | "Minor";

export type BoardStatus = "PASS" | "FAIL" | "INVALID";

export type AoiModelMode = "aoi-fast" | "aoi-pro";

export type AoiEngineId = "vision-ai" | "hybrid-yolo" | "yolov11m-usb";

export const AOI_MODE_LABELS: Record<AoiModelMode, string> = {
  "aoi-fast": "Fast Scan",
  "aoi-pro": "Deep Scan",
};

export interface DefectItem {
  defect_type: DefectType;
  confidence: number;
  severity: DefectSeverity;
  /** Normalized [ymin, xmin, ymax, xmax] on a 0..1000 scale */
  bounding_box: [number, number, number, number];
  component_ref: string;
  visual_observation: string;
  rework_action: string;
}

export interface InspectionResult {
  board_status: BoardStatus;
  total_defects: number;
  inspection_summary: string;
  defects: DefectItem[];
}

export interface InspectionLogEntry {
  id: string;
  timestamp: string;
  source: "External USB Webcam" | "Local Upload";
  model: AoiModelMode;
  engine: AoiEngineId;
  latencyMs: number;
  imageUrl: string;
  imageWidth?: number;
  imageHeight?: number;
  result: InspectionResult;
}

export const DEFECT_METADATA: Record<
  DefectType,
  {
    shortLabel: string;
    description: string;
    accentHex: string;
    badgeClass: string;
  }
> = {
  "Solder Bridge": {
    shortLabel: "Bridge",
    description: "Unwanted solder bridging adjacent pads or IC leads.",
    accentHex: "#EF4444",
    badgeClass: "border-red-500/40 bg-red-500/10 text-red-400",
  },
  Tombstoning: {
    shortLabel: "Tombstone",
    description: "SMD component lifted vertically on one end off its pad.",
    accentHex: "#EF4444",
    badgeClass: "border-red-500/40 bg-red-500/10 text-red-400",
  },
  "Missing Component": {
    shortLabel: "Missing",
    description: "Designated SMT footprint on the PCB is empty.",
    accentHex: "#F59E0B",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  },
  Misalignment: {
    shortLabel: "Skew / Shift",
    description: "Component shifted, skewed, or rotated off its pads.",
    accentHex: "#F59E0B",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  },
  "Insufficient Solder": {
    shortLabel: "Insufficient",
    description: "Inadequate solder volume, dry joint, or weak fillet wetting.",
    accentHex: "#F59E0B",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  },
};

export function getSeverityColor(severity: DefectSeverity): string {
  switch (severity) {
    case "Critical":
      return "#EF4444";
    case "Major":
      return "#F59E0B";
    case "Minor":
      return "#F59E0B";
  }
}

export function countDefectsByCategory(
  defects: DefectItem[],
): Record<DefectType, number> {
  const counts: Record<DefectType, number> = {
    "Solder Bridge": 0,
    Tombstoning: 0,
    "Missing Component": 0,
    Misalignment: 0,
    "Insufficient Solder": 0,
  };
  for (const defect of defects) {
    if (defect.defect_type in counts) {
      counts[defect.defect_type] += 1;
    }
  }
  return counts;
}
