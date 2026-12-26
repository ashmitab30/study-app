'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Mark } from '../types';

const STORAGE_KEY = 'study-app-marks';

export function useMarks(docId: string) {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [loaded, setLoaded] = useState(false); // never save before the saved marks are read

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setMarks(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(marks)); } catch {}
  }, [marks, loaded]);

  // Ctrl+Z / Cmd+Z removes the latest mark
  useEffect(() => {
    const undo = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setMarks((prev) => {
          const last = prev.map((m) => m.docId).lastIndexOf(docId);
          return prev.filter((_, i) => i !== last || last < 0);
        });
      }
    };
    window.addEventListener('keydown', undo);
    return () => window.removeEventListener('keydown', undo);
  }, [docId]);

  const addMark = useCallback((mark: Mark) => setMarks((prev) => [...prev, { ...mark, docId }]), [docId]);
  const deleteMark = useCallback((id: string) => setMarks((prev) => prev.filter((m) => m.id !== id)), []);
  const clearAllMarks = useCallback(() => setMarks([]), []);

  return { marks: marks.filter((m) => m.docId === docId), addMark, deleteMark, clearAllMarks };
}
