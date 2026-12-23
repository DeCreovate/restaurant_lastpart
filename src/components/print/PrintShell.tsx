"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";

type PaperSize = "80mm" | "58mm" | "A4";
const STORAGE_KEY = "print-paper-size";

/**
 * Wraps a printable document. It:
 *  - lets staff pick 80mm / 58mm thermal paper or A4 (remembered on this computer),
 *  - injects the matching @page size,
 *  - hides all controls when printing (see .no-print in the style block),
 *  - opens the print dialog automatically when the URL has ?auto=1.
 * Browsers always show their print dialog unless the computer is set up for
 * silent printing (see README: "Printing receipts").
 */
export function PrintShell({ children, autoPrint }: { children: React.ReactNode; autoPrint: boolean }) {
  const [size, setSize] = useState<PaperSize>("80mm");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as PaperSize | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the saved paper size
      if (saved === "80mm" || saved === "58mm" || saved === "A4") setSize(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!autoPrint) return;
    const timer = setTimeout(() => window.print(), 600);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  function changeSize(next: PaperSize) {
    setSize(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  const pageRule = size === "A4" ? "@page { size: A4; margin: 15mm; }" : `@page { size: ${size} auto; margin: 2mm; }`;
  const widthClass = size === "A4" ? "paper-a4" : size === "58mm" ? "paper-58" : "paper-80";

  return (
    <div className="min-h-screen bg-stone-200 print:bg-white">
      <style>{`
        ${pageRule}
        .paper-80 { width: 80mm; }
        .paper-58 { width: 58mm; font-size: 11px; }
        .paper-a4 { width: 210mm; min-height: 297mm; padding: 15mm; }
        @media print {
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
          .print-paper { box-shadow: none !important; margin: 0 !important; width: 100% !important; padding: 0 !important; min-height: 0 !important; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-center gap-3 border-b border-line bg-white p-3">
        <label htmlFor="paper" className="text-sm font-medium">Paper</label>
        <select id="paper" value={size} onChange={(e) => changeSize(e.target.value as PaperSize)} className="input !w-auto">
          <option value="80mm">80mm thermal</option>
          <option value="58mm">58mm thermal</option>
          <option value="A4">A4</option>
        </select>
        <button type="button" onClick={() => window.print()} className="btn-primary">
          <Printer className="h-4 w-4" aria-hidden /> Print
        </button>
        <button type="button" onClick={() => window.close()} className="btn-ghost">Close</button>
      </div>

      <div className={`print-paper ${widthClass} mx-auto my-6 bg-white p-3 font-mono text-[12px] leading-snug text-black shadow print:my-0`}>
        {children}
      </div>
    </div>
  );
}
