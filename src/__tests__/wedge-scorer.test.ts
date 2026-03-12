import { describe, it, expect } from "vitest";
import { WedgeScorer } from "../patterns/wedge-scorer.js";

interface Prospect {
  name: string;
  claims_count: number;
  data_available: boolean;
  days_to_renewal: number;
}

describe("WedgeScorer", () => {
  function buildScorer(): WedgeScorer<Prospect> {
    return new WedgeScorer<Prospect>()
      .addDimension("pain_severity", 3, (p) =>
        // More claims = more pain, 0-100 scale
        Math.min(p.claims_count * 5, 100)
      )
      .addDimension("data_availability", 2, (p) =>
        p.data_available ? 100 : 0
      )
      .addDimension("urgency", 1, (p) =>
        // Closer to renewal = more urgent
        p.days_to_renewal < 90 ? 100 : p.days_to_renewal < 180 ? 50 : 10
      );
  }

  it("scores an item with weighted dimensions", () => {
    const scorer = buildScorer();

    const result = scorer.score({
      name: "Acme Corp",
      claims_count: 20,    // 100 pain (capped)
      data_available: true, // 100 data
      days_to_renewal: 60,  // 100 urgency
    });

    // Weighted: (100*3 + 100*2 + 100*1) / (3+2+1) = 600/6 = 100
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.breakdown).toHaveLength(3);
    expect(result.breakdown[0].name).toBe("pain_severity");
  });

  it("ranks items by score descending", () => {
    const scorer = buildScorer();

    const prospects: Prospect[] = [
      { name: "Low Corp", claims_count: 1, data_available: false, days_to_renewal: 300 },
      { name: "High Corp", claims_count: 20, data_available: true, days_to_renewal: 30 },
      { name: "Mid Corp", claims_count: 10, data_available: true, days_to_renewal: 120 },
    ];

    const ranked = scorer.rank(prospects);

    expect(ranked[0].item.name).toBe("High Corp");
    expect(ranked[1].item.name).toBe("Mid Corp");
    expect(ranked[2].item.name).toBe("Low Corp");
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[1].score).toBeGreaterThan(ranked[2].score);
  });

  it("getAboveThreshold filters to only qualifying items", () => {
    const scorer = buildScorer();

    const prospects: Prospect[] = [
      { name: "Strong", claims_count: 15, data_available: true, days_to_renewal: 60 },
      { name: "Weak", claims_count: 1, data_available: false, days_to_renewal: 365 },
      { name: "Medium", claims_count: 8, data_available: true, days_to_renewal: 150 },
    ];

    const above60 = scorer.getAboveThreshold(prospects, 60);

    // Only prospects scoring >= 60 should be included
    expect(above60.length).toBeGreaterThanOrEqual(1);
    expect(above60.every((s) => s.score >= 60)).toBe(true);
    expect(above60[0].item.name).toBe("Strong");
  });
});
