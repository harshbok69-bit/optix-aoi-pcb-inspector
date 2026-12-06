export type SamplePcbPresetId = "board-01" | "board-02" | "board-03";

export interface SamplePcbPreset {
  id: SamplePcbPresetId;
  code: string;
  label: string;
  shortTag: string;
  filename: string;
  expectedOutcome: "FAIL" | "PASS";
}

export const SAMPLE_PCB_PRESETS: SamplePcbPreset[] = [
  {
    id: "board-01",
    code: "Board #01",
    label: "Board #01: Solder Bridge & Tombstoning on R12/U2",
    shortTag: "Bridge + Tombstone (R12/U2)",
    filename: "sample-board-01-bridge-tombstone.png",
    expectedOutcome: "FAIL",
  },
  {
    id: "board-02",
    code: "Board #02",
    label: "Board #02: Missing Component & Misalignment on C4/Q1",
    shortTag: "Missing + Skew (C4/Q1)",
    filename: "sample-board-02-missing-misaligned.png",
    expectedOutcome: "FAIL",
  },
  {
    id: "board-03",
    code: "Board #03",
    label: "Board #03: Clean Pass Board",
    shortTag: "Clean Pass",
    filename: "sample-board-03-clean-pass.png",
    expectedOutcome: "PASS",
  },
];

function drawBaseBoard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  boardTitle: string,
) {
  // Matte ESD bench mat
  ctx.fillStyle = "#10141B";
  ctx.fillRect(0, 0, w, h);

  // Solder-mask green PCB (#0D5C36)
  ctx.fillStyle = "#0D5C36";
  ctx.fillRect(75, 55, w - 150, h - 110);

  // Copper ground pour relief & traces under mask
  ctx.fillStyle = "rgba(18, 122, 72, 0.35)";
  ctx.fillRect(105, 85, w - 210, h - 170);

  ctx.strokeStyle = "#167A4A";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const routes: Array<Array<[number, number]>> = [
    [[520, 330], [410, 330], [340, 235], [250, 235]],
    [[520, 385], [400, 385], [330, 520], [250, 520]],
    [[760, 330], [875, 330], [955, 240], [1035, 240]],
    [[760, 415], [875, 415], [955, 520], [1035, 520]],
    [[640, 260], [640, 185], [820, 185]],
    [[640, 535], [640, 625], [470, 625]],
  ];
  for (const r of routes) {
    ctx.beginPath();
    r.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }

  // Silkscreen border & corner mounting holes
  ctx.strokeStyle = "#E8EFF5";
  ctx.lineWidth = 3;
  ctx.strokeRect(100, 80, w - 200, h - 160);

  const corners: Array<[number, number]> = [
    [130, 110],
    [w - 130, 110],
    [130, h - 110],
    [w - 130, h - 110],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = "#E5B84B";
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10141B";
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#F0F6FA";
  ctx.font = "bold 22px monospace";
  ctx.textAlign = "left";
  ctx.fillText(boardTitle, 175, 118);
  ctx.font = "16px monospace";
  ctx.fillStyle = "rgba(232, 239, 245, 0.8)";
  ctx.fillText("94V-0  ENIG-Au  IPC-A-610", 175, h - 98);
}

function drawIcPackage(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    ref: string;
    marking: string;
    pinsPerSide?: number;
    bridgePairIndex?: number;
    skewRad?: number;
  },
) {
  const {
    cx,
    cy,
    ref,
    marking,
    pinsPerSide = 8,
    bridgePairIndex,
    skewRad = 0,
  } = opts;
  const pitch = 28;
  const startY = -((pinsPerSide - 1) * pitch) / 2;

  // Draw fixed gold ENIG footprint pads first
  ctx.fillStyle = "#E5B84B";
  for (let i = 0; i < pinsPerSide; i++) {
    const py = cy + startY + i * pitch;
    ctx.fillRect(cx - 148, py - 7, 42, 14);
    ctx.fillRect(cx + 106, py - 7, 42, 14);
  }

  // Draw IC silkscreen label
  ctx.fillStyle = "#F0F6FA";
  ctx.font = "bold 26px monospace";
  ctx.textAlign = "center";
  ctx.fillText(ref, cx, cy - 145);

  // Apply skew only to component body + leads when testing Misalignment
  ctx.save();
  ctx.translate(cx, cy);
  if (skewRad !== 0) {
    ctx.rotate(skewRad);
    ctx.translate(22, -16);
  }

  // Silver gull-wing leads + solder fillets
  for (let i = 0; i < pinsPerSide; i++) {
    const py = startY + i * pitch;
    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(-138, py - 5, 34, 10);
    ctx.fillRect(104, py - 5, 34, 10);
  }

  // Intentional Solder Bridge across adjacent pins on right side
  if (bridgePairIndex !== undefined) {
    const by1 = startY + bridgePairIndex * pitch;
    ctx.fillStyle = "#DDE5EE";
    ctx.beginPath();
    ctx.roundRect(104, by1 - 6, 38, pitch + 14, 9);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.fillRect(112, by1 + 2, 18, pitch - 4);
  }

  // Matte dark epoxy IC body
  ctx.fillStyle = "#171B22";
  ctx.fillRect(-104, -124, 208, 248);
  ctx.strokeStyle = "#2E3746";
  ctx.lineWidth = 2;
  ctx.strokeRect(-104, -124, 208, 248);

  // Pin 1 dimple
  ctx.fillStyle = "#3A4556";
  ctx.beginPath();
  ctx.arc(-78, -98, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#D7E0EB";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "center";
  ctx.fillText(marking, 0, 8);
  ctx.restore();
}

function drawTwoPinSmd(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    ref: string;
    kind: "resistor" | "mlcc";
    code?: string;
    state?: "ok" | "tombstone" | "missing" | "misaligned";
  },
) {
  const { x, y, ref, kind, code = "103", state = "ok" } = opts;

  // Silkscreen outline & reference
  ctx.strokeStyle = "rgba(240, 246, 250, 0.85)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 66, y - 28, 132, 56);
  ctx.fillStyle = "#F0F6FA";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "center";
  ctx.fillText(ref, x, y - 40);

  // Left & right ENIG pads
  ctx.fillStyle = "#E5B84B";
  ctx.fillRect(x - 60, y - 22, 38, 44);
  ctx.fillRect(x + 22, y - 22, 38, 44);

  if (state === "missing") {
    return;
  }

  if (state === "tombstone") {
    // Component standing vertically on right pad; left gold pad completely exposed
    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(x + 20, y - 16, 28, 34);
    ctx.save();
    ctx.translate(x + 34, y);
    ctx.rotate(-0.22);
    ctx.fillStyle = kind === "mlcc" ? "#C49158" : "#181C24";
    ctx.fillRect(-14, -68, 32, 72);
    ctx.fillStyle = "#DDE5EE";
    ctx.fillRect(-14, -76, 32, 14);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  if (state === "misaligned") {
    ctx.rotate(0.42);
    ctx.translate(16, -12);
  }

  // Metallic end caps + solder fillets
  ctx.fillStyle = "#CBD5E1";
  ctx.fillRect(-50, -18, 22, 36);
  ctx.fillRect(28, -18, 22, 36);

  // Component body
  ctx.fillStyle = kind === "mlcc" ? "#C49158" : "#181C24";
  ctx.fillRect(-28, -18, 56, 36);

  if (kind === "resistor") {
    ctx.fillStyle = "#E8EEF5";
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(code, 0, 1);
  }

  ctx.restore();
}

/**
 * Generates one of the 3 realistic synthetic PCB PNG files for offline testing
 * and immediate /api/inspect pipeline verification.
 */
export async function generateSamplePcbFile(
  presetId: SamplePcbPresetId = "board-01",
): Promise<File> {
  const preset =
    SAMPLE_PCB_PRESETS.find((p) => p.id === presetId) ?? SAMPLE_PCB_PRESETS[0];

  const w = 1280;
  const h = 840;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  if (presetId === "board-01") {
    drawBaseBoard(ctx, w, h, "SAMPLE #01  OPTIX-AOI REV 2.4");
    // U2 with clear Solder Bridge across pins 2 & 3 on right side
    drawIcPackage(ctx, {
      cx: 640,
      cy: 410,
      ref: "U2",
      marking: "DRV8833",
      pinsPerSide: 8,
      bridgePairIndex: 2,
    });
    drawTwoPinSmd(ctx, { x: 265, y: 235, ref: "C1", kind: "mlcc", state: "ok" });
    // R12 Tombstoned vertically on right pad
    drawTwoPinSmd(ctx, {
      x: 265,
      y: 520,
      ref: "R12",
      kind: "resistor",
      code: "472",
      state: "tombstone",
    });
    drawTwoPinSmd(ctx, { x: 1015, y: 240, ref: "C2", kind: "mlcc", state: "ok" });
    drawTwoPinSmd(ctx, {
      x: 1015,
      y: 520,
      ref: "R15",
      kind: "resistor",
      code: "103",
      state: "ok",
    });
  } else if (presetId === "board-02") {
    drawBaseBoard(ctx, w, h, "SAMPLE #02  OPTIX-AOI REV 2.4");
    // Q1 misaligned / skewed QFP/IC off its gold ENIG pads
    drawIcPackage(ctx, {
      cx: 640,
      cy: 410,
      ref: "Q1",
      marking: "MOS-ARRAY",
      pinsPerSide: 8,
      skewRad: 0.34,
    });
    // C4 completely missing component (exposed gold pads)
    drawTwoPinSmd(ctx, {
      x: 265,
      y: 235,
      ref: "C4",
      kind: "mlcc",
      state: "missing",
    });
    drawTwoPinSmd(ctx, {
      x: 265,
      y: 520,
      ref: "R8",
      kind: "resistor",
      code: "100",
      state: "ok",
    });
    drawTwoPinSmd(ctx, { x: 1015, y: 240, ref: "C7", kind: "mlcc", state: "ok" });
    drawTwoPinSmd(ctx, {
      x: 1015,
      y: 520,
      ref: "R19",
      kind: "resistor",
      code: "221",
      state: "ok",
    });
  } else {
    drawBaseBoard(ctx, w, h, "SAMPLE #03  OPTIX-AOI PASS REF");
    drawIcPackage(ctx, {
      cx: 640,
      cy: 410,
      ref: "U1",
      marking: "STM32-M4",
      pinsPerSide: 8,
    });
    drawTwoPinSmd(ctx, { x: 265, y: 235, ref: "C1", kind: "mlcc", state: "ok" });
    drawTwoPinSmd(ctx, {
      x: 265,
      y: 520,
      ref: "R1",
      kind: "resistor",
      code: "103",
      state: "ok",
    });
    drawTwoPinSmd(ctx, { x: 1015, y: 240, ref: "C2", kind: "mlcc", state: "ok" });
    drawTwoPinSmd(ctx, {
      x: 1015,
      y: 520,
      ref: "R2",
      kind: "resistor",
      code: "472",
      state: "ok",
    });
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
      "image/png",
    );
  });

  return new File([blob], preset.filename, { type: "image/png" });
}
