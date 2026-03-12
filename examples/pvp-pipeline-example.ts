/**
 * PVP Pipeline Example
 *
 * Demonstrates a 4-agent sequential pipeline for generating
 * Personalized Value Propositions (PVPs), with a quality gate
 * after the wedge detection step.
 *
 * Run: npx tsx examples/pvp-pipeline-example.ts
 */

import { SequentialPipeline, WedgeScorer, EmailGates } from "../src/index.js";

// --- Types for this example ---

interface CompanyInput {
  name: string;
  industry: string;
  employee_count: number;
  claims_last_year: number;
  days_to_renewal: number;
}

interface ICPResult {
  company: CompanyInput;
  icp_match: boolean;
  segment: string;
  priority: "high" | "medium" | "low";
}

interface WedgeResult {
  icp: ICPResult;
  wedge: string;
  wedge_score: number;
  data_points: string[];
}

interface DataPoolResult {
  wedge: WedgeResult;
  enriched_data: Record<string, string>;
  confidence: number;
}

interface PVPOutput {
  company_name: string;
  subject: string;
  body: string;
  wedge_used: string;
  confidence: number;
}

// --- Mock agent handlers ---

async function icpAnalysis(input: unknown): Promise<ICPResult> {
  const company = input as CompanyInput;
  const isMatch = company.employee_count >= 50 && company.claims_last_year > 5;
  return {
    company,
    icp_match: isMatch,
    segment: company.employee_count > 500 ? "enterprise" : "mid-market",
    priority: company.claims_last_year > 15 ? "high" : company.claims_last_year > 8 ? "medium" : "low",
  };
}

async function wedgeDetection(input: unknown): Promise<WedgeResult> {
  const icp = input as ICPResult;
  const scorer = new WedgeScorer<ICPResult>()
    .addDimension("pain", 3, (i) => Math.min(i.company.claims_last_year * 5, 100))
    .addDimension("urgency", 2, (i) => i.company.days_to_renewal < 90 ? 100 : 30)
    .addDimension("fit", 1, (i) => i.icp_match ? 100 : 0);

  const scored = scorer.score(icp);

  return {
    icp,
    wedge: "experience-mod-rate-spike",
    wedge_score: scored.score,
    data_points: [
      `${icp.company.claims_last_year} claims last year`,
      `${icp.company.days_to_renewal} days to renewal`,
      `${icp.segment} segment`,
    ],
  };
}

async function dataPooling(input: unknown): Promise<DataPoolResult> {
  const wedge = input as WedgeResult;
  return {
    wedge,
    enriched_data: {
      mod_rate: "1.23",
      industry_avg: "0.95",
      trend: "increasing",
      top_claim_type: "repetitive strain",
    },
    confidence: 0.85,
  };
}

async function outputGeneration(input: unknown): Promise<PVPOutput> {
  const data = input as DataPoolResult;
  const company = data.wedge.icp.company;

  return {
    company_name: company.name,
    subject: `Noticed a trend in ${company.name}'s mod rate`,
    body: [
      `I was looking at ${company.name}'s experience modification rate`,
      `and noticed it's at ${data.enriched_data.mod_rate} against an`,
      `industry average of ${data.enriched_data.industry_avg}. With`,
      `${company.claims_last_year} claims last year, mostly`,
      `${data.enriched_data.top_claim_type}, that mod is likely to`,
      `compound into your next renewal cycle in`,
      `${company.days_to_renewal} days. Most brokers surface this at`,
      `renewal, which is too late to influence the calculation. Are`,
      `you seeing the ${data.enriched_data.top_claim_type} claims`,
      `concentrated in specific departments or shifts?`,
    ].join(" "),
    wedge_used: data.wedge.wedge,
    confidence: data.confidence,
  };
}

// --- Build and run the pipeline ---

async function main(): Promise<void> {
  const pipeline = new SequentialPipeline<CompanyInput>();

  pipeline
    .addAgent({ name: "ICP Analysis", handler: icpAnalysis })
    .addAgent({ name: "Wedge Detection", handler: wedgeDetection })
    .addGate(1, {
      name: "wedge-quality-gate",
      validate: (data: unknown) => {
        const result = data as WedgeResult;
        return result.wedge_score > 60
          ? { passed: true }
          : { passed: false, reason: `Wedge score ${result.wedge_score} below threshold of 60` };
      },
    })
    .addAgent({ name: "Data Pooling", handler: dataPooling })
    .addAgent({ name: "Output Generation", handler: outputGeneration });

  console.log("=== PVP Pipeline Example ===\n");

  // Example 1: Strong prospect (should pass gate)
  console.log("--- Prospect 1: Strong fit ---");
  const result1 = await pipeline.run({
    name: "Acme Manufacturing",
    industry: "manufacturing",
    employee_count: 250,
    claims_last_year: 18,
    days_to_renewal: 45,
  });

  if (result1.success) {
    const pvp = result1.output as PVPOutput;
    console.log(`Status: PASSED`);
    console.log(`Steps:  ${result1.steps_completed.join(" -> ")}`);
    console.log(`Subject: ${pvp.subject}`);
    console.log(`Body:\n  ${pvp.body}`);
    console.log(`Confidence: ${pvp.confidence}`);

    // Validate the output through email gates
    const gates = new EmailGates();
    const validation = gates.validate({
      subject: pvp.subject,
      body: pvp.body,
      company_name: pvp.company_name,
    });
    console.log(`\nEmail Gate Score: ${validation.score}/100`);
    for (const gate of validation.gates) {
      console.log(`  ${gate.passed ? "PASS" : "FAIL"} ${gate.gate}${gate.reason ? ` — ${gate.reason}` : ""}`);
    }
  } else {
    console.log(`Status: FAILED at "${result1.failedAt}"`);
    console.log(`Reason: ${result1.gateFailure}`);
    console.log(`Steps completed: ${result1.steps_completed.join(", ")}`);
  }

  // Example 2: Weak prospect (should fail gate)
  console.log("\n--- Prospect 2: Weak fit ---");
  const result2 = await pipeline.run({
    name: "Tiny LLC",
    industry: "retail",
    employee_count: 10,
    claims_last_year: 1,
    days_to_renewal: 300,
  });

  if (result2.success) {
    console.log(`Status: PASSED (unexpected)`);
  } else {
    console.log(`Status: FAILED at "${result2.failedAt}"`);
    console.log(`Reason: ${result2.gateFailure}`);
    console.log(`Steps completed: ${result2.steps_completed.join(", ")}`);
  }
}

main().catch(console.error);
