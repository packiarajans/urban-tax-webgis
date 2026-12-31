// Property-tax calculation lives on the server, never in the browser.
// This is a simple, transparent model you can refine with your municipality's rules.
//
//   tax = built_up_area (m²) × base_rate × usage_factor × zone_rate_factor
//
// Adjust base_rate and factors to match the local Annual Rental Value / capital-value
// system you are implementing.

const BASE_RATE_PER_SQM = 50; // currency units per m² per year (example)

const USAGE_FACTOR: Record<string, number> = {
  residential: 1.0,
  commercial: 2.0,
  industrial: 1.75,
  vacant: 0.5,
};

export interface TaxInput {
  builtUpArea: number;
  usageType: string;
  zoneRateFactor: number; // from zones.rate_factor
}

export function calculateTax(input: TaxInput): number {
  const usage = USAGE_FACTOR[input.usageType] ?? 1.0;
  const tax = input.builtUpArea * BASE_RATE_PER_SQM * usage * input.zoneRateFactor;
  return Math.round(tax * 100) / 100;
}
