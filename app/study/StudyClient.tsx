'use client';

import React, { useState, useRef, useCallback } from 'react';
import type { MarkType, DrawStyle } from './types';
import { MARK_TYPE_CONFIGS } from './types';
import { useMarks } from './hooks/useMarks';
import Toolbar from './components/Toolbar';
import SidePanel from './components/SidePanel';
import PdfViewer, { type PdfViewerHandle } from './components/PdfViewer';
import type { Mark } from './types';

type ColorMap = Record<MarkType, string>;

function defaultColors(): ColorMap {
  return Object.fromEntries(
    Object.entries(MARK_TYPE_CONFIGS).map(([k, v]) => [k, v.defaultColor]),
  ) as ColorMap;
}

export default function StudyClient() {
  const [file, setFile] = useState<File | null>(null);
  const [activeType, setActiveType] = useState<MarkType>('important');
  const [activeStyle, setActiveStyle] = useState<DrawStyle>('highlight');
  const [colors, setColors] = useState<ColorMap>(defaultColors);
  const [panelOpen, setPanelOpen] = useState(false);

  const docId = file ? file.name + ':' + file.size : '';
  const { marks, addMark, deleteMark } = useMarks(docId);
  const pdfRef = useRef<PdfViewerHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f && f.type === 'application/pdf') setFile(f);
      // Reset input so the same file can be re-opened
      e.target.value = '';
    },
    [],
  );

  const handleColorChange = useCallback((type: MarkType, color: string) => {
    setColors((prev) => ({ ...prev, [type]: color }));
  }, []);

  const handleJump = useCallback((mark: Mark) => {
    pdfRef.current?.jumpToPage(mark.pageIndex);
    // Close panel on small screens after jump
    if (window.innerWidth < 1024) setPanelOpen(false);
  }, []);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-stone-100 font-sans">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-5 py-3 bg-white border-b border-stone-200 z-10 shadow-sm">
        <span className="font-semibold text-stone-800 text-base tracking-tight">
          Study
        </span>

        <div className="w-px h-5 bg-stone-200" />

        {/* Open PDF button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 px-3 py-1.5 bg-stone-900 text-white text-sm font-medium rounded-full hover:bg-stone-700 transition-colors"
        >
          <span>Open PDF</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleFileChange}
          aria-label="Open PDF file"
        />

        {file && (
          <span
            className="text-sm text-stone-500 truncate max-w-xs"
            title={file.name}
          >
            {file.name}
          </span>
        )}
      </header>

      {/* Toolbar */}
      <Toolbar
        activeType={activeType}
        activeStyle={activeStyle}
        colors={colors}
        onTypeChange={setActiveType}
        onStyleChange={setActiveStyle}
        onColorChange={handleColorChange}
        panelOpen={panelOpen}
        onTogglePanel={() => setPanelOpen((o) => !o)}
        markCount={marks.length}
      />

      {/* Main area */}
      <div
        className="flex flex-1 overflow-hidden relative"
        style={{ marginRight: panelOpen ? '18rem' : 0, transition: 'margin 0.2s ease' }}
      >
        <PdfViewer
          key={docId}
          ref={pdfRef}
          file={file}
          marks={marks}
          activeType={activeType}
          activeStyle={activeStyle}
          color={colors[activeType]}
          onAddMark={addMark}
        />
      </div>

      {/* Side panel */}
      <SidePanel
        open={panelOpen}
        marks={marks}
        onJump={handleJump}
        onDelete={deleteMark}
        onClose={() => setPanelOpen(false)}
      />
    </div>
  );
}
