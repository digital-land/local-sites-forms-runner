import { QuestionPageController } from "@defra/forms-engine-plugin/controllers/index.js";
import Wreck from "@hapi/wreck";

import { config } from "~/src/config/config.js";
import { getConstraintMeta, getDatasetSlugs } from "~/src/server/constraints/metadata.js";

const EMPTY_FEATURE_COLLECTION = { type: "FeatureCollection", features: [] };

const NO_CONSTRAINTS_PATH = "/call-for-sites/no-constraints";
const NEXT_PATH = "/call-for-sites/what-is-site-currently-used-for";
const SAVE_AND_EXIT = "save-and-exit";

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

  const points = ring.map(([lng, lat]) => `${lng} ${lat}`).join(", ");

  return `POLYGON ((${points}))`;
}

/**
 * Group an entity.geojson FeatureCollection by dataset slug into the shape the
 * list template + the per-constraint question pages consume.
 * @returns array of { slug, names: string[] }
 */
function groupByDataset(featureCollection) {
  const groups = new Map();

  for (const feature of featureCollection?.features ?? []) {
    const props = feature?.properties ?? {};
    const slug = props.dataset;
    if (!slug) {
      continue;
    }

    const meta = getConstraintMeta(slug);
    const value =
      props[meta.valueField] || props.name || props.reference || slug;

    if (!groups.has(slug)) {
      groups.set(slug, { slug, names: [] });
    }
    groups.get(slug).names.push(String(value));
  }

  return Array.from(groups.values());
}

/**
 * Fetch the constraints intersecting the drawn site as a GeoJSON FeatureCollection,
 * grouped by dataset. Returns empty results when there is no polygon or on error.
 */
async function fetchConstraints(request, features) {
  const wkt = featuresToWktPolygon(features);

  if (!wkt) {
    request.logger.warn(
      "No site polygon found in state — skipping planning data lookup"
    );
    return { featureCollection: EMPTY_FEATURE_COLLECTION, groups: [], error: false };
  }

  const params = new URLSearchParams();
  params.set("geometry", wkt);
  params.set("geometry_relation", "intersects");
  params.set("period", "current");
  for (const slug of getDatasetSlugs()) {
    params.append("dataset", slug);
  }
  params.set("limit", "500");

  const url = `${config.get("planningData.entityUrl")}?${params.toString()}`;

  try {
    const { payload } = await Wreck.get(url, { json: true });
    return {
      featureCollection: payload,
      groups: groupByDataset(payload),
      error: false,
    };
  } catch (error) {
    request.logger.error(
      error,
      "Failed to fetch constraints from planning.data.gov.uk"
    );
    return { featureCollection: EMPTY_FEATURE_COLLECTION, groups: [], error: true };
  }
}

/**
 * Attach Completed/Incomplete status and the question-page link to each group,
 * based on answers stored in state.constraintMitigation.
 */
function decorateGroups(groups, mitigation) {
  return groups.map((group) => {
    const answer = mitigation[group.slug];
    // "No" completes immediately; "Yes" only once a mitigation detail is given
    // on the second screen.
    const completed = Boolean(
      answer && (answer.mitigate === "no" || answer.detail)
    );
    return {
      ...group,
      status: completed ? "Completed" : "Incomplete",
      href: `/call-for-sites/constraint-question?type=${encodeURIComponent(group.slug)}`,
    };
  });
}

/**
 * Flatten grouped constraints into one list row per individual constraint. Rows
 * of the same type share the same status and link to the same (grouped) question
 * page.
 */
function toRows(decorated) {
  return decorated.flatMap((group) =>
    group.names.map((name) => ({
      name,
      status: group.status,
      href: group.href,
    }))
  );
}

function getCacheService(request) {
  return request.server.plugins["forms-engine-plugin"]?.cacheService;
}

const BACK_LINK = { text: "Back", href: "/call-for-sites/find-the-new-site" };
const API_ERROR =
  "We could not retrieve constraints right now. Try again later.";

function siteFeatureCollection(features) {
  return {
    type: "FeatureCollection",
    features: Array.isArray(features) ? features : [],
  };
}

const ADDRESS_COMPONENT = "DzfjCS";

/**
 * The chosen address coordinate (from the address-lookup step), used to centre
 * the constraints map. Returns undefined when no coordinate is stored.
 */
function mapCenterFromState(state) {
  const easting = Number(state?.[`${ADDRESS_COMPONENT}__easting`]);
  const northing = Number(state?.[`${ADDRESS_COMPONENT}__northing`]);
  if (Number.isFinite(easting) && Number.isFinite(northing) && easting && northing) {
    return { easting, northing };
  }
  return undefined;
}

/**
 * Drop stored mitigation answers for constraint types that are no longer present
 * (e.g. after the user redraws the site boundary).
 */
function pruneMitigation(mitigation, groups) {
  const present = new Set(groups.map((g) => g.slug));
  return Object.fromEntries(
    Object.entries(mitigation).filter(([slug]) => present.has(slug))
  );
}

export class ConstraintsPageController extends QuestionPageController {

  /**
   * Fetch + prune + persist, then render the list. Shared by GET and the failed
   * Continue re-render. `extraError` is shown above the list (e.g. gating).
   * Returns either an h.view or an h.redirect.
   */
  async renderList(request, context, h, extraError?) {
    const features = context.state?.DzYjCS;
    const mapInitialCenter = mapCenterFromState(context.state);
    const { featureCollection, groups, error } = await fetchConstraints(
      request,
      features
    );

    // API failure — stay on the page and surface the error rather than treating
    // it as "no constraints" (which would wrongly divert to /no-constraints).
    if (error) {
      return h.view("constraints/index", {
        backLink: BACK_LINK,
        mapInitialCenter,
        data: {
          payload: EMPTY_FEATURE_COLLECTION,
          siteGeoJSON: siteFeatureCollection(features),
          rows: [],
          allComplete: false,
          saveAndExit: SAVE_AND_EXIT,
          error: API_ERROR,
        },
      });
    }

    // Genuinely no constraints intersect the site — divert to the dedicated page.
    if (!groups.length) {
      return h.redirect(NO_CONSTRAINTS_PATH);
    }

    const mitigation = pruneMitigation(
      context.state?.constraintMitigation ?? {},
      groups
    );

    // Persist grouped constraints (for the question/mitigation pages + map) and
    // the pruned answers.
    const cacheService = getCacheService(request);
    if (cacheService) {
      await cacheService.setState(request, {
        ...context.state,
        constraintsFound: groups,
        constraintMitigation: mitigation,
      });
    }

    const decorated = decorateGroups(groups, mitigation);
    const allComplete = decorated.every((g) => g.status === "Completed");

    return h.view("constraints/index", {
      backLink: BACK_LINK,
      mapInitialCenter,
      data: {
        payload: featureCollection,
        siteGeoJSON: siteFeatureCollection(features),
        rows: toRows(decorated),
        allComplete,
        saveAndExit: SAVE_AND_EXIT,
        error: !allComplete && extraError ? extraError : undefined,
      },
    });
  }

  makeGetRouteHandler() {
    return async (request, context, h) => {
      return this.renderList(request, context, h);
    };
  }

  makePostRouteHandler() {
    return async (request, context, h) => {
      // Save and exit is intercepted here because we fully override the base POST.
      if (request.payload?.action === SAVE_AND_EXIT) {
        return this.handleSaveAndExit(request, context, h);
      }

      const features = context.state?.DzYjCS;
      const { groups, error } = await fetchConstraints(request, features);

      if (error) {
        return this.renderList(request, context, h);
      }
      if (!groups.length) {
        return h.redirect(NO_CONSTRAINTS_PATH);
      }

      const mitigation = pruneMitigation(
        context.state?.constraintMitigation ?? {},
        groups
      );
      const allComplete = decorateGroups(groups, mitigation).every(
        (g) => g.status === "Completed"
      );

      // Gate the Continue button: every constraint must be answered first.
      if (!allComplete) {
        return this.renderList(
          request,
          context,
          h,
          "You must answer every constraint before continuing."
        );
      }

      return h.redirect(NEXT_PATH);
    };
  }

}
