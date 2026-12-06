interface YoloV11IconProps {
  className?: string;
}

/**
 * Renders the uploaded Ultralytics YOLOv11 logo inside a crisp light frame
 * so it remains sharp across both dark workstation and archival surfaces.
 */
export function YoloV11Icon({ className = "h-4 w-4" }: YoloV11IconProps) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/images/yolo11-logo.png"
      alt="YOLOv11"
      className={`${className} rounded-[2px] bg-white p-[1px] object-contain`}
    />
  );
}

interface YoloV11BadgeProps {
  label?: string;
  tone?: "light" | "dark";
}

export function YoloV11Badge({
  label = "YOLOv11m",
  tone = "light",
}: YoloV11BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 border px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider ${
        tone === "light"
          ? "border-[#00604a]/25 bg-[#fefdef] text-[#00604a]"
          : "border-emerald-500/35 bg-[#131922] text-emerald-300"
      }`}
    >
      <YoloV11Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
