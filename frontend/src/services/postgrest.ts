import type {
  Property, PropertyFull, Building, Owner, Exemption, Valuation,
  PropertyOwner, Ward, BillingRow, WardCollection, ZoneCollection,
  MonthlyCollection, UsageMix, StatusMix, DefaulterFull,
  WardGeoRow, ParcelGeoRow, RegionCollection, ReportDetailRow, AuthState,
} from '../types';

// PostgREST is the main data API: login, reads, RLS-guarded writes.
const PGRST = import.meta.env.VITE_POSTGREST_URL as string;

let token: string | null = null;
export const setToken = (t: string | null) => { token = t; };
export const getToken = () => token;

async function pgrst<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${PGRST}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`PostgREST ${res.status}: ${await res.text()}`);
  // 204 (typical for DELETE / PATCH without return=representation) has no body.
  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as unknown as T;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// Small helpers to keep write calls uniform.
const rep = { Prefer: 'return=representation' };

export const data = {
  async login(username: string, password: string): Promise<AuthState> {
    const out = await pgrst<AuthState>('/rpc/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(out.token);
    return out;
  },

  // ---- lookups ----
  wards: () => pgrst<Ward[]>('/wards?select=ward_id,name,ward_no&order=ward_id'),
  zones: () => pgrst<any[]>('/zones?select=zone_id,name,rate_factor&order=zone_id'),

  // ---- properties ----
  listProperties: (q = '') =>
    pgrst<Property[]>(`/properties?select=property_id,upic,owner_name,usage_type,ward_id,locality_class,built_up_area${q ? `&${q}` : ''}&order=property_id`),

  getProperty: async (id: string): Promise<Property | undefined> => {
    const rows = await pgrst<Property[]>(`/properties?property_id=eq.${encodeURIComponent(id)}`);
    return rows[0];
  },

  getPropertyFull: async (id: string): Promise<PropertyFull | undefined> => {
    const rows = await pgrst<PropertyFull[]>(`/property_full?property_id=eq.${encodeURIComponent(id)}`);
    return rows[0];
  },

  createProperty: (p: {
    property_id: string; owner_name?: string; address?: string; street?: string;
    ward_id?: number | null; zone_id?: number | null; usage_type?: string;
    built_up_area?: number | null; plot_area?: number | null;
    upic?: string; locality_class?: string; lat?: number; lng?: number;
  }) =>
    pgrst<Property>('/rpc/add_property', {
      method: 'POST',
      headers: rep,
      body: JSON.stringify({
        p_property_id: p.property_id,
        p_owner_name: p.owner_name ?? null,
        p_address: p.address ?? null,
        p_street: p.street ?? null,
        p_ward_id: p.ward_id ?? null,
        p_zone_id: p.zone_id ?? null,
        p_usage_type: p.usage_type ?? 'residential',
        p_built_up_area: p.built_up_area ?? null,
        p_plot_area: p.plot_area ?? null,
        p_upic: p.upic ?? null,
        p_locality_class: p.locality_class ?? null,
        p_lat: p.lat ?? null,
        p_lng: p.lng ?? null,
      }),
    }),

  updateProperty: (id: string, patch: Partial<Property>) =>
    pgrst<Property[]>(`/properties?property_id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH', headers: rep, body: JSON.stringify(patch),
    }),

  deleteProperty: (id: string) =>
    pgrst<void>(`/properties?property_id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // ---- buildings ----
  buildings: (propertyId: string) =>
    pgrst<Building[]>(`/buildings?property_id=eq.${encodeURIComponent(propertyId)}&order=building_id`),
  createBuilding: (b: Partial<Building>) =>
    pgrst<Building[]>('/buildings', { method: 'POST', headers: rep, body: JSON.stringify(b) }),
  updateBuilding: (id: number, patch: Partial<Building>) =>
    pgrst<Building[]>(`/buildings?building_id=eq.${id}`, { method: 'PATCH', headers: rep, body: JSON.stringify(patch) }),
  deleteBuilding: (id: number) =>
    pgrst<void>(`/buildings?building_id=eq.${id}`, { method: 'DELETE' }),

  // ---- owners (global registry) ----
  allOwners: () => pgrst<Owner[]>('/owners?order=name'),
  createOwner: (o: Partial<Owner>) =>
    pgrst<Owner[]>('/owners', { method: 'POST', headers: rep, body: JSON.stringify(o) }),
  updateOwner: (id: number, patch: Partial<Owner>) =>
    pgrst<Owner[]>(`/owners?owner_id=eq.${id}`, { method: 'PATCH', headers: rep, body: JSON.stringify(patch) }),
  deleteOwner: (id: number) =>
    pgrst<void>(`/owners?owner_id=eq.${id}`, { method: 'DELETE' }),

  // ---- property_owners (ownership link, per property) ----
  ownersFor: (propertyId: string) =>
    pgrst<PropertyOwner[]>(`/property_owners?select=*,owners(*)&property_id=eq.${encodeURIComponent(propertyId)}&order=id`),
  createPropertyOwner: (po: Partial<PropertyOwner>) =>
    pgrst<PropertyOwner[]>('/property_owners', { method: 'POST', headers: rep, body: JSON.stringify(po) }),
  updatePropertyOwner: (id: number, patch: Partial<PropertyOwner>) =>
    pgrst<PropertyOwner[]>(`/property_owners?id=eq.${id}`, { method: 'PATCH', headers: rep, body: JSON.stringify(patch) }),
  deletePropertyOwner: (id: number) =>
    pgrst<void>(`/property_owners?id=eq.${id}`, { method: 'DELETE' }),

  // ---- exemptions ----
  exemptions: (propertyId: string) =>
    pgrst<Exemption[]>(`/exemptions?property_id=eq.${encodeURIComponent(propertyId)}&order=exemption_id`),
  createExemption: (e: Partial<Exemption>) =>
    pgrst<Exemption[]>('/exemptions', { method: 'POST', headers: rep, body: JSON.stringify(e) }),
  updateExemption: (id: number, patch: Partial<Exemption>) =>
    pgrst<Exemption[]>(`/exemptions?exemption_id=eq.${id}`, { method: 'PATCH', headers: rep, body: JSON.stringify(patch) }),
  deleteExemption: (id: number) =>
    pgrst<void>(`/exemptions?exemption_id=eq.${id}`, { method: 'DELETE' }),

  // ---- valuations ----
  valuations: (propertyId: string) =>
    pgrst<Valuation[]>(`/valuations?property_id=eq.${encodeURIComponent(propertyId)}&order=financial_year.desc`),
  createValuation: (v: Partial<Valuation>) =>
    pgrst<Valuation[]>('/valuations', { method: 'POST', headers: rep, body: JSON.stringify(v) }),
  updateValuation: (id: number, patch: Partial<Valuation>) =>
    pgrst<Valuation[]>(`/valuations?valuation_id=eq.${id}`, { method: 'PATCH', headers: rep, body: JSON.stringify(patch) }),
  deleteValuation: (id: number) =>
    pgrst<void>(`/valuations?valuation_id=eq.${id}`, { method: 'DELETE' }),

  // ---- billing + reports ----
  billing: () => pgrst<BillingRow[]>('/billing_ledger'),
  collectionByWard: () => pgrst<WardCollection[]>('/report_collection_by_ward'),
  defaulters: () => pgrst<Property[]>('/report_defaulters'),
  defaultersFull: () => pgrst<DefaulterFull[]>('/report_defaulters_full'),

  // ---- map GeoJSON feeds ----
  wardsGeojson: () => pgrst<WardGeoRow[]>('/wards_geojson'),
  propertiesGeojson: () => pgrst<ParcelGeoRow[]>('/properties_geojson'),

  // ---- dashboard aggregates (see 12_dashboard_views.sql) ----
  collectionByZone: () => pgrst<ZoneCollection[]>('/report_collection_by_zone'),
  collectionByRegion: () => pgrst<RegionCollection[]>('/report_collection_by_region'),
  reportDetail: () => pgrst<ReportDetailRow[]>('/report_assessment_detail'),
  collectionMonthly: () => pgrst<MonthlyCollection[]>('/report_collection_monthly'),
  usageMix: () => pgrst<UsageMix[]>('/report_usage_mix'),
  statusMix: () => pgrst<StatusMix[]>('/report_status_mix'),

  // ---- admin ----
  updateZoneRate: (zoneId: number, rate_factor: number) =>
    pgrst<any[]>(`/zones?zone_id=eq.${zoneId}`, {
      method: 'PATCH', headers: rep, body: JSON.stringify({ rate_factor }),
    }),
};
