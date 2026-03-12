import type { EmailGateResult, EmailValidationResult } from "../types.js";

interface EmailInput {
  subject: string;
  body: string;
  company_name?: string;
}

interface EmailGateOptions {
  maxWords?: number;
  minWords?: number;
  bannedPhrases?: string[];
}

const DEFAULT_BANNED_PHRASES = [
  "our platform",
  "our solution",
  "our tool",
  "we offer",
  "we provide",
  "our product",
  "our service",
];

const GENERIC_RISK_PHRASES = [
  "risk losing",
  "falling behind",
  "can't afford to",
  "cannot afford to",
  "don't miss out",
  "left behind",
  "losing ground",
];

/**
 * Seven gates that cold outreach must pass before sending.
 *
 * These gates encode the difference between "personalized value
 * delivery" and "spray-and-pray" email. Every gate has a reason:
 * specific data proves research, word count forces concision,
 * no product mentions keeps focus on the prospect, etc.
 */
export class EmailGates {
  private maxWords: number;
  private minWords: number;
  private bannedPhrases: string[];

  constructor(options?: EmailGateOptions) {
    this.maxWords = options?.maxWords ?? 100;
    this.minWords = options?.minWords ?? 30;
    this.bannedPhrases = options?.bannedPhrases ?? DEFAULT_BANNED_PHRASES;
  }

  validate(email: EmailInput): EmailValidationResult {
    const gates: EmailGateResult[] = [
      this.specificData(email),
      this.recipientSpecificity(email),
      this.wordCount(email),
      this.noProductMentions(email),
      this.ctaSpecificity(email),
      this.noGenericRisk(email),
      this.toneCheck(email),
    ];

    const passedCount = gates.filter((g) => g.passed).length;
    const score = Math.round((passedCount / gates.length) * 100);

    return {
      passed: gates.every((g) => g.passed),
      score,
      gates,
    };
  }

  // Gate 1: Body must contain company name or a specific data point
  private specificData(email: EmailInput): EmailGateResult {
    const { body, company_name } = email;

    const hasCompanyName = company_name
      ? body.toLowerCase().includes(company_name.toLowerCase())
      : false;

    // Look for numbers, percentages, dollar amounts — markers of specific data
    const hasDataPoint = /\d+%|\$[\d,.]+|\d{2,}/.test(body);

    const passed = hasCompanyName || hasDataPoint;
    return {
      gate: "specificData",
      passed,
      reason: passed
        ? undefined
        : "Body must contain company name or a specific data point (number, percentage, dollar amount)",
    };
  }

  // Gate 2: Email should be about ONE company, not "companies" generically
  private recipientSpecificity(email: EmailInput): EmailGateResult {
    const lower = email.body.toLowerCase();

    const genericPlurals = [
      "companies like yours",
      "businesses like yours",
      "organizations like yours",
      "teams like yours",
      "firms like yours",
    ];

    const hasGenericPlural = genericPlurals.some((phrase) =>
      lower.includes(phrase)
    );

    return {
      gate: "recipientSpecificity",
      passed: !hasGenericPlural,
      reason: hasGenericPlural
        ? "Email uses generic plural phrasing ('companies like yours'). Write about THIS company specifically."
        : undefined,
    };
  }

  // Gate 3: Body word count between min and max
  private wordCount(email: EmailInput): EmailGateResult {
    const words = email.body
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0);
    const count = words.length;

    const passed = count >= this.minWords && count <= this.maxWords;
    return {
      gate: "wordCount",
      passed,
      reason: passed
        ? undefined
        : `Body has ${count} words. Must be between ${this.minWords}-${this.maxWords}.`,
    };
  }

  // Gate 4: No product/platform mentions (keep focus on the prospect)
  private noProductMentions(email: EmailInput): EmailGateResult {
    const lower = email.body.toLowerCase();

    const found = this.bannedPhrases.filter((phrase) =>
      lower.includes(phrase.toLowerCase())
    );

    return {
      gate: "noProductMentions",
      passed: found.length === 0,
      reason:
        found.length > 0
          ? `Found product mentions: "${found.join('", "')}". Keep focus on the prospect, not your product.`
          : undefined,
    };
  }

  // Gate 5: CTA must be a specific question, not vague "let's chat"
  private ctaSpecificity(email: EmailInput): EmailGateResult {
    const lower = email.body.toLowerCase().trim();

    const vagueCTAs = [
      "let's chat",
      "let's connect",
      "let's hop on a call",
      "let me know if you're interested",
      "would love to connect",
      "happy to chat",
      "open to a conversation",
      "grab some time",
      "worth a conversation",
    ];

    const hasVagueCTA = vagueCTAs.some((cta) => lower.includes(cta));
    const endsWithQuestion = lower.endsWith("?");

    const passed = !hasVagueCTA && endsWithQuestion;
    return {
      gate: "ctaSpecificity",
      passed,
      reason: passed
        ? undefined
        : hasVagueCTA
          ? "CTA is too vague. End with a specific question about their situation."
          : "Email should end with a specific question (?).",
    };
  }

  // Gate 6: No fear-mongering language
  private noGenericRisk(email: EmailInput): EmailGateResult {
    const lower = email.body.toLowerCase();

    const found = GENERIC_RISK_PHRASES.filter((phrase) =>
      lower.includes(phrase)
    );

    return {
      gate: "noGenericRisk",
      passed: found.length === 0,
      reason:
        found.length > 0
          ? `Found fear-mongering phrases: "${found.join('", "')}". Use data, not fear.`
          : undefined,
    };
  }

  // Gate 7: No exclamation marks, ALL CAPS words, or emoji
  private toneCheck(email: EmailInput): EmailGateResult {
    const { body } = email;

    const hasExclamation = body.includes("!");
    // Match words of 2+ chars that are all uppercase (ignore single-letter words like "I")
    const hasAllCaps = /\b[A-Z]{2,}\b/.test(body);
    const hasEmoji =
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u.test(
        body
      );

    const issues: string[] = [];
    if (hasExclamation) issues.push("exclamation marks");
    if (hasAllCaps) issues.push("ALL CAPS words");
    if (hasEmoji) issues.push("emoji");

    return {
      gate: "toneCheck",
      passed: issues.length === 0,
      reason:
        issues.length > 0
          ? `Tone issues found: ${issues.join(", ")}. Keep it professional and understated.`
          : undefined,
    };
  }
}
