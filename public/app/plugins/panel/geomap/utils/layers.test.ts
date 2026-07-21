jest.mock('ol-mapbox-style', () => ({}));
jest.mock('geotiff', () => ({}));

import { VectorImage } from 'ol/layer';
import type BaseLayer from 'ol/layer/Base';
import LayerGroup from 'ol/layer/Group';
import VectorSource from 'ol/source/Vector';

import {
  type DataFrame,
  type DataQueryRequest,
  FieldType,
  LoadingState,
  type MapLayerHandler,
  type MapLayerOptions,
  type PanelData,
  type TimeRange,
} from '@grafana/data';

import { type MapLayerState } from '../types';

import { applyLayerFilter, getMapLayerState, registerLayerState } from './layers';

describe('applyLayerFilter', () => {
  const createDataFrame = (refId: string): DataFrame => ({
    refId,
    fields: [{ name: 'value', type: FieldType.number, values: [1, 2, 3], config: {} }],
    length: 3,
  });

  it('should apply filter when query exists and is visible', () => {
    const update = jest.fn();
    const handler: MapLayerHandler = {
      init: () => ({}) as BaseLayer,
      update,
    };
    const options: MapLayerOptions = {
      name: 'Test',
      type: 'markers',
      filterData: { id: 'byRefId', options: 'A' },
    };
    const panelData: PanelData = {
      series: [createDataFrame('A'), createDataFrame('B')],
      state: LoadingState.Done,
      timeRange: {} as TimeRange,
      request: { targets: [{ refId: 'A' }, { refId: 'B' }] } as DataQueryRequest,
    };

    applyLayerFilter(handler, options, panelData);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        series: [createDataFrame('A')],
      })
    );
  });

  it('should return empty series when query exists but is hidden', () => {
    const update = jest.fn();
    const handler: MapLayerHandler = {
      init: () => ({}) as BaseLayer,
      update,
    };
    const options: MapLayerOptions = {
      name: 'Test',
      type: 'markers',
      filterData: { id: 'byRefId', options: 'A' },
    };
    const panelData: PanelData = {
      series: [createDataFrame('B')],
      state: LoadingState.Done,
      timeRange: {} as TimeRange,
      request: { targets: [{ refId: 'A', hide: true }, { refId: 'B' }] } as DataQueryRequest,
    };

    applyLayerFilter(handler, options, panelData);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        series: [],
      })
    );
  });

  it('should not apply filter when query does not exist', () => {
    const update = jest.fn();
    const handler: MapLayerHandler = {
      init: () => ({}) as BaseLayer,
      update,
    };
    const options: MapLayerOptions = {
      name: 'Test',
      type: 'markers',
      filterData: { id: 'byRefId', options: 'C' },
    };
    const panelData: PanelData = {
      series: [createDataFrame('A'), createDataFrame('B')],
      state: LoadingState.Done,
      timeRange: {} as TimeRange,
      request: { targets: [{ refId: 'A' }, { refId: 'B' }] } as DataQueryRequest,
    };

    applyLayerFilter(handler, options, panelData);

    expect(update).toHaveBeenCalledWith(panelData);
  });

  it('should pass through all data when no filter is configured', () => {
    const update = jest.fn();
    const handler: MapLayerHandler = {
      init: () => ({}) as BaseLayer,
      update,
    };
    const options: MapLayerOptions = {
      name: 'Test',
      type: 'markers',
    };
    const panelData: PanelData = {
      series: [createDataFrame('A'), createDataFrame('B')],
      state: LoadingState.Done,
      timeRange: {} as TimeRange,
    };

    applyLayerFilter(handler, options, panelData);

    expect(update).toHaveBeenCalledWith(panelData);
  });
});

describe('registerLayerState', () => {
  it('registers state for a LayerGroup and ALL of its children, including vector layers', () => {
    // The markers layer renders lines/polygons (e.g. geojson geometry-source mode)
    // on a VectorImage layer inside its group. Hover hit-testing resolves state via
    // the inner layer, so the vector child must map to the group's state — otherwise
    // the tooltip never opens for polygons.
    const vectorChild = new VectorImage({ source: new VectorSource() });
    const otherChild = new VectorImage({ source: new VectorSource() });
    const group = new LayerGroup({ layers: [vectorChild, otherChild] });
    const state = { options: { tooltip: true } } as unknown as MapLayerState;

    registerLayerState(group, state);

    expect(getMapLayerState(group)).toBe(state);
    expect(getMapLayerState(vectorChild)).toBe(state);
    expect(getMapLayerState(otherChild)).toBe(state);
  });

  it('registers children added to the group AFTER registration', () => {
    // The markers layer adds its vector (polygon) child to the group only once
    // data arrives, which happens after registerLayerState runs. That later child
    // must still resolve to the group's state, or hover hit-testing finds the
    // polygon but getMapLayerState returns undefined and no tooltip opens.
    const group = new LayerGroup({ layers: [] });
    const state = { options: { tooltip: true } } as unknown as MapLayerState;

    registerLayerState(group, state);

    const lateChild = new VectorImage({ source: new VectorSource() });
    group.getLayers().push(lateChild);

    expect(getMapLayerState(lateChild)).toBe(state);
  });
});
