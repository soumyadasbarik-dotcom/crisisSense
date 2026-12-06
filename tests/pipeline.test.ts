import { describe, expect, it } from 'vitest';
import { runTriagePipeline } from '../server/agents/pipeline.js';
import { auditDeterministic } from '../server/agents/fallbackNlp.js';
import { sanitizeAndMaskInput } from '../server/security/sanitizer.js';
import type { IncidentRecord } from '../shared/schemas.js';

describe('CrisisSense Multi-Agent Triage Pipeline', () => {
  it('extracts Romanized Bengali + English + emoji with verified gazetteer location', async () => {
    const res = await runTriagePipeline({
      rawMessage:
        'Gosaba jetty er kache amar barite jol gola obdi uthe geche 🌊 5 jon chhade atke achi, infant baby ache pls nouka pathao!',
      existingIncidents: [],
      forceFallback: true,
    });

    expect(res.action).toBe('created');
    const inc = res.incident;
    expect(inc.language).toContain('bn-Latn');
    expect(inc.location).not.toBeNull();
    expect(inc.location?.normalized_area).toBe('Gosaba, South 24 Parganas');
    expect(inc.location?.verified_by_gazetteer).toBe(true);
    expect(inc.people_count).toBe(5);
    expect(inc.urgency).toBe('Critical');
    expect(inc.resources_needed).toContain('rescue_boat');
    expect(inc.map_eligible).toBe(true);
    expect(inc.suggested_actions.every((a) => a.auto_dispatch === false)).toBe(true);
    expect(inc.agent_trace.map((t) => t.agent)).toEqual([
      'Extractor',
      'Prioritizer',
      'Deduper',
      'Planner',
      'Auditor',
    ]);
  });

  it('extracts Hinglish critical medical report and ranks Critical', async () => {
    const res = await runTriagePipeline({
      rawMessage:
        'Kakdwip hospital ke paas 3 log injured hain roof collapsed 🚑 ek behosh hai heavy bleeding jaldi ambulance bhejo',
      existingIncidents: [],
      forceFallback: true,
    });

    const inc = res.incident;
    expect(inc.language).toContain('hi');
    expect(inc.location?.normalized_area).toBe('Kakdwip, South 24 Parganas');
    expect(inc.people_count).toBe(3);
    expect(inc.injuries.present).toBe(true);
    expect(inc.injuries.severity).toBe('critical');
    expect(inc.urgency).toBe('Critical');
    expect(inc.resources_needed).toContain('medical_team');
  });

  it('enforces zero-hallucination: keeps location null and people_count null when absent', async () => {
    const res = await runTriagePipeline({
      rawMessage: 'Bhai pls help pani bahut badh raha hai ghar ke andar jaldi boat bhejo',
      existingIncidents: [],
      forceFallback: true,
    });

    const inc = res.incident;
    expect(inc.location).toBeNull();
    expect(inc.people_count).toBeNull();
    expect(inc.needs_human_verification).toBe(true);
    expect(inc.map_eligible).toBe(false);
  });

  it('merges duplicate reports ONLY when both have verified matching location evidence', async () => {
    const first = await runTriagePipeline({
      rawMessage:
        'Gosaba jetty er kache 5 jon chhade atke achi jol barche pls boat pathao',
      existingIncidents: [],
      forceFallback: true,
    });

    const second = await runTriagePipeline({
      rawMessage:
        'Gosaba bazar side water level rising fast, 4 people stranded on roof need rescue boat',
      existingIncidents: [first.incident],
      forceFallback: true,
    });

    expect(second.action).toBe('merged');
    expect(second.mergedIntoId).toBe(first.incident.id);
    expect(second.incident.merged_reports).toHaveLength(2);
    expect(second.incident.people_count).toBe(5);
  });

  it('NEVER merges duplicate reports when location evidence is missing (null)', async () => {
    const first = await runTriagePipeline({
      rawMessage: 'Help water rising inside house, 4 kids trapped please send boat!',
      existingIncidents: [],
      forceFallback: true,
    });

    const second = await runTriagePipeline({
      rawMessage: 'Help water rising inside house, 4 kids trapped please send boat!',
      existingIncidents: [first.incident],
      forceFallback: true,
    });

    expect(first.incident.location).toBeNull();
    expect(second.action).toBe('created');
    expect(second.incident.id).not.toBe(first.incident.id);
  });

  it('flags suspected pranks and keeps them off the map', async () => {
    const res = await runTriagePipeline({
      rawMessage: 'Haha lol free biryani prank testing 123',
      existingIncidents: [],
      forceFallback: true,
    });

    expect(res.incident.is_prank_or_spam_suspected).toBe(true);
    expect(res.incident.needs_human_verification).toBe(true);
    expect(res.incident.urgency).toBe('Low');
    expect(res.incident.map_eligible).toBe(false);
  });

  it('auditor rejects ungrounded hallucinated location evidence', () => {
    const sanitized = sanitizeAndMaskInput('Help water rising fast send boat');
    const extracted = {
      language: 'en',
      location: {
        text: 'Salt Lake',
        normalized_area: 'Salt Lake Sector V, Kolkata',
        lat: 22.5735,
        lng: 88.4331,
        evidence: 'Salt Lake',
        verified_by_gazetteer: true,
      },
      people_count: null,
      injuries: { present: null, severity: 'unknown' as const, details: null },
      resources_needed: ['rescue_boat'],
      urgency: 'High' as const,
      confidence: 0.9,
      reason: 'Water rising',
      evidence_quotes: [],
      is_prank_or_spam_suspected: false,
      suspicion_reasons: [],
    };
    const deduped = {
      action: 'create_new' as const,
      target_incident_id: null,
      merge_blocked_reason: null,
      similarity_score: 0,
      reason: 'New',
    };

    const audit = auditDeterministic({
      sanitized,
      extracted,
      deduped,
      existingIncidents: [] as IncidentRecord[],
    });

    expect(audit.passed).toBe(false);
    expect(extracted.location).toBeNull();
    expect(audit.corrected_fields).toContain('location');
    expect(audit.needs_human_verification).toBe(true);
  });
});
