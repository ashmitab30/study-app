'use client';

import React from 'react';
import type { Mark, MarkType } from '../types';
import { MARK_TYPE_CONFIGS } from '../types';

interface SidePanelProps {
  open: boolean;
  marks: Mark[];
  onJump: (mark: Mark) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const TYPE_ORDER: MarkType[] = ['doubt', 'important', 'didnt-understand'];

export default function SidePanel({
  open,
  marks,
  onJump,
  onDelete,
  onClose,
}: SidePanelProps) {
  // Group by type for display
  const grouped: Record<MarkType, Mark[]> = {
    doubt: [],
    important: [],
    'didnt-understand': [],
  };
  for (const m of marks) grouped[m.type].push(m);

  return (
    <>
      {/* Backdrop (mobile) */}
      {open && (
        <div
          className="fixed inset-0 bg-black/10 z-20 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <aside
        className={`fixed right-0 top-0 h-full w-72 bg-stone-50 border-l border-stone-200 z-30 flex flex-col transition-transform duration-200 ease-in-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 bg-white">
          <h2 className="font-semibold text-stone-800 text-sm">
            Marks
            <span className="ml-2 text-stone-400 font-normal">
              {marks.length}
            </span>
          </h2>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 transition-colors p-1 rounded"
            aria-label="Close panel"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {marks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-stone-400 px-6 text-center">
              <span className="text-3xl">📌</span>
              <p className="text-sm">
                No marks yet. Drag over any area of a page to add one.
              </p>
            </div>
          ) : (
            <div className="pb-4">
              {TYPE_ORDER.map((type) => {
                const group = grouped[type];
                if (group.length === 0) return null;
                const cfg = MARK_TYPE_CONFIGS[type];
                return (
                  <section key={type}>
                    <div className="sticky top-0 bg-stone-50 px-4 pt-3 pb-1 z-10">
                      <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-2">
                        <span
                          className="inline-block w-2 h-2 rounded-full"
                          style={{ backgroundColor: group[0].color }}
                        />
                        {cfg.label}
                        <span className="text-stone-400 font-normal normal-case">
                          ({group.length})
                        </span>
                      </h3>
                    </div>
                    <ul className="px-3 space-y-1.5 mt-1">
                      {group
                        .slice()
                        .sort((a, b) => a.pageIndex - b.pageIndex)
                        .map((mark) => (
                          <MarkCard
                            key={mark.id}
                            mark={mark}
                            onJump={onJump}
                            onDelete={onDelete}
                          />
                        ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function MarkCard({
  mark,
  onJump,
  onDelete,
}: {
  mark: Mark;
  onJump: (m: Mark) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <li className="group bg-white rounded-lg border border-stone-200 overflow-hidden hover:border-stone-300 transition-colors">
      <button
        className="w-full text-left p-3 flex flex-col gap-1"
        onClick={() => onJump(mark)}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs text-stone-400 font-medium">
            Page {mark.pageIndex + 1}
          </span>
          <span className="text-xs text-stone-400">
            {mark.style === 'highlight' ? 'Highlighter' : 'Pencil'}
          </span>
        </div>
        <p className="text-xs text-stone-700 leading-relaxed line-clamp-3">
          {mark.text || (
            <span className="italic text-stone-400">No text (scanned area)</span>
          )}
        </p>
      </button>
      <div className="border-t border-stone-100 px-3 py-1.5 flex justify-end">
        <button
          onClick={() => onDelete(mark.id)}
          className="text-xs text-stone-400 hover:text-red-500 transition-colors"
          aria-label="Delete mark"
        >
          Delete
        </button>
      </div>
    </li>
  );
}
