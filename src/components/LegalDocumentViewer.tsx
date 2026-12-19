import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, FileText, Scale, ShieldCheck } from 'lucide-react';
import {
  COUNTRY_REGULATIONS,
  LEGAL_EFFECTIVE_VERSION,
  LEGAL_LAST_UPDATED,
  UNIVERSAL_PRIVACY_SECTIONS,
  UNIVERSAL_TERMS_SECTIONS,
  detectDefaultCountryCode,
  findCountryRegulation,
  type LegalClause,
} from '../data/legalRegulations';
import { TouchCountryDropdown } from './TouchCountryDropdown';
import clsx from 'clsx';

export type LegalDocType = 'terms' | 'privacy';

interface TouchAccordionItemProps {
  clause: LegalClause;
  isOpen: boolean;
  onToggle: () => void;
  subtitle?: string;
}

function TouchAccordionItem({ clause, isOpen, onToggle, subtitle }: TouchAccordionItemProps) {
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const deltaY = endY - touchStartY.current;
    touchStartY.current = null;
    // Pull down (> 24px) opens; swipe up (< -24px) closes
    if (deltaY > 24 && !isOpen) {
      onToggle();
    } else if (deltaY < -24 && isOpen) {
      onToggle();
    }
  };

  return (
    <div className="border-b border-slate-200/80 dark:border-slate-800/80 last:border-b-0">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full min-h-[54px] py-3.5 px-1 text-left flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769FF]"
      >
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-[#0A192F] dark:text-white leading-snug">
            {clause.title}
          </h4>
          {subtitle && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        <ChevronDown
          size={17}
          aria-hidden="true"
          className={clsx(
            'text-slate-400 shrink-0 transition-transform duration-200',
            isOpen && 'rotate-180 text-[#1769FF]'
          )}
        />
      </button>

      {isOpen && (
        <div className="pb-4 px-1 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>{clause.body}</p>
          {clause.highlights && clause.highlights.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {clause.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

interface LegalDocumentViewerProps {
  docType: LegalDocType;
  defaultLocale?: string;
  onSwitchDoc?: (next: LegalDocType) => void;
}

export default function LegalDocumentViewer({
  docType,
  defaultLocale,
  onSwitchDoc,
}: LegalDocumentViewerProps) {
  const [countryCode, setCountryCode] = useState<string>(() =>
    detectDefaultCountryCode(defaultLocale || (typeof navigator !== 'undefined' ? navigator.language : undefined))
  );
  const [openKeys, setOpenKeys] = useState<Record<string, boolean>>({});
  const [directoryOpen, setDirectoryOpen] = useState(false);

  const regulation = useMemo(() => findCountryRegulation(countryCode), [countryCode]);
  const isPrivacy = docType === 'privacy';
  const countryClauses = isPrivacy ? regulation.privacyClauses : regulation.termsClauses;
  const universalClauses = isPrivacy ? UNIVERSAL_PRIVACY_SECTIONS : UNIVERSAL_TERMS_SECTIONS;

  // Open all country-specific clauses and first universal clause by default when country or docType changes
  useEffect(() => {
    const initial: Record<string, boolean> = {};
    countryClauses.forEach((_, idx) => {
      initial[`country-${idx}`] = true;
    });
    initial['universal-0'] = true;
    setOpenKeys(initial);
  }, [countryCode, docType, countryClauses.length]);

  const allKeys = useMemo(() => {
    return [
      ...countryClauses.map((_, i) => `country-${i}`),
      ...universalClauses.map((_, i) => `universal-${i}`),
    ];
  }, [countryClauses, universalClauses]);

  const allExpanded = allKeys.every((k) => openKeys[k]);

  const toggleKey = (key: string) => {
    setOpenKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleAll = () => {
    const nextState = !allExpanded;
    const updated: Record<string, boolean> = {};
    allKeys.forEach((k) => {
      updated[k] = nextState;
    });
    setOpenKeys(updated);
  };

  const DocIcon = isPrivacy ? FileText : Scale;

  return (
    <div className="space-y-6">
      {/* Document Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-[#1769FF]">
              <DocIcon size={17} aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide">
                {LEGAL_EFFECTIVE_VERSION} · Updated {LEGAL_LAST_UPDATED}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0A192F] dark:text-white text-balance">
              {isPrivacy ? 'BellBird Privacy Policy' : 'BellBird Terms & Conditions'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isPrivacy
                ? 'Comprehensive data protection disclosures aligned with national government privacy statutes across every country and region.'
                : 'User agreement, content rights, safety obligations, and mandatory consumer protections tailored to national government regulations worldwide.'}
            </p>
          </div>

          {onSwitchDoc && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 shrink-0">
              <button
                type="button"
                onClick={() => onSwitchDoc('terms')}
                className={clsx(
                  'px-3 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap',
                  docType === 'terms'
                    ? 'bg-white dark:bg-slate-800 text-[#0A192F] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => onSwitchDoc('privacy')}
                className={clsx(
                  'px-3 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap',
                  docType === 'privacy'
                    ? 'bg-white dark:bg-slate-800 text-[#0A192F] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Privacy Policy
              </button>
            </div>
          )}
        </div>

        {/* Touch-Gesture Country Selector */}
        <TouchCountryDropdown
          selectedCode={countryCode}
          onSelect={setCountryCode}
          label="Select Country / Government Regulatory Jurisdiction"
        />

        {/* Selected Country Government Regulatory Snapshot */}
        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0A192F] dark:text-white">
                {regulation.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {regulation.region} · {regulation.regulator}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleAll}
              className="text-xs font-semibold text-[#1769FF] hover:underline cursor-pointer min-h-[36px] px-1"
            >
              {allExpanded ? 'Collapse all clauses' : 'Expand all clauses'}
            </button>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-xs pt-1">
            <div>
              <dt className="font-semibold text-slate-500 dark:text-slate-400">Governing Government Laws</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-slate-100 leading-relaxed">
                {regulation.governingLaws.join(' · ')}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 dark:text-slate-400">Minimum Digital Consent Age</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-slate-100 leading-relaxed tabular-nums">
                {regulation.minAge}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 dark:text-slate-400">Statutory Request / Grievance SLA</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-slate-100 leading-relaxed tabular-nums">
                {regulation.responseSla}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 dark:text-slate-400">Data Breach Notification Standard</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-slate-100 leading-relaxed tabular-nums">
                {regulation.breachWindow}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-semibold text-slate-500 dark:text-slate-400">Jurisdiction Contact &amp; Covered Territories</dt>
              <dd className="mt-0.5 text-slate-900 dark:text-slate-100 leading-relaxed">
                <span>{regulation.grievanceContact}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-300">
                  {regulation.coveredCountries.join(', ')}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Country-Specific Government Provisions (Touch Pull-Down Accordions) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-1">
          <ShieldCheck size={16} className="text-[#1769FF]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
            {regulation.name} — Statutory {isPrivacy ? 'Privacy' : 'Terms'} Provisions
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Tap or swipe vertically on any section header to expand or collapse regulatory details.
        </p>

        <div>
          {countryClauses.map((clause, idx) => {
            const key = `country-${idx}`;
            return (
              <TouchAccordionItem
                key={`${regulation.code}-${key}`}
                clause={clause}
                subtitle={`${regulation.name} · ${regulation.governingLaws[0]}`}
                isOpen={Boolean(openKeys[key])}
                onToggle={() => toggleKey(key)}
              />
            );
          })}
        </div>
      </section>

      {/* Universal Global BellBird Provisions */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 sm:p-6">
        <h3 className="text-sm font-bold text-[#0A192F] dark:text-white mb-1">
          Core Global {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Applies to every BellBird member globally in addition to the country-specific government statutes above.
        </p>

        <div>
          {universalClauses.map((clause, idx) => {
            const key = `universal-${idx}`;
            return (
              <TouchAccordionItem
                key={key}
                clause={clause}
                isOpen={Boolean(openKeys[key])}
                onToggle={() => toggleKey(key)}
              />
            );
          })}
        </div>
      </section>

      {/* All Countries Government Regulation Reference Table (Expandable Dropdown) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 sm:p-6">
        <button
          type="button"
          aria-expanded={directoryOpen}
          onClick={() => setDirectoryOpen((prev) => !prev)}
          className="w-full min-h-[48px] flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
              All Countries &amp; Government Regulations Directory ({COUNTRY_REGULATIONS.length} Jurisdictions)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compare primary laws, consent ages, and response timelines across every country; tap any row to inspect full clauses.
            </p>
          </div>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={clsx(
              'text-slate-400 shrink-0 transition-transform duration-200',
              directoryOpen && 'rotate-180 text-[#1769FF]'
            )}
          />
        </button>

        {directoryOpen && (
          <div className="mt-4 overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-3">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">Country / Region</th>
                  <th className="py-2.5 pr-3 font-semibold">Primary Government Statute</th>
                  <th className="py-2.5 pr-3 font-semibold">Consent Age</th>
                  <th className="py-2.5 font-semibold">Request SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {COUNTRY_REGULATIONS.map((item) => {
                  const active = item.code === regulation.code;
                  return (
                    <tr
                      key={item.code}
                      onClick={() => {
                        setCountryCode(item.code);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={clsx(
                        'cursor-pointer transition-colors',
                        active
                          ? 'bg-blue-50/70 dark:bg-blue-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                      )}
                    >
                      <td className="py-3 pr-3 font-bold text-[#0A192F] dark:text-white whitespace-nowrap">
                        {item.name}
                      </td>
                      <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                        {item.governingLaws[0]}
                      </td>
                      <td className="py-3 pr-3 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {item.minAge.split('(')[0].trim()}
                      </td>
                      <td className="py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                        {item.responseSla.split('·')[0].trim()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
