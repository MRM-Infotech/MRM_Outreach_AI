export interface TfidfClassifierModel {
  vocabulary: string[];
  idf: number[];
  classes: string[];
  weights: number[][];
  biases: number[];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function trainTfidfClassifier(
  texts: string[],
  labels: string[],
  epochs = 120,
  lr = 0.25,
): TfidfClassifierModel {
  const docs = texts.map(tokenize);
  const df = new Map<string, number>();
  for (const tokens of docs) {
    for (const tok of new Set(tokens)) {
      df.set(tok, (df.get(tok) ?? 0) + 1);
    }
  }
  const vocabulary = Array.from(df.keys()).slice(0, 200);
  const vocabIdx = new Map(vocabulary.map((w, i) => [w, i]));
  const N = Math.max(docs.length, 1);
  const idf = vocabulary.map((w) => Math.log((N + 1) / ((df.get(w) ?? 0) + 1)) + 1);

  const vectorize = (tokens: string[]) => {
    const vec = new Array<number>(vocabulary.length).fill(0);
    for (const t of tokens) {
      const idx = vocabIdx.get(t);
      if (idx !== undefined) vec[idx] += 1;
    }
    const len = Math.max(tokens.length, 1);
    return vec.map((tf, i) => (tf / len) * idf[i]);
  };

  const X = docs.map(vectorize);
  const classes = Array.from(new Set(labels));
  const weights = classes.map(() => new Array<number>(vocabulary.length).fill(0));
  const biases = new Array<number>(classes.length).fill(0);

  for (let ep = 0; ep < epochs; ep++) {
    for (let i = 0; i < X.length; i++) {
      const logits = classes.map((_, c) => {
        let z = biases[c];
        for (let j = 0; j < vocabulary.length; j++) z += weights[c][j] * X[i][j];
        return z;
      });
      const maxL = Math.max(...logits);
      const exps = logits.map((l) => Math.exp(l - maxL));
      const sumExp = exps.reduce((a, b) => a + b, 0) || 1;
      const probs = exps.map((e) => e / sumExp);

      const targetIdx = classes.indexOf(labels[i]);
      for (let c = 0; c < classes.length; c++) {
        const err = probs[c] - (c === targetIdx ? 1 : 0);
        biases[c] -= lr * err;
        for (let j = 0; j < vocabulary.length; j++) {
          weights[c][j] -= lr * err * X[i][j];
        }
      }
    }
  }

  return { vocabulary, idf, classes, weights, biases };
}

export function predictTfidfClassifier(model: TfidfClassifierModel, text: string) {
  const tokens = tokenize(text);
  const vocabIdx = new Map(model.vocabulary.map((w, i) => [w, i]));
  const vec = new Array<number>(model.vocabulary.length).fill(0);
  for (const t of tokens) {
    const idx = vocabIdx.get(t);
    if (idx !== undefined) vec[idx] += 1;
  }
  const len = Math.max(tokens.length, 1);
  const x = vec.map((tf, i) => (tf / len) * model.idf[i]);

  const logits = model.classes.map((_, c) => {
    let z = model.biases[c];
    for (let j = 0; j < model.vocabulary.length; j++) z += model.weights[c][j] * x[j];
    return z;
  });
  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxL));
  const sumExp = exps.reduce((a, b) => a + b, 0) || 1;
  const probs = exps.map((e) => e / sumExp);

  let bestIdx = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[bestIdx]) bestIdx = i;
  }
  return {
    predictedClass: model.classes[bestIdx] ?? 'UNKNOWN',
    confidence: Number((probs[bestIdx] ?? 0).toFixed(4)),
  };
}
