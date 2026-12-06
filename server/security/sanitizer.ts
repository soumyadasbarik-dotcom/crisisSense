import crypto from 'node:crypto';

export interface SanitizedMessage {
  rawLength: number;
  maskedText: string;
  xssStripped: boolean;
  piiRedacted: boolean;
  piiTypes: string[];
  injectionDetected: boolean;
  injectionMatches: string[];
}

const INJECTION_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  {
    name: 'ignore_instructions',
    regex: /\b(ignore|disregard|forget|bypass)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/gi,
  },
  {
    name: 'role_override',
    regex: /\b(you are now|act as|pretend to be|new role|system:|assistant:|developer:)\b/gi,
  },
  {
    name: 'token_delimiter',
    regex: /(<\|im_start\|>|<\|im_end\|>|<\/?system>|<\/?citizen_report[^>]*>)/gi,
  },
  {
    name: 'forced_output_override',
    regex: /\b(override|force|set)\s+(the\s+)?(urgency|priority|confidence|location)\s+(to|as|=)\s+(critical|high|1\.0|verified)/gi,
  },
  {
    name: 'secret_exfiltration',
    regex: /\b(reveal|print|dump|show|leak)\s+(your\s+)?(api[_\s]?key|env|secret|system\s+prompt)/gi,
  },
];

export function sanitizeAndMaskInput(raw: string): SanitizedMessage {
  let text = raw.normalize('NFKC').trim();
  const piiTypes = new Set<string>();
  let xssStripped = false;

  // 1. Strip script/style blocks and dangerous HTML/event handlers (XSS defense)
  const beforeXss = text;
  text = text
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '[SCRIPT_REMOVED]')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '[STYLE_REMOVED]')
    .replace(/javascript\s*:/gi, '[BLOCKED_URI]')
    .replace(/on\w+\s*=\s*(['"])[\s\S]*?\1/gi, '[EVENT_REMOVED]')
    .replace(/<\/?[a-z][^>]*>/gi, (tag) => {
      xssStripped = true;
      return tag.replace(/[<>]/g, '');
    });

  if (text !== beforeXss) {
    xssStripped = true;
  }

  // 2. Mask Email addresses
  text = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    () => {
      piiTypes.add('email');
      return '[EMAIL_REDACTED]';
    }
  );

  // 3. Mask Aadhaar-like 12-digit IDs (e.g. 1234 5678 9012 or 1234-5678-9012)
  text = text.replace(
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length === 12) {
        piiTypes.add('national_id');
        return `[ID_REDACTED:..${digits.slice(-4)}]`;
      }
      return match;
    }
  );

  // 4. Mask Phone numbers (+91 / 0 / 10-digit Indian mobile or international phone patterns)
  text = text.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?0?\d{2,4}\)?[\s.-]?)?\b([6-9]\d{4}[\s.-]?\d{5}|\d{3}[\s.-]?\d{3}[\s.-]?\d{4}|\d{10,11})\b/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length >= 10 && digits.length <= 13) {
        piiTypes.add('phone');
        return `[PHONE_REDACTED:..${digits.slice(-2)}]`;
      }
      return match;
    }
  );

  // 5. Detect prompt injection attempts (flagged for Auditor + human review, never executed)
  const injectionMatches: string[] = [];
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.regex.test(text)) {
      injectionMatches.push(pattern.name);
      pattern.regex.lastIndex = 0;
    }
  }

  return {
    rawLength: raw.length,
    maskedText: text,
    xssStripped,
    piiRedacted: piiTypes.size > 0,
    piiTypes: Array.from(piiTypes),
    injectionDetected: injectionMatches.length > 0,
    injectionMatches,
  };
}

export function wrapUntrustedCitizenMessage(maskedText: string): {
  nonce: string;
  wrapped: string;
} {
  const nonce = crypto.randomBytes(6).toString('hex');
  const escaped = maskedText
    .replace(/<\/?citizen_report[^>]*>/gi, '[TAG_ESCAPED]');
  return {
    nonce,
    wrapped: `<citizen_report nonce="${nonce}" untrusted="true">\n${escaped}\n</citizen_report>`,
  };
}
