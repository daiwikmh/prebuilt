const FT_TO_M = 0.3048;
const SQFT_TO_SQM = 0.09290304;

export interface PromptHints {
  normalised: string;
  bedrooms?: number;
  bathrooms?: number;
  hasHall: boolean;
  numbers: string[];
  vague: boolean;
}

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function normaliseUnits(text: string): string {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*(?:sq\.?\s?ft|sqft|square feet|ft2|ft²)/gi, (_, n) => `${round(Number(n) * SQFT_TO_SQM)} m²`)
    .replace(/(\d+(?:\.\d+)?)\s*(?:sq\.?\s?m|sqm|square met(?:er|re)s?|m2)\b/gi, (_, n) => `${n} m²`)
    .replace(/(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')(?![a-z²])/gi, (_, n) => `${round(Number(n) * FT_TO_M)} m`);
}

export function preprocess(prompt: string): PromptHints {
  const normalised = normaliseUnits(prompt.trim());
  const bhk = normalised.match(/(\d+)\s*-?\s*bhk/i);
  const beds = normalised.match(/(\d+)\s*-?\s*bed(?:room)?s?\b/i);
  const baths = normalised.match(/(\d+)\s*-?\s*bath(?:room)?s?\b/i);
  const numbers = [...normalised.matchAll(/\d+(?:\.\d+)?\s*(?:m²|m)\b/g)].map((m) => m[0]);
  const bedrooms = bhk ? Number(bhk[1]) : beds ? Number(beds[1]) : undefined;
  const bathrooms = baths ? Number(baths[1]) : undefined;
  const hasHall = Boolean(bhk);
  const vague = bedrooms === undefined && bathrooms === undefined && numbers.length === 0;
  return { normalised, bedrooms, bathrooms, hasHall, numbers, vague };
}

export function describeHints(hints: PromptHints): string {
  const parts: string[] = [];
  if (hints.bedrooms !== undefined) parts.push(`bedrooms=${hints.bedrooms}`);
  if (hints.bathrooms !== undefined) parts.push(`bathrooms=${hints.bathrooms}`);
  if (hints.hasHall) parts.push("BHK implies one living room and one kitchen");
  if (hints.numbers.length) parts.push(`explicit dimensions: ${hints.numbers.join(", ")}`);
  return parts.join("; ");
}
