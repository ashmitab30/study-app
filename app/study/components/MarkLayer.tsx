'use client';

import React, { useRef, useEffect } from 'react';
import type { Mark, MarkType, DrawStyle, MarkRect } from '../types';
import type { Word } from '../words';

type Point = [number, number];
interface Props {
  pageIndex: number; pageWidth: number; pageHeight: number; marks: Mark[];
  activeType: MarkType; activeStyle: DrawStyle; color: string;
  onAddMark: (mark: Mark) => void;
  getWords: (pageIndex: number) => Promise<Word[]>;
}

// Words on the same baseline and close together form one line (so columns stay separate)
const lineCache = new WeakMap<Word[], ReturnType<typeof buildLines>>();
function toLines(words: Word[]) {
  let lines = lineCache.get(words);
  if (!lines) lineCache.set(words, (lines = buildLines(words)));
  return lines;
}

function buildLines(words: Word[]) {
  const lines: { words: Word[]; x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const w of [...words].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
    const h = w.y1 - w.y0;
    const line = lines.find((l) => Math.abs(l.y0 - w.y0) < h * 0.5 && w.x0 - l.x1 < h * 1.5 && l.x0 - w.x1 < h * 1.5);
    if (!line) { lines.push({ words: [w], x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1 }); continue; }
    line.words.push(w);
    line.x0 = Math.min(line.x0, w.x0); line.x1 = Math.max(line.x1, w.x1); line.y1 = Math.max(line.y1, w.y1);
  }
  return lines.sort((a, b) => a.y0 - b.y0);
}

// Behaves like selecting text: from where you started to where you let go, whole words only
function select(words: Word[], from: Point, to: Point) {
  const [a, b] = from[1] <= to[1] ? [from, to] : [to, from];
  const lines = toLines(words);
  const gap = (l: (typeof lines)[number], p: Point) =>
    Math.hypot(Math.max(l.x0 - p[0], 0, p[0] - l.x1), 2 * Math.max(l.y0 - p[1], 0, p[1] - l.y1));
  const near = (p: Point) => [...lines].sort((m, n) => gap(m, p) - gap(n, p))[0];
  const first = near(a);
  const last = near(b);
  if (!first || gap(first, a) > 0.08) return { rects: [], text: '' };
  const left = Math.min(a[0], b[0]);
  const right = Math.max(a[0], b[0]);
  const rects: MarkRect[] = [];
  const text: string[] = [];
  for (const l of lines) {
    const mid = (l.y0 + l.y1) / 2;
    const inside = l === first || l === last || (mid > a[1] && mid < b[1]);
    if (!inside || l.x1 < left - 0.05 || l.x0 > right + 0.05) continue;
    let lo = 0, hi = 1;
    if (first === last) { lo = left; hi = right; }
    else if (l === first) lo = a[0];
    else if (l === last) hi = b[0];
    const hit = l.words.filter((w) => w.x1 > lo && w.x0 < hi).sort((p, q) => p.x0 - q.x0);
    if (!hit.length) continue;
    const x = hit[0].x0;
    rects.push({ x, y: l.y0, width: hit[hit.length - 1].x1 - x, height: l.y1 - l.y0 });
    text.push(hit.map((w) => w.str).join(' '));
  }
  return { rects, text: text.join(' ') };
}

// Pencil: a loop picks up what is inside it; a line picks up the words it underlines or crosses
function textUnder(words: Word[], pts: Point[]) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const end = pts[pts.length - 1];
  const loop = y1 - y0 > 0.02 && Math.hypot(end[0] - pts[0][0], end[1] - pts[0][1]) < 0.4 * Math.hypot(x1 - x0, y1 - y0);
  const inLoop = (x: number, y: number) => pts.reduce((inside, p, i) => {
    const q = pts[(i || pts.length) - 1];
    return (p[1] > y) !== (q[1] > y) && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0] ? !inside : inside;
  }, false);
  return words.filter((w) => {
    const x = (w.x0 + w.x1) / 2, y = (w.y0 + w.y1) / 2;
    return loop ? inLoop(x, y) : x >= x0 && x <= x1 && y >= y0 - (w.y1 - w.y0) && y <= y1;
  }).map((w) => w.str).join(' ');
}

// The tip of each tool is at the bottom left of its cursor
function cursorFor(style: DrawStyle, color: string) {
  const shape = style === 'highlight'
    ? '<path d="M4 22l2-7L17 4l7 7-11 11z" fill="' + color + '" stroke="#222" stroke-width="1.5"/><path d="M4 22l2-7 7 7z" fill="#fff" stroke="#222"/>'
    : '<path d="M3 25l2-7L19 4l5 5-14 14z" fill="' + color + '" stroke="#222" stroke-width="1.5"/><path d="M3 25l2-7 5 5z" fill="#f3d9b1" stroke="#222"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28">' + shape + '</svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") 3 24, crosshair';
}

export default function MarkLayer({ pageIndex, pageWidth: W, pageHeight: H, marks, activeType, activeStyle, color, onAddMark, getWords }: Props) {
  const stroke = useRef<Point[] | null>(null);
  const frame = useRef(0);
  const words = useRef<Word[]>([]);
  const preview = useRef<SVGGElement>(null);
  const pen = useRef<SVGPathElement>(null);

  useEffect(() => { getWords(pageIndex).then((w) => { words.current = w; }); }, [pageIndex, getWords]);

  const d = (pts: Point[]) => pts.reduce((path, [x, y], i) => {
    if (!i) return 'M' + x * W + ' ' + y * H + ' l0.1 0';
    const [px, py] = pts[i - 1];
    return path + ' Q' + px * W + ' ' + py * H + ' ' + ((px + x) / 2) * W + ' ' + ((py + y) / 2) * H;
  }, '');

  const point = (e: React.PointerEvent): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };

  const snapping = () => activeStyle === 'highlight' && words.current.length > 0;

  // Draw straight into the SVG while dragging, so React never re-renders mid-stroke
  const draw = () => {
    const pts = stroke.current!;
    const snap = snapping();
    const rects = snap ? select(words.current, pts[0], pts[pts.length - 1]).rects : [];
    pen.current!.setAttribute('d', rects.length ? '' : d(pts));
    preview.current!.replaceChildren(...rects.map((r) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      for (const [k, v] of Object.entries({ x: r.x * W, y: r.y * H, width: r.width * W, height: r.height * H, rx: 2, fill: color, opacity: 0.35 }))
        el.setAttribute(k, String(v));
      return el;
    }));
  };

  const finish = () => {
    const pts = stroke.current;
    if (!pts) return;
    stroke.current = null;
    pen.current!.setAttribute('d', '');
    preview.current!.replaceChildren();
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const rect = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    if (rect.width < 0.005 && rect.height < 0.005) return;
    const found = snapping() ? select(words.current, pts[0], pts[pts.length - 1]) : null;
    const snap = found?.rects.length ? found : null; // no text there (e.g. a diagram): keep the stroke
        onAddMark({
      id: Date.now() + '-' + Math.random().toString(36).slice(2),
      pageIndex, type: activeType, style: activeStyle, color,
      rect: snap ? snap.rects[0] : rect,
      ...(snap ? { rects: snap.rects, text: snap.text } : { points: pts, text: textUnder(words.current, pts) }),
    });
  };

  const look = (style: DrawStyle) => ({
    fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
    strokeWidth: style === 'highlight' ? W * 0.022 : Math.max(2, W * 0.003),
    opacity: style === 'highlight' ? 0.35 : 1,
  });

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox={'0 0 ' + W + ' ' + H}
      style={{ cursor: cursorFor(activeStyle, color), touchAction: 'none' }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        stroke.current = [point(e)];
        draw();
      }}
      onPointerMove={(e) => {
        if (!stroke.current) return;
        stroke.current.push(point(e));
        if (!frame.current) frame.current = requestAnimationFrame(() => {
          frame.current = 0;
          if (stroke.current) draw();
        });
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {marks.map((m) => m.points
        ? <path key={m.id} d={d(m.points)} stroke={m.color} {...look(m.style)} />
        : (m.rects ?? [m.rect]).map((r, i) => (
          <rect key={m.id + i} x={r.x * W} y={r.y * H} width={r.width * W} height={r.height * H} rx={2} fill={m.color} opacity={0.35} />
        )))}
      <g ref={preview} />
      <path ref={pen} stroke={color} {...look(activeStyle)} />
    </svg>
  );
}
