import { describe, it, expect } from 'vitest';
import { runRoundRobinSequence } from '../src/modules/ml/algorithms/round-robin.algorithm.js';
import {
  predictLogisticRegression,
  trainLogisticRegression,
} from '../src/modules/ml/algorithms/logistic-regression.model.js';
import {
  predictRandomForest,
  trainRandomForest,
} from '../src/modules/ml/algorithms/random-forest.model.js';
import { runKMeans } from '../src/modules/ml/algorithms/kmeans.model.js';
import {
  predictTfidfClassifier,
  trainTfidfClassifier,
} from '../src/modules/ml/algorithms/tfidf-classifier.model.js';
import { evaluateBinaryClassifier } from '../src/modules/ml/evaluation/metrics.util.js';
import {
  assertSafePublicTargetUrl,
  runRealWebsiteAudit,
} from '../src/modules/website-audit/real-auditor.util.js';

describe('Phase 2 & 3 — ML Engine, Round-Robin Algorithms & Real Website Auditor', () => {
  it('distributes leads fairly with Round Robin and skips inactive candidates', () => {
    const candidates = [
      { id: 'u1', name: 'Alice', weight: 2, activeLeads: 3, isActive: true },
      { id: 'u2', name: 'Bob', weight: 1, activeLeads: 1, isActive: true },
      { id: 'u3', name: 'Inactive', weight: 5, activeLeads: 0, isActive: false },
    ];
    const res = runRoundRobinSequence(['l1', 'l2', 'l3'], candidates, 'WEIGHTED_ROUND_ROBIN');
    expect(res.assignments).toHaveLength(3);
    expect(res.assignments.map((a) => a.assignedToId)).toEqual(['u1', 'u1', 'u2']);
    expect(res.assignments.some((a) => a.assignedToId === 'u3')).toBe(false);
  });

  it('trains and predicts with Logistic Regression + explainable topSignals', () => {
    const X = [
      [0, 0, 0, 0.1, 0.1, 1, 1],
      [1, 0, 0, 0.3, 0.2, 1, 1],
      [1, 1, 1, 0.9, 0.9, 0, 0],
      [1, 1, 1, 0.95, 0.9, 1, 0],
    ];
    const y = [1, 1, 0, 0];
    const features = ['has_website', 'has_ssl', 'mobile_friendly', 'perf', 'seo', 'valid_email', 'has_phone'];
    const model = trainLogisticRegression(X, y, features);
    const predPos = predictLogisticRegression(model, [0, 0, 0, 0.1, 0.1, 1, 1]);
    const predNeg = predictLogisticRegression(model, [1, 1, 1, 0.95, 0.9, 0, 0]);
    expect(predPos.probability).toBeGreaterThan(0.5);
    expect(predNeg.probability).toBeLessThan(0.5);
    expect(predPos.topSignals.length).toBeGreaterThan(0);
  });

  it('trains Random Forest and computes featureImportances', () => {
    const X = [
      [0, 0, 1],
      [0, 1, 1],
      [1, 1, 0],
      [1, 0, 0],
      [0, 0, 1],
      [1, 1, 0],
    ];
    const y = [1, 1, 0, 0, 1, 0];
    const rf = trainRandomForest(X, y, ['has_website', 'has_ssl', 'needs_redesign'], 10, 3);
    const pred = predictRandomForest(rf, [0, 0, 1]);
    expect(pred.predictedLabel).toBe(1);
    expect(rf.featureImportances).toHaveLength(3);
  });

  it('clusters leads with K-Means and computes Silhouette score', () => {
    const X = [
      [0, 0],
      [0.1, 0.1],
      [5, 5],
      [5.1, 5.1],
    ];
    const res = runKMeans(X, 2);
    expect(res.k).toBe(2);
    expect(res.assignments).toHaveLength(4);
    expect(res.silhouetteScore).toBeGreaterThan(0.5);
  });

  it('classifies text with TF-IDF + Softmax classifier', () => {
    const model = trainTfidfClassifier(
      ['no website broken mobile', 'outdated http site', 'modern fast ssl website'],
      ['HIGH', 'HIGH', 'LOW'],
    );
    const pred = predictTfidfClassifier(model, 'broken mobile no website');
    expect(pred.predictedClass).toBe('HIGH');
    expect(pred.confidence).toBeGreaterThan(0.3);
  });

  it('computes real binary evaluation metrics', () => {
    const report = evaluateBinaryClassifier([1, 1, 0, 0], [1, 0, 0, 1]);
    expect(report.accuracy).toBe(0.5);
    expect(report.precision).toBe(0.5);
    expect(report.recall).toBe(0.5);
    expect(report.f1Score).toBe(0.5);
    expect(report.confusionMatrix).toEqual({ tp: 1, fp: 1, tn: 1, fn: 1 });
  });

  it('blocks SSRF internal targets and handles NO_WEBSITE / SOCIAL_ONLY in real auditor', async () => {
    await expect(assertSafePublicTargetUrl('http://localhost:3000')).rejects.toThrow();
    await expect(assertSafePublicTargetUrl('http://127.0.0.1/admin')).rejects.toThrow();
    await expect(assertSafePublicTargetUrl('http://192.168.1.1')).rejects.toThrow();

    const noWeb = await runRealWebsiteAudit('');
    expect(noWeb.websiteClass).toBe('NO_WEBSITE');
    expect(noWeb.performanceScore).toBe(0);

    const social = await runRealWebsiteAudit('https://facebook.com/myclinic');
    expect(social.websiteClass).toBe('SOCIAL_ONLY');
  });
});
