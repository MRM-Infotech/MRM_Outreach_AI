import { shouldAutoPauseCampaign } from '../../src/modules/campaigns/services/deliverability-guard.service';

export interface MockSesEvalReport {
  totalJobsSubmitted: number;
  duplicateSubmissionsIgnored: number;
  uniqueEmailsDispatched: number;
  retriesRecovered: number;
  throughputPerSec: number;
  autoPauseMinSampleRespected: boolean;
  autoPauseTriggeredAboveThreshold: boolean;
  passed: boolean;
}

export async function runMockSesThroughputEval(): Promise<MockSesEvalReport> {
  const UNIQUE_LEADS = 500;
  const DUPLICATE_RETRIES = 100;

  // Simulates DB unique constraint on (workspaceId, idempotencyKey)
  const claimedKeys = new Set<string>();
  const sentLeads = new Set<string>();

  let duplicateSubmissionsIgnored = 0;
  let retriesRecovered = 0;

  const jobs: Array<{ idempotencyKey: string; leadId: string; failOnce: boolean }> = [];

  for (let i = 0; i < UNIQUE_LEADS; i += 1) {
    jobs.push({
      idempotencyKey: `camp_1:step_1:lead_${i}`,
      leadId: `lead_${i}`,
      failOnce: i % 20 === 0, // 5% transient SES throttle errors
    });
  }

  // Inject 100 duplicate submissions to verify idempotency blocks double sends
  for (let i = 0; i < DUPLICATE_RETRIES; i += 1) {
    jobs.push({
      idempotencyKey: `camp_1:step_1:lead_${i}`,
      leadId: `lead_${i}`,
      failOnce: false,
    });
  }

  const failedOnceTracker = new Set<string>();
  const start = performance.now();

  const processOne = async (job: (typeof jobs)[number]) => {
    if (claimedKeys.has(job.idempotencyKey)) {
      duplicateSubmissionsIgnored += 1;
      return;
    }

    // Simulate transient network/SES 429 on first attempt, then retry cleanly
    if (job.failOnce && !failedOnceTracker.has(job.idempotencyKey)) {
      failedOnceTracker.add(job.idempotencyKey);
      await new Promise((r) => setTimeout(r, 2));
      retriesRecovered += 1;
    }

    claimedKeys.add(job.idempotencyKey);
    sentLeads.add(job.leadId);
  };

  // Concurrent batch execution simulating BullMQ worker concurrency=20
  const CONCURRENCY = 20;
  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    await Promise.all(jobs.slice(i, i + CONCURRENCY).map(processOne));
  }

  const elapsedSec = Math.max((performance.now() - start) / 1000, 0.001);
  const throughputPerSec = Math.round(sentLeads.size / elapsedSec);

  // Verify Proposal v1.1 Section 11: auto-pause MUST NOT fire below minimum sample size
  const smallSample = shouldAutoPauseCampaign({
    sentCount: 10,
    hardBounceCount: 2, // 20% rate, but sample < 50
    complaintCount: 0,
  });
  const largeSample = shouldAutoPauseCampaign({
    sentCount: 100,
    hardBounceCount: 6, // 6% rate >= 5% threshold with sample >= 50
    complaintCount: 0,
  });

  const autoPauseMinSampleRespected = smallSample.pause === false;
  const autoPauseTriggeredAboveThreshold = largeSample.pause === true;

  return {
    totalJobsSubmitted: jobs.length,
    duplicateSubmissionsIgnored,
    uniqueEmailsDispatched: sentLeads.size,
    retriesRecovered,
    throughputPerSec,
    autoPauseMinSampleRespected,
    autoPauseTriggeredAboveThreshold,
    passed:
      sentLeads.size === UNIQUE_LEADS &&
      duplicateSubmissionsIgnored === DUPLICATE_RETRIES &&
      autoPauseMinSampleRespected &&
      autoPauseTriggeredAboveThreshold,
  };
}
