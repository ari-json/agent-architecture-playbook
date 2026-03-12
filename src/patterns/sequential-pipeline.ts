import type { AgentStep, GateConfig, PipelineResult } from "../types.js";

/**
 * Runs agent steps in sequence, with optional gates between steps.
 *
 * Gates act as quality checkpoints — if a gate fails after step N,
 * the pipeline halts and returns a partial result explaining where
 * and why it stopped.
 */
export class SequentialPipeline<TIn> {
  // Each entry holds a step that takes unknown input and produces unknown output.
  // Type safety is maintained at the public API boundary; internally we
  // thread values through dynamically because step types vary.
  private steps: AgentStep<unknown, unknown>[] = [];
  private gates: Map<number, GateConfig<unknown>> = new Map();

  addAgent<TOut>(step: AgentStep<unknown, TOut>): this {
    this.steps.push(step as AgentStep<unknown, unknown>);
    return this;
  }

  addGate(afterStep: number, gate: GateConfig<unknown>): this {
    this.gates.set(afterStep, gate as GateConfig<unknown>);
    return this;
  }

  async run(input: TIn): Promise<PipelineResult<unknown>> {
    if (this.steps.length === 0) {
      return { success: true, output: input, steps_completed: [] };
    }

    let current: unknown = input;
    const completed: string[] = [];

    for (let i = 0; i < this.steps.length; i++) {
      const step = this.steps[i];

      current = await step.handler(current);
      completed.push(step.name);

      // Check gate if one exists after this step
      const gate = this.gates.get(i);
      if (gate) {
        const result = gate.validate(current);
        if (!result.passed) {
          return {
            success: false,
            failedAt: step.name,
            gateFailure: result.reason ?? `Gate "${gate.name}" failed after step "${step.name}"`,
            steps_completed: completed,
          };
        }
      }
    }

    return { success: true, output: current, steps_completed: completed };
  }
}
