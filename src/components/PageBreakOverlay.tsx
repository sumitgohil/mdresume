import { useEffect, useRef, useState } from "react";
import { useActiveResume } from "@/store/resumeStore";

// CSS px per page (96dpi)
const PAGE_HEIGHT_PX = {
  A4: 1123, // 297mm @ 96dpi
  Letter: 1056, // 11in @ 96dpi
};

/**
 * Absolute overlay that draws dashed horizontal rules where the printed page
 * would break. Renders inside the preview scroller.
 */
export function PageBreakOverlay() {
  const doc = useActiveResume();
  const [height, setHeight] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Find the preview node once mounted; track its height.
    const target = document.getElementById("resume-print-area");
    if (!target) return;
    const update = () => setHeight(target.getBoundingClientRect().height);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(target);
    return () => ro.disconnect();
  }, [doc.id, doc.markdown, doc.settings]);

  const pageH = PAGE_HEIGHT_PX[doc.settings.paperSize];
  const pages = Math.max(1, Math.ceil(height / pageH));
  if (pages <= 1) return null;

  const markers: number[] = [];
  for (let i = 1; i < pages; i++) markers.push(i * pageH);

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-0"
      aria-hidden="true"
    >
      {markers.map((top, i) => (
        <div
          key={i}
          className="absolute left-0 right-0"
          style={{ top }}
        >
          <div className="relative border-t border-dashed border-indigo-400/60">
            <span className="absolute right-2 -top-2.5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              Page {i + 1}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
