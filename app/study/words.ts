import type { PDFPageProxy } from 'pdfjs-dist';

export interface Word { x0: number; y0: number; x1: number; y1: number; str: string } // page fractions

export async function getWords(page: PDFPageProxy, scale: number): Promise<Word[]> {
  const view = page.getViewport({ scale });
  const words: Word[] = [];
  for (const item of (await page.getTextContent()).items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const t = item.transform;
    const h = Math.hypot(t[2], t[3]) || item.height;
    for (const m of item.str.matchAll(/\S+/g)) {
      const a = t[4] + (item.width * m.index) / item.str.length;
      const b = t[4] + (item.width * (m.index + m[0].length)) / item.str.length;
      const [x0, y0] = view.convertToViewportPoint(a, t[5] - h * 0.22); const [x1, y1] = view.convertToViewportPoint(b, t[5] + h * 0.82);
      words.push({
        x0: Math.min(x0, x1) / view.width, x1: Math.max(x0, x1) / view.width,
        y0: Math.min(y0, y1) / view.height, y1: Math.max(y0, y1) / view.height,
        str: m[0],
      });
    }
  }
  return words;
}

