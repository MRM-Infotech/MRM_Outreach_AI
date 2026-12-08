export interface BinaryEvaluationReport {
  sampleSize: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusionMatrix: {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
  };
}

export function evaluateBinaryClassifier(yTrue: number[], yPred: number[]): BinaryEvaluationReport {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (let i = 0; i < yTrue.length; i++) {
    if (yTrue[i] === 1 && yPred[i] === 1) tp++;
    else if (yTrue[i] === 0 && yPred[i] === 1) fp++;
    else if (yTrue[i] === 0 && yPred[i] === 0) tn++;
    else fn++;
  }

  const total = Math.max(yTrue.length, 1);
  const accuracy = Number(((tp + tn) / total).toFixed(4));
  const precision = Number((tp + fp > 0 ? tp / (tp + fp) : 0).toFixed(4));
  const recall = Number((tp + fn > 0 ? tp / (tp + fn) : 0).toFixed(4));
  const f1Score = Number(
    (precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0).toFixed(4),
  );

  return {
    sampleSize: yTrue.length,
    accuracy,
    precision,
    recall,
    f1Score,
    confusionMatrix: { tp, fp, tn, fn },
  };
}
