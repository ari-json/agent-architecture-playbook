import { describe, it, expect } from "vitest";
import { SequentialPipeline } from "../patterns/sequential-pipeline.js";

describe("SequentialPipeline", () => {
  it("runs 3 agents in sequence, passing output along", async () => {
    const pipeline = new SequentialPipeline<number>();

    pipeline
      .addAgent({
        name: "double",
        handler: async (n: unknown) => (n as number) * 2,
      })
      .addAgent({
        name: "add-ten",
        handler: async (n: unknown) => (n as number) + 10,
      })
      .addAgent({
        name: "to-string",
        handler: async (n: unknown) => `Result: ${n}`,
      });

    const result = await pipeline.run(5);

    expect(result.success).toBe(true);
    expect(result.output).toBe("Result: 20"); // 5*2=10, 10+10=20
    expect(result.steps_completed).toEqual(["double", "add-ten", "to-string"]);
  });

  it("stops pipeline when gate fails, returning partial result", async () => {
    const pipeline = new SequentialPipeline<number>();

    pipeline
      .addAgent({
        name: "double",
        handler: async (n: unknown) => (n as number) * 2,
      })
      .addGate(0, {
        name: "must-be-over-100",
        validate: (data: unknown) => {
          const n = data as number;
          return n > 100
            ? { passed: true }
            : { passed: false, reason: `Value ${n} is not over 100` };
        },
      })
      .addAgent({
        name: "should-not-run",
        handler: async (n: unknown) => (n as number) + 1,
      });

    const result = await pipeline.run(5); // 5*2=10, fails gate

    expect(result.success).toBe(false);
    expect(result.failedAt).toBe("double");
    expect(result.gateFailure).toBe("Value 10 is not over 100");
    expect(result.steps_completed).toEqual(["double"]);
    expect(result.output).toBeUndefined();
  });

  it("returns input when pipeline is empty", async () => {
    const pipeline = new SequentialPipeline<string>();
    const result = await pipeline.run("hello");

    expect(result.success).toBe(true);
    expect(result.output).toBe("hello");
    expect(result.steps_completed).toEqual([]);
  });
});
