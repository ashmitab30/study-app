'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Mark } from '../types';

const STORAGE_KEY = 'study-app-marks';

export function useMarks() {
  const [marks, setMarks] = useState<Mark[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setMarks(JSON.parse(raw));
    } catch {
      // corrupted data — start fresh
    }
  }, []);

  // Persist on every change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(marks));
    } catch {
      // storage full — ignore
    }
  }, [marks]);

  const addMark = useCallback((mark: Mark) => {
    setMarks((prev) => [...prev, mark]);
  }, []);

  const deleteMark = useCallback((id: string) => {
    setMarks((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const clearAllMarks = useCallback(() => {
    setMarks([]);
  }, []);

  return { marks, addMark, deleteMark, clearAllMarks };
}
