import crypto from 'node:crypto';
import { matchGazetteer } from '../../shared/gazetteer.js';
import {
  AuditorOutputSchema,
  DeduperOutputSchema,
  ExtractorOutputSchema,
  PlannerOutputSchema,
  PrioritizerOutputSchema,
  type AgentTraceStep,
  type DeduperOutput,
  type ExtractorOutput,
  type IncidentRecord,
  type PlannerOutput,
  type PrioritizerOutput,
  type SourceReport,
  type UrgencyLevel,
} from '../../shared/schemas.js';
import {
  auditDeterministic,
  dedupeDeterministic,
  extractDeterministic,
  planDeterministic,
  prioritizeDeterministic,
} from './fallbackNlp.js';
import { callGeminiJson, isGeminiConfigured } from './geminiClient.js';
import {
  AUDITOR_PROMPT,
  DEDUPER_PROMPT,
  EXTRACTOR_PROMPT,
  PLANNER_PROMPT,
  PRIORITIZER_PROMPT,
} from './prompts/index.js';
import {
  sanitizeAndMaskInput,
  wrapUntrustedCitizenMessage,
} from '../security/sanitizer.js';

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function computeMapEligibility(incident: {
  location: IncidentRecord['location'];
  verification_status: IncidentRecord['verification_status'];
  needs_human_verification: boolean;
  is_prank_or_spam_suspected: boolean;
}): boolean {
  if (incident.verification_status === 'rejected') return false;
  if (!incident.location) return false;
  if (incident.location.lat === null || incident.location.lng === null) {
    return false;
  }
  if (
    incident.verification_status === 'confirmed' ||
    incident.verification_status === 'edited'
  ) {
    return true;
  }
  // Auto-plotted ONLY if gazetteer-verified AND no human verification flag AND not prank
  return (
    incident.location.verified_by_gazetteer &&
    !incident.needs_human_verification &&
    !incident.is_prank_or_spam_suspected
  );
}

export interface PipelineResult {
  action: 'created' | 'merged';
  incident: IncidentRecord;
  mergedIntoId?: string;
}

export async function runTriagePipeline(params: {
  rawMessage: string;
  existingIncidents: IncidentRecord[];
  forceFallback?: boolean;
}): Promise<PipelineResult> {
  const { rawMessage, existingIncidents, forceFallback = false } = params;
  const useGemini = !forceFallback && isGeminiConfigured();
  const sanitized = sanitizeAndMaskInput(rawMessage);
  const { wrapped } = wrapUntrustedCitizenMessage(sanitized.maskedText);
  const trace: AgentTraceStep[] = [];
  const modesUsed = new Set<'gemini' | 'deterministic-fallback'>();

  // ---------------- STAGE 1: EXTRACTOR ----------------
  const t1 = Date.now();
  let extracted: ExtractorOutput | null = null;
  let extractorMode: 'gemini' | 'deterministic-fallback' = 'deterministic-fallback';

  if (useGemini) {
    const res = await callGeminiJson({
      systemInstruction: EXTRACTOR_PROMPT.systemInstruction,
      userPrompt: `Extract strictly grounded triage fields from this citizen message:\n${wrapped}`,
      schema: ExtractorOutputSchema,
    });
    if (res.ok) {
      extracted = res.data;
      extractorMode = 'gemini';
      // Enforce gazetteer-only coordinates (never trust LLM raw lat/lng)
      if (extracted.location) {
        const gaz =
          matchGazetteer(extracted.location.text) ??
          matchGazetteer(extracted.location.evidence) ??
          matchGazetteer(sanitized.maskedText);
        if (gaz) {
          extracted.location = {
            ...extracted.location,
            normalized_area: gaz.entry.canonical,
            lat: gaz.entry.lat,
            lng: gaz.entry.lng,
            verified_by_gazetteer: true,
          };
        } else {
          extracted.location = {
            ...extracted.location,
            lat: null,
            lng: null,
            verified_by_gazetteer: false,
          };
        }
      }
    }
  }

  if (!extracted) {
    extracted = extractDeterministic(sanitized);
    extractorMode = 'deterministic-fallback';
  }
  modesUsed.add(extractorMode);
  trace.push({
    agent: 'Extractor',
    prompt_version: EXTRACTOR_PROMPT.version,
    mode: extractorMode,
    duration_ms: Date.now() - t1,
    summary: `lang=${extracted.language}, loc=${extracted.location ? extracted.location.text : 'null'}, people=${extracted.people_count ?? 'null'}, conf=${extracted.confidence}`,
  });

  // ---------------- STAGE 2: PRIORITIZER ----------------
  const t2 = Date.now();
  let prioritized: PrioritizerOutput | null = null;
  let prioritizerMode: 'gemini' | 'deterministic-fallback' = 'deterministic-fallback';

  if (useGemini && extractorMode === 'gemini') {
    const res = await callGeminiJson({
      systemInstruction: PRIORITIZER_PROMPT.systemInstruction,
      userPrompt: `Extracted data:\n${JSON.stringify(extracted)}\n\nMasked message:\n${wrapped}`,
      schema: PrioritizerOutputSchema,
    });
    if (res.ok) {
      prioritized = res.data;
      prioritizerMode = 'gemini';
    }
  }

  if (!prioritized) {
    prioritized = prioritizeDeterministic(extracted);
    prioritizerMode = 'deterministic-fallback';
  }
  modesUsed.add(prioritizerMode);
  trace.push({
    agent: 'Prioritizer',
    prompt_version: PRIORITIZER_PROMPT.version,
    mode: prioritizerMode,
    duration_ms: Date.now() - t2,
    summary: `urgency=${prioritized.urgency}, score=${prioritized.priority_score}`,
  });

  // ---------------- STAGE 3: DEDUPER ----------------
  const t3 = Date.now();
  let deduped: DeduperOutput | null = null;
  let deduperMode: 'gemini' | 'deterministic-fallback' = 'deterministic-fallback';

  // Hard invariant: never attempt merge if incoming location evidence is missing
  if (!extracted.location || !extracted.location.evidence) {
    deduped = dedupeDeterministic(extracted, existingIncidents);
  } else if (useGemini && extractorMode === 'gemini') {
    const candidates = existingIncidents
      .filter(
        (inc) =>
          inc.verification_status !== 'rejected' &&
          inc.location &&
          inc.location.evidence
      )
      .slice(0, 12)
      .map((inc) => ({
        id: inc.id,
        location: inc.location,
        urgency: inc.urgency,
        resources_needed: inc.resources_needed,
        masked_message: inc.masked_message,
      }));

    if (candidates.length > 0) {
      const res = await callGeminiJson({
        systemInstruction: DEDUPER_PROMPT.systemInstruction,
        userPrompt: `Incoming extracted report:\n${JSON.stringify(extracted)}\n\nCandidate existing incidents:\n${JSON.stringify(candidates)}`,
        schema: DeduperOutputSchema,
      });
      if (res.ok) {
        deduped = res.data;
        deduperMode = 'gemini';
      }
    }
  }

  if (!deduped) {
    deduped = dedupeDeterministic(extracted, existingIncidents);
    deduperMode = 'deterministic-fallback';
  }
  modesUsed.add(deduperMode);
  trace.push({
    agent: 'Deduper',
    prompt_version: DEDUPER_PROMPT.version,
    mode: deduperMode,
    duration_ms: Date.now() - t3,
    summary:
      deduped.action === 'merge_into'
        ? `Merged into ${deduped.target_incident_id} (sim=${deduped.similarity_score})`
        : deduped.merge_blocked_reason ?? 'Created new incident',
  });

  // ---------------- STAGE 4: PLANNER ----------------
  const t4 = Date.now();
  let planned: PlannerOutput | null = null;
  let plannerMode: 'gemini' | 'deterministic-fallback' = 'deterministic-fallback';

  if (useGemini && extractorMode === 'gemini') {
    const res = await callGeminiJson({
      systemInstruction: PLANNER_PROMPT.systemInstruction,
      userPrompt: `Extracted data:\n${JSON.stringify(extracted)}\nPrioritized urgency: ${prioritized.urgency}`,
      schema: PlannerOutputSchema,
    });
    if (res.ok) {
      planned = {
        ...res.data,
        suggested_actions: res.data.suggested_actions.map((a, idx) => ({
          ...a,
          rank: idx + 1,
          auto_dispatch: false as const,
        })),
      };
      plannerMode = 'gemini';
    }
  }

  if (!planned) {
    planned = planDeterministic(extracted, prioritized.urgency);
    plannerMode = 'deterministic-fallback';
  }
  modesUsed.add(plannerMode);
  trace.push({
    agent: 'Planner',
    prompt_version: PLANNER_PROMPT.version,
    mode: plannerMode,
    duration_ms: Date.now() - t4,
    summary: `${planned.suggested_actions.length} advisory team suggestion(s) (auto_dispatch=false)`,
  });

  // ---------------- STAGE 5: AUDITOR ----------------
  const t5 = Date.now();
  const deterministicAudit = auditDeterministic({
    sanitized,
    extracted,
    deduped,
    existingIncidents,
  });
  let auditorMode: 'gemini' | 'deterministic-fallback' = 'deterministic-fallback';

  if (useGemini && extractorMode === 'gemini') {
    const res = await callGeminiJson({
      systemInstruction: AUDITOR_PROMPT.systemInstruction,
      userPrompt: `Raw masked message:\n${wrapped}\n\nPipeline outputs:\n${JSON.stringify({
        extracted,
        prioritized,
        deduped,
      })}`,
      schema: AuditorOutputSchema,
    });
    if (res.ok) {
      auditorMode = 'gemini';
      deterministicAudit.needs_human_verification =
        deterministicAudit.needs_human_verification ||
        res.data.needs_human_verification;
      deterministicAudit.verification_reasons = Array.from(
        new Set([
          ...deterministicAudit.verification_reasons,
          ...res.data.verification_reasons,
        ])
      );
      deterministicAudit.hallucination_flags = Array.from(
        new Set([
          ...deterministicAudit.hallucination_flags,
          ...res.data.hallucination_flags,
        ])
      );
      deterministicAudit.injection_detected =
        deterministicAudit.injection_detected || res.data.injection_detected;
    }
  }
  modesUsed.add(auditorMode);
  trace.push({
    agent: 'Auditor',
    prompt_version: AUDITOR_PROMPT.version,
    mode: auditorMode,
    duration_ms: Date.now() - t5,
    summary: deterministicAudit.needs_human_verification
      ? `Flagged for human verification (${deterministicAudit.verification_reasons.length} reason(s))`
      : 'Passed all grounding & safety checks',
  });

  const pipelineMode: IncidentRecord['pipeline_mode'] =
    modesUsed.size === 1
      ? Array.from(modesUsed)[0]
      : 'hybrid';

  const now = new Date().toISOString();
  const sourceReport: SourceReport = {
    report_id: `rep_${crypto.randomBytes(4).toString('hex')}`,
    masked_text: sanitized.maskedText,
    pii_redacted_types: sanitized.piiTypes,
    received_at: now,
    language: extracted.language,
    confidence: extracted.confidence,
    location_evidence: extracted.location?.evidence ?? null,
  };

  // Handle safe merge into existing incident
  if (deduped.action === 'merge_into' && deduped.target_incident_id) {
    const target = existingIncidents.find(
      (i) => i.id === deduped.target_incident_id
    );
    if (target && target.location && target.location.evidence) {
      const mergedResources = Array.from(
        new Set([...target.resources_needed, ...extracted.resources_needed])
      );
      const escalatedUrgency =
        URGENCY_RANK[prioritized.urgency] > URGENCY_RANK[target.urgency]
          ? prioritized.urgency
          : target.urgency;
      const updatedPeople =
        extracted.people_count !== null &&
        (target.people_count === null ||
          extracted.people_count > target.people_count)
          ? extracted.people_count
          : target.people_count;

      const updated: IncidentRecord = {
        ...target,
        updated_at: now,
        urgency: escalatedUrgency,
        priority_score: Math.max(target.priority_score, prioritized.priority_score),
        people_count: updatedPeople,
        resources_needed: mergedResources,
        pii_redacted: target.pii_redacted || sanitized.piiRedacted,
        pii_types: Array.from(new Set([...target.pii_types, ...sanitized.piiTypes])),
        merged_reports: [...target.merged_reports, sourceReport],
        reason: `${target.reason} [Corroborated by ${target.merged_reports.length + 1} reports from same verified locality]`,
        agent_trace: trace,
        pipeline_mode: pipelineMode,
      };
      return {
        action: 'merged',
        incident: updated,
        mergedIntoId: target.id,
      };
    }
  }

  // Create new incident record
  const verification_status: IncidentRecord['verification_status'] =
    deterministicAudit.needs_human_verification
      ? 'needs_human_verification'
      : 'unverified';

  const newIncident: IncidentRecord = {
    id: `inc_${crypto.randomBytes(4).toString('hex')}`,
    created_at: now,
    updated_at: now,
    masked_message: sanitized.maskedText,
    pii_redacted: sanitized.piiRedacted,
    pii_types: sanitized.piiTypes,
    language: extracted.language,
    location: extracted.location,
    people_count: extracted.people_count,
    injuries: extracted.injuries,
    resources_needed: extracted.resources_needed,
    urgency: prioritized.urgency,
    priority_score: prioritized.priority_score,
    confidence: extracted.confidence,
    reason: prioritized.reason,
    needs_human_verification: deterministicAudit.needs_human_verification,
    verification_reasons: deterministicAudit.verification_reasons,
    verification_status,
    map_eligible: computeMapEligibility({
      location: extracted.location,
      verification_status,
      needs_human_verification: deterministicAudit.needs_human_verification,
      is_prank_or_spam_suspected: extracted.is_prank_or_spam_suspected,
    }),
    is_prank_or_spam_suspected: extracted.is_prank_or_spam_suspected,
    injection_detected: deterministicAudit.injection_detected,
    suggested_actions: planned.suggested_actions,
    merged_reports: [sourceReport],
    agent_trace: trace,
    operator_notes: null,
    pipeline_mode: pipelineMode,
  };

  return {
    action: 'created',
    incident: newIncident,
  };
}
