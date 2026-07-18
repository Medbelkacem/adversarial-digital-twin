// ---------------------------------------------------------------------------
// Canonical model catalog — single source of truth for the ML model zoo.
//
// The backend `/train` endpoint and registry key models by snake_case IDs
// (random_forest, cnn, …). The UI shows human labels. Keeping both here (and
// sending IDs over the wire) prevents the display-name-vs-id drift that
// silently produces zeroed metrics against the live backend.
// ---------------------------------------------------------------------------
export type ModelFamily = "classical" | "anomaly" | "deep";

export interface ModelInfo {
  id: string; // exact backend id sent to /train
  label: string; // display label
  family: ModelFamily;
  needsTorch?: boolean; // deep nets require the optional PyTorch stack
}

export const MODEL_CATALOG: ModelInfo[] = [
  { id: "random_forest", label: "Random Forest", family: "classical" },
  { id: "extra_trees", label: "Extra Trees", family: "classical" },
  { id: "gradient_boosting", label: "Gradient Boosting", family: "classical" },
  { id: "logistic_regression", label: "Logistic Regression", family: "classical" },
  { id: "mlp", label: "MLP Neural Net", family: "classical" },
  { id: "isolation_forest", label: "Isolation Forest", family: "anomaly" },
  { id: "one_class_svm", label: "One-Class SVM", family: "anomaly" },
  { id: "cnn", label: "1D-CNN", family: "deep", needsTorch: true },
  { id: "lstm", label: "LSTM", family: "deep", needsTorch: true },
  { id: "transformer", label: "Transformer", family: "deep", needsTorch: true },
  { id: "tcn", label: "TCN", family: "deep", needsTorch: true },
  { id: "autoencoder", label: "AutoEncoder", family: "deep", needsTorch: true },
];

/** Models that run against a core-only backend (no PyTorch) — safe defaults. */
export const DEFAULT_TRAIN_MODEL_IDS = MODEL_CATALOG.filter((m) => !m.needsTorch).map((m) => m.id);

const LABEL_BY_ID: Record<string, string> = Object.fromEntries(MODEL_CATALOG.map((m) => [m.id, m.label]));
const INFO_BY_ID: Record<string, ModelInfo> = Object.fromEntries(MODEL_CATALOG.map((m) => [m.id, m]));

/** id → display label; passes through unknown values (e.g. already-pretty mock names). */
export function prettyModel(idOrLabel: string): string {
  return LABEL_BY_ID[idOrLabel] ?? idOrLabel;
}

export function modelInfo(id: string): ModelInfo | undefined {
  return INFO_BY_ID[id];
}

/** Human label for a registry `kind`/`type` token. */
export function familyLabel(kind: string): string {
  switch (kind) {
    case "classifier":
    case "classical":
    case "classical-ml":
      return "Classical ML";
    case "deep":
    case "deep-learning":
      return "Deep Learning";
    case "anomaly":
      return "Anomaly Detector";
    case "autoencoder":
      return "AutoEncoder";
    default:
      return kind || "—";
  }
}
