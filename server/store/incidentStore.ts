import { matchGazetteer } from '../../shared/gazetteer.js';
import type {
  IncidentRecord,
  OperatorUpdate,
  UrgencyLevel,
} from '../../shared/schemas.js';
import { computeMapEligibility, runTriagePipeline } from '../agents/pipeline.js';
import { SIMULATE_NIGHT_MESSAGES } from '../data/replayDataset.js';

const URGENCY_WEIGHT: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export class IncidentStore {
  private incidents: IncidentRecord[] = [];
  private replayCursor = 0;

  getAll(): IncidentRecord[] {
    return [...this.incidents].sort((a, b) => {
      // Rejected items sink to the bottom
      const aRej = a.verification_status === 'rejected' ? 1 : 0;
      const bRej = b.verification_status === 'rejected' ? 1 : 0;
      if (aRej !== bRej) return aRej - bRej;

      const uDiff = URGENCY_WEIGHT[b.urgency] - URGENCY_WEIGHT[a.urgency];
      if (uDiff !== 0) return uDiff;

      const pDiff = b.priority_score - a.priority_score;
      if (pDiff !== 0) return pDiff;

      return b.updated_at.localeCompare(a.updated_at);
    });
  }

  getById(id: string): IncidentRecord | undefined {
    return this.incidents.find((i) => i.id === id);
  }

  async ingestMessages(
    messages: string[],
    options?: { forceFallback?: boolean }
  ): Promise<{
    processed: number;
    created: number;
    merged: number;
    results: Array<{ action: 'created' | 'merged'; incident: IncidentRecord }>;
  }> {
    let created = 0;
    let merged = 0;
    const results: Array<{ action: 'created' | 'merged'; incident: IncidentRecord }> = [];

    for (const msg of messages) {
      const trimmed = msg.trim();
      if (!trimmed) continue;

      const res = await runTriagePipeline({
        rawMessage: trimmed,
        existingIncidents: this.incidents,
        forceFallback: options?.forceFallback,
      });

      if (res.action === 'merged' && res.mergedIntoId) {
        const idx = this.incidents.findIndex((i) => i.id === res.mergedIntoId);
        if (idx !== -1) {
          this.incidents[idx] = res.incident;
          merged++;
          results.push({ action: 'merged', incident: res.incident });
          continue;
        }
      }

      this.incidents.push(res.incident);
      created++;
      results.push({ action: 'created', incident: res.incident });
    }

    return {
      processed: results.length,
      created,
      merged,
      results,
    };
  }

  applyOperatorAction(id: string, update: OperatorUpdate): IncidentRecord | null {
    const idx = this.incidents.findIndex((i) => i.id === id);
    if (idx === -1) return null;

    const current = this.incidents[idx];
    const now = new Date().toISOString();

    if (update.action === 'confirm') {
      const next: IncidentRecord = {
        ...current,
        updated_at: now,
        verification_status: 'confirmed',
        needs_human_verification: false,
        operator_notes: update.operator_notes ?? current.operator_notes,
        map_eligible: computeMapEligibility({
          location: current.location,
          verification_status: 'confirmed',
          needs_human_verification: false,
          is_prank_or_spam_suspected: false,
        }),
      };
      this.incidents[idx] = next;
      return next;
    }

    if (update.action === 'reject') {
      const next: IncidentRecord = {
        ...current,
        updated_at: now,
        verification_status: 'rejected',
        needs_human_verification: false,
        map_eligible: false,
        operator_notes:
          update.operator_notes ?? 'Rejected by control-room operator.',
      };
      this.incidents[idx] = next;
      return next;
    }

    // Edit action
    let nextLocation = current.location;
    if (update.location_text !== undefined) {
      if (update.location_text === null || update.location_text.trim() === '') {
        nextLocation = null;
      } else {
        const text = update.location_text.trim();
        const gaz = matchGazetteer(text);
        nextLocation = {
          text,
          normalized_area:
            update.normalized_area ?? gaz?.entry.canonical ?? text,
          lat: update.lat ?? gaz?.entry.lat ?? current.location?.lat ?? null,
          lng: update.lng ?? gaz?.entry.lng ?? current.location?.lng ?? null,
          evidence: `Operator verified: ${text}`,
          verified_by_gazetteer: Boolean(gaz || (update.lat && update.lng)),
        };
      }
    }

    const nextUrgency = update.urgency ?? current.urgency;
    const nextInjuries = {
      present:
        update.injuries_present !== undefined
          ? update.injuries_present
          : current.injuries.present,
      severity: update.injuries_severity ?? current.injuries.severity,
      details:
        update.injuries_details !== undefined
          ? update.injuries_details
          : current.injuries.details,
    };

    const next: IncidentRecord = {
      ...current,
      updated_at: now,
      location: nextLocation,
      people_count:
        update.people_count !== undefined
          ? update.people_count
          : current.people_count,
      injuries: nextInjuries,
      resources_needed: update.resources_needed ?? current.resources_needed,
      urgency: nextUrgency,
      verification_status: 'edited',
      needs_human_verification: false,
      is_prank_or_spam_suspected: false,
      operator_notes: update.operator_notes ?? current.operator_notes,
      map_eligible: computeMapEligibility({
        location: nextLocation,
        verification_status: 'edited',
        needs_human_verification: false,
        is_prank_or_spam_suspected: false,
      }),
    };
    this.incidents[idx] = next;
    return next;
  }

  async stepReplay(options?: { forceFallback?: boolean }): Promise<{
    done: boolean;
    cursor: number;
    total: number;
    item?: (typeof SIMULATE_NIGHT_MESSAGES)[number];
    result?: { action: 'created' | 'merged'; incident: IncidentRecord };
  }> {
    if (this.replayCursor >= SIMULATE_NIGHT_MESSAGES.length) {
      return {
        done: true,
        cursor: this.replayCursor,
        total: SIMULATE_NIGHT_MESSAGES.length,
      };
    }

    const item = SIMULATE_NIGHT_MESSAGES[this.replayCursor];
    this.replayCursor++;

    const ingested = await this.ingestMessages([item.message], options);
    return {
      done: this.replayCursor >= SIMULATE_NIGHT_MESSAGES.length,
      cursor: this.replayCursor,
      total: SIMULATE_NIGHT_MESSAGES.length,
      item,
      result: ingested.results[0],
    };
  }

  getReplayState() {
    return {
      cursor: this.replayCursor,
      total: SIMULATE_NIGHT_MESSAGES.length,
      done: this.replayCursor >= SIMULATE_NIGHT_MESSAGES.length,
    };
  }

  reset() {
    this.incidents = [];
    this.replayCursor = 0;
  }
}

export const defaultStore = new IncidentStore();
