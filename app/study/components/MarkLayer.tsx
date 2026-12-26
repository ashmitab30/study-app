'use client';

import React, { useRef, useState, useCallback } from 'react';
import type { Mark, MarkType, DrawStyle, MarkRect } from '../types';

interface MarkLayerProps {
  pageIndex: number;
  pageWidth: number;
  pageHeight: number;
  marks: Mark[];
  activeType: MarkType;
  activeStyle: DrawStyle;
  color: string;
  onAddMark: (mark: Mark) => void;
  /** Called with the fractional rect to extract text from PDF layer */
  onExtractText: (pageIndex: number, rect: MarkRect) => Promise<string>;
}

interface DragState {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

function rectFromDrag(drag: DragState, w: number, h: number): MarkRect {
  const x = Math.min(drag.startX, drag.currentX) / w;
  const y = Math.min(drag.startY, drag.currentY) / h;
  const width = Math.abs(drag.currentX - drag.startX) / w;
  const height = Math.abs(drag.currentY - drag.startY) / h;
  return { x, y, width, height };
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function MarkLayer({
  pageIndex,
  pageWidth,
  pageHeight,
  marks,
  activeType,
  activeStyle,
  color,
  onAddMark,
  onExtractText,
}: MarkLayerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const getLocal = (e: React.MouseEvent): { x: number; y: number } => {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const { x, y } = getLocal(e);
      setDrag({ startX: x, startY: y, currentX: x, currentY: y });
    },
    [],
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!drag) return;
      const { x, y } = getLocal(e);
      setDrag((d) => d && { ...d, currentX: x, currentY: y });
    },
    [drag],
  );

  const onMouseUp = useCallback(
    async (e: React.MouseEvent) => {
      if (!drag) return;
      const finalDrag = { ...drag, ...getLocal(e) };
      setDrag(null);

      const fRect = rectFromDrag(finalDrag, pageWidth, pageHeight);
      // Ignore tiny accidental clicks
      if (fRect.width < 0.005 || fRect.height < 0.003) return;

      const text = await onExtractText(pageIndex, fRect);
      const mark: Mark = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        pageIndex,
        type: activeType,
        style: activeStyle,
        rect: fRect,
        text,
        color,
      };
      onAddMark(mark);
    },
    [drag, pageIndex, pageWidth, pageHeight, activeType, activeStyle, color, onAddMark, onExtractText],
  );

  // Preview rect while dragging
  const previewRect = drag ? rectFromDrag(drag, pageWidth, pageHeight) : null;

  return (
    <svg
      ref={svgRef}
      className="absolute inset-0 w-full h-full cursor-crosshair"
      viewBox={`0 0 ${pageWidth} ${pageHeight}`}
      style={{ touchAction: 'none' }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      {/* Existing marks */}
      {marks.map((mark) => {
        const rx = mark.rect.x * pageWidth;
        const ry = mark.rect.y * pageHeight;
        const rw = mark.rect.width * pageWidth;
        const rh = mark.rect.height * pageHeight;

        if (mark.style === 'highlight') {
          return (
            <rect
              key={mark.id}
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill={hexToRgba(mark.color, 0.28)}
              stroke={hexToRgba(mark.color, 0.5)}
              strokeWidth={1}
            />
          );
        } else {
          return (
            <ellipse
              key={mark.id}
              cx={rx + rw / 2}
              cy={ry + rh / 2}
              rx={rw / 2}
              ry={rh / 2}
              fill="none"
              stroke={mark.color}
              strokeWidth={2.5}
              strokeDasharray="6 3"
            />
          );
        }
      })}

      {/* Live preview */}
      {previewRect && (
        <>
          {activeStyle === 'highlight' ? (
            <rect
              x={previewRect.x * pageWidth}
              y={previewRect.y * pageHeight}
              width={previewRect.width * pageWidth}
              height={previewRect.height * pageHeight}
              fill={hexToRgba(color, 0.2)}
              stroke={hexToRgba(color, 0.6)}
              strokeWidth={1.5}
              strokeDasharray="4 2"
            />
          ) : (
            <ellipse
              cx={(previewRect.x + previewRect.width / 2) * pageWidth}
              cy={(previewRect.y + previewRect.height / 2) * pageHeight}
              rx={(previewRect.width / 2) * pageWidth}
              ry={(previewRect.height / 2) * pageHeight}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeDasharray="6 3"
              opacity={0.7}
            />
          )}
        </>
      )}
    </svg>
  );
}
