import { EmailValidationStatus } from '@prisma/client';
import { analyzeEmailAddress } from '../../src/modules/leads/services/email-analyzer.service';
import { checkLeadCampaignEligibility } from '../../src/modules/campaigns/services/deliverability-guard.service';

type StatusKey = 'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN';

interface LabelledEmail {
  email: string;
  expected: StatusKey;
  failureType?: 'SYNTAX' | 'MX' | 'NONE';
}

export interface EmailEvalReport {
  totalTested: number;
  syntaxAndMxCatchRate: number;
  invalidBlockedFromCampaign: boolean;
  confusionMatrix: Record<StatusKey, Record<StatusKey, number>>;
  passed: boolean;
}

function build500LabelledDataset(): LabelledEmail[] {
  const dataset: LabelledEmail[] = [];

  // 150 syntax failures -> expected INVALID
  for (let i = 0; i < 150; i += 1) {
    const patterns = [
      `missing-at-symbol-${i}.com`,
      `user@@double-at-${i}.com`,
      `spaces in email ${i}@gmail.com`,
      `nodomain@${i}`,
      `@empty-local-${i}.com`,
    ];
    dataset.push({
      email: patterns[i % patterns.length],
      expected: 'INVALID',
      failureType: 'SYNTAX',
    });
  }

  // 100 non-existent DNS/MX domains -> expected INVALID
  for (let i = 0; i < 100; i += 1) {
    dataset.push({
      email: `owner${i}@nonexistent-domain-${i}.invalid`,
      expected: 'INVALID',
      failureType: 'MX',
    });
  }

  // 125 risky addresses (disposable, typo, role-based) -> expected RISKY
  for (let i = 0; i < 125; i += 1) {
    if (i < 45) {
      dataset.push({ email: `lead${i}@mailinator.com`, expected: 'RISKY', failureType: 'NONE' });
    } else if (i < 85) {
      dataset.push({ email: `lead${i}@gmial.com`, expected: 'RISKY', failureType: 'NONE' });
    } else {
      dataset.push({ email: `info@gmail.com`, expected: 'RISKY', failureType: 'NONE' });
    }
  }

  // 125 valid standard addresses -> expected VALID
  const validDomains = ['gmail.com', 'outlook.com', 'yahoo.com', 'cloudflare.com', 'github.com'];
  for (let i = 0; i < 125; i += 1) {
    dataset.push({
      email: `founder.person${i}@${validDomains[i % validDomains.length]}`,
      expected: 'VALID',
      failureType: 'NONE',
    });
  }

  return dataset;
}

export async function runEmailAnalysisEval(): Promise<EmailEvalReport> {
  const dataset = build500LabelledDataset();
  const keys: StatusKey[] = ['VALID', 'INVALID', 'RISKY', 'UNKNOWN'];

  const confusionMatrix: Record<StatusKey, Record<StatusKey, number>> = {
    VALID: { VALID: 0, INVALID: 0, RISKY: 0, UNKNOWN: 0 },
    INVALID: { VALID: 0, INVALID: 0, RISKY: 0, UNKNOWN: 0 },
    RISKY: { VALID: 0, INVALID: 0, RISKY: 0, UNKNOWN: 0 },
    UNKNOWN: { VALID: 0, INVALID: 0, RISKY: 0, UNKNOWN: 0 },
  };

  let syntaxMxTotal = 0;
  let syntaxMxCaught = 0;
  let invalidBlockedFromCampaign = true;

  // Mock Prisma transaction for eligibility check (matches Suppression model)
  const mockTx = {
    suppression: {
      findUnique: async () => null,
      findMany: async () => [],
    },
  } as any;

  // Run in controlled batches of 25 so DNS lookups complete fast without socket flooding
  const BATCH_SIZE = 25;
  for (let i = 0; i < dataset.length; i += BATCH_SIZE) {
    const batch = dataset.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map((item) => analyzeEmailAddress(item.email)));

    for (let j = 0; j < batch.length; j += 1) {
      const item = batch[j];
      const res = results[j];
      const predicted = res.status as StatusKey;

      if (keys.includes(predicted)) {
        confusionMatrix[item.expected][predicted] += 1;
      }

      if (item.failureType === 'SYNTAX' || item.failureType === 'MX') {
        syntaxMxTotal += 1;
        if (predicted === 'INVALID') syntaxMxCaught += 1;
      }

      if (res.status === EmailValidationStatus.INVALID) {
        const eligibility = await checkLeadCampaignEligibility({
          tx: mockTx,
          workspaceId: '11111111-1111-4111-8111-111111111111',
          lead: {
            normalizedEmail: res.normalizedEmail,
            emailStatus: res.status,
            emailCheckedAt: res.checkedAt,
          },
          allowRiskyConfirmedByUser: true,
          allowUnknownPolicy: true,
        });
        if (eligibility.allowed) invalidBlockedFromCampaign = false;
      }
    }
  }

  const syntaxAndMxCatchRate =
    syntaxMxTotal > 0 ? Number(((syntaxMxCaught / syntaxMxTotal) * 100).toFixed(2)) : 0;

  return {
    totalTested: dataset.length,
    syntaxAndMxCatchRate,
    invalidBlockedFromCampaign,
    confusionMatrix,
    passed: syntaxAndMxCatchRate >= 95 && invalidBlockedFromCampaign,
  };
}
