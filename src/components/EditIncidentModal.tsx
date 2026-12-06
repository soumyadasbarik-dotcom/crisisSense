import React, { useState } from 'react';
import { X } from 'lucide-react';
import { GAZETTEER } from '../../shared/gazetteer';
import type { IncidentRecord, OperatorUpdate, UrgencyLevel } from '../../shared/schemas';

interface EditIncidentModalProps {
  incident: IncidentRecord;
  onClose: () => void;
  onSave: (id: string, update: OperatorUpdate) => void;
}

export const EditIncidentModal: React.FC<EditIncidentModalProps> = ({
  incident,
  onClose,
  onSave,
}) => {
  const [locationText, setLocationText] = useState(
    incident.location?.normalized_area ?? incident.location?.text ?? ''
  );
  const [peopleCount, setPeopleCount] = useState(
    incident.people_count !== null ? String(incident.people_count) : ''
  );
  const [urgency, setUrgency] = useState<UrgencyLevel>(incident.urgency);
  const [severity, setSeverity] = useState(incident.injuries.severity);
  const [resourcesText, setResourcesText] = useState(
    incident.resources_needed.join(', ')
  );
  const [operatorNotes, setOperatorNotes] = useState(
    incident.operator_notes ?? ''
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPeople =
      peopleCount.trim() === ''
        ? null
        : Math.max(0, Number.parseInt(peopleCount, 10) || 0);

    const resources = resourcesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave(incident.id, {
      action: 'edit',
      location_text: locationText.trim() || null,
      people_count: parsedPeople,
      urgency,
      injuries_severity: severity,
      injuries_present:
        severity === 'none'
          ? false
          : severity === 'unknown'
            ? null
            : true,
      resources_needed: resources,
      operator_notes: operatorNotes.trim() || null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-incident-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="edit-incident-title" className="text-base font-semibold text-slate-100">
            Verify & Edit Incident ({incident.id})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-300">
          {incident.masked_message}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-300">
              Verified Location (pick sector or enter landmark; leave blank if unknown)
            </label>
            <input
              type="text"
              list="gazetteer-options"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="e.g., Gosaba, South 24 Parganas"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            />
            <datalist id="gazetteer-options">
              {GAZETTEER.map((g) => (
                <option key={g.canonical} value={g.canonical} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-slate-300">
                Urgency
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-300">
                People Count
              </label>
              <input
                type="number"
                min={0}
                value={peopleCount}
                onChange={(e) => setPeopleCount(e.target.value)}
                placeholder="Unknown"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-300">
                Injury Severity
              </label>
              <select
                value={severity}
                onChange={(e) =>
                  setSeverity(e.target.value as IncidentRecord['injuries']['severity'])
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-100"
              >
                <option value="unknown">unknown</option>
                <option value="none">none</option>
                <option value="minor">minor</option>
                <option value="severe">severe</option>
                <option value="critical">critical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">
              Resources Needed (comma-separated)
            </label>
            <input
              type="text"
              value={resourcesText}
              onChange={(e) => setResourcesText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">
              Operator Verification Notes
            </label>
            <input
              type="text"
              value={operatorNotes}
              onChange={(e) => setOperatorNotes(e.target.value)}
              placeholder="Callback verified with caller / local ward officer"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 font-medium text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-500"
            >
              Save & Mark Verified
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
