// Helpers to build GeoServer URLs for the MapLibre map.
const GS = import.meta.env.VITE_GEOSERVER_URL as string;
const WS = import.meta.env.VITE_GEOSERVER_WORKSPACE as string;

// WMS tile template for a raster layer (parcels rendered by GeoServer SLD).
// IMPORTANT: the {bbox-epsg-3857} token must stay literal (not URL-encoded) so
// MapLibre can substitute each tile's extent — so it is appended raw, after the
// URLSearchParams-encoded part.
export function wmsTileUrl(layer: string): string {
  const params = new URLSearchParams({
    service: 'WMS', version: '1.1.1', request: 'GetMap',
    layers: `${WS}:${layer}`, styles: '', format: 'image/png',
    transparent: 'true', srs: 'EPSG:3857', width: '256', height: '256',
  });
  return `${GS}/${WS}/wms?${params.toString()}&bbox={bbox-epsg-3857}`;
}

// WFS GeoJSON URL (vector features for interaction / editing).
export function wfsGeoJsonUrl(layer: string): string {
  const params = new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature',
    typeNames: `${WS}:${layer}`, outputFormat: 'application/json', srsName: 'EPSG:4326',
  });
  return `${GS}/${WS}/wfs?${params.toString()}`;
}

// WMS GetFeatureInfo — identify the parcel under a click (EPSG:4326, WMS 1.1.1).
export function featureInfoUrl(opts: {
  layer: string; bbox: string; width: number; height: number; x: number; y: number;
}): string {
  const params = new URLSearchParams({
    service: 'WMS', version: '1.1.1', request: 'GetFeatureInfo',
    layers: `${WS}:${opts.layer}`, query_layers: `${WS}:${opts.layer}`,
    info_format: 'application/json', srs: 'EPSG:4326',
    bbox: opts.bbox, width: String(opts.width), height: String(opts.height),
    x: String(opts.x), y: String(opts.y), feature_count: '1',
  });
  return `${GS}/${WS}/wms?${params.toString()}`;
}
