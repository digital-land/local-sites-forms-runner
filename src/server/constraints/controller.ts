import { QuestionPageController } from "@defra/forms-engine-plugin/controllers/index.js";
import Wreck from "@hapi/wreck";

import { config } from "~/src/config/config.js";

const EMPTY_FEATURE_COLLECTION = { type: "FeatureCollection", features: [] };

/**
 * Build a WKT POLYGON string from the GeospatialField features stored in state.
 * Each feature geometry is GeoJSON Polygon with coordinates[0] = outer ring of
 * [lng, lat] pairs (already closed). Returns null when no usable polygon exists.
 */
function featuresToWktPolygon(features) {
  if (!Array.isArray(features)) {
    return null;
  }

  const polygon = features.find(
    (feature) => feature?.geometry?.type === "Polygon"
  );

  const ring = polygon?.geometry?.coordinates?.[0];

  if (!Array.isArray(ring) || ring.length < 4) {
    return null;
  }

  const points = ring
    .map(([lng, lat]) => `${lng} ${lat}`)
    .join(", ");

  return `POLYGON ((${points}))`;
}

export class ConstraintsPageController extends QuestionPageController {

  makeGetRouteHandler() {

    return async (request, context, h) => {
      const features = context.state?.DzYjCS;
      const wkt = featuresToWktPolygon(features);

      // The drawn site boundary, as a GeoJSON FeatureCollection, for the map.
      const siteGeoJSON = {
        type: "FeatureCollection",
        features: Array.isArray(features) ? features : [],
      };

      if (!wkt) {
        request.logger.warn(
          "No site polygon found in state — skipping planning data lookup"
        );
        return h.view("constraints/index", {
          data: { payload: EMPTY_FEATURE_COLLECTION, siteGeoJSON },
        });
      }

      const params = new URLSearchParams();
      params.set("geometry", wkt);
      params.set("geometry_relation", "intersects");
      params.set("period", "current");
      for (const dataset of config.get("planningData.datasets")) {
        params.append("dataset", dataset);
      }
      params.set("limit", "500");

      const url = `${config.get("planningData.entityUrl")}?${params.toString()}`;

      try {
        // entity.geojson returns a GeoJSON FeatureCollection — ready for both the
        // list (features[].properties.name) and the MapLibre overlay.
        const { payload } = await Wreck.get(url, { json: true });
        return h.view("constraints/index", {
          data: { payload, siteGeoJSON },
        });
      } catch (error) {
        request.logger.error(
          error,
          "Failed to fetch constraints from planning.data.gov.uk"
        );
        return h.view("constraints/index", {
          data: { payload: EMPTY_FEATURE_COLLECTION, siteGeoJSON },
        });
      }
    };
  }

}
