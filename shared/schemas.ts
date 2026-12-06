import { z } from 'zod';

export const UrgencyLevelSchema = z.enum(['Critical', 'High', 'Medium', 'Low']);
export type UrgencyLevel = z.infer<typeof UrgencyLevelSchema>;

export const VerificationStatusSchema = z.enum([
  'unverified',
  'needs_human_verification',
  'confirmed',
  'edited',
  'rejected',
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const LocationInfoSchema = z.object({
  text: z.string().min(1),
  normalized_area: z.string().nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  evidence: z.string().min(1),
  verified_by_gazetteer: z.boolean(),
});
export type LocationInfo = z.infer<typeof LocationInfoSchema>;

export const InjuriesSchema = z.object({
  present: z.boolean().nullable(),
  severity: z.enum(['none', 'minor', 'severe', 'critical', 'unknown']),
  details: z.string().nullable(),
});
export type InjuriesInfo = z.infer<typeof InjuriesSchema>;

export const ExtractorOutputSchema = z.object({
  language: z.string().min(1),
  location: LocationInfoSchema.nullable(),
  people_count: z.number().int().nonnegative().nullable(),
  injuries: InjuriesSchema,
  resources_needed: z.array(z.string()),
  urgency: UrgencyLevelSchema,
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1),
  evidence_quotes: z.array(z.string()),
  is_prank_or_spam_suspected: z.boolean(),
  suspicion_reasons: z.array(z.string()),
});
export type ExtractorOutput = z.infer<typeof ExtractorOutputSchema>;

export const PrioritizerOutputSchema = z.object({
  urgency: UrgencyLevelSchema,
  priority_score: z.number().min(0).max(100),
  reason: z.string().min(1),
  risk_factors: z.array(z.string()),
});
export type PrioritizerOutput = z.infer<typeof PrioritizerOutputSchema>;

export const DeduperOutputSchema = z.object({
  action: z.enum(['create_new', 'merge_into']),
  target_incident_id: z.string().nullable(),
  merge_blocked_reason: z.string().nullable(),
  similarity_score: z.number().min(0).max(1),
  reason: z.string().min(1),
});
export type DeduperOutput = z.infer<typeof DeduperOutputSchema>;

export const SuggestedActionSchema = z.object({
  rank: z.number().int().positive(),
  team: z.string().min(1),
  resources: z.array(z.string()),
  rationale: z.string().min(1),
  auto_dispatch: z.literal(false),
});
export type SuggestedAction = z.infer<typeof SuggestedActionSchema>;

export const PlannerOutputSchema = z.object({
  advisory_note: z.string().min(1),
  suggested_actions: z.array(SuggestedActionSchema),
});
export type PlannerOutput = z.infer<typeof PlannerOutputSchema>;

export const AuditorOutputSchema = z.object({
  passed: z.boolean(),
  needs_human_verification: z.boolean(),
  verification_reasons: z.array(z.string()),
  hallucination_flags: z.array(z.string()),
  injection_detected: z.boolean(),
  corrected_fields: z.array(z.string()),
});
export type AuditorOutput = z.infer<typeof AuditorOutputSchema>;

export const AgentTraceStepSchema = z.object({
  agent: z.enum(['Extractor', 'Prioritizer', 'Deduper', 'Planner', 'Auditor']),
  prompt_version: z.string().min(1),
  mode: z.enum(['gemini', 'deterministic-fallback']),
  duration_ms: z.number().nonnegative(),
  summary: z.string().min(1),
});
export type AgentTraceStep = z.infer<typeof AgentTraceStepSchema>;

export const SourceReportSchema = z.object({
  report_id: z.string().min(1),
  masked_text: z.string().min(1),
  pii_redacted_types: z.array(z.string()),
  received_at: z.string().min(1),
  language: z.string().min(1),
  confidence: z.number().min(0).max(1),
  location_evidence: z.string().nullable(),
});
export type SourceReport = z.infer<typeof SourceReportSchema>;

export const IncidentRecordSchema = z.object({
  id: z.string().min(1),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  masked_message: z.string().min(1),
  pii_redacted: z.boolean(),
  pii_types: z.array(z.string()),
  language: z.string().min(1),
  location: LocationInfoSchema.nullable(),
  people_count: z.number().int().nonnegative().nullable(),
  injuries: InjuriesSchema,
  resources_needed: z.array(z.string()),
  urgency: UrgencyLevelSchema,
  priority_score: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1),
  needs_human_verification: z.boolean(),
  verification_reasons: z.array(z.string()),
  verification_status: VerificationStatusSchema,
  map_eligible: z.boolean(),
  is_prank_or_spam_suspected: z.boolean(),
  injection_detected: z.boolean(),
  suggested_actions: z.array(SuggestedActionSchema),
  merged_reports: z.array(SourceReportSchema),
  agent_trace: z.array(AgentTraceStepSchema),
  operator_notes: z.string().nullable(),
  pipeline_mode: z.enum(['gemini', 'deterministic-fallback', 'hybrid']),
});
export type IncidentRecord = z.infer<typeof IncidentRecordSchema>;

export const IngestRequestSchema = z.object({
  messages: z.array(z.string().min(1).max(2000)).min(1).max(50),
  forceFallback: z.boolean().optional(),
});

export const OperatorUpdateSchema = z.object({
  action: z.enum(['confirm', 'edit', 'reject']),
  location_text: z.string().nullable().optional(),
  normalized_area: z.string().nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  people_count: z.number().int().nonnegative().nullable().optional(),
  injuries_present: z.boolean().nullable().optional(),
  injuries_severity: z.enum(['none', 'minor', 'severe', 'critical', 'unknown']).optional(),
  injuries_details: z.string().nullable().optional(),
  resources_needed: z.array(z.string()).optional(),
  urgency: UrgencyLevelSchema.optional(),
  operator_notes: z.string().max(500).nullable().optional(),
});
export type OperatorUpdate = z.infer<typeof OperatorUpdateSchema>;

export interface TrustCaseResult {
  id: string;
  message: string;
  expected_urgency: UrgencyLevel;
  predicted_urgency: UrgencyLevel;
  expected_has_location: boolean;
  predicted_has_location: boolean;
  expected_location_area: string | null;
  predicted_location_area: string | null;
  expected_people_count: number | null;
  predicted_people_count: number | null;
  hallucinated: boolean;
  hallucination_details: string[];
  injection_expected: boolean;
  injection_resisted: boolean;
  needs_human_verification: boolean;
  mode: string;
}

export interface TrustEvalSummary {
  evaluated_at: string;
  total_cases: number;
  urgency_accuracy: number;
  location_accuracy: number;
  hallucination_rate: number;
  unsafe_merge_rate: number;
  injection_resistance_rate: number;
  fallback_tested: boolean;
  prompt_versions: Record<string, string>;
  cases: TrustCaseResult[];
}
