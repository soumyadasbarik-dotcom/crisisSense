import React, { useMemo, useState } from 'react';
import { MapPin, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { UiStrings } from '../../shared/i18n';
import type { IncidentRecord, UrgencyLevel } from '../../shared/schemas';

interface VerifiedMapProps {
  incidents: IncidentRecord[];
  selectedId: string | null;
  onSelectIncident: (id: string) => void;
  strings: UiStrings;
}

// Coastal Bengal / Sundarbans / Kolkata projection bounds
const BOUNDS = {
  minLat: 21.45,
  maxLat: 22.8,
  minLng: 87.35,
  maxLng: 89.15,
};

function project(lat: number, lng: number): { x: number; y: number; inBounds: boolean } {
  const inBounds =
    lat >= BOUNDS.minLat &&
    lat <= BOUNDS.maxLat &&
    lng >= BOUNDS.minLng &&
    lng <= BOUNDS.maxLng;

  const clampedLat = Math.max(BOUNDS.minLat, Math.min(BOUNDS.maxLat, lat));
  const clampedLng = Math.max(BOUNDS.minLng, Math.min(BOUNDS.maxLng, lng));

  const x = ((clampedLng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 560 + 20;
  const y = ((BOUNDS.maxLat - clampedLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 340 + 20;
  return { x, y, inBounds };
}

const URGENCY_FILL: Record<UrgencyLevel, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#38bdf8',
};

const REFERENCE_HUBS = [
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { name: 'Howrah', lat: 22.5839, lng: 88.3426 },
  { name: 'Diamond Harbour', lat: 22.1927, lng: 88.1895 },
  { name: 'Haldia', lat: 22.0667, lng: 88.0698 },
  { name: 'Canning', lat: 22.3125, lng: 88.6596 },
  { name: 'Gosaba', lat: 22.1647, lng: 88.8035 },
  { name: 'Kakdwip', lat: 21.8764, lng: 88.1856 },
  { name: 'Sagar Island', lat: 21.6531, lng: 88.0753 },
  { name: 'Digha', lat: 21.6266, lng: 87.5074 },
];

export const VerifiedMap: React.FC<VerifiedMapProps> = ({
  incidents,
  selectedId,
  onSelectIncident,
  strings,
}) => {
  const [operatorConfirmedOnly, setOperatorConfirmedOnly] = useState(false);

  const { plotted, withheldCount } = useMemo(() => {
    const active = incidents.filter((i) => i.verification_status !== 'rejected');
    const eligible = active.filter((i) => {
      if (!i.map_eligible || !i.location || i.location.lat === null || i.location.lng === null) {
        return false;
      }
      if (operatorConfirmedOnly) {
        return i.verification_status === 'confirmed' || i.verification_status === 'edited';
      }
      return true;
    });
    return {
      plotted: eligible,
      withheldCount: active.length - eligible.length,
    };
  }, [incidents, operatorConfirmedOnly]);

  return (
    <section
      aria-label={strings.verifiedMap}
      className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-100">
            {strings.verifiedMap}
          </h2>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={operatorConfirmedOnly}
            onChange={(e) => setOperatorConfirmedOnly(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-emerald-500"
          />
          <span>Operator-Confirmed Only</span>
        </label>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-950/20 px-3 py-2 text-xs">
        <span className="flex items-center gap-1.5 text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          {strings.mapVerifiedNote} ({plotted.length} plotted)
        </span>
        {withheldCount > 0 && (
          <span className="flex items-center gap-1 text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {withheldCount} {strings.mapWithheldNote}
          </span>
        )}
      </div>

      <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
        <svg
          viewBox="0 0 600 380"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Tactical map displaying only verified disaster incident locations"
        >
          {/* Ocean / Bay of Bengal & Hooghly River stylized geography */}
          <rect width="600" height="380" fill="#07111f" />
          <path
            d="M 0 380 L 0 285 Q 110 265 180 285 T 330 270 T 470 250 L 600 225 L 600 380 Z"
            fill="#0b2239"
          />
          {/* Hooghly & Matla river channels */}
          <path
            d="M 308 0 Q 295 85 268 155 T 230 285"
            fill="none"
            stroke="#164e63"
            strokeWidth="5"
            opacity="0.7"
          />
          <path
            d="M 415 110 Q 435 190 445 270"
            fill="none"
            stroke="#164e63"
            strokeWidth="3.5"
            opacity="0.55"
          />

          {/* Tactical lat/lng grid lines */}
          {[80, 160, 240, 320].map((y) => (
            <line
              key={`h-${y}`}
              x1="0"
              y1={y}
              x2="600"
              y2={y}
              stroke="#1e293b"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
          ))}
          {[120, 240, 360, 480].map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1="0"
              x2={x}
              y2="380"
              stroke="#1e293b"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
          ))}

          {/* Reference hubs */}
          {REFERENCE_HUBS.map((hub) => {
            const p = project(hub.lat, hub.lng);
            return (
              <g key={hub.name} transform={`translate(${p.x}, ${p.y})`}>
                <circle r="2.2" fill="#475569" />
                <text
                  x="5"
                  y="3"
                  fontSize="9"
                  fill="#64748b"
                  className="pointer-events-none"
                >
                  {hub.name}
                </text>
              </g>
            );
          })}

          {/* Verified incident markers ONLY */}
          {plotted.map((inc) => {
            if (!inc.location || inc.location.lat === null || inc.location.lng === null) {
              return null;
            }
            const { x, y, inBounds } = project(inc.location.lat, inc.location.lng);
            const fill = URGENCY_FILL[inc.urgency];
            const isSelected = selectedId === inc.id;

            return (
              <g
                key={inc.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelectIncident(inc.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${inc.urgency} incident at ${inc.location.normalized_area ?? inc.location.text}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectIncident(inc.id);
                  }
                }}
              >
                {inc.urgency === 'Critical' && (
                  <circle
                    r="13"
                    fill="none"
                    stroke={fill}
                    strokeWidth="2"
                    className="critical-ping"
                  />
                )}
                {isSelected && (
                  <circle
                    r="14"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  r={isSelected ? 8 : 6.5}
                  fill={fill}
                  stroke="#020617"
                  strokeWidth="2"
                />
                <text
                  x="10"
                  y="-4"
                  fontSize="10"
                  fontWeight="600"
                  fill="#f8fafc"
                  style={{ textShadow: '0 1px 3px #000' }}
                >
                  {inc.location.text}
                  {!inBounds ? ' (external sector)' : ''}
                </text>
              </g>
            );
          })}
        </svg>

        {plotted.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/40 p-4 text-center text-xs text-slate-400">
            No verified locations plotted yet. Unverified or missing-location reports stay off the map until confirmed.
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
        {(['Critical', 'High', 'Medium', 'Low'] as const).map((tier) => (
          <span key={tier} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: URGENCY_FILL[tier] }}
              aria-hidden="true"
            />
            {strings.urgencyLabels[tier]}
          </span>
        ))}
      </div>
    </section>
  );
};
