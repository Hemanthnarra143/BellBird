import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, FileText, Scale, MessageSquareWarning, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '../store/useStore';
import { apiFetch } from '../lib/api';
import { useSeo } from '../hooks/useSeo';
import clsx from 'clsx';

type PolicySection = 'guidelines' | 'privacy' | 'terms' | 'appeals';

interface MyReport {
  id: string;
  targetType: string;
  reason: string;
  status: string;
  appealNote: string | null;
  createdAt: string;
}

export default function Policies() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const initial = (searchParams.get('section') as PolicySection) || 'guidelines';
  const [section, setSection] = useState<PolicySection>(initial);
  const [myReports, setMyReports] = useState<MyReport[]>([]);
  const [appealReportId, setAppealReportId] = useState<string>('');
  const [appealNote, setAppealNote] = useState('');
  const [appealSent, setAppealSent] = useState(false);

  useSeo({
    title: 'Community Guidelines, Privacy & Terms – BellBird',
    description:
      'Review BellBird community guidelines, privacy protections, content moderation standards, and terms of service.',
    canonicalPath: '/policies',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'BellBird Community Guidelines, Privacy & Terms',
      url: `${window.location.origin}/policies`,
    },
  });

  useEffect(() => {
    const s = searchParams.get('section') as PolicySection;
    if (s && ['guidelines', 'privacy', 'terms', 'appeals'].includes(s)) {
      setSection(s);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!user || section !== 'appeals') return;
    apiFetch('/api/reports/my')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setMyReports(data);
          if (data[0] && !appealReportId) setAppealReportId(data[0].id);
        }
      })
      .catch(() => {});
  }, [user, section, appealReportId]);

  const handleSelectSection = (next: PolicySection) => {
    setSection(next);
    setSearchParams({ section: next });
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealReportId || appealNote.trim().length < 5) return;
    const res = await apiFetch(`/api/reports/${appealReportId}/appeal`, {
      method: 'POST',
      body: JSON.stringify({ appealNote: appealNote.trim() }),
    });
    if (res.ok) {
      setAppealSent(true);
      setAppealNote('');
      setTimeout(() => setAppealSent(false), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 transition-colors">
      <div className="max-w-3xl mx-auto bg-white dark:bg-slate-950 min-h-screen sm:border-x border-slate-200 dark:border-slate-800">
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft size={19} />
          </button>
          <div>
            <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">Trust, Safety &amp; Policies</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">BellBird Community Standards</p>
          </div>
        </header>

        <nav className="flex border-b border-slate-200 dark:border-slate-800 px-2 overflow-x-auto text-xs font-bold">
          {(
            [
              { id: 'guidelines', label: 'Community Guidelines', icon: Shield },
              { id: 'privacy', label: 'Privacy Policy', icon: FileText },
              { id: 'terms', label: 'Terms of Service', icon: Scale },
              { id: 'appeals', label: 'Moderation Appeals', icon: MessageSquareWarning },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectSection(item.id)}
              className={clsx(
                'px-3.5 py-3 flex items-center gap-1.5 relative whitespace-nowrap cursor-pointer transition-colors',
                section === item.id
                  ? 'text-[#1769FF]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <item.icon size={14} />
              <span>{item.label}</span>
              {section === item.id && (
                <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-[#1769FF] rounded-full" />
              )}
            </button>
          ))}
        </nav>

        <div className="p-5 sm:p-7 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {section === 'guidelines' && (
            <>
              <h2 className="text-xl font-bold text-[#0A192F] dark:text-white">Community Guidelines</h2>
              <p>
                BellBird is designed for respectful, constructive public and private conversations. Every member agrees to uphold these core standards:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Respectful Conduct:</strong> Harassment, hate speech, targeted intimidation, or incitement to violence are strictly prohibited.
                </li>
                <li>
                  <strong>Authenticity &amp; Anti-Spam:</strong> Do not impersonate others, run automated spam campaigns, or post deceptive links.
                </li>
                <li>
                  <strong>Safe Media Sharing:</strong> Graphic violence, non-consensual imagery, and unlawful media will be removed promptly.
                </li>
                <li>
                  <strong>Reporting &amp; Controls:</strong> Use the post options menu to report violations or block accounts at any time.
                </li>
              </ul>
            </>
          )}

          {section === 'privacy' && (
            <>
              <h2 className="text-xl font-bold text-[#0A192F] dark:text-white">Privacy Policy</h2>
              <p>
                We collect only the information needed to operate your account, deliver posts and real-time messages, and keep the community safe.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Data Minimization &amp; Protection:</strong> Passwords are stored using salted cryptographic hashing. Access tokens are never stored in plain browser storage.
                </li>
                <li>
                  <strong>Account Visibility:</strong> Switch between Public and Private account visibility anytime from your Profile page.
                </li>
                <li>
                  <strong>India DPDP Act 2023 &amp; Global Privacy Rights:</strong> Users may request access, correction, or deletion of personal data and withdraw consent at any time.
                </li>
                <li>
                  <strong>IT Rules Grievance Redressal:</strong> Reports regarding unlawful content or account actions are reviewed by our moderation team with clear appeal pathways.
                </li>
              </ul>
            </>
          )}

          {section === 'terms' && (
            <>
              <h2 className="text-xl font-bold text-[#0A192F] dark:text-white">Terms of Service</h2>
              <p>
                By creating an account or accessing BellBird, you retain ownership of the content you post while granting BellBird permission to display it according to your privacy settings.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Account Security:</strong> Keep your credentials private and notify us immediately if you suspect unauthorized access.
                </li>
                <li>
                  <strong>Enforcement:</strong> Accounts that repeatedly violate Community Guidelines may be temporarily suspended or permanently banned.
                </li>
                <li>
                  <strong>Appeals:</strong> If you believe a moderation decision was made in error, submit an appeal under the Moderation Appeals tab.
                </li>
              </ul>
            </>
          )}

          {section === 'appeals' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#0A192F] dark:text-white">Moderation Appeals</h2>
              {!user ? (
                <p className="text-xs text-slate-500">Sign in to view your submitted reports and submit appeals.</p>
              ) : myReports.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You have no active moderation reports or enforcement notices on your account.
                </p>
              ) : (
                <form onSubmit={handleAppealSubmit} className="space-y-3.5 max-w-lg">
                  {appealSent && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 size={15} /> Appeal submitted for moderator review.
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold mb-1">Select report</label>
                    <select
                      value={appealReportId}
                      onChange={(e) => setAppealReportId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {myReports.map((r) => (
                        <option key={r.id} value={r.id}>
                          #{r.id} — {r.reason} ({r.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Explanation</label>
                    <textarea
                      rows={4}
                      required
                      minLength={5}
                      value={appealNote}
                      onChange={(e) => setAppealNote(e.target.value)}
                      placeholder="Explain why this report or moderation action should be reconsidered..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-blue-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Submit appeal
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
