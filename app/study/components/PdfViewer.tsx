'use client';

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react';
import type { Mark, MarkType, DrawStyle, MarkRect } from '../types';
import MarkLayer from './MarkLayer';

// PDF.js lazy import – only runs in the browser
let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfjs() {
  if (pdfjsLib) return pdfjsLib;
  pdfjsLib = await import('pdfjs-dist');
  // Use the worker we copied to /public so it loads as a static asset
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  return pdfjsLib;
}

export interface PdfViewerHandle {
  jumpToPage: (pageIndex: number) => void;
  extractText: (pageIndex: number, rect: MarkRect) => Promise<string>;
}

interface PdfViewerProps {
  file: File | null;
  marks: Mark[];
  activeType: MarkType;
  activeStyle: DrawStyle;
  color: string;
  onAddMark: (mark: Mark) => void;
}

interface PageState {
  canvas: HTMLCanvasElement | null;
  width: number;
  height: number;
}

const SCALE = 1.5; // render at 1.5x, display via CSS scaling later if needed

const PdfViewer = forwardRef<PdfViewerHandle, PdfViewerProps>(
  function PdfViewer(
    { file, marks, activeType, activeStyle, color, onAddMark },
    ref,
  ) {
    const [numPages, setNumPages] = useState(0);
    const [pageStates, setPageStates] = useState<PageState[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Keep a ref to the pdfjs PDFDocumentProxy so we can extract text
    const pdfDocRef = useRef<import('pdfjs-dist').PDFDocumentProxy | null>(null);
    const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
    const containerRef = useRef<HTMLDivElement>(null);

    // Expose imperative handle
    useImperativeHandle(ref, () => ({
      jumpToPage(pageIndex: number) {
        const el = pageRefs.current[pageIndex];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      },
      async extractText(pageIndex: number, rect: MarkRect): Promise<string> {
        if (!pdfDocRef.current) return '';
        try {
          const page = await pdfDocRef.current.getPage(pageIndex + 1);
          const textContent = await page.getTextContent();
          const viewport = page.getViewport({ scale: SCALE });

          // Map fractional rect back to viewport pixels
          const rx1 = rect.x * viewport.width;
          const ry1 = rect.y * viewport.height;
          const rx2 = rx1 + rect.width * viewport.width;
          const ry2 = ry1 + rect.height * viewport.height;

          const words: string[] = [];
          for (const item of textContent.items) {
            if (!('str' in item)) continue;
            const tx = item as { str: string; transform: number[] };
            // PDF transform: [a,b,c,d,e,f] – e=x, f=y (bottom-left origin)
            const itemX = tx.transform[4];
            const itemY = viewport.height - tx.transform[5];
            if (
              itemX >= rx1 - 4 &&
              itemX <= rx2 + 4 &&
              itemY >= ry1 - 4 &&
              itemY <= ry2 + 4
            ) {
              words.push(tx.str);
            }
          }
          return words.join(' ').trim();
        } catch {
          return '';
        }
      },
    }));

    // Load PDF when file changes
    useEffect(() => {
      if (!file) {
        setNumPages(0);
        setPageStates([]);
        pdfDocRef.current = null;
        return;
      }

      let cancelled = false;
      setLoading(true);
      setError(null);

      (async () => {
        try {
          const pdfjs = await getPdfjs();
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
          if (cancelled) return;

          pdfDocRef.current = pdf;
          setNumPages(pdf.numPages);

          // Render all pages sequentially
          const states: PageState[] = [];
          for (let i = 1; i <= pdf.numPages; i++) {
            if (cancelled) return;
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: SCALE });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext('2d')!;
            await page.render({ canvasContext: ctx, canvas, viewport }).promise;
            if (cancelled) return;
            states.push({ canvas, width: viewport.width, height: viewport.height });
            // Update progressively
            setPageStates((prev) => {
              const next = [...prev];
              next[i - 1] = { canvas, width: viewport.width, height: viewport.height };
              return next;
            });
          }
          setLoading(false);
        } catch (err) {
          if (!cancelled) {
            setError('Could not load PDF. Make sure it is a valid PDF file.');
            setLoading(false);
          }
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [file]);

    const handleExtractText = useCallback(
      async (pageIndex: number, rect: MarkRect): Promise<string> => {
        if (!pdfDocRef.current) return '';
        try {
          const page = await pdfDocRef.current.getPage(pageIndex + 1);
          const textContent = await page.getTextContent();
          const viewport = page.getViewport({ scale: SCALE });
          const rx1 = rect.x * viewport.width;
          const ry1 = rect.y * viewport.height;
          const rx2 = rx1 + rect.width * viewport.width;
          const ry2 = ry1 + rect.height * viewport.height;
          const words: string[] = [];
          for (const item of textContent.items) {
            if (!('str' in item)) continue;
            const tx = item as { str: string; transform: number[] };
            const itemX = tx.transform[4];
            const itemY = viewport.height - tx.transform[5];
            if (
              itemX >= rx1 - 4 &&
              itemX <= rx2 + 4 &&
              itemY >= ry1 - 4 &&
              itemY <= ry2 + 4
            ) {
              words.push(tx.str);
            }
          }
          return words.join(' ').trim();
        } catch {
          return '';
        }
      },
      [],
    );

    if (!file) {
      return (
        <div className="flex flex-col items-center justify-center flex-1 gap-4 text-stone-400 select-none">
          <span className="text-6xl opacity-30">📄</span>
          <p className="text-base">Open a PDF to start studying</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col items-center justify-center flex-1 gap-2 text-red-500">
          <span className="text-4xl">⚠️</span>
          <p className="text-sm">{error}</p>
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto bg-stone-200 px-4 py-6 flex flex-col items-center gap-6"
      >
        {loading && pageStates.length === 0 && (
          <div className="flex items-center gap-3 text-stone-500 mt-16">
            <span className="animate-spin text-xl">⏳</span>
            <span className="text-sm">Loading PDF…</span>
          </div>
        )}

        {Array.from({ length: numPages }).map((_, i) => {
          const ps = pageStates[i];
          const pageMarks = marks.filter((m) => m.pageIndex === i);

          return (
            <div
              key={i}
              ref={(el) => { pageRefs.current[i] = el; }}
              className="relative shadow-lg rounded-sm overflow-hidden bg-white flex-shrink-0"
              style={
                ps
                  ? { width: ps.width / SCALE, height: ps.height / SCALE }
                  : { width: 600, height: 800, background: '#e7e5e4' }
              }
            >
              {/* Page number badge */}
              <div className="absolute top-2 right-2 z-10 bg-black/40 text-white text-xs px-1.5 py-0.5 rounded select-none pointer-events-none">
                {i + 1} / {numPages}
              </div>

              {ps ? (
                <>
                  {/* Rendered PDF canvas as an image */}
                  <CanvasImage
                    canvas={ps.canvas!}
                    width={ps.width / SCALE}
                    height={ps.height / SCALE}
                  />
                  {/* Mark overlay */}
                  <MarkLayer
                    pageIndex={i}
                    pageWidth={ps.width / SCALE}
                    pageHeight={ps.height / SCALE}
                    marks={pageMarks}
                    activeType={activeType}
                    activeStyle={activeStyle}
                    color={color}
                    onAddMark={onAddMark}
                    onExtractText={handleExtractText}
                  />
                </>
              ) : (
                <div className="flex items-center justify-center h-full text-stone-400 text-sm">
                  Rendering…
                </div>
              )}
            </div>
          );
        })}

        {/* Loading indicator for remaining pages */}
        {loading && pageStates.length > 0 && (
          <div className="text-stone-400 text-sm flex items-center gap-2 pb-4">
            <span className="animate-spin">⏳</span>
            Rendering remaining pages…
          </div>
        )}
      </div>
    );
  },
);

/** Blits a canvas element into an img tag for display */
function CanvasImage({
  canvas,
  width,
  height,
}: {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}) {
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!imgRef.current) return;
    // Use toDataURL lazily – the canvas is already rendered
    const url = canvas.toDataURL('image/png');
    imgRef.current.src = url;
    return () => {
      if (imgRef.current) imgRef.current.src = '';
    };
  }, [canvas]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      alt=""
      draggable={false}
      style={{ width, height, display: 'block', userSelect: 'none' }}
    />
  );
}

export default PdfViewer;
