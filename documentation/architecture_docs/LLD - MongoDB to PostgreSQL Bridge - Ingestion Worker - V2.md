# Low Level Design: MongoDB → PostgreSQL Bridge via Ingestion Worker — V2

## 1. Overview

This document describes the bridge between the current MongoDB-based MVP form submission storage and the long-term target architecture of Aurora PostgreSQL with PostGIS. The bridge is the **Ingestion Worker** — a Python service that reads from MongoDB, validates with Pydantic, parses geometry with Fiona/Shapely, and writes to a normalised 8-table PostgreSQL schema.

The Ingestion Worker is part of the **Local Plans Digital System (LPDS)**, the orchestration layer for the 30-month accelerated plan-making process. The frontend is our **Form Runner** — a Hapi.js service that incorporates the Defra Forms engine plugin (`@defra/forms-engine-plugin`) as a consumed library for form rendering and Q&A Save & Return.

The long-term architecture (async SQS-triggered pipeline) is fully designed in the C4 models at `diagrams/`. This LLD does not replace it — it defines an incremental path that reuses the same components with a different input source.

```
MVP Bridge (now):
  Form Runner (Hapi.js + @defra/forms-engine-plugin) ──POST──→ MongoDB
  MongoDB ──poll──→ Ingestion Worker ──→ Aurora PostgreSQL
                      (PydanticValidator, GisParser,
                       SqlAlchemySubmissionRepository)

Target (post-MVP):
  Form Runner ──→ SQS ──→ Ingestion Worker ──→ Aurora PostgreSQL
                        (same components, different input adapter)
```

## 2. Current State (MVP)

| Component | Details |
|---|---|
| Forms engine | Our Hapi.js Form Runner, incorporating the `@defra/forms-engine-plugin` npm library, serving the `call-for-sites` form |
| Persistence | Form submissions POST'd to a submission API that writes to MongoDB |
| MongoDB doc shape | `{ _id, created_at, usersAnswers: { ... }, geometry }` (see `local_plans_form_json/mongo_dump.json`) |
| Geometry | Embedded GeoJSON FeatureCollection in `usersAnswers.DzYjCS` |
| LPA onboarding | Not yet implemented |

> **Note on Defra Forms**: The `@defra/forms-engine-plugin` is an open-source Hapi.js plugin maintained by Defra. Our Form Runner integrates this library for form rendering, validation, and Q&A Save & Return. All other infrastructure — the Ingestion Worker, data pipeline, Aurora PostgreSQL database, SQS messaging, API Gateway, and LPA Dashboard — is Local Plans-owned and operated.

## 3. Target State (from C4 models)

The authoritative target architecture is defined in:

| File | Content |
|---|---|
| `diagrams/v2/workspace.dsl` | Level 2 containers + async ingestion sequence (S3 → SQS → Worker → Aurora) |
| `diagrams/v2/c4_level3_component_diagram.dsl` | Level 3 code structure (Pydantic models, SplitterOrchestrator, ISubmissionRepository, SqlAlchemySubmissionRepository) |
| `diagrams/v2/c4_level4_diagram_call_for_sites_ingestion_worker.dsl` | Level 4 sequential ingestion logic (TaskiqPoller → StreamRouter → PydanticValidator → GisParser → PersistenceManager) |
| `diagrams/v2/call_for_sites_c4_level5_deployment_diagram.dsl` | Level 5 deployment (Local Plans AWS VPC with Fargate + Aurora, Form Runner within same infrastructure) |
| `diagrams/call_for_sites_data_model.dbml` | 8-table normalized PostgreSQL schema |

Target data flow:

```
Developer → Form Runner → WAF/API GW → SQS → Ingestion Worker (Taskiq)
                                           ├── PydanticValidator (LPDS Call for Sites schema)
                                           ├── GisParser (Fiona/Shapely → WKB)
                                           ├── SplitterOrchestrator
                                           └── SqlAlchemySubmissionRepository → Aurora PostGIS
```

## 4. Bridge Architecture

### 4.1 Component Diagram

```
┌──────────────────────────┐     ┌──────────────────────────────────────────┐
│     MongoDB              │     │         Ingestion Worker (Python)        │
│  (existing store)        │     │         Local Plans-owned                │
│                          │     │                                          │
│  collection:             │     │  ┌──────────────────────────────┐       │
│  submissions             │─────┼─▶│   MongoPollingSource         │       │
│                          │     │  │   (poll/change-stream)       │       │
│  documents:              │     │  └──────────┬───────────────────┘       │
│  { _id,                  │     │             │                           │
│    usersAnswers,         │     │             ▼                           │
│    created_at,           │     │  ┌──────────────────────────────┐       │
│    geometry }            │     │  │   SplitterOrchestrator       │       │
│                          │     │  │   (metadata vs spatial)      │       │
└──────────────────────────┘     │  └──────┬──────────────┬────────┘       │
                                 │         │              │                │
                                 │         ▼              ▼                │
                                 │  ┌────────────┐ ┌────────────┐         │
                                 │  │ Pydantic    │ │ GisParser  │         │
                                 │  │ Validator   │ │ Fiona/     │         │
                                 │  │ (metadata)  │ │ Shapely    │         │
                                 │  └──────┬─────┘ └──────┬─────┘         │
                                 │         │              │                │
                                 │         ▼              ▼                │
                                 │  ┌──────────────────────────────┐       │
                                 │  │   PersistenceManager         │       │
                                 │  │   SqlAlchemySubmissionRepo   │       │
                                 │  └──────────┬───────────────────┘       │
                                 │             │                           │
                                 └─────────────┼───────────────────────────┘
                                               │
                                               ▼
                                 ┌──────────────────────────────┐
                                 │   Aurora PostgreSQL/PostGIS  │
                                 │   Local Plans-owned          │
                                 │   8 normalized tables        │
                                 │   (lpa, submission, site,    │
                                 │    submitter, owner,         │
                                 │    constraint, assessment,   │
                                 │    save_and_exit)            │
                                 └──────────────────────────────┘

Upstream:
  Developer ──→ Form Runner (Hapi.js + @defra/forms-engine-plugin) ──→ MongoDB
```

### 4.2 Source Adapter: MongoPollingSource

The only new component not already in the C4 diagrams. This wraps MongoDB access and produces `CallForSitesSubmission` Pydantic models.

```python
class MongoPollingSource:
    """
    Reads unprocessed documents from MongoDB, transforms to Pydantic models.

    Target: replace with TaskiqSQSSource when SQS pipeline is ready.
    The rest of the worker pipeline is unchanged.
    """

    def __init__(self, mongo_uri: str, db_name: str, collection: str):
        self.client = MongoClient(mongo_uri)
        self.collection = self.client[db_name][collection]

    def poll(self) -> Generator[CallForSitesSubmission, None, None]:
        """Yields unprocessed submissions, marks them as processed."""
        cursor = self.collection.find(
            {"_processed": {"$ne": True}},
            no_cursor_timeout=True
        ).sort("created_at", 1)
        for doc in cursor:
            yield self._transform(doc)
            self.collection.update_one(
                {"_id": doc["_id"]},
                {"$set": {"_processed": True, "_processed_at": datetime.utcnow()}}
            )

    def _transform(self, doc: dict) -> CallForSitesSubmission:
        """Maps MongoDB document → Pydantic model.
        See Section 5 for full field mapping."""
        ...
```

### 4.3 Rest of Pipeline (unchanged from C4 design)

| Component | File (target) | Purpose |
|---|---|---|
| `PydanticValidator` | `worker/validator.py` | Validates metadata against `CallForSitesSubmission` schema (LPDS Call for Sites schema) |
| `SplitterOrchestrator` | `worker/orchestrator.py` | Decouples metadata from spatial parsing |
| `GisParser` | `worker/gis_parser.py` | Wraps Fiona/Shapely, produces WKBElement |
| `PersistenceManager` | `worker/persistence.py` | SQLAlchemy atomic cross-table insert |
| `ISubmissionRepository` | `worker/repository.py` | Abstract persistence contract |
| `SqlAlchemySubmissionRepository` | `worker/repository.py` | Concrete PostGIS implementation |

### 4.4 What Changes Between Bridge and Target

| Component | Bridge (MVP) | Target (post-MVP) |
|---|---|---|
| **Source** | `MongoPollingSource` — polls MongoDB | `TaskiqSQSSource` — consumes from SQS |
| **Deployment** | ECS cron/scheduled task or batch job | ECS Fargate service, Taskiq long-poll |
| **Trigger** | `find({_processed: false})` every N seconds | SQS message delivery |
| **Worker core** | Identical | Identical |
| **Repository** | Identical (SqlAlchemySubmissionRepository) | Identical |
| **DB schema** | Identical (8-table DBML) | Identical |
| **Form Runner side** | No change — continues POST to submission API | Add SQS publisher to outputService |

## 5. MongoDB → Pydantic → PostgreSQL Field Mapping

### 5.1 MongoDB document → CallForSitesSubmission

The MongoDB document follows the shape in `local_plans_form_json/mongo_dump.json`. The field keys originate from the PlanX prototype (see `planx_reference/field-mapping.md`); these same fields are implemented in our Defra Forms-powered Form Runner.

| MongoDB path | Pydantic field | PostgreSQL table.column |
|---|---|---|
| `_id` | `submission_id` | `submission.id` |
| `created_at` | `created_at` | `submission.created_at` |
| `usersAnswers.DxfjAG` + `DxfjAA` (first + last name) | `submitter.name` | `submitter.name` |
| `usersAnswers.DxfjAH` | `submitter.email` | `submitter.email` |
| `usersAnswers.DxfaAI` | `submitter.phone` | `submitter.phone` |
| `usersAnswers.DyfjCS` (e.g. "Developer") | `submitter.role` | `submitter.role` |
| `usersAnswers.behalfOfSomeoneElse` | `submitter.acting_on_behalf_of` | `submitter.acting_on_behalf_of` |
| `usersAnswers.submitter_type` | `submitter.submitter_type` | `submitter.submitter_type` |
| `usersAnswers.DzfjCS__uprn` | `site_metadata.uprn` | `site.uprn` |
| `usersAnswers.DzfjCS__*` (address lines) | `site_metadata.address_json` (structured) | `site.address_json` |
| | `site_metadata.address_text` (joined) | `site.address_text` |
| `usersAnswers.siteLocation` | `site_metadata.name` | `site.name` |
| `usersAnswers.DzYjCS[0].geometry` | `geometry_json` | `site.boundary` (via GisParser → WKB) |
| `usersAnswers.currentSiteUsage` | `site_metadata.current_use` | `site.current_use` |
| `usersAnswers.currentSiteUsage` (proposed) | `site_metadata.proposed_use` | `site.proposed_use` |
| `usersAnswers.jobsCreated` | `site_metadata.estimated_jobs` | `site.estimated_jobs` |
| `usersAnswers.siteMultipleOwners` | N/A → drives owner creation | `owner` rows |
| `usersAnswers.ownerAddress__*` (owner address lines) | `owner.address_json` (structured) | `owner.address_json` |
| | `owner.address_text` (joined) | `owner.address_text` |
| `usersAnswers.anySiteAccessIssues` | `site_metadata.has_access_issues` | `site.has_access_issues` |
| `usersAnswers.contaminationOrPollutionConstraints` | `site_metadata.has_contamination` | `site.has_contamination` |
| `usersAnswers.existingVehicleAccess` | `site_metadata.vehicle_access` | `site.vehicle_access` |
| `usersAnswers.hasTheSiteBeenMarketed` | `site_metadata.is_marketed` | `site.is_marketed` |
| `usersAnswers.siteUsedForMultipleDevelopments` | `site_metadata.multiple_developments` | `site.multiple_developments` |
| `usersAnswers.isBrownfieldSite` | `site_metadata.is_brownfield` | `site.is_brownfield` |
| `usersAnswers.hasExistingLease` | `site_metadata.is_existing_lease` | `site.is_existing_lease` |
| `usersAnswers.gridReference` | `site_metadata.grid_reference` | `site.grid_reference` |
| `usersAnswers.estimatedHomes` | `site_metadata.estimated_homes` | `site.estimated_homes` |
| `usersAnswers.otherConstraintsDescription` | `site_metadata.other_constraints_description` | `site.other_constraints_description` |
| `usersAnswers.roleOther` | `submitter.role_other` | `submitter.role_other` |

> **Address handling — dual strategy**: `address_json` (on both `site` and `owner`) stores the structured address (line1, line2, town, postcode) for **internal queries only**. `address_text` is a flat concatenation for PDP/public compliance, generated by the Ingestion Worker.
>
> **⚠️ Access control**: `address_json` must be excluded from all public-facing data exports, PDP feeds, and OGL3-licensed artifacts. This mitigates Ordnance Survey IP concerns while preserving internal analytical capability. Only `address_text` and UPRN are exposed publicly.
>
> Both tables get the same two-field treatment:
> ```python
> def _build_address_text(fields: dict) -> str:
>     parts = [fields.get("addressLine1"), fields.get("addressLine2"),
>              fields.get("town"), fields.get("county"), fields.get("postcode")]
>     return ", ".join(p for p in parts if p)
> ```

### 5.2 Pydantic → PostgreSQL (via SqlAlchemySubmissionRepository)

The `SqlAlchemySubmissionRepository` writes a validated `CallForSitesSubmission` across the 8 tables atomically:

```python
class SqlAlchemySubmissionRepository(ISubmissionRepository):
    def save(self, submission: CallForSitesSubmission, session: Session) -> UUID:
        # 1. Insert or resolve lpa
        lpa = self._get_or_create_lpa(submission.lpa_id, session)

        # 2. Insert site (with PostGIS geometry + dual address)
        site = SiteTable(
            name=submission.site_metadata.name,
            address_json=submission.site_metadata.address_json,  # INTERNAL USE ONLY
            address_text=submission.site_metadata.address_text,  # public/PDP-compliant
            boundary=from_shape(geometry, srid=4326),
            current_use=submission.site_metadata.current_use,
            proposed_use=submission.site_metadata.proposed_use,
            ...
        )
        session.add(site)
        session.flush()  # get site.id

        # 3. Insert submission (references site)
        sub = SubmissionTable(
            id=submission.submission_id,
            site_id=site.id,
            lpa_id=submission.lpa_id,
            status="submitted",
            created_at=submission.created_at,
            submitted_at=datetime.utcnow()
        )
        session.add(sub)
        session.flush()

        # 4. Insert submitter
        submitter = SubmitterTable(
            submission_id=sub.id,
            **submission.submitter.model_dump()
        )
        session.add(submitter)

        # 5. Insert owners (dual address — jsonb for internal, text for public)
        for owner in submission.owners:
            session.add(OwnerTable(
                submission_id=sub.id,
                address_json=owner.address_json,  # INTERNAL USE ONLY
                address_text=owner.address_text,  # public/PDP-compliant
                **owner.model_dump(exclude={"address_json", "address_text"})
            ))

        # 6. Insert constraints
        for constraint in submission.constraints:
            session.add(ConstraintTable(
                site_id=site.id,
                **constraint.model_dump()
            ))

        session.commit()
        return sub.id
```

### 5.3 Data Access Control — Address Exposure

The dual-address strategy (`address_json` + `address_text`) exists to reconcile internal analytical needs with Ordnance Survey IP restrictions:

| Field | Public/PDP exposure | Internal querying | Rationale |
|---|---|---|---|
| `site.address_json` | ❌ Excluded | ✅ Full structured querying | OS IP — not covered under presumption to publish |
| `site.address_text` | ✅ OGL3-compliant | ❌ Pattern matching only | Flat text, no structured address artefacts |
| `owner.address_json` | ❌ Excluded | ✅ Full structured querying | OS IP + PII protection |
| `owner.address_text` | ✅ OGL3-compliant | ❌ Pattern matching only | Flat text, no structured address artefacts |

**Enforcement mechanisms** (to be confirmed in implementation):

1. **API layer**: The LPA Dashboard and any public API responses must filter out `address_json` columns from serialised output.
2. **PDP feed**: Any data pushed to the Planning Data Platform must use `address_text` only.
3. **Database access**: PostgreSQL column-level security (or application-layer ORM projections) should restrict `address_json` read access to internal services only.

## 6. Data Model

The canonical schema is defined in two files:

| File | Format | Contents |
|---|---|---|
| `diagrams/call_for_sites_data_model.dbml` | DBML | 8 tables with PKs, FKs, types, PDP mappings, and all PDP standard fields (reference, name, start-date, end-date, entry-date, document-url, documentation-url, notes, organisation-entity) |
| `diagrams/call_for_sites_data_model.json` | JSON | Machine-readable equivalent with `pdp` and field annotations |

### Table summary

| Table | PK | FKs | Key columns |
|---|---|---|---|
| `lpa` | `lpa_id` | — | name, type, contact_email, organisation_entity, start_date, end_date, entry_date, + PDP standard fields |
| `submission` | `id` (uuid) | `site_id`, `lpa_id` | status, timestamps, notes, entry_date |
| `site` | `id` (uuid) | — | name, boundary (geometry), address_json, address_text, current_use (jsonb), proposed_use (jsonb), uprn, + PDP standard fields |
| `submitter` | `id` (uuid) | `submission_id` | name, email, role, client info, notes, entry_date |
| `owner` | `id` (uuid) | `submission_id` | name, email, address_json, address_text, notes, entry_date |
| `constraint` | `id` (uuid) | `site_id` | constraint_type, pdp_entity_id, source, mitigation_text, + PDP standard fields |
| `assessment` | `id` (uuid) | `site_id` | suitability_rag, assessed_by, assessment_notes, processed_at, entry_date |
| `save_and_exit` | `id` (uuid) | `submission_id` | magic_link_id, magic_link_group_id, email, security_question, security_answer_hash, form_state (jsonb), expires_at, invalid_attempts, locked_at, resumed_at |

## 7. Pydantic Models

Defined in `diagrams/pydantic_models_call_for_sites.py`:

```
CallForSitesSubmission
  ├── submission_id: UUID
  ├── lpa_id: str
  ├── lpa: Optional[LpaInfo]             (entity, reference, name, type, + PDP fields)
  ├── submitter: SubmitterInfo            (name, email, phone, role, client info)
  ├── owners: List[OwnerInfo]             (name, email, address_json)
  ├── site_metadata: SiteMetadata         (name, address_json, address_text, current_use,
  │                                        proposed_use, estimated_jobs/homes, + PDP fields)
  ├── constraints: List[ConstraintInfo]   (type, pdp ref, status, mitigation_text, + PDP fields)
  ├── assessment: Optional[AssessmentInfo] (rag, assessed_by, assessment_notes)
  ├── geometry_json: Optional[dict]       (GeoJSON)
  ├── file_pointer: Optional[str]         (S3 key for uploaded Shapefile)
  ├── notes: Optional[str]
  ├── start_date, end_date, entry_date
  └── created_at: datetime

SaveAndExitRecord
  ├── id: UUID
  ├── submission_id: UUID
  ├── magic_link_id: str
  ├── magic_link_group_id: str
  ├── email: EmailStr
  ├── security_question: SecurityQuestion (enum: memorable-place, character-name, audio-recommendation)
  ├── security_answer_hash: str           (argon2id)
  ├── form_state: dict                    (snapshot of form submission state)
  ├── expires_at: datetime
  ├── invalid_attempts: int               (default: 0)
  ├── locked_at: Optional[datetime]
  ├── created_at: datetime
  └── resumed_at: Optional[datetime]
```

### 7.1 Ingestion Worker Impact

The `save_and_exit` table is **read-only for the Ingestion Worker**. The worker does not process or transform save-and-exit records. The table exists purely for the synchronous Hapi.js layer to persist and retrieve draft session state across browser sessions. This is consistent with the design defined in the [Save and Exit - Session Recovery Architecture Addendum](../architecture_docs/Save%20and%20Exit%20-%20Session%20Recovery%20Architecture.md).

## 8. Ingestion Worker Details

### 8.1 Tech stack

| Layer | Technology | Rationale |
|---|---|---|
| Runtime | Python 3.12+ | Matches existing Pydantic models, Fiona/Shapely ecosystem |
| MongoDB driver | `pymongo` | Read from existing submission store |
| Validation | `pydantic` v2 | Already defined in `diagrams/` |
| Geospatial | `fiona` + `shapely` | Read Shapefile/GeoJSON, produce WKB for PostGIS |
| ORM | `sqlalchemy` 2.0 + `geoalchemy2` | PostGIS support, alembic migrations |
| Task scheduling | `taskiq` (for target) | Already in C4 diagrams; cron/basic loop for bridge |
| Deployment | Docker → ECS Fargate | As specified in `diagrams/v2/call_for_sites_c4_level5_deployment_diagram.dsl` |

### 8.2 Processing loop (bridge phase)

```
loop every N seconds:
  batch = MongoDB.find({_processed: false}).limit(100)
  for doc in batch:
    try:
      submission = PydanticValidator.validate(doc)           # → CallForSitesSubmission
      geometry = GisParser.parse_geojson(submission.geometry_json) if submission.geometry_json \
            else GisParser.parse_s3_file(submission.file_pointer)  # → WKBElement
      with Session() as session:
          SqlAlchemySubmissionRepository.save(submission, session)  # atomic 8-table insert
      MongoDB.update({_id: doc._id}, {_processed: true})
    except ValidationError:
      MongoDB.update({_id: doc._id}, {_status: "validation_error", _errors: ...})
    except Exception:
      MongoDB.update({_id: doc._id}, {_status: "failed"})
      # alert / retry logic
```

### 8.3 Processing loop (target phase — identical logic, different trigger)

```
@taskiq.sqs_listener(queue_name="submissions")
async def handle_submission(message: SQSTaskMessage):
  submission = PydanticValidator.validate(message.body)
  geometry = GisParser.parse_geojson(submission.geometry_json) if submission.geometry_json \
        else GisParser.parse_s3_file(submission.file_pointer)
  with Session() as session:
      SqlAlchemySubmissionRepository.save(submission, session)
```

The validation, parsing, and persistence logic is **shared** between bridge and target. Only the input adapter changes.

## 9. Field Key Resolution

The MongoDB `usersAnswers` uses encoded component IDs from the form definition. These keys originate from the **PlanX prototype** (see `planx_reference/field-mapping.md`), which was used to validate form fields with business stakeholders. The same fields are now implemented via our Defra Forms-powered Form Runner.

| Encoded key | Meaning | Target DB field |
|---|---|---|
| `DxfjAG` | First name | `submitter.name` |
| `DxfjAA` | Last name | `submitter.name` |
| `DxeaAA` | Phone | `submitter.phone` |
| `DxfjAH` | Email | `submitter.email` |
| `DxfaAI` | Phone (alt) | `submitter.phone` |
| `DyfjCS` | Interest in site | `submitter.role` |
| `behalfOfSomeoneElse` | Acting on behalf? | `submitter.acting_on_behalf_of` |
| `DzfjCS__addressLine1` | Address line 1 | `site.address_json` (internal), joined into `site.address_text` (public) |
| `DzfjCS__addressLine2` | Address line 2 | `site.address_json` (internal), joined into `site.address_text` (public) |
| `DzfjCS__town` | Town | `site.address_json` (internal), joined into `site.address_text` (public) |
| `DzfjCS__county` | County | `site.address_json` (internal), joined into `site.address_text` (public) |
| `DzfjCS__postcode` | Postcode | `site.address_json` (internal), joined into `site.address_text` (public) |
| `DzfjCS__uprn` | UPRN | `site.uprn` |
| `DzYjCS` | Site boundary (GeoJSON FeatureCollection) | `site.boundary` |
| `currentSiteUsage` | Current use classes | `site.current_use` |
| `jobsCreated` | Estimated jobs | `site.estimated_jobs` |
| `siteMultipleOwners` | Multiple owners flag | drives `owner` creation |
| `noConstraints` | No constraints flag | drives `constraint` logic |
| `anySiteAccessIssues` | Access issues | `site.has_access_issues` |
| `existingVehicleAccess` | Vehicle access | `site.vehicle_access` |
| `contaminationOrPollutionConstraints` | Contamination flag | `site.has_contamination` |
| `hasTheSiteBeenMarketed` | Marketed flag | `site.is_marketed` |
| `siteUsedForMultipleDevelopments` | Multiple developments flag | `site.multiple_developments` |
| `isBrownfieldSite` | Brownfield site flag | `site.is_brownfield` |
| `hasExistingLease` | Existing lease flag | `site.is_existing_lease` |
| `gridReference` | Grid reference | `site.grid_reference` |
| `estimatedHomes` | Estimated homes | `site.estimated_homes` |
| `otherConstraintsDescription` | Other constraints description | `site.other_constraints_description` |
| `roleOther` | Role "other" free text | `submitter.role_other` |
| `isSiteInsideConservationArea` | Conservation area | `constraint` row |
| `anyOfTheseConstraintsApply` | Selected constraints | `constraint` rows |

## 10. Implementation Phases

### Phase 1: Ingestion Worker — MongoDB Poller

| Task | Output |
|---|---|
| Deploy PostgreSQL with PostGIS | Running Aurora instance |
| Run DB migrations | 8 tables created |
| Build `MongoPollingSource` | Reads unprocessed documents |
| Build `PydanticValidator` | Validates against `CallForSitesSubmission` |
| Build `SplitterOrchestrator` | Routes metadata vs spatial |
| Build `GisParser` (GeoJSON path) | Produces WKBElement |
| Build `SqlAlchemySubmissionRepository` | Atomic cross-table insert |
| Wire together in polling loop | End-to-end ingestion running |
| Deploy as ECS scheduled task | Production ingestion |

### Phase 2: File Upload Support

| Task | Output |
|---|---|
| Add `GisParser` Shapefile path | Fiona reads .shp → WKB |
| Add S3 file staging (if not already) | Pre-signed URL flow |
| Wire `file_pointer` → S3 download | Shapefile/GeoJSON files ingested |

### Phase 3: Flip to SQS (Target Architecture)

| Task | Output |
|---|---|
| Add SQS publisher to Form Runner outputService | Form submissions → SQS |
| Replace `MongoPollingSource` with `TaskiqSQSSource` | Worker consumes from SQS |
| Add Taskiq long-poll loop | Real-time ingestion |
| MongoDB becomes optional archive | Clean hand-off |

## 11. C4 Diagram Alignment

| C4 Element | Phase 1 | Phase 2 | Phase 3 | DSL Change Needed? |
|---|---|---|---|---|---|
| `WAF / API Gateway` | Not used | Not used | Used | None (existing) |
| `Raw Data Staging (S3)` | Not used | Used | Used | None (existing) |
| `Submission SQS Topic` | Not used | Not used | Used | None (existing) |
| `Ingestion Worker` | Built (MongoDB input) | Built (MongoDB + S3) | Built (SQS input) | None (existing) |
| `Geospatial Data Warehouse` | `submission.payload jsonb` + 8 tables | 8 tables | 8 tables | None (existing) |
| MongoDB | Not in C4 | Not in C4 | Archived | Documented as MVP constraint in service assessment |

**All C4 `.dsl` files in `diagrams/v2/` reflect the current architecture.** The Ingestion Worker's internal components (PydanticValidator, SplitterOrchestrator, GisParser, SqlAlchemySubmissionRepository) are documented in `c4_level3_component_diagram.dsl`.

## 12. Risk Register

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| MongoDB schema changes | Worker breaks | Medium | Validate early; pin collection schema version |
| Form field key changes | Wrong data in normalized tables | Medium | Key mapping config; add mapping tests |
| Large Shapefile uploads | Worker timeout / OOM | Low | Stream processing; enforce file size limits |
| MongoDB poll latency | Stale data in PostgreSQL | Low | Tune poll interval; add change streams later |
| Dual-write inconsistency | Data drift between MongoDB and PostgreSQL | Low | Worker is single source of truth for normalized tables; MongoDB is raw archive |
| PII in MongoDB not cleaned | Retention/compliance risk | Medium | Worker copies what it needs; retention policy on MongoDB collection |

## 13. Key Files Reference

| File | Purpose |
|---|---|
| `diagrams/call_for_sites_data_model.dbml` | Canonical PostgreSQL schema |
| `diagrams/call_for_sites_data_model.json` | Machine-readable schema with PDP annotations |
| `diagrams/pydantic_models_call_for_sites.py` | Pydantic models matching the DBML |
| `diagrams/v2/workspace.dsl` | C4 Level 2 containers + async sequence |
| `diagrams/v2/c4_level3_component_diagram.dsl` | C4 Level 3 code structure |
| `diagrams/v2/c4_level4_diagram_call_for_sites_ingestion_worker.dsl` | C4 Level 4 sequential ingestion logic |
| `diagrams/v2/call_for_sites_c4_level5_deployment_diagram.dsl` | C4 Level 5 deployment |
| `planx_reference/field-mapping.md` | PlanX prototype field key → implementation mapping |
| `Defra_forms_reference/` | Reference implementation of the Defra Forms engine plugin integration |
| `architecture_docs/Save and Exit - Session Recovery Architecture.md` | Save & Exit / magic link resume architecture addendum |
| `architecture_docs/v2/Architectural Framework for the Digital Transformation of Local Plan Making_ A 30-Month Accelerated Data Ecosystem - V2 (for MHCLG).md` | High-level architecture framework |
