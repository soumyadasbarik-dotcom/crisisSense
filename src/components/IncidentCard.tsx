import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Edit3,
  Info,
  Layers,
  Lock,
  MapPin,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type { UiStrings } from '../../shared/i18n';
import type { IncidentRecord, UrgencyLevel } from '../../shared/schemas';

interface IncidentCardProps {
  incident: IncidentRecord;
  isSelected: boolean;
  onSelect: () => void;
  onConfirm: (id: string) => void;
  onEdit: (incident: IncidentRecord) => void;
  onReject: (id: string) => void;
  strings: UiStrings;
}

const URGENCY_STYLES: Record<
  UrgencyLevel,
  { border: string; badge: string; icon: React.ReactNode }
> = {
  Critical: {
    border: 'border-rose-500/60 bg-rose-950/15',
    badge: 'bg-rose-600 text-white border-rose-400',
    icon: <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  High: {
    border: 'border-orange-500/50 bg-orange-950/10',
    badge: 'bg-orange-600 text-white border-orange-400',
    icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  Medium: {
    border: 'border-amber-500/40 bg-slate-900/90',
    badge: 'bg-amber-600 text-slate-950 font-bold border-amber-300',
    icon: <Info className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  Low: {
    border: 'border-sky-500/30 bg-slate-900/80',
    badge: 'bg-sky-700 text-white border-sky-400',
    icon: <Info className="h-3.5 w-3.5" aria-hidden="true" />,
  },
};

export const IncidentCard: React.FC<IncidentCardProps> = ({
  incident,
  isSelected,
  onSelect,
  onConfirm,
  onEdit,
  onReject,
  strings,
}) => {
  const [showTrace, setShowTrace] = useState(false);
  const [showMerged, setShowMerged] = useState(false);

  const style = URGENCY_STYLES[incident.urgency];
  const isRejected = incident.verification_status === 'rejected';

  return (
    <article
      id={`incident-${incident.id}`}
      onClick={onSelect}
      className={`rounded-xl border p-4 transition ${
        isRejected
          ? 'border-slate-800 bg-slate-900/40 opacity-65'
          : style.border
      } ${isSelected ? 'ring-2 ring-sky-400' : ''}`}
    >
      {/* Top header row: Urgency badge, language, confidence, status badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${style.badge}`}
          >
            {style.icon}
            {strings.urgencyLabels[incident.urgency]} · {incident.priority_score}
          </span>

          <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            Lang: {incident.language}
          </span>

          <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
            {strings.confidenceLabel}: {Math.round(incident.confidence * 100)}%
          </span>

          {incident.pii_redacted && (
            <span className="inline-flex items-center gap-1 rounded border border-indigo-500/40 bg-indigo-950/50 px-2 py-0.5 text-[11px] text-indigo-300">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {strings.piiMaskedBadge}
            </span>
          )}

          {incident.injection_detected && (
            <span className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-950/60 px-2 py-0.5 text-[11px] text-rose-300">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              {strings.injectionBlockedBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono">
            {incident.pipeline_mode}
          </span>
          <span>{new Date(incident.updated_at).toLocaleTimeString()}</span>
        </div>
      </div>

      {/* Human Verification Flag Banner */}
      {incident.needs_human_verification && !isRejected && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-amber-500/50 bg-amber-950/30 px-3 py-2 text-xs text-amber-200"
        >
          <div className="flex items-center gap-1.5 font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {strings.needsHumanVerification}
          </div>
          {incident.verification_reasons.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-[11px] text-amber-200/90">
              {incident.verification_reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Operator Verified / Rejected Status Pill */}
      {(incident.verification_status === 'confirmed' ||
        incident.verification_status === 'edited' ||
        incident.verification_status === 'rejected') && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              incident.verification_status === 'rejected'
                ? 'bg-slate-700 text-slate-300'
                : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
            }`}
          >
            Status: {incident.verification_status.toUpperCase()}
          </span>
          {incident.operator_notes && (
            <span className="text-[11px] text-slate-400">
              Note: {incident.operator_notes}
            </span>
          )}
        </div>
      )}

      {/* Masked Raw Message */}
      <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-sm leading-relaxed text-slate-100">
        {incident.masked_message}
      </p>

      {/* Reason on every card */}
      <div className="mt-2.5 text-xs text-slate-300">
        <span className="font-semibold text-sky-300">{strings.reasonLabel}: </span>
        {incident.reason}
      </div>

      {/* Extracted Structured Data Grid */}
      <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-800/80 bg-slate-950/50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {strings.locationLabel}
          </div>
          <div
            className={`mt-0.5 font-medium ${
              incident.location ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {incident.location
              ? incident.location.normalized_area ?? incident.location.text
              : strings.locationUnknown}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <Users className="h-3 w-3" aria-hidden="true" />
            {strings.peopleLabel}
          </div>
          <div className="mt-0.5 font-medium text-slate-200">
            {incident.people_count !== null
              ? `${incident.people_count}`
              : strings.peopleUnknown}
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-400">{strings.injuriesLabel}</div>
          <div className="mt-0.5 font-medium text-slate-200">
            {incident.injuries.severity === 'unknown'
              ? 'Unknown'
              : `${incident.injuries.severity}${
                  incident.injuries.details ? ` — ${incident.injuries.details}` : ''
                }`}
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-400">{strings.resourcesLabel}</div>
          <div className="mt-0.5 flex flex-wrap gap-1">
            {incident.resources_needed.length > 0 ? (
              incident.resources_needed.map((res) => (
                <span
                  key={res}
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-sky-200"
                >
                  {res}
                </span>
              ))
            ) : (
              <span className="text-slate-400">None specified</span>
            )}
          </div>
        </div>
      </div>

      {/* Planner Advisory Suggestions (Never Auto-Dispatch) */}
      <div className="mt-3 rounded-lg border border-sky-500/20 bg-sky-950/15 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-sky-300">
            Recommended Response Plan (Priority Order)
          </span>
          <span className="rounded border border-sky-500/40 bg-sky-900/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
            {strings.advisoryOnlyBadge}
          </span>
        </div>
        <ol className="space-y-1.5 text-xs">
          {incident.suggested_actions.map((act) => (
            <li
              key={act.rank}
              className="flex flex-wrap items-baseline justify-between gap-2 rounded bg-slate-950/50 px-2.5 py-1.5"
            >
              <div>
                <span className="mr-1.5 font-mono font-bold text-sky-400">
                  #{act.rank}
                </span>
                <span className="font-medium text-slate-100">{act.team}</span>
                <span className="ml-2 text-slate-400">— {act.rationale}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {act.resources.map((r) => (
                  <span
                    key={r}
                    className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300"
                  >
                    {r}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-1.5 text-[11px] text-slate-400">
          {strings.noAutoDispatchNote}
        </p>
      </div>

      {/* Expandable Corroborated / Merged Reports + 5-Agent Trace + Action Buttons */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {incident.merged_reports.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowMerged((s) => !s);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-950/40 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-900/50"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {strings.mergedReportsLabel} ({incident.merged_reports.length})
              {showMerged ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowTrace((s) => !s);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            5-Agent Trace
            {showTrace ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>

        {/* Human Operator Actions: Confirm / Edit / Reject */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onConfirm(incident.id);
            }}
            disabled={incident.verification_status === 'confirmed'}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {strings.confirmBtn}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(incident);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/50 bg-sky-950/60 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-900/70"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            {strings.editBtn}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReject(incident.id);
            }}
            disabled={incident.verification_status === 'rejected'}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/60 disabled:opacity-40"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            {strings.rejectBtn}
          </button>
        </div>
      </div>

      {/* Merged Reports Drawer */}
      {showMerged && incident.merged_reports.length > 1 && (
        <div className="mt-3 space-y-1.5 rounded-lg border border-indigo-500/30 bg-slate-950/80 p-3 text-xs">
          <div className="font-semibold text-indigo-300">
            All Corroborating Reports (Verified Location Match)
          </div>
          {incident.merged_reports.map((rep) => (
            <div
              key={rep.report_id}
              className="rounded border border-slate-800 bg-slate-900/70 p-2"
            >
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  {rep.report_id} · Lang: {rep.language} · Evidence:{' '}
                  {rep.location_evidence ?? 'none'}
                </span>
                <span>{new Date(rep.received_at).toLocaleTimeString()}</span>
              </div>
              <p className="mt-1 text-slate-200">{rep.masked_text}</p>
            </div>
          ))}
        </div>
      )}

      {/* 5-Agent Trace Drawer */}
      {showTrace && (
        <div className="mt-3 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/90 p-3 text-xs">
          <div className="font-semibold text-slate-300">
            Multi-Agent Pipeline Execution Trace
          </div>
          {incident.agent_trace.map((step, i) => (
            <div
              key={i}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-slate-900/60 px-2.5 py-1.5 text-[11px]"
            >
              <div>
                <span className="font-semibold text-sky-300">{step.agent}</span>{' '}
                <code className="text-slate-400">({step.prompt_version})</code>:{' '}
                <span className="text-slate-200">{step.summary}</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                {step.mode} · {step.duration_ms}ms
              </span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};
