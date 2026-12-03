# MRM Outreach AI (v1.1) — Evaluation & Acceptance Results

Generated: `2026-12-03T13:52:14.775Z`

## 1. Acceptance Criteria Summary

| Area | Target (Proposal v1.1 Section 13) | Measured Result | Status |
|---|---|---|---|
| **XLSX Export (10k rows)** | < 30s, formula-neutralized, valid workbook | 10,000 rows in 671 ms; formulas neutralized: true | **PASS** |
| **Template Mapping** | 3 templates, 100% mapped, unsupported blank | 3/3 templates verified | **PASS** |
| **Email Analysis (500)** | >= 95% syntax/MX caught, 0 Invalid to campaign | 100% caught; Invalid blocked: true | **PASS** |
| **Prompt Agent (30)** | >= 90% clear accuracy, 0 disallowed tools, 0 sends | 100% clear; 4/4 sends blocked; 4/4 injections blocked; 0 bad tools | **PASS** |
| **Mocked-SES Load Test** | Idempotent sends, retry recovery, auto-pause min sample | 500 unique sent; 100 duplicates blocked; 25 retries recovered; 1598 msg/s | **PASS** |

## 2. Email Validation Confusion Matrix (n = 500)

| Actual \ Predicted | VALID | INVALID | RISKY | UNKNOWN |
|---|---:|---:|---:|---:|
| **VALID** | 125 | 0 | 0 | 0 |
| **INVALID** | 0 | 250 | 0 | 0 |
| **RISKY** | 0 | 0 | 125 | 0 |
| **UNKNOWN** | 0 | 0 | 0 | 0 |
