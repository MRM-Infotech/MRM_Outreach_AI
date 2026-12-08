export interface DecisionNode {
  featureIndex?: number;
  threshold?: number;
  left?: DecisionNode;
  right?: DecisionNode;
  prediction?: number;
}

export interface TrainedRandomForest {
  featureNames: string[];
  trees: DecisionNode[];
  featureImportances: Array<{ feature: string; importance: number }>;
}

function gini(y: number[]): number {
  if (y.length === 0) return 0;
  const p1 = y.filter((v) => v === 1).length / y.length;
  return 1 - p1 * p1 - (1 - p1) * (1 - p1);
}

function buildTree(
  X: number[][],
  y: number[],
  depth: number,
  maxDepth: number,
  importances: number[],
  seedObj: { s: number },
): DecisionNode {
  const n = y.length;
  const ones = y.filter((v) => v === 1).length;
  if (depth >= maxDepth || n < 4 || ones === 0 || ones === n) {
    return { prediction: ones / Math.max(n, 1) >= 0.5 ? 1 : 0 };
  }

  const nFeatures = X[0]?.length ?? 0;
  let bestGain = 0;
  let bestFeat = -1;
  let bestThresh = 0;
  const parentGini = gini(y);

  for (let f = 0; f < nFeatures; f++) {
    const vals = Array.from(new Set(X.map((r) => r[f] ?? 0))).sort((a, b) => a - b);
    for (let i = 0; i < vals.length - 1; i++) {
      const thresh = (vals[i] + vals[i + 1]) / 2;
      const leftY: number[] = [];
      const rightY: number[] = [];
      for (let r = 0; r < n; r++) {
        if ((X[r][f] ?? 0) <= thresh) leftY.push(y[r]);
        else rightY.push(y[r]);
      }
      if (leftY.length === 0 || rightY.length === 0) continue;
      const gain =
        parentGini -
        (leftY.length / n) * gini(leftY) -
        (rightY.length / n) * gini(rightY);
      if (gain > bestGain) {
        bestGain = gain;
        bestFeat = f;
        bestThresh = thresh;
      }
    }
  }

  if (bestFeat === -1) {
    return { prediction: ones / n >= 0.5 ? 1 : 0 };
  }

  importances[bestFeat] += bestGain;
  const leftX: number[][] = [];
  const leftY: number[] = [];
  const rightX: number[][] = [];
  const rightY: number[] = [];
  for (let r = 0; r < n; r++) {
    if ((X[r][bestFeat] ?? 0) <= bestThresh) {
      leftX.push(X[r]);
      leftY.push(y[r]);
    } else {
      rightX.push(X[r]);
      rightY.push(y[r]);
    }
  }

  return {
    featureIndex: bestFeat,
    threshold: bestThresh,
    left: buildTree(leftX, leftY, depth + 1, maxDepth, importances, seedObj),
    right: buildTree(rightX, rightY, depth + 1, maxDepth, importances, seedObj),
  };
}

function predictTree(node: DecisionNode, row: number[]): number {
  if (node.prediction !== undefined) return node.prediction;
  const val = row[node.featureIndex ?? 0] ?? 0;
  return val <= (node.threshold ?? 0)
    ? predictTree(node.left!, row)
    : predictTree(node.right!, row);
}

export function trainRandomForest(
  X: number[][],
  y: number[],
  featureNames: string[],
  nTrees = 15,
  maxDepth = 4,
): TrainedRandomForest {
  const importances = new Array<number>(featureNames.length).fill(0);
  const trees: DecisionNode[] = [];
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let t = 0; t < nTrees; t++) {
    const sampleX: number[][] = [];
    const sampleY: number[] = [];
    for (let i = 0; i < X.length; i++) {
      const idx = Math.floor(nextRand() * X.length);
      sampleX.push(X[idx]);
      sampleY.push(y[idx]);
    }
    trees.push(buildTree(sampleX, sampleY, 0, maxDepth, importances, { s: seed }));
  }

  const totalImp = importances.reduce((a, b) => a + b, 0) || 1;
  return {
    featureNames,
    trees,
    featureImportances: featureNames
      .map((feature, i) => ({
        feature,
        importance: Number((importances[i] / totalImp).toFixed(4)),
      }))
      .sort((a, b) => b.importance - a.importance),
  };
}

export function predictRandomForest(model: TrainedRandomForest, row: number[]) {
  const votes = model.trees.map((t) => predictTree(t, row));
  const probability = Number((votes.reduce((a, b) => a + b, 0) / Math.max(votes.length, 1)).toFixed(4));
  return {
    probability,
    predictedLabel: probability >= 0.5 ? 1 : 0,
  };
}
