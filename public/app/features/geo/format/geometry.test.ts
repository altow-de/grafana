import { Polygon } from 'ol/geom';

import { Field, FieldType } from '@grafana/data';

import { geometryFieldFromGeoJSON } from './geometry';

describe('geometryFieldFromGeoJSON', () => {
  it('parses GeoJSON geometry strings into a geo field', () => {
    const field: Field<string> = {
      name: 'geojson',
      type: FieldType.string,
      values: ['{"type":"Polygon","coordinates":[[[0,0],[0,1],[1,1],[1,0],[0,0]]]}'],
      config: {},
    };

    const out = geometryFieldFromGeoJSON(field);

    expect(out.type).toBe(FieldType.geo);
    expect(out.values).toHaveLength(1);
    expect(out.values[0]).toBeInstanceOf(Polygon);
  });

  it('reprojects coordinates from EPSG:4326 to EPSG:3857', () => {
    const field: Field<string> = {
      name: 'geojson',
      type: FieldType.string,
      values: ['{"type":"Point","coordinates":[10,0]}'],
      config: {},
    };

    const out = geometryFieldFromGeoJSON(field);
    const [x] = (out.values[0] as Polygon).getFirstCoordinate();

    // lon 10° in EPSG:3857 is ~1113194.9 m; an un-reprojected value would be 10.
    expect(x).toBeCloseTo(1113194.9, 0);
  });

  it('returns undefined for null and unparseable entries without throwing', () => {
    const field: Field<string> = {
      name: 'geojson',
      type: FieldType.string,
      values: ['not valid json', null as unknown as string],
      config: {},
    };

    const out = geometryFieldFromGeoJSON(field);

    expect(out.values).toHaveLength(2);
    expect(out.values[0]).toBeUndefined();
    expect(out.values[1]).toBeUndefined();
  });
});
