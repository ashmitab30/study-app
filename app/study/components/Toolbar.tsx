'use client';

import React from 'react';
import type { MarkType, DrawStyle } from '../types';
import { MARK_TYPE_CONFIGS } from '../types';

interface ToolbarProps {
  activeType: MarkType;
  activeStyle: DrawStyle;
  colors: Record<MarkType, string>;
  onTypeChange: (t: MarkType) => void;
  onStyleChange: (s: DrawStyle) => void;
  onColorChange: (type: MarkType, color: string) => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
  markCount: number;
}

export default function Toolbar({
  activeType,
  activeStyle,
  colors,
  onTypeChange,
  onStyleChange,
  onColorChange,
  panelOpen,
  onTogglePanel,
  markCount,
}: ToolbarProps) {
  return (
    <div className="flex items-center gap-4 px-5 py-3 bg-white border-b border-stone-200 select-none flex-wrap">
      {/* Mark type */}
      <div className="flex items-center gap-1">
        {(Object.keys(MARK_TYPE_CONFIGS) as MarkType[]).map((type) => {
          const cfg = MARK_TYPE_CONFIGS[type];
          const active = type === activeType;
          return (
            <button
              key={type}
              onClick={() => onTypeChange(type)}
              title={cfg.label}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                active
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              <span
                className="inline-block w-2.5 h-2.5 rounded-full border border-black/10 flex-shrink-0"
                style={{ backgroundColor: colors[type] }}
              />
              {cfg.label}
            </button>
          );
        })}
      </div>

      <div className="w-px h-5 bg-stone-200" />

      {/* Draw style */}
      <div className="flex items-center gap-1">
        {(['highlight', 'circle'] as DrawStyle[]).map((style) => {
          const active = style === activeStyle;
          return (
            <button
              key={style}
              onClick={() => onStyleChange(style)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                active
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {style === 'highlight' ? '▬ Highlight' : '◯ Circle'}
            </button>
          );
        })}
      </div>

      <div className="w-px h-5 bg-stone-200" />

      {/* Color pickers */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-stone-400 font-medium">Colors:</span>
        {(Object.keys(MARK_TYPE_CONFIGS) as MarkType[]).map((type) => (
          <label
            key={type}
            title={`${MARK_TYPE_CONFIGS[type].label} color`}
            className="relative cursor-pointer"
          >
            <span
              className="inline-block w-5 h-5 rounded-full border-2 border-white shadow ring-1 ring-black/10"
              style={{ backgroundColor: colors[type] }}
            />
            <input
              type="color"
              value={colors[type]}
              onChange={(e) => onColorChange(type, e.target.value)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              aria-label={`${MARK_TYPE_CONFIGS[type].label} color`}
            />
          </label>
        ))}
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Panel toggle */}
      <button
        onClick={onTogglePanel}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
          panelOpen
            ? 'bg-stone-900 text-white'
            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
        }`}
      >
        <span>Marks</span>
        {markCount > 0 && (
          <span
            className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold ${
              panelOpen ? 'bg-white text-stone-900' : 'bg-stone-900 text-white'
            }`}
          >
            {markCount > 99 ? '99+' : markCount}
          </span>
        )}
      </button>
    </div>
  );
}
