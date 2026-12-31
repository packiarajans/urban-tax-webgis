export type UsageType = 'residential' | 'commercial' | 'industrial' | 'institutional' | 'vacant';
export type Role = 'viewer' | 'assessor' | 'admin';
export type TaxStatus = 'unpaid' | 'partial' | 'paid';

export interface Property {
  property_id: string;
  upic?: string | null;
  owner_name: string | null;
  address: string | null;
  street?: string | null;
  locality_class?: string | null;
  ward_id: number | null;
  zone_id: number | null;
  usage_type: UsageType;
  built_up_area: number | null;
  plot_area: number | null;
  dist_major_road_m?: number | null;
  dist_transit_hub_m?: number | null;
  dist_amenity_m?: number | null;
  water_conn_no?: string | null;
  electricity_conn_no?: string | null;
  // joined (property_full / latest assessment)
  financial_year?: string;
  tax_year?: string;
  tax_amount?: number;
  arrears?: number;
  penalty?: number;
  paid_amount?: number;
  due_amount?: number;
  status?: TaxStatus;
}

export interface PropertyFull extends Property {
  ward_name?: string;
  zone_name?: string;
  rate_factor?: number;
  current_owner?: string;
  contact_phone?: string;
  contact_email?: string;
  ownership_type?: string;
  title_deed_no?: string;
  registration_date?: string;
  val_year?: string;
  uav?: number;
  arv?: number;
  capital_value?: number;
}

export interface Ward {
  ward_id: number;
  name: string;
  ward_no?: string | null;
}

export interface Building {
  building_id: number;
  property_id: string;
  carpet_area?: number | null;
  built_up_area?: number | null;
  plinth_area?: number | null;
  floors?: number | null;
  structure_type?: string | null;
  year_built?: number | null;
  condition?: string | null;
  occupancy?: string | null;
  usage_type?: string | null;
}

export interface Owner {
  owner_id: number;
  name: string;
  contact_phone?: string | null;
  contact_email?: string | null;
  govt_tax_id?: string | null;
}

// property_owners link row; when selected with owners(*) the joined owner is nested.
export interface PropertyOwner {
  id: number;
  property_id: string;
  owner_id: number;
  ownership_type?: string | null;
  share_pct?: number | null;
  title_deed_no?: string | null;
  registration_date?: string | null;
  encumbrance?: string | null;
  is_current: boolean;
  owners?: Owner;
}

export interface Exemption {
  exemption_id: number;
  property_id: string;
  kind: string;
  percent?: number | null;
  valid_from?: string | null;
  valid_to?: string | null;
  notes?: string | null;
}

export interface Valuation {
  valuation_id: number;
  property_id: string;
  financial_year: string;
  uav?: number | null;
  arv?: number | null;
  capital_value?: number | null;
  method?: string | null;
}

export interface BillingRow {
  assessment_id: number;
  property_id: string;
  owner_name: string;
  ward_id: number;
  financial_year: string;
  tax_amount: number;
  arrears: number;
  penalty: number;
  paid_amount: number;
  net_due: number;
  status: TaxStatus;
}

export interface WardCollection {
  ward_id: number;
  name: string;
  demand: number;
  collected: number;
  outstanding: number;
  properties?: number;
  area_sqkm?: number | null;
}

export interface ZoneCollection {
  zone_id: number;
  name: string;
  demand: number;
  collected: number;
  outstanding: number;
  properties?: number;
  area_sqkm?: number | null;
}

export interface RegionCollection {
  region: 'North' | 'East' | 'West' | 'South' | string;
  properties: number;
  demand: number;
  collected: number;
  outstanding: number;
}

export interface MonthlyCollection {
  month: string;        // 'YYYY-MM'
  collected: number;
  payments: number;
}

export interface UsageMix {
  usage_type: string;
  n: number;
}

export interface StatusMix {
  status: TaxStatus;
  n: number;
  due: number;
}

export interface DefaulterFull {
  assessment_id: number;
  property_id: string;
  upic?: string | null;
  address?: string | null;
  ward_id: number | null;
  ward_name?: string | null;
  financial_year: string;
  tax_amount: number;
  arrears: number;
  penalty: number;
  paid_amount: number;
  net_due: number;
  status: TaxStatus;
  owner_name: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
}

export interface ReportDetailRow {
  assessment_id: number;
  property_id: string;
  owner_name: string | null;
  usage_type: string;
  ward_id: number | null;
  ward_name: string | null;
  zone_id: number | null;
  zone_name: string | null;
  region: string;
  financial_year: string;
  tax_amount: number;
  arrears: number;
  penalty: number;
  paid_amount: number;
  due_amount: number;
  status: TaxStatus;
}

export interface WardGeoRow {
  ward_id: number;
  name: string;
  ward_no?: string | null;
  geometry: any;   // GeoJSON geometry
}

export interface ParcelGeoRow {
  property_id: string;
  owner_name: string | null;
  usage_type: string;
  ward_id: number | null;
  geometry: any;   // GeoJSON geometry
}

export interface AuthState {
  token: string;
  user: { username: string; role: Role };
}
