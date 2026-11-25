'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

export interface LuxuryDateRangePickerProps {
  dateRange: string;
  startDate?: string;
  endDate?: string;
  onRangeChange: (range: string, start?: string, end?: string) => void;
  className?: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right';
}

interface FloatingPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export const LuxuryDateRangePicker: React.FC<LuxuryDateRangePickerProps> = ({
  dateRange = 'all',
  startDate = '',
  endDate = '',
  onRangeChange,
  className = '',
  label = 'Date Period',
  size = 'md',
  align = 'left'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);
  const [menuPos, setMenuPos] = useState<FloatingPosition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Sync internal temp values when external props change
  useEffect(() => {
    setTempStart(startDate);
    setTempEnd(endDate);
  }, [startDate, endDate]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const margin = 12;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const maxW = Math.max(260, viewportW - margin * 2);
    const preferredW = viewportW >= 640 ? 360 : 320;
    const width = Math.min(maxW, preferredW);
    const desiredLeft = align === 'right' ? rect.right - width : rect.left;
    const left = Math.max(margin, Math.min(desiredLeft, viewportW - width - margin));
    const spaceBelow = viewportH - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < 320 && spaceAbove > spaceBelow;

    if (openUp) {
      setMenuPos({
        left,
        width,
        bottom: Math.max(margin, viewportH - rect.top + 6),
        maxHeight: Math.max(220, viewportH - margin * 2)
      });
    } else {
      setMenuPos({
        left,
        width,
        top: Math.max(margin, rect.bottom + 6),
        maxHeight: Math.max(220, viewportH - margin * 2)
      });
    }
  }, [align]);

  // Click outside / Escape / viewport resize handling
  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScroll = (event: Event) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', updatePosition);
    window.visualViewport?.addEventListener('resize', updatePosition);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', updatePosition);
      window.visualViewport?.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  const presets = [
    { id: 'all', label: 'All Time (Full Scope)' },
    { id: 'today', label: 'Today Only' },
    { id: 'yesterday', label: 'Yesterday' },
    { id: '7d', label: 'Last 7 Days' },
    { id: '30d', label: 'Last 30 Days' },
    { id: 'this_month', label: 'This Month' }
  ];

  const handlePresetClick = (presetId: string) => {
    setTempStart('');
    setTempEnd('');
    onRangeChange(presetId, '', '');
    setIsOpen(false);
  };

  const handleApplyCustom = () => {
    if (tempStart || tempEnd) {
      onRangeChange('custom', tempStart, tempEnd);
    } else {
      onRangeChange('all', '', '');
    }
    setIsOpen(false);
  };

  const handleReset = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setTempStart('');
    setTempEnd('');
    onRangeChange('all', '', '');
    setIsOpen(false);
  };

  // Determine active display label
  const getDisplayLabel = () => {
    if (dateRange === 'today') return 'Today';
    if (dateRange === 'yesterday') return 'Yesterday';
    if (dateRange === '7d') return 'Last 7 Days';
    if (dateRange === '30d') return 'Last 30 Days';
    if (dateRange === 'this_month') return 'This Month';
    if (dateRange === 'custom' || startDate || endDate) {
      if (startDate && endDate) return `${startDate} → ${endDate}`;
      if (startDate) return `From ${startDate}`;
      if (endDate) return `Until ${endDate}`;
      return 'Custom Range';
    }
    return 'All Dates';
  };

  const isFiltered = dateRange !== 'all' || Boolean(startDate || endDate);

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'py-1.5 px-2.5 text-[11px] min-h-[38px] sm:min-h-[34px] rounded-lg';
      case 'lg':
        return 'py-2 px-3.5 text-xs sm:text-sm min-h-[44px] rounded-xl';
      case 'md':
      default:
        return 'py-1.5 px-3 text-xs min-h-[40px] sm:min-h-[36px] rounded-xl';
    }
  };

  return (
    <div className={`relative w-full min-w-0 ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-[10px] font-extrabold uppercase tracking-wider text-stone-500 mb-1 truncate">
          {label}
        </label>
      )}

      {/* Main Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full min-w-0 border transition-all flex items-center justify-between gap-2 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#881337]/20 focus:border-[#881337] ${getSizeClasses()} ${
          isFiltered
            ? 'bg-rose-50/70 border-rose-300 text-[#881337] font-extrabold shadow-2xs'
            : 'bg-stone-50 hover:bg-stone-100/80 border-stone-200 text-stone-900 shadow-2xs'
        } ${isOpen ? 'ring-2 ring-[#881337]/20 border-[#881337] bg-white' : ''}`}
      >
        <div className="flex items-center gap-2 min-w-0 truncate">
          {/* Calendar SVG Icon */}
          <svg
            className={`w-3.5 h-3.5 shrink-0 ${isFiltered ? 'text-[#881337]' : 'text-stone-500'}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>

          <span className="truncate font-bold">
            {getDisplayLabel()}
          </span>

          {isFiltered && (
            <span className="px-1.5 py-0.5 bg-rose-100 text-[#881337] text-[10px] font-black rounded-md shrink-0 uppercase tracking-tight">
              {dateRange === 'custom' ? 'CUSTOM' : dateRange.toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isFiltered && (
            <span
              onClick={handleReset}
              className="text-stone-400 hover:text-[#881337] font-black p-1 text-xs rounded transition-colors"
              title="Reset date filter"
            >
              ✕
            </span>
          )}

          {/* Chevron Arrow */}
          <svg
            className={`w-3.5 h-3.5 text-stone-500 shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#881337]' : ''
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Portaled Viewport-Safe Dropdown Floating Popover */}
      {isOpen && menuPos && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="dialog"
          aria-label={label}
          style={{
            position: 'fixed',
            left: menuPos.left,
            width: menuPos.width,
            ...(menuPos.top !== undefined ? { top: menuPos.top } : { bottom: menuPos.bottom }),
            maxHeight: menuPos.maxHeight,
            zIndex: 120
          }}
          className="bg-white border border-stone-200/90 rounded-2xl shadow-xl p-3 sm:p-4 space-y-3 overflow-y-auto touch-scroll animate-in fade-in-50 zoom-in-95"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#881337] bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                Date Intelligence
              </span>
              <span className="text-xs font-bold text-stone-800">
                Filter Time Window
              </span>
            </div>
            {isFiltered && (
              <button
                type="button"
                onClick={handleReset}
                className="text-[11px] font-bold text-[#881337] hover:underline cursor-pointer min-h-[32px] px-1.5"
              >
                Reset All
              </button>
            )}
          </div>

          {/* Presets Grid */}
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 block mb-1">
              Quick Period Presets
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {presets.map((p) => {
                const isSelected = dateRange === p.id && !startDate && !endDate;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePresetClick(p.id)}
                    className={`px-2.5 py-2 min-h-[38px] rounded-xl text-left text-xs font-bold transition-all cursor-pointer truncate ${
                      isSelected
                        ? 'bg-[#881337] text-white shadow-xs'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Manual Calendar Date Selection */}
          <div className="pt-2 border-t border-stone-100 space-y-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 block">
              Manual Calendar Range
            </span>

            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-tight">
                  Start Date
                </label>
                <input
                  type="date"
                  value={tempStart}
                  onChange={(e) => setTempStart(e.target.value)}
                  className="w-full min-h-[38px] bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-base md:text-xs font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#881337]/20 focus:border-[#881337] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-tight">
                  End Date
                </label>
                <input
                  type="date"
                  value={tempEnd}
                  onChange={(e) => setTempEnd(e.target.value)}
                  className="w-full min-h-[38px] bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-base md:text-xs font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#881337]/20 focus:border-[#881337] focus:bg-white"
                />
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100 cursor-pointer transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyCustom}
                disabled={!tempStart && !tempEnd}
                className="px-3.5 py-1.5 min-h-[38px] rounded-xl bg-[#881337] hover:bg-[#70102E] disabled:bg-stone-200 disabled:text-stone-400 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
