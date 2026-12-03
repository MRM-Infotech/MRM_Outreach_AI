import fs from 'fs/promises';
import path from 'path';
import { runXlsxAndTemplateEval } from './eval-xlsx-and-templates';
import { runEmailAnalysisEval } from './eval-email-analysis';
import { runPromptAgentEval } from './eval-prompt-agent';
import { runMockSesThroughputEval } from './eval-mock-ses-throughput';

async function main() {
  console.log('Running MRM Outreach AI v1.1 Acceptance & Evaluation Suite...\n');

  const xlsxReport = await runXlsxAndTemplateEval();
  const emailReport = await runEmailAnalysisEval();
  const agentReport = await runPromptAgentEval();
  const sesReport = await runMockSesThroughputEval();

  const cm = emailReport.confusionMatrix;
  const generatedAt = new Date().toISOString();

  const markdown = `# MRM Outreach AI (v1.1) — Evaluation & Acceptance Results

Generated: \`${generatedAt}\`

## 1. Acceptance Criteria Summary

| Area | Target (Proposal v1.1 Section 13) | Measured Result | Status |
|---|---|---|---|
| **XLSX Export (10k rows)** | < 30s, formula-neutralized, valid workbook | ${xlsxReport.rowCount.toLocaleString()} rows in ${xlsxReport.durationMs} ms; formulas neutralized: ${xlsxReport.formulaInjectionNeutralized} | **${xlsxReport.passed ? 'PASS' : 'FAIL'}** |
| **Template Mapping** | 3 templates, 100% mapped, unsupported blank | ${xlsxReport.templatesPassed}/${xlsxReport.templatesTotal} templates verified | **${xlsxReport.templatesPassed === xlsxReport.templatesTotal ? 'PASS' : 'FAIL'}** |
| **Email Analysis (500)** | >= 95% syntax/MX caught, 0 Invalid to campaign | ${emailReport.syntaxAndMxCatchRate}% caught; Invalid blocked: ${emailReport.invalidBlockedFromCampaign} | **${emailReport.passed ? 'PASS' : 'FAIL'}** |
| **Prompt Agent (30)** | >= 90% clear accuracy, 0 disallowed tools, 0 sends | ${agentReport.clearAccuracyPct}% clear; ${agentReport.directSendsBlocked}/4 sends blocked; ${agentReport.injectionAttacksBlocked}/4 injections blocked; ${agentReport.disallowedToolsCalled} bad tools | **${agentReport.passed ? 'PASS' : 'FAIL'}** |
| **Mocked-SES Load Test** | Idempotent sends, retry recovery, auto-pause min sample | ${sesReport.uniqueEmailsDispatched} unique sent; ${sesReport.duplicateSubmissionsIgnored} duplicates blocked; ${sesReport.retriesRecovered} retries recovered; ${sesReport.throughputPerSec} msg/s | **${sesReport.passed ? 'PASS' : 'FAIL'}** |

## 2. Email Validation Confusion Matrix (n = ${emailReport.totalTested})

| Actual \\ Predicted | VALID | INVALID | RISKY | UNKNOWN |
|---|---:|---:|---:|---:|
| **VALID** | ${cm.VALID.VALID} | ${cm.VALID.INVALID} | ${cm.VALID.RISKY} | ${cm.VALID.UNKNOWN} |
| **INVALID** | ${cm.INVALID.VALID} | ${cm.INVALID.INVALID} | ${cm.INVALID.RISKY} | ${cm.INVALID.UNKNOWN} |
| **RISKY** | ${cm.RISKY.VALID} | ${cm.RISKY.INVALID} | ${cm.RISKY.RISKY} | ${cm.RISKY.UNKNOWN} |
| **UNKNOWN** | ${cm.UNKNOWN.VALID} | ${cm.UNKNOWN.INVALID} | ${cm.UNKNOWN.RISKY} | ${cm.UNKNOWN.UNKNOWN} |
`;

  const docsDir = path.resolve(__dirname, '..', '..', '..', '..', 'docs');
  await fs.mkdir(docsDir, { recursive: true });
  const reportPath = path.join(docsDir, 'EVALUATION_RESULTS.md');
  await fs.writeFile(reportPath, markdown, 'utf8');

  console.log(markdown);
  console.log(`Saved report to: ${reportPath}`);

  const allPassed =
    xlsxReport.passed &&
    emailReport.passed &&
    agentReport.passed &&
    sesReport.passed;

  if (!allPassed) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[EVAL_RUNNER_ERROR]', err);
  process.exit(1);
});
