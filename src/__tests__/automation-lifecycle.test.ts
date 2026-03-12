import { describe, it, expect } from "vitest";
import { AutomationLifecycle } from "../automation-lifecycle.js";

describe("AutomationLifecycle", () => {
  it("advances through stages in order", () => {
    const lifecycle = new AutomationLifecycle();
    lifecycle.register("email-pipeline");

    const expectedStages = [
      "local-test",
      "staging",
      "production-heavy",
      "production-light",
      "trusted",
    ] as const;

    for (const expected of expectedStages) {
      const result = lifecycle.advance("email-pipeline");
      expect(result.success).toBe(true);
      expect(result.to).toBe(expected);
    }

    const status = lifecycle.getStatus("email-pipeline");
    expect(status.stage).toBe("trusted");
    expect(status.history).toHaveLength(5);
  });

  it("rolls back to prototype regardless of current stage", () => {
    const lifecycle = new AutomationLifecycle();
    lifecycle.register("data-sync");

    // Advance to staging
    lifecycle.advance("data-sync"); // -> local-test
    lifecycle.advance("data-sync"); // -> staging

    const result = lifecycle.rollback("data-sync");

    expect(result.from).toBe("staging");
    expect(result.to).toBe("prototype");
    expect(lifecycle.getStatus("data-sync").stage).toBe("prototype");
  });

  it("cannot advance past trusted", () => {
    const lifecycle = new AutomationLifecycle();
    lifecycle.register("proven-job");

    // Advance all the way to trusted
    for (let i = 0; i < 5; i++) {
      lifecycle.advance("proven-job");
    }
    expect(lifecycle.getStatus("proven-job").stage).toBe("trusted");

    // Try to advance again
    const result = lifecycle.advance("proven-job");

    expect(result.success).toBe(false);
    expect(result.from).toBe("trusted");
    expect(result.to).toBe("trusted");
    expect(result.reason).toContain("Cannot advance further");
  });

  it("throws for unregistered automation", () => {
    const lifecycle = new AutomationLifecycle();

    expect(() => lifecycle.advance("nonexistent")).toThrow(
      'Automation "nonexistent" is not registered'
    );
  });
});
