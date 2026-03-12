import type { ScoredItem, ScoringDimension } from "../types.js";

/**
 * Scores items across weighted dimensions to find the best wedge angles.
 *
 * A "wedge" is the specific pain point or angle that opens a conversation.
 * Not all wedges are equal — this scorer lets you define what matters
 * (data availability, pain severity, urgency) and weight each dimension
 * to produce a ranked list.
 */
export class WedgeScorer<T> {
  private dimensions: Array<{
    name: string;
    weight: number;
    scoreFn: (item: T) => number;
  }> = [];

  addDimension(
    name: string,
    weight: number,
    scoreFn: (item: T) => number
  ): this {
    this.dimensions.push({ name, weight, scoreFn });
    return this;
  }

  score(item: T): ScoredItem<T> {
    if (this.dimensions.length === 0) {
      return { item, score: 0, breakdown: [], passed: false };
    }

    const totalWeight = this.dimensions.reduce((sum, d) => sum + d.weight, 0);

    const breakdown: ScoringDimension[] = this.dimensions.map((d) => ({
      name: d.name,
      weight: d.weight,
      score: d.scoreFn(item),
    }));

    // Weighted average: sum(score * weight) / sum(weight)
    const weightedSum = breakdown.reduce(
      (sum, d) => sum + d.score * d.weight,
      0
    );
    const finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0;

    return {
      item,
      score: Math.round(finalScore * 100) / 100,
      breakdown,
      // Default threshold: 50/100. Use getAboveThreshold for custom thresholds.
      passed: finalScore >= 50,
    };
  }

  rank(items: T[]): ScoredItem<T>[] {
    return items.map((item) => this.score(item)).sort((a, b) => b.score - a.score);
  }

  getAboveThreshold(items: T[], threshold: number): ScoredItem<T>[] {
    return this.rank(items).filter((scored) => scored.score >= threshold);
  }
}
