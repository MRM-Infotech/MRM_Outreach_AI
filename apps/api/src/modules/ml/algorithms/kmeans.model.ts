export interface KMeansResult {
  k: number;
  assignments: number[];
  centroids: number[][];
  silhouetteScore: number;
}

function distSq(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    sum += d * d;
  }
  return sum;
}

export function runKMeans(X: number[][], k = 3, maxIter = 40): KMeansResult {
  if (X.length === 0) {
    return { k: 0, assignments: [], centroids: [], silhouetteScore: 0 };
  }
  const actualK = Math.min(Math.max(k, 1), X.length);
  const dim = X[0].length;
  let centroids = X.slice(0, actualK).map((r) => [...r]);
  let assignments = new Array<number>(X.length).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (let i = 0; i < X.length; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const d = distSq(X[i], centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }

    const sums = Array.from({ length: actualK }, () => new Array<number>(dim).fill(0));
    const counts = new Array<number>(actualK).fill(0);
    for (let i = 0; i < X.length; i++) {
      const c = assignments[i];
      counts[c]++;
      for (let j = 0; j < dim; j++) sums[c][j] += X[i][j] ?? 0;
    }
    centroids = sums.map((s, c) =>
      counts[c] > 0 ? s.map((v) => v / counts[c]) : centroids[c],
    );
    if (!changed) break;
  }

  let silhouetteSum = 0;
  if (actualK > 1 && X.length > actualK) {
    for (let i = 0; i < X.length; i++) {
      const own = assignments[i];
      let aSum = 0;
      let aCount = 0;
      const bSums = new Array<number>(actualK).fill(0);
      const bCounts = new Array<number>(actualK).fill(0);
      for (let j = 0; j < X.length; j++) {
        if (i === j) continue;
        const d = Math.sqrt(distSq(X[i], X[j]));
        if (assignments[j] === own) {
          aSum += d;
          aCount++;
        } else {
          bSums[assignments[j]] += d;
          bCounts[assignments[j]]++;
        }
      }
      const a = aCount > 0 ? aSum / aCount : 0;
      let b = Infinity;
      for (let c = 0; c < actualK; c++) {
        if (c !== own && bCounts[c] > 0) {
          b = Math.min(b, bSums[c] / bCounts[c]);
        }
      }
      if (b < Infinity) {
        silhouetteSum += (b - a) / Math.max(a, b, 1e-9);
      }
    }
  }

  return {
    k: actualK,
    assignments,
    centroids,
    silhouetteScore: Number((silhouetteSum / Math.max(X.length, 1)).toFixed(4)),
  };
}
