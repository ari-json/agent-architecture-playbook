import type { AutomationStatus, LifecycleStage } from "./types.js";

const STAGE_ORDER: LifecycleStage[] = [
  "prototype",
  "local-test",
  "staging",
  "production-heavy",
  "production-light",
  "trusted",
];

/**
 * Manages the lifecycle of automations from prototype to trusted.
 *
 * Every automation starts unproven and must demonstrate reliability
 * before advancing. A failure at any stage rolls it back to prototype
 * because trust must be re-earned from scratch.
 */
export class AutomationLifecycle {
  private statuses: Map<string, AutomationStatus> = new Map();

  register(name: string, initialStage: LifecycleStage = "prototype"): void {
    this.statuses.set(name, {
      name,
      stage: initialStage,
      history: [],
    });
  }

  advance(name: string): { success: boolean; from: LifecycleStage; to: LifecycleStage; reason?: string } {
    const status = this.getStatusOrThrow(name);
    const currentIndex = STAGE_ORDER.indexOf(status.stage);

    if (currentIndex >= STAGE_ORDER.length - 1) {
      return {
        success: false,
        from: status.stage,
        to: status.stage,
        reason: `Already at final stage "${status.stage}". Cannot advance further.`,
      };
    }

    const from = status.stage;
    const to = STAGE_ORDER[currentIndex + 1];

    status.history.push({ from, to, at: new Date() });
    status.stage = to;
    status.last_advanced = new Date();

    return { success: true, from, to };
  }

  rollback(name: string): { from: LifecycleStage; to: LifecycleStage } {
    const status = this.getStatusOrThrow(name);
    const from = status.stage;
    const to: LifecycleStage = "prototype";

    if (from !== to) {
      status.history.push({ from, to, at: new Date() });
    }

    status.stage = to;

    return { from, to };
  }

  getStatus(name: string): AutomationStatus {
    return this.getStatusOrThrow(name);
  }

  getAll(): AutomationStatus[] {
    return Array.from(this.statuses.values());
  }

  private getStatusOrThrow(name: string): AutomationStatus {
    const status = this.statuses.get(name);
    if (!status) {
      throw new Error(`Automation "${name}" is not registered. Call register() first.`);
    }
    return status;
  }
}
