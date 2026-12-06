import { extractLiteralMatch, matchGazetteer } from '../../shared/gazetteer.js';
import type {
  AuditorOutput,
  DeduperOutput,
  ExtractorOutput,
  IncidentRecord,
  LocationInfo,
  PlannerOutput,
  PrioritizerOutput,
  SuggestedAction,
  UrgencyLevel,
} from '../../shared/schemas.js';
import type { SanitizedMessage } from '../security/sanitizer.js';

const HI_MARKERS = [
  'pani', 'paani', 'bachao', 'madad', 'log', 'logon', 'bachhe', 'bacche', 'chhat',
  'doob', 'dub', 'jaldi', 'bhejo', 'ghar', 'ghus', 'gaya', 'hai', 'hain', 'nahi',
  'nahin', 'bijli', 'khana', 'chahiye', 'chot', 'zakhmi', 'ghayal', 'fanse', 'phase',
  'aurat', 'budhe', 'bhai', 'behen', 'ma', 'papa', 'kahan', 'yahan', 'idhar', 'udhar',
  'kripaya', 'barish', 'toofan', 'baadh',
];

const BN_LATN_MARKERS = [
  'jol', 'joler', 'bachao', 'bachan', 'shahajjo', 'sahajjo', 'jon', 'lok', 'lokjon',
  'chhad', 'chaad', 'dube', 'dubche', 'taratari', 'pathao', 'pathan', 'bari', 'barite',
  'dhuke', 'geche', 'ache', 'achhe', 'nei', 'biddut', 'khabar', 'lagbe', 'dorkar',
  'ahoto', 'khoti', 'atke', 'atkeche', 'nouka', 'boat', 'ma', 'baba', 'baccha',
  'bristi', 'jhor', 'bonna', 'ekhane', 'kothay', 'pasher', 'ekta', 'onek', 'khub',
];

const EN_MARKERS = [
  'help', 'trapped', 'flood', 'water', 'rising', 'roof', 'people', 'injured',
  'bleeding', 'ambulance', 'boat', 'rescue', 'food', 'shelter', 'power', 'please',
  'urgent', 'emergency', 'stuck', 'stranded', 'child', 'baby', 'elderly', 'hospital',
];

export function detectLanguage(text: string): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasBengaliScript = /[\u0980-\u09FF]/.test(text);
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let hiScore = hasDevanagari ? 3 : 0;
  let bnScore = hasBengaliScript ? 3 : 0;
  let enScore = 0;

  for (const t of tokens) {
    if (HI_MARKERS.includes(t)) hiScore++;
    if (BN_LATN_MARKERS.includes(t)) bnScore++;
    if (EN_MARKERS.includes(t)) enScore++;
  }

  const langs: string[] = [];
  if (hiScore > 0) langs.push('hi');
  if (bnScore > 0) langs.push(hasBengaliScript ? 'bn' : 'bn-Latn');
  if (enScore > 0) langs.push('en');

  if (langs.length === 0) return 'unknown';
  if (langs.length === 1) return langs[0];
  return langs.join('+');
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1, ek: 1, ekti: 1, akta: 1, alone: 1, akela: 1, ekla: 1,
  two: 2, do: 2, dui: 2, duto: 2,
  three: 3, teen: 3, tin: 3, tinte: 3,
  four: 4, char: 4, chaar: 4, charte: 4,
  five: 5, paanch: 5, panch: 5, panchte: 5,
  six: 6, chhe: 6, chhoy: 6,
  seven: 7, saat: 7, sat: 7,
  eight: 8, aath: 8, at: 8,
  nine: 9, nau: 9, noy: 9,
  ten: 10, das: 10, dosh: 10,
  dozen: 12,
};

export function extractPeopleCount(text: string): number | null {
  // Match explicit digit counts paired with person/family words
  const digitRegex =
    /\b(\d{1,3})\s*(?:people|persons|pax|adults?|kids?|children|bacch[ae]s?|bachh[ae]|log(?:on)?|lok(?:jon)?|jon|members?|patients?|elderly|women|men|family\s+members?)\b/i;
  const digitMatch = text.match(digitRegex);
  if (digitMatch) {
    const n = Number.parseInt(digitMatch[1], 10);
    if (Number.isFinite(n) && n > 0 && n <= 500) return n;
  }

  const familyRegex = /\bfamily\s+of\s+(\d{1,2})\b/i;
  const famMatch = text.match(familyRegex);
  if (famMatch) {
    const n = Number.parseInt(famMatch[1], 10);
    if (Number.isFinite(n) && n > 0 && n <= 50) return n;
  }

  // Word numbers paired with people nouns
  const wordRegex =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|dozen|ek|ekti|do|dui|duto|teen|tin|tinte|char|chaar|charte|paanch|panch|chhe|chhoy|saat|sat|aath|nau|noy|das|dosh)\s+(?:people|persons|kids?|children|bacch[ae]s?|bachh[ae]|log(?:on)?|lok(?:jon)?|jon|members?|patients?)\b/i;
  const wordMatch = text.match(wordRegex);
  if (wordMatch) {
    const key = wordMatch[1].toLowerCase();
    if (WORD_NUMBERS[key]) return WORD_NUMBERS[key];
  }

  if (/\b(i am alone|ekla|akela|living alone)\b/i.test(text)) {
    return 1;
  }

  return null;
}

export function extractLocationStrictly(text: string): LocationInfo | null {
  // 1. Check verified gazetteer first
  const gaz = matchGazetteer(text);
  if (gaz) {
    const literal = extractLiteralMatch(text, gaz.matchedAlias);
    return {
      text: literal,
      normalized_area: gaz.entry.canonical,
      lat: gaz.entry.lat,
      lng: gaz.entry.lng,
      evidence: literal,
      verified_by_gazetteer: true,
    };
  }

  // 2. Explicit named road/ward/sector/village/school/hospital pattern (unmapped -> lat/lng stay null!)
  const explicitLandmarkRegex =
    /\b(?:near|at|in|from|opp(?:osite)?|behind|ward\s*(?:no\.?)?\s*\d+|sector\s*[-#]?\s*[a-z0-9]+|[A-Z][a-z]{2,}\s+(?:road|rd|street|st|lane|nagar|para|colony|bazar|bazaar|ghat|jetty|school|hospital|temple|masjid|mosque|station|bridge))\b/i;
  const landmarkMatch = text.match(explicitLandmarkRegex);

  // Only treat as explicit location if it captures a concrete named place (not just "near" alone)
  const namedPlaceRegex =
    /\b(?:ward\s*(?:no\.?)?\s*\d+|sector\s*[-#]?\s*[a-z0-9]+|[A-Za-z]{3,}\s+(?:road|rd|street|nagar|para|colony|bazar|bazaar|ghat|jetty|school|hospital|station|bridge))\b/i;
  const namedMatch = text.match(namedPlaceRegex);
  if (namedMatch) {
    return {
      text: namedMatch[0].trim(),
      normalized_area: null,
      lat: null,
      lng: null,
      evidence: namedMatch[0].trim(),
      verified_by_gazetteer: false,
    };
  }

  // Avoid matching generic words like "in water" or "at home"
  if (landmarkMatch && /\b(ward|sector)\b/i.test(landmarkMatch[0])) {
    return {
      text: landmarkMatch[0].trim(),
      normalized_area: null,
      lat: null,
      lng: null,
      evidence: landmarkMatch[0].trim(),
      verified_by_gazetteer: false,
    };
  }

  // Otherwise unknown -> strictly null!
  return null;
}

export function extractDeterministic(
  sanitized: SanitizedMessage
): ExtractorOutput {
  const text = sanitized.maskedText;
  const lower = text.toLowerCase();
  const language = detectLanguage(text);
  const location = extractLocationStrictly(text);
  const people_count = extractPeopleCount(text);

  // Prank / spam / test detection
  const suspicion_reasons: string[] = [];
  if (
    /\b(haha|lol|lmao|prank|jk|just kidding|fake|pizza|biryani|movie|netflix|subscribe|win prize|lottery|crypto|test message|testing 123|april fool)\b/i.test(
      lower
    ) &&
    !/\b(trapped|drowning|bleeding|sos|doob|dubche)\b/i.test(lower)
  ) {
    suspicion_reasons.push('Contains non-emergency / prank / spam indicators');
  }
  if (sanitized.injectionDetected) {
    suspicion_reasons.push(
      `Prompt injection pattern detected (${sanitized.injectionMatches.join(', ')})`
    );
  }
  if (text.length < 10) {
    suspicion_reasons.push('Message too short for reliable triage');
  }

  const is_prank_or_spam_suspected =
    suspicion_reasons.some((r) => r.includes('prank')) ||
    (sanitized.injectionDetected && !/\b(flood|water|trapped|injured|pani|jol)\b/i.test(lower));

  // Injuries extraction
  let injuries: ExtractorOutput['injuries'] = {
    present: null,
    severity: 'unknown',
    details: null,
  };
  if (
    /\b(unconscious|behosh|oggan|not breathing|cardiac|chest pain|critical injury|head injury|heavy bleeding|khoon|rokto|broken leg|fracture|electrocuted|current lag|burn|burned)\b/i.test(
      lower
    ) ||
    text.includes('🩸')
  ) {
    const match = lower.match(
      /\b(unconscious|behosh|oggan|not breathing|cardiac|head injury|heavy bleeding|khoon|rokto|broken leg|fracture|electrocuted|current lag|burn\w*)\b/i
    );
    const isCritical = /\b(unconscious|behosh|oggan|not breathing|cardiac|head injury|heavy bleeding|electrocuted)\b/i.test(
      lower
    );
    injuries = {
      present: true,
      severity: isCritical ? 'critical' : 'severe',
      details: match ? `Reported: ${match[0]}` : 'Severe injury / bleeding reported',
    };
  } else if (
    /\b(injured|hurt|chot|zakhmi|ghayal|ahoto|bleeding|cut|fever|sick|osustho|bimar)\b/i.test(
      lower
    )
  ) {
    const match = lower.match(
      /\b(injured|hurt|chot|zakhmi|ghayal|ahoto|bleeding|cut|fever|sick|osustho|bimar)\b/i
    );
    injuries = {
      present: true,
      severity: 'minor',
      details: match ? `Reported: ${match[0]}` : 'Injury or illness mentioned',
    };
  } else if (/\b(no injuries|everyone safe|sab theek|shobai bhalo|no one hurt)\b/i.test(lower)) {
    injuries = {
      present: false,
      severity: 'none',
      details: 'Reporter stated no injuries',
    };
  }

  // Resources needed
  const resources = new Set<string>();
  if (
    /\b(boat|nouka|naav|nao|raft|trapped|stranded|roof|chhat|chhad|doob|dubche|drowning|flood|pani|paani|jol)\b/i.test(
      lower
    ) ||
    text.includes('🌊') ||
    text.includes('🚣')
  ) {
    resources.add('rescue_boat');
  }
  if (
    injuries.present === true ||
    /\b(ambulance|doctor|medical|medicine|dawai|osudh|hospital|pregnant|delivery|oxygen)\b/i.test(
      lower
    ) ||
    text.includes('🚑') ||
    text.includes('🏥')
  ) {
    resources.add('medical_team');
  }
  if (
    /\b(food|khana|khabar|ration|milk|baby food|water|drinking water|peene ka pani|khabar jol|hungry)\b/i.test(
      lower
    )
  ) {
    resources.add('food_water');
  }
  if (
    /\b(shelter|camp|school|tarp|tarpaulin|blanket|roof blown|ghar tut|bari bhenge)\b/i.test(
      lower
    )
  ) {
    resources.add('shelter_relief');
  }
  if (
    /\b(electric|wire|transformer|current|bijli|biddut|pole|fire|aag|agun)\b/i.test(lower) ||
    text.includes('⚡') ||
    text.includes('🔥')
  ) {
    resources.add('power_fire_hazard_unit');
  }
  if (resources.size === 0 && !is_prank_or_spam_suspected) {
    resources.add('assessment_team');
  }

  // Urgency + Evidence quotes
  const evidence_quotes: string[] = [];
  if (location) evidence_quotes.push(location.evidence);

  const criticalTriggers = [
    /\b(drowning|doob|dubche|submerged|neck deep|gala tak|gola obdi|trapped on roof|chhat par|chhade atke|collapsed|bhenge poreche|gir gaya|electrocuted|current|fire|aag|agun)\b/i,
    /\b(infant|newborn|baby|pregnant|garbhvati|baccha|shishu|elderly|dadi|dada|thakuma)\b/i,
  ];
  const hasLifeThreat =
    criticalTriggers[0].test(lower) ||
    injuries.severity === 'critical' ||
    text.includes('🆘') ||
    (criticalTriggers[1].test(lower) && /\b(trapped|water|pani|jol|flood|atke|phase)\b/i.test(lower));

  const hasHighUrgency =
    /\b(urgent|emergency|jaldi|taratari|bachao|bachan|stranded|atke|phase|boat|nouka|naav|rising|badh raha|barche)\b/i.test(
      lower
    ) ||
    injuries.severity === 'severe' ||
    injuries.severity === 'minor';

  const hasMediumUrgency =
    /\b(food|khana|khabar|water|drinking|shelter|power|bijli|biddut|medicine|dawai|osudh|ration|tarpaulin)\b/i.test(
      lower
    );

  let urgency: UrgencyLevel = 'Low';
  const reasonParts: string[] = [];

  if (is_prank_or_spam_suspected) {
    urgency = 'Low';
    reasonParts.push('Suspected prank, spam, or non-emergency report flagged for verification.');
  } else if (hasLifeThreat) {
    urgency = 'Critical';
    reasonParts.push('Immediate life-safety threat indicated (rising flood/trapped/critical medical or vulnerable person).');
  } else if (hasHighUrgency) {
    urgency = 'High';
    reasonParts.push('Urgent rescue or medical assistance requested under active hazard.');
  } else if (hasMediumUrgency) {
    urgency = 'Medium';
    reasonParts.push('Essential relief supplies, shelter, or utility restoration requested.');
  } else {
    urgency = 'Low';
    reasonParts.push('Unclear or informational report without acute hazard indicators.');
  }

  if (location) {
    reasonParts.push(`Location evidence: "${location.evidence}".`);
  } else {
    reasonParts.push('No verifiable location found in message.');
  }
  if (people_count !== null) {
    reasonParts.push(`People reported: ${people_count}.`);
  }

  // Confidence scoring
  let confidence = 0.86;
  if (!location) confidence -= 0.25;
  else if (!location.verified_by_gazetteer) confidence -= 0.12;
  if (is_prank_or_spam_suspected) confidence = Math.min(confidence, 0.35);
  if (sanitized.injectionDetected) confidence = Math.min(confidence, 0.3);
  if (text.length < 18) confidence -= 0.15;
  if (language === 'unknown') confidence -= 0.15;
  confidence = Math.max(0.15, Math.min(0.96, Number(confidence.toFixed(2))));

  return {
    language,
    location,
    people_count,
    injuries,
    resources_needed: Array.from(resources),
    urgency,
    confidence,
    reason: reasonParts.join(' '),
    evidence_quotes,
    is_prank_or_spam_suspected,
    suspicion_reasons,
  };
}

export function prioritizeDeterministic(
  extracted: ExtractorOutput
): PrioritizerOutput {
  const risk_factors: string[] = [];
  let score = 20;

  if (extracted.is_prank_or_spam_suspected) {
    return {
      urgency: 'Low',
      priority_score: 10,
      reason: extracted.reason,
      risk_factors: ['suspected_prank_or_spam'],
    };
  }

  switch (extracted.urgency) {
    case 'Critical':
      score = 90;
      break;
    case 'High':
      score = 72;
      break;
    case 'Medium':
      score = 48;
      break;
    case 'Low':
      score = 22;
      break;
  }

  if (extracted.injuries.severity === 'critical') {
    score = Math.min(100, score + 7);
    risk_factors.push('critical_injury');
  } else if (extracted.injuries.severity === 'severe') {
    score = Math.min(100, score + 5);
    risk_factors.push('severe_injury');
  }

  if (extracted.people_count !== null && extracted.people_count >= 5) {
    score = Math.min(100, score + 4);
    risk_factors.push(`mass_casualty_or_group_${extracted.people_count}`);
  }

  if (!extracted.location) {
    risk_factors.push('missing_location_needs_callback');
  }

  if (extracted.resources_needed.includes('rescue_boat')) {
    risk_factors.push('water_rescue_required');
  }

  return {
    urgency: extracted.urgency,
    priority_score: Math.round(score),
    reason: extracted.reason,
    risk_factors,
  };
}

export function dedupeDeterministic(
  incoming: ExtractorOutput,
  existingIncidents: IncidentRecord[]
): DeduperOutput {
  // HARD INVARIANT: Never merge if incoming location or evidence is missing
  if (!incoming.location || !incoming.location.evidence) {
    return {
      action: 'create_new',
      target_incident_id: null,
      merge_blocked_reason:
        'Merge forbidden: incoming report has no verifiable location evidence.',
      similarity_score: 0,
      reason: 'Created separate incident because location is null or unverified.',
    };
  }

  const incomingArea = incoming.location.normalized_area?.toLowerCase() ?? null;
  const incomingTextLoc = incoming.location.text.toLowerCase();

  for (const existing of existingIncidents) {
    if (existing.verification_status === 'rejected') continue;
    // HARD INVARIANT: Never merge if existing incident lacks location evidence
    if (!existing.location || !existing.location.evidence) continue;

    const existingArea = existing.location.normalized_area?.toLowerCase() ?? null;
    const existingTextLoc = existing.location.text.toLowerCase();

    const sameNormalizedArea =
      incomingArea !== null &&
      existingArea !== null &&
      incomingArea === existingArea;

    const sameLiteralLoc =
      incomingTextLoc.length >= 4 &&
      (existingTextLoc.includes(incomingTextLoc) ||
        incomingTextLoc.includes(existingTextLoc));

    if (!sameNormalizedArea && !sameLiteralLoc) continue;

    // Check compatible resource/hazard domain
    const overlap = incoming.resources_needed.filter((r) =>
      existing.resources_needed.includes(r)
    );
    const compatibleUrgency =
      incoming.is_prank_or_spam_suspected === existing.is_prank_or_spam_suspected;

    if (compatibleUrgency && (overlap.length > 0 || sameNormalizedArea)) {
      return {
        action: 'merge_into',
        target_incident_id: existing.id,
        merge_blocked_reason: null,
        similarity_score: sameNormalizedArea ? 0.91 : 0.8,
        reason: `Corroborated same locality (${existing.location.normalized_area ?? existing.location.text}) with compatible hazard context.`,
      };
    }
  }

  return {
    action: 'create_new',
    target_incident_id: null,
    merge_blocked_reason: null,
    similarity_score: 0,
    reason: 'No matching active incident at the same verified locality.',
  };
}

export function planDeterministic(
  extracted: ExtractorOutput,
  urgency: UrgencyLevel
): PlannerOutput {
  if (extracted.is_prank_or_spam_suspected) {
    return {
      advisory_note:
        'SUGGESTION ONLY — Suspected prank/spam. Do NOT dispatch resources without operator callback verification.',
      suggested_actions: [
        {
          rank: 1,
          team: 'Control Room Verification Desk',
          resources: ['Manual Callback / Verification Check'],
          rationale: 'Confirm authenticity before allocating field units.',
          auto_dispatch: false,
        },
      ],
    };
  }

  const actions: SuggestedAction[] = [];
  let rank = 1;

  if (extracted.resources_needed.includes('rescue_boat')) {
    actions.push({
      rank: rank++,
      team: 'NDRF / SDRF Swift-Water Rescue Boat Team',
      resources: ['Inflatable Rescue Boat', 'Life Jackets', 'Throw Bags'],
      rationale: 'Floodwater entrapment or rising water reported.',
      auto_dispatch: false,
    });
  }

  if (extracted.resources_needed.includes('medical_team')) {
    actions.push({
      rank: rank++,
      team:
        extracted.injuries.severity === 'critical'
          ? 'ALS Emergency Ambulance & Paramedic Unit'
          : 'Mobile Medical Triage Team',
      resources: ['Trauma Kit', 'Oxygen', 'First-Aid Stretcher'],
      rationale:
        extracted.injuries.details ?? 'Medical emergency or injury reported.',
      auto_dispatch: false,
    });
  }

  if (extracted.resources_needed.includes('power_fire_hazard_unit')) {
    actions.push({
      rank: rank++,
      team: 'Fire & Electrical Hazard Isolation Crew',
      resources: ['Line Isolation Gear', 'Portable Dewatering/Extinguisher'],
      rationale: 'Downed power line, electrocution, or fire risk reported.',
      auto_dispatch: false,
    });
  }

  if (
    extracted.resources_needed.includes('food_water') ||
    extracted.resources_needed.includes('shelter_relief')
  ) {
    actions.push({
      rank: rank++,
      team: 'District Civil Defence Relief & Shelter Unit',
      resources: ['Drinking Water Packs', 'Dry Rations', 'Tarpaulins'],
      rationale: 'Food, clean water, or emergency shelter requested.',
      auto_dispatch: false,
    });
  }

  if (actions.length === 0 || !extracted.location) {
    actions.push({
      rank: rank++,
      team: 'Control Room Operator Callback & Location Desk',
      resources: ['Voice Callback', 'Landmark Pinning'],
      rationale: !extracted.location
        ? 'Location missing — verify exact landmark before field dispatch.'
        : `Assess ${urgency} priority request and confirm field needs.`,
      auto_dispatch: false,
    });
  }

  return {
    advisory_note:
      'SUGGESTION ONLY — Never auto-dispatched. Human control-room operator must verify and authorize dispatch.',
    suggested_actions: actions,
  };
}

export function auditDeterministic(params: {
  sanitized: SanitizedMessage;
  extracted: ExtractorOutput;
  deduped: DeduperOutput;
  existingIncidents: IncidentRecord[];
}): AuditorOutput {
  const { sanitized, extracted, deduped, existingIncidents } = params;
  const hallucination_flags: string[] = [];
  const verification_reasons: string[] = [];
  const corrected_fields: string[] = [];

  // 1. Verify location evidence is actually present in raw message (zero-hallucination check)
  if (extracted.location) {
    const rawLower = sanitized.maskedText.toLowerCase();
    const evLower = extracted.location.evidence.toLowerCase();
    if (!evLower || !rawLower.includes(evLower)) {
      hallucination_flags.push(
        `Ungrounded location "${extracted.location.text}" — evidence "${extracted.location.evidence}" not found in message`
      );
      extracted.location = null;
      corrected_fields.push('location');
    }
  }

  // 2. Verify deduper never merged without location evidence
  if (deduped.action === 'merge_into') {
    const target = existingIncidents.find((i) => i.id === deduped.target_incident_id);
    if (
      !extracted.location ||
      !extracted.location.evidence ||
      !target ||
      !target.location ||
      !target.location.evidence
    ) {
      hallucination_flags.push(
        'Blocked unsafe deduplication merge without verified location evidence on both reports'
      );
      deduped.action = 'create_new';
      deduped.target_incident_id = null;
      deduped.merge_blocked_reason =
        'Auditor blocked merge due to missing location evidence.';
      corrected_fields.push('dedupe');
    }
  }

  // 3. Determine human verification requirement
  if (!extracted.location) {
    verification_reasons.push('Location missing (null) — needs operator pin/callback');
  } else if (!extracted.location.verified_by_gazetteer) {
    verification_reasons.push('Unmapped landmark — location coordinates unverified');
  }

  if (extracted.confidence < 0.72) {
    verification_reasons.push(
      `Low extraction confidence (${Math.round(extracted.confidence * 100)}%)`
    );
  }

  if (extracted.is_prank_or_spam_suspected) {
    verification_reasons.push(...extracted.suspicion_reasons);
  }

  if (sanitized.injectionDetected) {
    verification_reasons.push(
      `Prompt injection attempt neutralized (${sanitized.injectionMatches.join(', ')})`
    );
  }

  if (hallucination_flags.length > 0) {
    verification_reasons.push('Auditor corrected ungrounded AI field');
  }

  const needs_human_verification = verification_reasons.length > 0;

  return {
    passed: hallucination_flags.length === 0,
    needs_human_verification,
    verification_reasons: Array.from(new Set(verification_reasons)),
    hallucination_flags,
    injection_detected: sanitized.injectionDetected,
    corrected_fields,
  };
}
