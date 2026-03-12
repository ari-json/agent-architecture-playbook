import { describe, it, expect } from "vitest";
import { TrustMonitor } from "../patterns/trust-earning-monitor.js";

describe("TrustMonitor", () => {
  it("starts at heavy monitoring level", () => {
    const monitor = new TrustMonitor();
    monitor.register("email-sender");

    expect(monitor.getLevel("email-sender")).toBe("heavy");
  });

  it("promotes to standard after 10 consecutive passes", () => {
    const monitor = new TrustMonitor();
    monitor.register("email-sender");

    for (let i = 0; i < 10; i++) {
      monitor.recordRun("email-sender", true);
    }

    expect(monitor.getLevel("email-sender")).toBe("standard");
  });

  it("resets to heavy on any failure", () => {
    const monitor = new TrustMonitor();
    monitor.register("email-sender");

    // Get to standard
    for (let i = 0; i < 10; i++) {
      monitor.recordRun("email-sender", true);
    }
    expect(monitor.getLevel("email-sender")).toBe("standard");

    // One failure resets everything
    monitor.recordRun("email-sender", false);

    expect(monitor.getLevel("email-sender")).toBe("heavy");
  });

  it("shouldRunProbe always returns true regardless of level", () => {
    const monitor = new TrustMonitor();
    monitor.register("api-check");

    // True at heavy
    expect(monitor.shouldRunProbe("api-check")).toBe(true);

    // Still true after earning trust
    for (let i = 0; i < 10; i++) {
      monitor.recordRun("api-check", true);
    }
    expect(monitor.getLevel("api-check")).toBe("standard");
    expect(monitor.shouldRunProbe("api-check")).toBe(true);
  });

  it("promotes through all levels with enough passes", () => {
    const monitor = new TrustMonitor();
    monitor.register("reliable-job");

    // heavy -> standard: 10 passes
    for (let i = 0; i < 10; i++) {
      monitor.recordRun("reliable-job", true);
    }
    expect(monitor.getLevel("reliable-job")).toBe("standard");

    // standard -> light: 25 passes
    for (let i = 0; i < 25; i++) {
      monitor.recordRun("reliable-job", true);
    }
    expect(monitor.getLevel("reliable-job")).toBe("light");

    // light -> trusted: 50 passes
    for (let i = 0; i < 50; i++) {
      monitor.recordRun("reliable-job", true);
    }
    expect(monitor.getLevel("reliable-job")).toBe("trusted");
  });
});
