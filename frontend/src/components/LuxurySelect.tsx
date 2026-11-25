'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { CheckIcon, SearchIcon } from './Icons';

export interface SelectOption {
  value: string | number;
  label: string;
  badge?: string;
  sublabel?: string;
  icon?: React.ReactNode;
}

export interface LuxurySelectProps {
  value: string | number;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  dropdownClassName?: string;
  variant?: 'card' | 'outline' | 'subtle';
  size?: 'sm' | 'md' | 'lg';
}

interface FloatingPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export const LuxurySelect: React.FC<LuxurySelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  label,
  searchable = false,
  disabled = false,
  className = '',
  dropdownClassName = '',
  variant = 'card',
  size = 'md'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuPos, setMenuPos] = useState<FloatingPosition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setSearchQuery('');
  }, []);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const margin = 12;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const maxW = Math.max(200, viewportW - margin * 2);
    const width = Math.min(maxW, Math.max(rect.width, 210));
    const left = Math.max(margin, Math.min(rect.left, viewportW - width - margin));
    const spaceBelow = viewportH - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < 230 && spaceAbove > spaceBelow;

    if (openUp) {
      setMenuPos({
        left,
        width,
        bottom: Math.max(margin, viewportH - rect.top + 6),
        maxHeight: Math.max(160, Math.min(300, spaceAbove - 6))
      });
    } else {
      setMenuPos({
        left,
        width,
        top: Math.max(margin, rect.bottom + 6),
        maxHeight: Math.max(160, Math.min(300, spaceBelow - 6))
      });
    }
  }, []);

  // Close on outside click, Escape key, and keep portaled menu aligned cleanly
  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        closeMenu();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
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
  }, [isOpen, closeMenu, updatePosition]);

  // Auto focus search input when opened on non-touch desktop screens
  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 10);
      return () => clearTimeout(timer);
    }
  }, [isOpen, searchable]);

  const selectedOption = options.find((opt) => String(opt.value) === String(value));

  const filteredOptions = options.filter((opt) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      opt.label.toLowerCase().includes(q) ||
      opt.sublabel?.toLowerCase().includes(q) ||
      opt.badge?.toLowerCase().includes(q) ||
      String(opt.value).toLowerCase().includes(q)
    );
  });

  const handleSelect = (val: string | number) => {
    onChange(String(val));
    setIsOpen(false);
    setSearchQuery('');
  };

  // Variant styles for trigger button
  const getTriggerStyles = () => {
    switch (variant) {
      case 'card':
        return 'bg-stone-50 hover:bg-stone-100/80 border-stone-200 text-stone-900 shadow-2xs';
      case 'outline':
        return 'bg-white hover:bg-stone-50 border-stone-300 text-stone-900 shadow-xs';
      case 'subtle':
        return 'bg-transparent hover:bg-stone-100/60 border-transparent text-stone-800';
      default:
        return 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-900';
    }
  };

  const getSizeStyles = () => {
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
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full min-w-0 border transition-all flex items-center justify-between gap-2 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#881337]/20 focus:border-[#881337] disabled:opacity-50 disabled:cursor-not-allowed ${getTriggerStyles()} ${getSizeStyles()} ${
          isOpen ? 'ring-2 ring-[#881337]/20 border-[#881337] bg-white' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
          <span className={`truncate font-bold ${selectedOption ? 'text-stone-900' : 'text-stone-400'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span className="px-1.5 py-0.5 bg-rose-50 text-[#881337] border border-rose-200 text-[10px] font-extrabold rounded-md shrink-0 uppercase tracking-tight">
              {selectedOption.badge}
            </span>
          )}
        </div>

        {/* Custom Animated Chevron Arrow */}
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
      </button>

      {/* Portaled Viewport-Safe Dropdown Floating Menu */}
      {isOpen && menuPos && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          style={{
            position: 'fixed',
            left: menuPos.left,
            width: menuPos.width,
            ...(menuPos.top !== undefined ? { top: menuPos.top } : { bottom: menuPos.bottom }),
            zIndex: 120
          }}
          className={`bg-white border border-stone-200/90 rounded-2xl shadow-xl p-1.5 space-y-1 animate-in fade-in-50 zoom-in-95 ${dropdownClassName}`}
        >
          {/* Integrated Search Filter if enabled or if many options */}
          {(searchable || options.length >= 7) && (
            <div className="relative px-1 pt-1 pb-1">
              <SearchIcon className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type to filter..."
                className="w-full pl-8 pr-7 py-2 bg-stone-50 border border-stone-200 rounded-xl text-base md:text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#881337] focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          )}

          {/* Options List */}
          <div
            style={{ maxHeight: menuPos.maxHeight }}
            className="overflow-y-auto space-y-0.5 divide-y divide-stone-100/80 pr-0.5 touch-scroll"
          >
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-center text-xs text-stone-500 font-medium">
                No matching options found.
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);

                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2 min-h-[40px] sm:min-h-[36px] rounded-xl text-left transition-colors cursor-pointer flex items-center justify-between gap-2 min-w-0 ${
                      isSelected
                        ? 'bg-rose-50 text-[#881337] font-extrabold'
                        : 'text-stone-800 hover:bg-stone-50 font-semibold'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="min-w-0 truncate">
                        <span className="text-xs truncate block">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="text-[10px] text-stone-500 block truncate font-normal">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span className="px-1.5 py-0.5 text-[9px] font-extrabold rounded-md bg-stone-100 text-stone-700 uppercase">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <CheckIcon className="w-3.5 h-3.5 text-[#881337] shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
