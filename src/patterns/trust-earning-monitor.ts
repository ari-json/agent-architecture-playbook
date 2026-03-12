import type { AutomationRecord, MonitoringLevel } from "../types.js";

/**
 * Automations earn trust through consecutive successful runs.
 * A single failure resets trust back to "heavy" monitoring.
 *
 * Health probes (shouldRunProbe) never relax — they run at every
 * level, including "trusted". Trust reduces monitoring frequency
 * for smoke tests, but never eliminates health checks.
 */
export class TrustMonitor {
  private records: Map<string, AutomationRecord> = new Map();

  // Promotion thresholds: consecutive passes required to advance
  private static readonly THRESHOLDS: Record<MonitoringLevel, number> = {
    heavy: 10,     // heavy -> standard after 10 consecutive passes
    standard: 25,  // standard -> light after 25 consecutive passes
    light: 50,     // light -> trusted after 50 consecutive passes
    trusted: Infinity,
  };

  private static readonly PROMOTION_ORDER: MonitoringLevel[] = [
    "heavy",
    "standard",
    "light",
    "trusted",
  ];

  register(name: string, initialLevel: MonitoringLevel = "heavy"): void {
    this.records.set(name, {
      name,
      level: initialLevel,
      consecutive_passes: 0,
      last_run: new Date(),
    });
  }

  recordRun(name: string, passed: boolean): void {
    const record = this.records.get(name);
    if (!record) {
      throw new Error(`Automation "${name}" is not registered. Call register() first.`);
    }

    record.last_run = new Date();

    if (passed) {
      record.consecutive_passes++;
      this.tryPromote(record);
    } else {
      // Any failure resets trust completely
      record.level = "heavy";
      record.consecutive_passes = 0;
      record.last_failure = new Date();
    }
  }

  getLevel(name: string): MonitoringLevel {
    const record = this.records.get(name);
    if (!record) {
      throw new Error(`Automation "${name}" is not registered.`);
    }
    return record.level;
  }

  /**
   * Health probes NEVER relax. Returns true regardless of trust level.
   * This is a deliberate design decision: you always want to know
   * if the underlying API/service is reachable.
   */
  shouldRunProbe(name: string): boolean {
    const record = this.records.get(name);
    if (!record) {
      throw new Error(`Automation "${name}" is not registered.`);
    }
    return true;
  }

  getAll(): AutomationRecord[] {
    return Array.from(this.records.values());
  }

  private tryPromote(record: AutomationRecord): void {
    const threshold = TrustMonitor.THRESHOLDS[record.level];
    if (record.consecutive_passes >= threshold) {
      const currentIndex = TrustMonitor.PROMOTION_ORDER.indexOf(record.level);
      const nextLevel = TrustMonitor.PROMOTION_ORDER[currentIndex + 1];
      if (nextLevel) {
        record.level = nextLevel;
        record.consecutive_passes = 0;
      }
    }
  }
}
