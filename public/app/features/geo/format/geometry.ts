import GeoJSON from 'ol/format/GeoJSON';
import { Geometry } from 'ol/geom';

import { Field, FieldType } from '@grafana/data';

import { hiddenTooltipField } from './utils';

const DATA_PROJECTION = 'EPSG:4326';
const FEATURE_PROJECTION = 'EPSG:3857';

/**
 * Build a geometry field from a string field whose values are GeoJSON geometry
 * (e.g. produced by PostGIS `ST_AsGeoJSON()`). Unparseable or null entries
 * become `undefined` so a single bad row does not break the whole layer.
 */
export function geometryFieldFromGeoJSON(field: Field<string>): Field<Geometry | undefined> {
  const format = new GeoJSON();
  const values = field.values.map((v) => {
    if (v == null) {
      return undefined;
    }
    try {
      return format.readGeometry(v, {
        dataProjection: DATA_PROJECTION,
        featureProjection: FEATURE_PROJECTION,
      });
    } catch {
      return undefined;
    }
  });

  return {
    name: field.name ?? 'Geometry',
    type: FieldType.geo,
    values,
    config: hiddenTooltipField,
  };
}
