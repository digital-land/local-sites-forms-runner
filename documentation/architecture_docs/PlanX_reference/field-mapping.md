# PlanX Prototype Field Reference

## Purpose

PlanX was used as a **prototyping tool** to design and validate the Call for Sites form fields with business stakeholders. It is not part of the production architecture. The field definitions, question types, and validation rules established during prototyping are now implemented via the Defra Forms engine plugin (`@defra/forms-engine-plugin`) within our production Form Runner (Hapi.js service).

This document maps each PlanX prototype field key to its implementation in the Defra Forms-powered Form Runner and the target database column.

## Terminology

| Term | Meaning |
|---|---|
| **PlanX** | Separate prototyping tool used for business stakeholder validation of form fields. Not in the production stack. |
| **Defra Forms** | The `@defra/forms-engine-plugin` npm library consumed by our Form Runner for form rendering, validation, and Q&A Save & Return. |
| **Form Runner** | Our Hapi.js service that integrates the Defra Forms engine plugin. This is the production frontend. |
| **LPDS** | Local Plans Digital System — the overall system owner. |

## Field Key Mapping

| PlanX Key | PlanX Meaning (Component) | Form Runner Implementation | DB Table | DB Column |
|---|---|---|---|---|
| `DxfjAG` | First name (text input) | `SubmitterInfo.name` (concatenated with last name) | `submitter` | `name` |
| `DxfjAA` | Last name (text input) | `SubmitterInfo.name` (concatenated with first name) | `submitter` | `name` |
| `DxfjAH` | Email address (email input) | `SubmitterInfo.email` | `submitter` | `email` |
| `DxfaAI` | Phone number (tel input) | `SubmitterInfo.phone` | `submitter` | `phone` |
| `DxeaAA` | Phone number (tel input, alt) | `SubmitterInfo.phone` | `submitter` | `phone` |
| `DyfjCS` | Interest in site / role (select) | `SubmitterInfo.role` (SiteConnection enum) | `submitter` | `role` |
| `behalfOfSomeoneElse` | Acting on behalf of someone else (boolean) | `SubmitterInfo.acting_on_behalf_of` | `submitter` | `acting_on_behalf_of` |
| `submitter_type` | Submitter type (select) | `SubmitterInfo.submitter_type` (SubmitterType enum) | `submitter` | `submitter_type` |
| `DzfjCS__addressLine1` | Site address line 1 (text) | `SiteMetadata.address_json.addressLine1` (internal) | `site` | `address_json` |
| `DzfjCS__addressLine2` | Site address line 2 (text) | `SiteMetadata.address_json.addressLine2` (internal) | `site` | `address_json` |
| `DzfjCS__town` | Site town/city (text) | `SiteMetadata.address_json.town` (internal) | `site` | `address_json` |
| `DzfjCS__county` | Site county (text) | `SiteMetadata.address_json.county` (internal) | `site` | `address_json` |
| `DzfjCS__postcode` | Site postcode (text) | `SiteMetadata.address_json.postcode` (internal) | `site` | `address_json` |
| `DzfjCS__uprn` | UPRN (number) | `SiteMetadata.uprn` | `site` | `uprn` |
| `siteLocation` | Site name / location label (text) | `SiteMetadata.name` | `site` | `name` |
| `DzYjCS` | Site boundary (GeoJSON FeatureCollection) | `CallForSitesSubmission.geometry_json` (parsed by GisParser → WKB) | `site` | `boundary` |
| `currentSiteUsage` | Current use classes (multi-select) | `SiteMetadata.current_use` | `site` | `current_use` |
| `jobsCreated` | Estimated jobs created (text, supports ranges like "50-200") | `SiteMetadata.estimated_jobs` | `site` | `estimated_jobs` |
| `siteMultipleOwners` | Multiple owners flag (boolean) | Drives `OwnerInfo` list creation | `owner` | (multiple rows) |
| `ownerAddress__addressLine1` | Owner address line 1 (text) | `OwnerInfo.address_json.addressLine1` (internal) | `owner` | `address_json` |
| `ownerAddress__addressLine2` | Owner address line 2 (text) | `OwnerInfo.address_json.addressLine2` (internal) | `owner` | `address_json` |
| `ownerAddress__town` | Owner town/city (text) | `OwnerInfo.address_json.town` (internal) | `owner` | `address_json` |
| `ownerAddress__county` | Owner county (text) | `OwnerInfo.address_json.county` (internal) | `owner` | `address_json` |
| `ownerAddress__postcode` | Owner postcode (text) | `OwnerInfo.address_json.postcode` (internal) | `owner` | `address_json` |
| `noConstraints` | No constraints flag (boolean) | Drives `ConstraintInfo` list (empty if true) | `constraint` | (no rows) |
| `anySiteAccessIssues` | Access issues (boolean) | `SiteMetadata.has_access_issues` | `site` | `has_access_issues` |
| `existingVehicleAccess` | Vehicle access (select: Yes/No/New access) | `SiteMetadata.vehicle_access` | `site` | `vehicle_access` |
| `contaminationOrPollutionConstraints` | Contamination flag (boolean) | `SiteMetadata.has_contamination` | `site` | `has_contamination` |
| `hasTheSiteBeenMarketed` | Marketed flag (select: Yes/No) | `SiteMetadata.is_marketed` | `site` | `is_marketed` |
| `siteUsedForMultipleDevelopments` | Multiple developments (select: Yes/No/Maybe) | `SiteMetadata.multiple_developments` | `site` | `multiple_developments` |
| `isSiteInsideConservationArea` | Conservation area (boolean) | `ConstraintInfo` with type `designated.conservationArea` | `constraint` | (new row) |
| `anyOfTheseConstraintsApply` | Selected constraints (multi-select) | `ConstraintInfo` list (one row per selected constraint) | `constraint` | (multiple rows) |
| `isBrownfieldSite` | Brownfield site (select: Yes/No/Don't know) | `SiteMetadata.is_brownfield` | `site` | `is_brownfield` |
| `hasExistingLease` | Existing lease (select: Yes/No/Don't know) | `SiteMetadata.is_existing_lease` | `site` | `is_existing_lease` |

## Canonical Sources

| Artifact | Location |
|---|---|
| PostgreSQL schema (DBML) | `diagrams/call_for_sites_data_model.dbml` |
| Pydantic models | `diagrams/pydantic_models_call_for_sites.py` |
| Defra Forms reference implementation | `Defra_forms_reference/` |
| Ingestion Worker LLD | `architecture_docs/v2/LLD - MongoDB to PostgreSQL Bridge - Ingestion Worker - V2.md` |
