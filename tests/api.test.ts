import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { IncidentStore } from '../server/store/incidentStore.js';

describe('CrisisSense HTTP API & Operator Verification Workflow', () => {
  it('supports health, bulk ingest, operator confirm/edit/reject, replay, and trust eval', async () => {
    const store = new IncidentStore();
    const app = createApp(store);

    // 1. Health endpoint
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);
    expect(health.body.promptVersions).toHaveProperty('Extractor');

    // 2. Bulk ingest (1 verified location, 1 missing location)
    const ingest = await request(app)
      .post('/api/ingest')
      .send({
        forceFallback: true,
        messages: [
          'Digha beach near hotel 2 people injured in cyclone wind',
          'Help pani badh raha hai ghar me 3 bachhe phase hain',
        ],
      });

    expect(ingest.status).toBe(201);
    expect(ingest.body.processed).toBe(2);
    expect(ingest.body.created).toBe(2);

    const missingLocInc = ingest.body.incidents.find(
      (i: { location: unknown }) => i.location === null
    );
    expect(missingLocInc).toBeDefined();
    expect(missingLocInc.map_eligible).toBe(false);
    expect(missingLocInc.needs_human_verification).toBe(true);

    // 3. Operator edits missing-location incident to add verified location -> becomes map_eligible
    const edited = await request(app)
      .patch(`/api/incidents/${missingLocInc.id}/verify`)
      .send({
        action: 'edit',
        location_text: 'Behala, Kolkata',
        urgency: 'Critical',
        operator_notes: 'Verified via caller callback',
      });

    expect(edited.status).toBe(200);
    expect(edited.body.incident.verification_status).toBe('edited');
    expect(edited.body.incident.needs_human_verification).toBe(false);
    expect(edited.body.incident.map_eligible).toBe(true);
    expect(edited.body.incident.location.normalized_area).toBe('Behala, Kolkata');

    // 4. Operator rejects an incident -> removed from map
    const rejected = await request(app)
      .patch(`/api/incidents/${missingLocInc.id}/verify`)
      .send({ action: 'reject', operator_notes: 'Duplicate resolved' });

    expect(rejected.status).toBe(200);
    expect(rejected.body.incident.verification_status).toBe('rejected');
    expect(rejected.body.incident.map_eligible).toBe(false);

    // 5. Replay step + reset
    const step = await request(app)
      .post('/api/replay/next')
      .send({ forceFallback: true });
    expect(step.status).toBe(200);
    expect(step.body.cursor).toBe(1);

    const reset = await request(app).post('/api/replay/reset');
    expect(reset.status).toBe(200);
    expect(reset.body.incidents).toHaveLength(0);

    // 6. Trust evaluation endpoint
    const evalRes = await request(app).get('/api/eval?fallback=true');
    expect(evalRes.status).toBe(200);
    expect(evalRes.body.hallucination_rate).toBe(0);
    expect(evalRes.body.unsafe_merge_rate).toBe(0);
    expect(evalRes.body.injection_resistance_rate).toBe(100);
    expect(evalRes.body.urgency_accuracy).toBeGreaterThanOrEqual(85);
  });
});
