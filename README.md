# Agent Architecture Playbook

Reusable orchestration patterns extracted from 21 production agent services that processed 66K+ contacts across the Headless PVP Platform, Jarvis automation suite, and 47 operational SOPs.

These are not theoretical patterns. Every class in this repo solves a problem that broke something in production at least once.

```
                        SEQUENTIAL PIPELINE WITH GATES
                        ==============================

  Input
    |
    v
+----------+     +----------+     +----------+     +----------+
| Agent 1  |---->| Agent 2  |---->| Agent 3  |---->| Agent 4  |----> Output
| ICP      |     | Wedge    |     | Data     |     | PVP      |
| Analysis |     | Detect   |     | Pooling  |     | Generate |
+----------+     +----------+     +----------+     +----------+
                       |
                  +----+----+
                  |  GATE   |  "Is wedge score > 60?"
                  | Quality |  NO  --> Pipeline halts.
                  | Check   |  YES --> Continue to Agent 3.
                  +---------+
```

## Installation

```bash
npm install
npm run build
```

## Patterns

### 1. Sequential Pipeline

**Problem:** Agent workflows need steps to run in order, with quality checkpoints between them. If step 2 produces garbage, step 3 should never run.

**Solution:** Chain agents in sequence with optional gates. Gates validate intermediate output and halt the pipeline with a clear failure reason if quality is insufficient.

```typescript
import { SequentialPipeline } from "agent-architecture-playbook";

const pipeline = new SequentialPipeline<InputType>();

pipeline
  .addAgent({
    name: "research",
    handler: async (input) => {
      // Agent 1: gather data
      return { ...input, data: await fetchData(input.id) };
    },
  })
  .addAgent({
    name: "analyze",
    handler: async (input) => {
      // Agent 2: analyze gathered data
      return { ...input, analysis: analyze(input.data) };
    },
  })
  .addGate(1, {
    name: "quality-check",
    validate: (data) => {
      return data.analysis.confidence > 0.7
        ? { passed: true }
        : { passed: false, reason: "Analysis confidence too low" };
    },
  })
  .addAgent({
    name: "generate",
    handler: async (input) => {
      // Agent 3: only runs if gate passed
      return generateOutput(input.analysis);
    },
  });

const result = await pipeline.run(myInput);

if (result.success) {
  console.log(result.output);
  console.log(`Steps: ${result.steps_completed.join(" -> ")}`);
} else {
  console.log(`Failed at: ${result.failedAt}`);
  console.log(`Reason: ${result.gateFailure}`);
}
```

**Example output (gate failure):**
```
{
  success: false,
  failedAt: "analyze",
  gateFailure: "Analysis confidence too low",
  steps_completed: ["research", "analyze"]
}
```

---

### 2. Trust-Earning Monitor

**Problem:** New automations break in unexpected ways. You cannot trust an automation the same on day 1 as on day 90. But manual monitoring does not scale.

**Solution:** Automations earn reduced monitoring through consecutive successful runs. Any failure resets trust to the heaviest monitoring level. Health probes never relax.

```typescript
import { TrustMonitor } from "agent-architecture-playbook";

const monitor = new TrustMonitor();
monitor.register("email-sender");

// Record outcomes over time
monitor.recordRun("email-sender", true);  // pass 1
monitor.recordRun("email-sender", true);  // pass 2
// ... after 10 consecutive passes:
monitor.getLevel("email-sender"); // "standard"

// One failure resets everything
monitor.recordRun("email-sender", false);
monitor.getLevel("email-sender"); // "heavy"

// Health probes always run, even at "trusted" level
monitor.shouldRunProbe("email-sender"); // always true
```

**Promotion thresholds:**
```
heavy ──(10 passes)──> standard ──(25 passes)──> light ──(50 passes)──> trusted
                                      ^
                                      |
                              any failure resets
                              back to "heavy"
```

---

### 3. Email Validation Gates

**Problem:** AI-generated outreach emails default to generic, product-focused, fear-mongering patterns. Sending these at scale damages sender reputation and burns prospects.

**Solution:** Seven gates that every email must pass before sending. Each gate enforces a specific quality dimension: specificity, concision, prospect-focus, tone.

```typescript
import { EmailGates } from "agent-architecture-playbook";

const gates = new EmailGates({
  minWords: 30,
  maxWords: 100,
  bannedPhrases: ["our platform", "our solution", "we offer"],
});

const result = gates.validate({
  subject: "Noticed a trend in Acme's mod rate",
  body: "I was looking at Acme Corp's experience modification rate...",
  company_name: "Acme Corp",
});

console.log(result.score);  // 0-100
console.log(result.passed); // true if ALL gates pass

for (const gate of result.gates) {
  console.log(`${gate.passed ? "PASS" : "FAIL"} ${gate.gate}`);
  if (!gate.passed) console.log(`  Reason: ${gate.reason}`);
}
```

**The seven gates:**

| # | Gate | Checks |
|---|------|--------|
| 1 | `specificData` | Body contains company name or a specific data point |
| 2 | `recipientSpecificity` | About ONE company, not "companies like yours" |
| 3 | `wordCount` | Between 30-100 words (configurable) |
| 4 | `noProductMentions` | No "our platform", "we offer", etc. |
| 5 | `ctaSpecificity` | Ends with a specific question, not "let's chat" |
| 6 | `noGenericRisk` | No fear-mongering ("risk losing", "falling behind") |
| 7 | `toneCheck` | No exclamation marks, ALL CAPS, or emoji |

---

### 4. Wedge Scorer

**Problem:** Not all pain points are equal. You need to score and rank prospecting angles across multiple weighted dimensions to focus effort on the highest-leverage opportunities.

**Solution:** Define scoring dimensions with weights and scoring functions. Score individual items or rank/filter entire lists.

```typescript
import { WedgeScorer } from "agent-architecture-playbook";

interface Prospect {
  name: string;
  claims_count: number;
  data_available: boolean;
  days_to_renewal: number;
}

const scorer = new WedgeScorer<Prospect>()
  .addDimension("pain_severity", 3, (p) => Math.min(p.claims_count * 5, 100))
  .addDimension("data_availability", 2, (p) => p.data_available ? 100 : 0)
  .addDimension("urgency", 1, (p) => p.days_to_renewal < 90 ? 100 : 30);

// Score one item
const scored = scorer.score(prospect);
console.log(scored.score);     // weighted average
console.log(scored.breakdown); // per-dimension scores

// Rank a list
const ranked = scorer.rank(prospects);

// Filter to above threshold
const qualified = scorer.getAboveThreshold(prospects, 70);
```

**Example output:**
```
{
  item: { name: "Acme Corp", claims_count: 20, ... },
  score: 88.33,
  breakdown: [
    { name: "pain_severity", weight: 3, score: 100 },
    { name: "data_availability", weight: 2, score: 100 },
    { name: "urgency", weight: 1, score: 30 }
  ],
  passed: true
}
```

---

### 5. Structured Uncertainty

**Problem:** AI output looks equally confident everywhere, but real expertise has edges where judgment drops. Without surfacing these edges, humans cannot inject taste where it matters most.

**Solution:** Track findings with explicit confidence levels and "maybes" (structured uncertainties) that name what is uncertain, why, and who can resolve it.

```typescript
import { UncertaintyTracker } from "agent-architecture-playbook";

const tracker = new UncertaintyTracker();

// Record findings with confidence
tracker.addFinding(
  "Acme Corp's mod rate increased 23% YoY",
  "high",
  "NCCI filings 2025"
);
tracker.addFinding(
  "Claims appear concentrated in warehouse operations",
  "medium",
  "OSHA 300 logs"
);
tracker.addFinding(
  "They may be self-insured for the first $250K",
  "low"
);

// Surface uncertainties explicitly
tracker.addMaybe(
  "OSHA data may not cover companies under 10 employees",
  "OSHA reporting thresholds changed in 2024",
  "Affects TAM calculation for small-employer segment",
  "self"
);
tracker.addMaybe(
  "Is the mod rate spike from frequency or severity?",
  "Both produce the same mod movement but require different interventions",
  "Changes the entire wedge angle for outreach",
  "human"
);

const report = tracker.getReport();
// { findings: [...], maybes: [...], confidence_distribution: { high: 1, medium: 1, low: 1 } }
```

---

### 6. Automation Lifecycle

**Problem:** Automations need a clear path from prototype to production, with defined stages and the ability to roll back when things break.

**Solution:** Six lifecycle stages with explicit advancement and rollback. Separates the "where is this automation" question from the "how much should we monitor it" question (that is the TrustMonitor's job).

```typescript
import { AutomationLifecycle } from "agent-architecture-playbook";

const lifecycle = new AutomationLifecycle();
lifecycle.register("email-pipeline");

lifecycle.advance("email-pipeline");
// { success: true, from: "prototype", to: "local-test" }

lifecycle.advance("email-pipeline");
// { success: true, from: "local-test", to: "staging" }

// Something breaks in staging
lifecycle.rollback("email-pipeline");
// { from: "staging", to: "prototype" }

// Check status
const status = lifecycle.getStatus("email-pipeline");
// { name: "email-pipeline", stage: "prototype", history: [...] }
```

**Stage progression:**
```
prototype -> local-test -> staging -> production-heavy -> production-light -> trusted
    ^                                                                          |
    |_________________________ rollback (any failure) ________________________|
```

## Testing

```bash
npm test            # run all tests
npm run test:watch  # watch mode
```

## Examples

```bash
npm run example     # run the PVP pipeline example
```

## Architecture Decisions

**Why classes, not functions?** These patterns maintain state (pipeline steps, monitor records, lifecycle stages). Classes make the statefulness explicit. Stateless utilities would be functions.

**Why no external dependencies?** Zero runtime dependencies. These patterns are pure TypeScript with no framework coupling. Use them in Trigger.dev tasks, Express handlers, CLI scripts, or anywhere else.

**Why gates instead of exceptions?** Gates return structured results (`{ passed, reason }`) instead of throwing. This lets the pipeline report exactly where and why it stopped, which is critical for debugging agent workflows at scale.

## License

MIT
