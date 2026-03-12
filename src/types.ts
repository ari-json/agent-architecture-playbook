// --- Sequential Pipeline Types ---

export interface AgentStep<TIn, TOut> {
  name: string;
  handler: (input: TIn) => Promise<TOut>;
  description?: string;
}

export interface GateConfig<T> {
  name: string;
  validate: (data: T) => GateResult;
}

export interface GateResult {
  passed: boolean;
  reason?: string;
}

export interface PipelineResult<T> {
  success: boolean;
  output?: T;
  failedAt?: string;
  gateFailure?: string;
  steps_completed: string[];
}

// --- Trust-Earning Monitor Types ---

export type MonitoringLevel = "heavy" | "standard" | "light" | "trusted";

export interface AutomationRecord {
  name: string;
  level: MonitoringLevel;
  consecutive_passes: number;
  last_run: Date;
  last_failure?: Date;
}

// --- Email Gate Types ---

export interface EmailGateResult {
  gate: string;
  passed: boolean;
  reason?: string;
}

export interface EmailValidationResult {
  passed: boolean;
  score: number;
  gates: EmailGateResult[];
}

// --- Wedge Scorer Types ---

export interface ScoringDimension {
  name: string;
  weight: number;
  score: number;
}

export interface ScoredItem<T> {
  item: T;
  score: number;
  breakdown: ScoringDimension[];
  passed: boolean;
}

// --- Structured Uncertainty Types ---

export interface Finding {
  content: string;
  confidence: "high" | "medium" | "low";
  source?: string;
}

export interface Maybe {
  description: string;
  reasoning: string;
  impact: string;
  resolvable_by: "self" | "model" | "human";
}

export interface UncertaintyReport {
  findings: Finding[];
  maybes: Maybe[];
  confidence_distribution: { high: number; medium: number; low: number };
}

// --- Automation Lifecycle Types ---

export type LifecycleStage =
  | "prototype"
  | "local-test"
  | "staging"
  | "production-heavy"
  | "production-light"
  | "trusted";

export interface AutomationStatus {
  name: string;
  stage: LifecycleStage;
  last_advanced?: Date;
  history: Array<{ from: LifecycleStage; to: LifecycleStage; at: Date }>;
}
