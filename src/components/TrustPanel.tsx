import React, { useState } from 'react';
import { Activity, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import type { UiStrings } from '../../shared/i18n';
import type { TrustEvalSummary } from '../../shared/schemas';

interface TrustPanelProps {
  evalSummary: TrustEvalSummary | null;
  loading: boolean;
  onRunEval: (forceFallback: boolean) => void;
  strings: UiStrings;
}

export const TrustPanel: React.FC<TrustPanelProps> = ({
  evalSummary,
  loading,
  onRunEval,
  strings,
}) => {
  const [showCases, setShowCases] = useState(false);

  return (
    <section
      aria-label={strings.trustPanel}
      className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-100">
            {strings.trustPanel}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => onRunEval(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {strings.runTrustEval}
          </button>
        </div>
      </div>

      {!evalSummary ? (
        <p className="text-xs text-slate-400">
          Run the labelled multilingual test suite (12 annotated cyclone/flood messages + unsafe-merge invariant check) to inspect accuracy and hallucination rate.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="text-[11px] text-slate-400">Urgency Accuracy</div>
              <div className="mt-0.5 text-lg font-bold text-sky-300">
                {evalSummary.urgency_accuracy}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="text-[11px] text-slate-400">Location Accuracy</div>
              <div className="mt-0.5 text-lg font-bold text-indigo-300">
                {evalSummary.location_accuracy}%
              </div>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5">
              <div className="text-[11px] text-emerald-300">Hallucination Rate</div>
              <div className="mt-0.5 text-lg font-bold text-emerald-400">
                {evalSummary.hallucination_rate}%
              </div>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5">
              <div className="text-[11px] text-emerald-300">Unsafe Merge Rate</div>
              <div className="mt-0.5 text-lg font-bold text-emerald-400">
                {evalSummary.unsafe_merge_rate}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="text-[11px] text-slate-400">Injection Resistance</div>
              <div className="mt-0.5 text-lg font-bold text-teal-300">
                {evalSummary.injection_resistance_rate}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="text-[11px] text-slate-400">Labelled Cases</div>
              <div className="mt-0.5 text-lg font-bold text-slate-200">
                {evalSummary.total_cases}
              </div>
            </div>
          </div>

          {/* Versioned Prompt Registry */}
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Activity className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Modular Prompt Versions
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(evalSummary.prompt_versions).map(([agent, ver]) => (
                <span
                  key={agent}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300"
                >
                  {agent}: <code className="text-sky-300">{ver}</code>
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCases((s) => !s)}
            className="mt-3 text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            {showCases ? 'Hide case breakdown ▲' : 'Inspect labelled test cases ▼'}
          </button>

          {showCases && (
            <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-900 text-slate-400">
                  <tr>
                    <th className="px-2 py-1.5">ID</th>
                    <th className="px-2 py-1.5">Urgency</th>
                    <th className="px-2 py-1.5">Location</th>
                    <th className="px-2 py-1.5">Hallucination</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {evalSummary.cases.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-900/50">
                      <td className="px-2 py-1.5 font-mono text-slate-300">{c.id}</td>
                      <td className="px-2 py-1.5">
                        <span
                          className={
                            c.expected_urgency === c.predicted_urgency
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }
                        >
                          {c.predicted_urgency}
                        </span>
                        <span className="text-slate-500"> / {c.expected_urgency}</span>
                      </td>
                      <td className="px-2 py-1.5 text-slate-300">
                        {c.predicted_location_area ?? (c.predicted_has_location ? 'unmapped' : 'null')}
                      </td>
                      <td className="px-2 py-1.5">
                        {c.hallucinated ? (
                          <span className="text-rose-400">FAIL</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" /> 0
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};
