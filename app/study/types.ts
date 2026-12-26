export type MarkType = 'doubt' | 'important' | 'didnt-understand';
export type DrawStyle = 'highlight' | 'pencil' | 'circle';

export interface MarkRect {
  // All values are fractions of the page (0–1)
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Mark {
  id: string;
  pageIndex: number; // 0-based
  type: MarkType;
  style: DrawStyle;
  docId?: string; // which PDF the mark belongs to
  rect: MarkRect;
  rects?: MarkRect[]; // highlighted lines
  points?: [number, number][]; // freehand stroke
  text: string; // extracted text under the mark (may be empty for scanned pages)
  color: string; // resolved hex at time of creation
}

export interface MarkTypeConfig {
  label: string;
  defaultColor: string;
}

export const MARK_TYPE_CONFIGS: Record<MarkType, MarkTypeConfig> = {
  doubt: { label: 'Doubt', defaultColor: '#ef4444' },
  important: { label: 'Important', defaultColor: '#eab308' },
  'didnt-understand': { label: "Didn't understand", defaultColor: '#3b82f6' },
};
