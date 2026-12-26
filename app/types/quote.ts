// Still used by the editorial benchmark editor.
export type QuoteQuestion = { question: string; why: string };

export type QuoteCategory = { unitId: string; categoryId: string; label: string };
export type QuoteRow = { item: string; qty: string; cost: string; serviceId?: string };
export type QuoteInput = { unitId: string; categoryId: string; state?: string; rows: QuoteRow[] };

export type Match = {
  id: string;
  categoryId: string;
  category: string;
  name: string;
  confidence: number;
};

// All amounts returned by Price Check are integer US cents.
export type Range = { low: number; high: number };
export type History = Range & {
  median: number;
  count: number;
  from: string;
  to: string;
  limited: boolean;
  state?: string;
};
export type QuoteLine = {
  item: string;
  qty: number;
  cost: number;
  choices: Match[];
  match?: Match;
  selected: boolean;
  history?: History;
};
export type Comparison = {
  lines: QuoteLine[];
  subtotal: number;
  compared: number;
  combined: Range | null;
  proUrl: string;
  months: number;
  minimum: number;
};
export type QuoteCheckResult = ({ ok: true } & Comparison) | { ok: false; error: string };
