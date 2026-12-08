export interface TrainedLogisticModel {
  featureNames: string[];
  weights: number[];
  bias: number;
  means: number[];
  stds: number[];
  learningRate: number;
  epochs: number;
}

function sigmoid(z: number): number {
  const clamped = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-clamped));
}

export function trainLogisticRegression(
  X: number[][],
  y: number[],
  featureNames: string[],
  options = { learningRate: 0.15, epochs: 300, l2: 0.01 },
): TrainedLogisticModel {
  const nSamples = X.length;
  const nFeatures = featureNames.length;
  const means = new Array<number>(nFeatures).fill(0);
  const stds = new Array<number>(nFeatures).fill(1);

  for (let j = 0; j < nFeatures; j++) {
    const col = X.map((row) => row[j] ?? 0);
    const mean = col.reduce((a, b) => a + b, 0) / Math.max(nSamples, 1);
    const variance = col.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(nSamples, 1);
    means[j] = mean;
    stds[j] = Math.sqrt(variance) || 1;
  }

  const Xnorm = X.map((row) => row.map((val, j) => ((val ?? 0) - means[j]) / stds[j]));
  const weights = new Array<number>(nFeatures).fill(0);
  let bias = 0;

  for (let epoch = 0; epoch < options.epochs; epoch++) {
    const gradW = new Array<number>(nFeatures).fill(0);
    let gradB = 0;

    for (let i = 0; i < nSamples; i++) {
      let z = bias;
      for (let j = 0; j < nFeatures; j++) z += weights[j] * Xnorm[i][j];
      const err = sigmoid(z) - y[i];
      gradB += err;
      for (let j = 0; j < nFeatures; j++) gradW[j] += err * Xnorm[i][j];
    }

    bias -= (options.learningRate * gradB) / Math.max(nSamples, 1);
    for (let j = 0; j < nFeatures; j++) {
      weights[j] -= options.learningRate * (gradW[j] / Math.max(nSamples, 1) + options.l2 * weights[j]);
    }
  }

  return {
    featureNames,
    weights,
    bias,
    means,
    stds,
    learningRate: options.learningRate,
    epochs: options.epochs,
  };
}

export function predictLogisticRegression(model: TrainedLogisticModel, row: number[]) {
  const normalized = row.map((v, j) => ((v ?? 0) - model.means[j]) / model.stds[j]);
  let z = model.bias;
  const contributions = model.featureNames.map((name, j) => {
    const contrib = model.weights[j] * normalized[j];
    z += contrib;
    return { feature: name, contribution: Number(contrib.toFixed(4)) };
  });

  const probability = Number(sigmoid(z).toFixed(4));
  contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

  return {
    probability,
    predictedLabel: probability >= 0.5 ? 1 : 0,
    topSignals: contributions.slice(0, 4),
  };
}
