import type { Finding, Maybe, UncertaintyReport } from "../types.js";

/**
 * Tracks findings and uncertainties ("maybes") during research or analysis.
 *
 * The core insight: most AI output looks equally confident everywhere,
 * but real expertise has edges where judgment gets fuzzy. This tracker
 * forces you to surface those edges explicitly so a human can inject
 * taste at exactly the right moment.
 */
export class UncertaintyTracker {
  private findings: Finding[] = [];
  private maybes: Maybe[] = [];

  addFinding(
    content: string,
    confidence: "high" | "medium" | "low",
    source?: string
  ): void {
    this.findings.push({ content, confidence, source });
  }

  addMaybe(
    description: string,
    reasoning: string,
    impact: string,
    resolvable_by: "self" | "model" | "human"
  ): void {
    this.maybes.push({ description, reasoning, impact, resolvable_by });
  }

  getReport(): UncertaintyReport {
    return {
      findings: [...this.findings],
      maybes: [...this.maybes],
      confidence_distribution: this.getConfidenceDistribution(),
    };
  }

  getConfidenceDistribution(): { high: number; medium: number; low: number } {
    return {
      high: this.findings.filter((f) => f.confidence === "high").length,
      medium: this.findings.filter((f) => f.confidence === "medium").length,
      low: this.findings.filter((f) => f.confidence === "low").length,
    };
  }
}
