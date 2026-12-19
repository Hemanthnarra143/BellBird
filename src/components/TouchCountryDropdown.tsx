import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, Globe, Search, X } from 'lucide-react';
import {
  COUNTRY_REGULATIONS,
  type CountryRegulation,
  type LegalRegion,
} from '../data/legalRegulations';
import clsx from 'clsx';

const REGION_TABS: Array<'All' | LegalRegion> = [
  'All',
  'Global',
  'Asia-Pacific',
  'Europe',
  'Americas',
  'Middle East & Africa',
];

interface TouchCountryDropdownProps {
  selectedCode: string;
  onSelect: (code: string) => void;
  label?: string;
}

export function TouchCountryDropdown({
  selectedCode,
  onSelect,
  label = 'Country / Government Jurisdiction',
}: TouchCountryDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'All' | LegalRegion>('All');

  // Touch drag state for both swipe-down trigger and sheet drag-to-dismiss
  const triggerTouchStartY = useRef<number | null>(null);
  const sheetTouchStartY = useRef<number | null>(null);
  const sheetTouchStartTime = useRef<number>(0);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => COUNTRY_REGULATIONS.find((c) => c.code === selectedCode) || COUNTRY_REGULATIONS[0],
    [selectedCode]
  );

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COUNTRY_REGULATIONS.filter((item) => {
      if (regionFilter !== 'All' && item.region !== regionFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        item.regulator.toLowerCase().includes(q) ||
        item.coveredCountries.some((c) => c.toLowerCase().includes(q)) ||
        item.governingLaws.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [search, regionFilter]);

  useEffect(() => {
    if (!open) {
      setDragOffsetY(0);
      setIsDraggingSheet(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  // Trigger bar touch gesture: swipe down (>= 22px) or tap to open dropdown
  const handleTriggerTouchStart = (e: React.TouchEvent) => {
    triggerTouchStartY.current = e.touches[0]?.clientY ?? null;
  };

  const handleTriggerTouchMove = (e: React.TouchEvent) => {
    if (triggerTouchStartY.current === null) return;
    const deltaY = (e.touches[0]?.clientY ?? 0) - triggerTouchStartY.current;
    if (deltaY > 24 && !open) {
      triggerTouchStartY.current = null;
      setOpen(true);
    }
  };

  const handleTriggerTouchEnd = () => {
    triggerTouchStartY.current = null;
  };

  // Sheet header drag handle touch/pointer gesture: pull down to close smoothly
  const startSheetDrag = (clientY: number) => {
    sheetTouchStartY.current = clientY;
    sheetTouchStartTime.current = Date.now();
    setIsDraggingSheet(true);
  };

  const moveSheetDrag = (clientY: number) => {
    if (sheetTouchStartY.current === null) return;
    const delta = Math.max(0, clientY - sheetTouchStartY.current);
    setDragOffsetY(delta);
  };

  const endSheetDrag = () => {
    if (sheetTouchStartY.current === null) return;
    const elapsed = Math.max(1, Date.now() - sheetTouchStartTime.current);
    const velocity = dragOffsetY / elapsed; // px per ms
    const shouldClose = dragOffsetY > 85 || velocity > 0.55;
    sheetTouchStartY.current = null;
    setIsDraggingSheet(false);
    if (shouldClose) {
      setOpen(false);
      setDragOffsetY(0);
    } else {
      setDragOffsetY(0);
    }
  };

  const handleSelectCountry = (item: CountryRegulation) => {
    onSelect(item.code);
    setOpen(false);
    setSearch('');
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </label>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Tap or swipe down to switch country
        </span>
      </div>

      {/* Touch-enabled dropdown trigger (>=48px touch hitbox) */}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onTouchStart={handleTriggerTouchStart}
        onTouchMove={handleTriggerTouchMove}
        onTouchEnd={handleTriggerTouchEnd}
        className={clsx(
          'w-full min-h-[52px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer touch-pan-x',
          'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 hover:border-[#1769FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769FF]'
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Globe size={18} className="text-[#1769FF] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0A192F] dark:text-white truncate">
              {selected.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {selected.region} · {selected.governingLaws[0]}
            </p>
          </div>
        </div>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={clsx(
            'text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200',
            open && 'rotate-180 text-[#1769FF]'
          )}
        />
      </button>

      {/* Responsive Touch Bottom Sheet (mobile) / Elevated Dropdown Modal (desktop) */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Select country government regulations"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${dragOffsetY}px)`,
              transition: isDraggingSheet ? 'none' : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="w-full sm:max-w-xl max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-950 border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            {/* Touch swipe-down grab handle */}
            <div
              onTouchStart={(e) => startSheetDrag(e.touches[0].clientY)}
              onTouchMove={(e) => moveSheetDrag(e.touches[0].clientY)}
              onTouchEnd={endSheetDrag}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse') return;
                startSheetDrag(e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'mouse' || !isDraggingSheet) return;
                moveSheetDrag(e.clientY);
              }}
              onPointerUp={endSheetDrag}
              className="pt-3 pb-2 px-4 cursor-grab active:cursor-grabbing touch-none select-none border-b border-slate-100 dark:border-slate-800/80"
            >
              <div
                className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
                    Select Country &amp; Government Regulations
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    All global jurisdictions · Swipe down handle to close
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close country selector"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Search & region filter bar */}
            <div className="p-4 space-y-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search country or law (e.g. India, Germany, GDPR, CCPA, LGPD)..."
                  aria-label="Search country or regulation"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1769FF]"
                />
              </div>

              <div
                role="tablist"
                aria-label="Filter jurisdictions by region"
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                {REGION_TABS.map((region) => {
                  const active = regionFilter === region;
                  return (
                    <button
                      key={region}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setRegionFilter(region)}
                      className={clsx(
                        'px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                        active
                          ? 'bg-[#0A192F] dark:bg-white text-white dark:text-[#0A192F]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      )}
                    >
                      {region}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable country list */}
            <div
              role="listbox"
              aria-label="Available countries and regulations"
              className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 overscroll-contain"
            >
              {filteredCountries.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                    No jurisdictions matched &ldquo;{search}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setRegionFilter('All');
                    }}
                    className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer"
                  >
                    Reset filter
                  </button>
                </div>
              ) : (
                filteredCountries.map((item) => {
                  const isSelected = item.code === selected.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectCountry(item)}
                      className={clsx(
                        'w-full min-h-[60px] px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-900/70'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0A192F] dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.region} · {item.governingLaws[0]}
                        </p>
                      </div>
                      {isSelected && (
                        <Check size={18} className="text-[#1769FF] shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
