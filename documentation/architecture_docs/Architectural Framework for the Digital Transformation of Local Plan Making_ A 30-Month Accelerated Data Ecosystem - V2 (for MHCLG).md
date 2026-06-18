# **Architectural Framework for the Digital Transformation of Local Plan Making: A 30-Month Accelerated Data Ecosystem \- V2**

The fundamental modernisation of the English planning system represents a critical shift from a document-centric, historically opaque lifecycle to a data-led, high-velocity process. The central objective of this architectural overhaul is the reduction of the local plan-making average from seven years down to a standardised 30-month mandate. This transition requires the establishment of a robust, cloud-native orchestration layer known as the Local Plans Digital System (LPDS). As the project moves towards its production-ready Private Beta for five to seven Local Planning Authorities (LPAs), this framework provides the definitive technical guidance for the data ecosystem.

## **The Strategic Pivot: Document-Centric to Geospatial-Standard**

The legacy planning system's reliance on unstructured PDF documentation and manual email submissions has resulted in significant delays and high rates of plans being found "unsound". This framework formalises a pivot toward a geospatial-first architecture, adopting patterns established for managing high-concurrency spatial workloads. Central to this strategy is the use of AWS Aurora PostgreSQL with the PostGIS extension.

| Feature | Legacy System (7-Year Average) | Modern Process (30 Months) |
| :---- | :---- | :---- |
| **Primary Data Format** | Unstructured PDFs and Emails | Standardised GeoJSON and JSON |
| **Ingestion Mechanism** | Manual data entry | Standardised **Call For Sites** Forms |
| **Spatial Querying** | Subjective manual referencing | PostGIS GIST-indexed automated spatial joins |
| **Identity Management** | Fragmented council logins | Q&A "Save & Return" via consumed Defra Forms library (Submitters); AWS Cognito (LPA Users) |
| **Schema Governance** | None | Liquibase (Versioned Migrations) |

## **System Context and Stakeholder Integration (C4 Level 1\)**

The System Context Diagram defines the high-level boundaries of the LPDS as the "Control Plane" of the planning ecosystem.

The level 1 architecture (high-level):

![Level 1](./diagrams/c4_level1_system_context_full_diagram.svg)

Code snippet for level 1 architecture (this is written in [Structurizr](https://structurizr.com/) \- DSL document type):

```
workspace "Local Plans Digital Ecosystem" "Architecture (As-Is & To-Be) for the 30-month statutory plan-making process." {

    model {
        # Person Archetypes (As-Is)
        lpaPlanner = person "LPA Planning Officer (As-Is)" "Existing role; hosts data endpoints and manages local policy. Registers stable URLs for the PDP."
        developer = person "Developer / Submitter (As-Is)" "Existing actor; identifies potential sites and provides geospatial data via Call For Sites."
        inspector = person "Planning Inspector (PINS) (As-Is)" "Statutory reviewer; evaluates statutory evidence at Gateways 2 and 3."
        policyTeam = person "MHCLG Policy Team (As-Is)" "Monitors national progress against housing targets via analytics."
        citizen = person "Citizen / Stakeholder (As-Is)" "Participates in public consultations and views digital Policies Maps."

        # Software Systems (To-Be vs As-Is)
        localPlansSystem = softwareSystem "Local Plans Digital System (To-Be)" "Central orchestration layer tracking the 30-month lifecycle and site assessments." {
            tags "ToBe"
        }

        pdp = softwareSystem "Planning Data Platform (As-Is)" "National index providing the constraints API." {
            tags "AsIs"
        }

        callForSites = softwareSystem "Call For Sites Service (To-Be)" "Standardised ingestion engine (Aurora PostGIS) for Call for Sites submissions, powered by the Defra Forms engine plugin for form rendering." {
            tags "ToBe"
        }

        extractAi = softwareSystem "Extract AI Service (To-Be)" "AI tool for digitising legacy PDF records into machine-readable PostGIS datasets." {
            tags "ToBe"
        }

        pinsService = softwareSystem "PINS Gateway Service (To-Be)" "Digital bridge for the exchange of Gateway evidence and Soundness reports." {
            tags "ToBe"
        }

        osApi = softwareSystem "Ordnance Survey API (As-Is)" "Authoritative source for address validation (OS Places) and detailed raster/vector basemaps." {
            tags "AsIs"
        }

        # Global Relationships and Data Flows
        developer -> callForSites "Submits site identification data" "HTTPS/JSON"
        callForSites -> localPlansSystem "Pushes validated site geometries via SQS" "Event/Async"
        lpaPlanner -> localPlansSystem "Registers stable data endpoints and tracks milestones" "HTTPS/Web UI"
        
        localPlansSystem -> pdp "Registers LPA URLs for national indexing" "API/JSON"
        pdp -> lpaPlanner "Collects/Pulls data from LPA-hosted endpoints" "HTTPS/Pull"
        pdp -> localPlansSystem "Provides constraints data for site assessment" "API/JSON"
        
        localPlansSystem -> osApi "Performs address lookup and map rendering" "API/HTTPS"
        localPlansSystem -> extractAi "Sends legacy blobs for geometry extraction" "JSON/Blob"
        
        localPlansSystem -> pinsService "Submits formal evidence base for Gateway reviews" "API/HTTPS"
        pinsService -> localPlansSystem "Returns Assessment and Soundness reports" "API/JSON"
        inspector -> pinsService "Accesses evidence base for statutory review" "HTTPS/Web UI"
        
        policyTeam -> localPlansSystem "Monitors 30-month lifecycle analytics" "Dashboard/Hub"
        citizen -> localPlansSystem "Views digital Policies Maps and participates in consultations" "HTTPS/Web UI"
    }

    views {
        systemContext localPlansSystem "SystemContext" {
            include *
            include developer inspector
            autoLayout lr
        }

        styles {
            element "ToBe" {
                background #1168bd
                color #ffffff
                shape RoundedBox
            }
            element "AsIs" {
                background #999999
                color #ffffff
                shape RoundedBox
            }
            element "Person" {
                shape Person
                background #08427b
                color #ffffff
            }
            relationship "Relationship" {
                dashed true
                color #707070
            }
        }
    }
}
```

### **Level 1 Element Breakdown**

* **LPA Planning Officer (As-Is):** The existing back-office user. Their role is strictly defined as viewing and downloading site data; they are restricted from editing submitted data within the To-Be system to maintain audit integrity.  
* **Developer / Submitter (As-Is):** Existing land developers who provide the "raw" site boundaries. They interact with the To-Be system via the **Call For Sites** interface using Q&A Save & Return (powered by the Defra Forms engine plugin).  
* **Inspector (PINS) (As-Is):** Statutory reviewers who access the evidence base via the new PINS Gateway bridge to provide final "Soundness" reports.  
* **Local Plans Digital System (To-Be):** The newly established orchestration layer acting as a state machine to enforce the 30-month clock.  
* **Planning Data Platform (PDP) (As-Is):** The existing national federated index, which operates on a **Pull Model** to index registered LPA endpoints.  
* **Call For Sites Service (To-Be):** The public-facing submission interface for accepting site nominations from developers and the public. Our Form Runner (Hapi.js incorporating the @defra/forms-engine-plugin) handles form rendering, Q&A Save & Return, GeoJSON polygon drawing, and file upload. Validated submissions are pushed to the Local Plans Digital System for asynchronous ingestion and assessment.
* **Extract AI Service (To-Be):** A new AI capability used to digitise legacy records (e.g., Conservation Areas) into PostGIS geometry objects.  
* **Ordnance Survey API (As-Is):** Existing authoritative service used for address verification (OS Places) and mapping.

## **Detailed Container Architecture and Security (C4 Level 2\)**

The Container Diagram details the serverless orchestration within the Local Plans AWS tenancy, utilising an asynchronous SQS-driven pattern.

Level 2 \- Container architecture diagram:

![Container architecture diagram](./diagrams/c4_level2_container_diagram_v2.svg)

C4 Level 2 Diagram \- Code snippet (this is written in [Structurizr](https://structurizr.com/) \- DSL document type):

```
workspace "Local Plans Digital System" "Container architecture featuring Asynchronous SQS Ingestion." {
    model {
        lpaPlanner = person "LPA Planning Officer (As-Is)" "Existing role; reviews submissions and manages the 30-month statutory timeline."
        developer = person "Developer / Submitter (As-Is)" "Existing actor; provides geospatial data via direct map interaction or file upload."

        formRunner = softwareSystem "Form Runner (To-Be)" "Hapi.js + @defra/forms-engine-plugin" "Public-facing submission interface using Q&A Save & Return; our Hapi.js service incorporating the Defra Forms engine plugin."
        lpaResource = softwareSystem "LPA Hosted Resource (As-Is)" "The stable URL where the LPA publishes their master plan data."
        pdpIndexer = softwareSystem "PDP Indexer (As-Is)" "Pulls data from Registered LPA Endpoints for national discovery."
        govNotify = softwareSystem "Gov.uk Notify (As-Is)" "External communication service."

        localPlansSystem = softwareSystem "Local Plans Digital System" "Central orchestration layer." {
            waf = container "AWS WAF / API Gateway (To-Be)" "AWS Native" "Secure entrance; filters traffic and handles pre-signed URL requests."
            gatewayApp = container "LPA Dashboard (To-Be)" "TypeScript / Node.js / React" "Orchestration engine for statutory milestones and planner review portal (View-Only)."
            ingestionWorker = container "Call For Sites Ingestion Worker (To-Be)" "Python / FastAPI / Taskiq" "SQS Subscriber; parses GeoJSON/Shapefile and performs ETL."
            assessmentEngine = container "Assessment Engine (To-Be)" "Go / PostGIS" "Automated RAG grading via GIST-indexed spatial joins."
            secretsManager = container "AWS Secrets Manager (To-Be)" "AWS Native" "Manages database credentials and per-LPA email configurations."
            notifyBroker = container "Notification Broker (To-Be)" "AWS Lambda" "Asynchronous orchestration of email alerts via Gov.uk Notify."
            sessionCache = container "Session Cache (To-Be)" "Redis via @hapi/catbox-redis" "Distributed session store for form state; replaces single-process catbox-memory."
            sqsInbound = container "Submission SQS Topic (To-Be)" "AWS SQS" "Asynchronous buffer for multipart form payloads."
            auroraDb = container "Geospatial Data Warehouse (To-Be)" "Aurora PostgreSQL/PostGIS" "Authoritative spatial storage managed via Liquibase." "Database"
            stagingBucket = container "Raw Data Staging (To-Be)" "AWS S3 (SSE-KMS)" "Encrypted storage for raw file uploads (via Pre-signed URLs)." "Database"
            outputBucket = container "Report Storage (To-Be)" "AWS S3 (SSE-KMS)" "Encrypted storage for transformed site reports." "Database"
        }

        # Relationships
        developer -> formRunner "Submits site data" "HTTPS"
        formRunner -> stagingBucket "Uploads large files via Pre-signed URL" "HTTPS/Boto3"
        formRunner -> waf "Pushes metadata and geometry pointers" "HTTPS/JSON"
        formRunner -> sessionCache "Saves/restores form state" "Catbox/Redis"
        formRunner -> govNotify "Sends magic link email" "API/HTTPS"

        waf -> sqsInbound "Enqueues submission message" "SQS/Event"
        lpaPlanner -> waf "Accesses LPA Dashboard" "HTTPS"

        sqsInbound -> ingestionWorker "Subscriber pulls message" "Taskiq-SQS"
        waf -> gatewayApp "Routes management traffic" "HTTPS"

        ingestionWorker -> stagingBucket "Retrieves raw attachments" "Boto3/HTTPS"
        ingestionWorker -> auroraDb "Performs Splitter Logic into spatial schema" "SQL/SQLAlchemy"

        assessmentEngine -> auroraDb "Executes GIST-indexed spatial joins" "SQL/PostGIS"
        assessmentEngine -> outputBucket "Stores generated RAG assessment reports" "HTTPS/SSE-KMS"

        gatewayApp -> auroraDb "Reads milestone and assessment status" "SQL"
        gatewayApp -> secretsManager "Retrieves rotated credentials and LPA configs" "IAM Role"
        gatewayApp -> outputBucket "Fetches generated reports for download" "Internal"
        gatewayApp -> notifyBroker "Triggers LPA and Submitter alerts" "Event"
        notifyBroker -> govNotify "Dispatches notifications" "API/HTTPS"

        gatewayApp -> pdpIndexer "Notifies of new endpoint registration" "API/JSON"
        pdpIndexer -> lpaResource "Pulls spatial data from LPA endpoints" "HTTPS/Pull"
    }

    views {
        container localPlansSystem "Containers" {
            include *
            include formRunner pdpIndexer govNotify lpaResource
            autoLayout lr
        }

        styles {
            element "Container" {
                background #438dd5
                color #ffffff
            }
            element "Database" {
                shape Cylinder
                background #1f4e79
            }
            relationship "Relationship" {
                dashed true
                color #707070
            }
        }
    }
}

```

### **Level 2 Element Breakdown**

* **AWS WAF / API Gateway (To-Be):** The secure perimeter. It now manages the generation of **S3 Pre-signed URLs** to allow direct frontend uploads of large Shapefiles, bypassing compute timeouts.  
* **Form Runner (To-Be):** Built with **Hapi.js**, incorporating the `@defra/forms-engine-plugin` as a consumed library for form rendering and Q&A Save & Return. This is our service, deployed within Local Plans infrastructure.  
* **LPA Dashboard (To-Be):** Built with **TypeScript/Node.js/React**, fulfilling the homogeneity requirement for the primary administrative interface. It is view-only; planners cannot modify developer data.  
* **Call For Sites Ingestion Worker (To-Be):** A **Python/FastAPI** service using **Taskiq-SQS**. It acts as an ETL subscriber, decoupled from the interactive request path to prevent 29-second Gateway timeouts.  
* **Submission SQS Topic (To-Be):** Acts as the asynchronous buffer, providing natural throttling and durability (via Dead Letter Queue (DLQs)) for the planning ecosystem.  
* **Assessment Engine (To-Be):** A high-concurrency Go service that executes the statutory HELAA RAG methodology.  
* **AWS Secrets Manager (To-Be):** Stores authority-specific notification configs and API keys, ensuring PII and credentials are kept out of the relational store.  
* **Aurora PostGIS (To-Be):** The definitive geospatial data warehouse. It uses logical partitioning via lpa\_id to ensure multi-tenant data isolation.

## **C4 Level 3: Call for Sites Ingestion Service Component Diagram**

The Ingestion Service implements **Splitter Logic** via a Taskiq worker to process LPDS Call for Sites schema payloads asynchronously.

Level 3 \- Call for sites ingestion service component diagram:

![c4_level3_component_diagram_splitter_logic](./diagrams/c4_level3_component_diagram_v2.svg)

Level 3 Call for Sites Ingestion Service Component \- Code snippet (this is written in [Structurizr](https://structurizr.com/) \- DSL document type):

```
workspace "Local Plans Digital System" "Level 3 — Component diagram of the Call For Sites Ingestion Worker featuring Splitter Logic." {
    model {
        localPlansSystem = softwareSystem "Local Plans Digital System" {
            sqsBroker = container "Submission SQS Topic (To-Be)" "AWS SQS" "Asynchronous buffer for multipart payloads."

            ingestionWorker = container "Call For Sites Ingestion Worker" "Python / Taskiq" {
                taskiqPoller = component "TaskiqPoller" "Python" "Manages the polling loop and message consumption from SQS."
                splitterOrchestrator = component "SplitterOrchestrator" "Python/Taskiq" "Decouples the multipart payload into Metadata and Geometry streams."
                pydanticValidator = component "PydanticValidator" "Pydantic v2" "Validates columnar metadata (Contact, Ownership) against LPDS Call for Sites schema."
                gisParser = component "GisParser" "Fiona / Shapely" "Normalises spatial data (GeoJSON/Shapefile) to WKB for PostGIS."
                persistenceManager = component "PersistenceManager" "Python" "Coordinates atomic cross-table insert via repository."
                repoInterface = component "ISubmissionRepository" "Python ABC" "Abstract persistence contract."
                sqlalchemyRepo = component "SqlAlchemySubmissionRepository" "SQLAlchemy / GeoAlchemy2" "Concrete PostGIS implementation of ISubmissionRepository."
            }

            stagingBucket = container "Raw Data Staging (To-Be)" "AWS S3 (SSE-KMS)" "Bucket containing raw GIS files uploaded via pre-signed URL." "Database"
            auroraRds = container "Geospatial Data Warehouse (To-Be)" "Aurora PostgreSQL/PostGIS" "Authoritative storage for submitted sites and metadata." "Database"
        }

        # Relationships
        sqsBroker -> taskiqPoller "Pulls message via Long Polling" "Taskiq-SQS"
        taskiqPoller -> splitterOrchestrator "Triggers @broker.task function" "Internal"

        # Splitter Logic Flow
        splitterOrchestrator -> pydanticValidator "Sends columnar metadata" "JSON"
        splitterOrchestrator -> gisParser "Sends spatial data/pointers" "WKT/FileKey"

        gisParser -> stagingBucket "Fetches Shapefile (if required)" "Boto3"
        pydanticValidator -> persistenceManager "Passes validated Pydantic model" "Data Object"
        gisParser -> persistenceManager "Passes normalised geometry" "WKB/WKT"

        persistenceManager -> repoInterface "Delegates persistence" "Internal"
        repoInterface -> sqlalchemyRepo "Implemented by" "Internal"
        sqlalchemyRepo -> auroraRds "Executes unified transactional insert" "SQL/SQLAlchemy"
    }

    views {
        component ingestionWorker "Components" {
            include *
            include sqsBroker stagingBucket auroraRds
            autoLayout lr
        }

        styles {
            element "Container" {
                background #438dd5
                color #ffffff
            }
            element "Component" {
                background #85bbf0
                color #000000
            }
            element "Database" {
                shape Cylinder
                background #1f4e79
            }
        }
    }
}
```

### **Site Ingestion Element Breakdown & Splitter Logic**

* **Taskiq Broker:** Replaces raw Boto3 polling logic, handling batching and retries automatically.  
* **Splitter Orchestrator:** Implements the "Split-and-Validate" pattern, decoupling metadata from GIS operations to prevent blocking delays.  
* **Pydantic Validator:** Enforces the **LPDS Call for Sites schema** using Pydantic validation — the authoritative data contract for all incoming submissions.  
* **Geospatial Parser:** Normalises geometries to EPSG:4326 and performs geometry repairs (e.g., fixing self-intersections) using Fiona and Shapely.  
* **PostGIS Loader:** The recombination point that performs a transactionally-safe "upsert" into Aurora using the **Repository Pattern** described in Level 4.

## **Data Flow & Transformation: Verification Gates**

The Data Flow Diagrams (DFDs) illustrate the evolution of data state through specific "Verification Gates" to ensure the warehouse remains authoritative and "spatial-ready."

### **Level 1 DFD: Global Ingestion Flow (As-Is & To-Be)**

This level traces the flow of a site submission through the high-level system processes and buffers.

![Level 1 DFD Ingestion Flow](./diagrams/level1_dfd_ingestion_flow.svg)

Level 1 DFD \- Code snippet (written in Mermaid):

```mermaid
flowchart LR
    S((Submitter)) -- "Raw Payload (JSON)" --> P1(1.0 Inbound Bridge)
    P1 -- "Multipart File" --> DS1[(Raw File Staging)]
    P1 -- "Message" --> Q1{{Submission Queue}}
    Q1 -- "Async Event" --> P2(2.0 Data Sanitisation)
    P2 -- "Cleaned & Normalised Record" --> DS2[(Geospatial Data Warehouse)]
    DS2 -- "Commit Event" --> P3(3.0 Assessment Trigger)
    P3 -. "RAG Score" .-> DS2
    P3 -- "Assessment Report" --> DS3[(Report Storage)]
    DS3 -- "Report Ready" --> P4(4.0 LPA Notification)
    P4 -- "Email Alert" --> LPA[LPA Planning Officer]
```

### **Level 2 DFD: Internal "Splitter Logic" Breakdown**

This level details the functional gates within the **Data Sanitisation** process, highlighting how columnar and spatial data are decoupled and cleaned.

![Level 2 DFD Sanitisation](./diagrams/level2_dfd_sanitisation.svg)

Level 2 DFD \- Code snippet (written in Mermaid):

```
flowchart TD
    Q1{{Submission Queue}} --> P2.1(2.1 Decouple Multipart Payload)
    
    subgraph SanitisationGates [Verification & Cleaning]
        P2.1 -- "Metadata JSON" --> P2.2(2.2 Pydantic Schema Filter)
        P2.1 -- "GeoJSON/Pointer" --> P2.3(2.3 CRS Normalisation EPSG:4326)
        P2.3 -- "Invalid Geometry" --> P2.4(2.4 Shapely Buffer Sanitiser)
    end
    
    P2.2 -- "Validated Model" --> P2.5(2.5 Unified Atomic Transaction)
    P2.4 -- "Repaired WKB" --> P2.5
    P2.5 -- "Unified Upsert" --> DS2[(Geospatial Data Warehouse)]
```

### **Data Flow Element Breakdown**

* **P1 (Inbound Bridge) "AWS WAF / API Gateway":** Corresponds to the secure entry point in the C4 Level 2/3 diagrams. It acts as the gatekeeper for external traffic from our Form Runner, enforcing GDS rate limits and generating S3 pre-signed URLs for large file uploads.  
* **Q1 (Submission Queue) "AWS SQS":** The asynchronous messaging buffer. It decouples the Form Runner from our backend compute to prevent 29-second timeouts and provides a retry mechanism via Dead Letter Queues (DLQs).  
* **P2 (Data Sanitisation) "Call For Sites Ingestion Worker":** The core Python Taskiq worker. The internal DFD steps (P2.2, P2.3, P2.4) map directly to the **Pydantic Validator** (schema validation) and the **Geospatial Parser** (Fiona/Shapely normalisation) defined in the C4 Level 4 Code View.  
* **P2.3 (CRS Normalisation):** Essential for national consistency. It converts all incoming coordinates (e.g., from local British National Grid) to the global **EPSG:4326** standard required for the PDP.  
* **P2.4 (Geometry Sanitiser):** Automatically repairs self-intersecting polygons (using Shapely's buffer(0)) commonly found in developer-provided Shapefiles. This ensures the data is strictly valid according to OGC standards.  
* **P2.5 (Atomic Transaction):** Merges the two data streams (Columnar + Spatial) and ensures the record is persisted as a single unit of work via SQLAlchemy. The current implementation performs a straight INSERT; an UPSERT path for re-submissions is planned for the target SQS phase.
* **DS1 (Raw Data Staging) "S3 Staging Bucket":** The encrypted "landing zone" for original, un-transformed Shapefiles and multipart payloads, held for 6 months.  
* **DS2 (Authority Warehouse) "Aurora PostGIS Database":** The final authoritative data store where unified, cleaned, and "spatial-ready" records are persisted.  
* **P3 (Assessment Trigger) "EventBridge & Assessment Engine":** The hand-off process where a successful DB commit emits an event to trigger the Go-based Assessment Engine for automated RAG scoring.

## **C4 Level 4: Code View \- Call For Sites Ingestion Worker**

The Code View provides the structural hierarchy of the Python ingestion implementation, defining the primary domain models and repository interfaces.

![Level 4 Code view call for sites](./diagrams/C4_level4_sequential_logic_view.svg)

Level 4 Code view \- Call for sites ingestion worker \- Code snippet (written in .dsl Structurizr)

```
workspace "Ingestion Code View" "Structural class hierarchy for the Python Taskiq worker." {
    model {
        localPlansSystem = softwareSystem "Local Plans Digital System" {
            ingestionWorker = container "Call For Sites Ingestion Worker" {
                # Pydantic Domain Models
                callForSitesModel = component "CallForSitesSubmission" "Pydantic BaseModel" "The root aggregate for validated site submissions."
                submitterInfoModel = component "SubmitterInfo" "Pydantic BaseModel" "Nested model for PII and role data."
                siteMetadataModel = component "SiteMetadata" "Pydantic BaseModel" "Nested model for columnar site history."

                # Logic & Persistence Components
                splitterOrchestrator = component "SplitterOrchestrator" "Python Logic" "Coordinates the decoupling of metadata and spatial streams."
                submissionRepoInterface = component "ISubmissionRepository" "Python Interface" "Abstract base class for persistent storage operations."
                sqlalchemyRepo = component "SqlAlchemySubmissionRepository" "SQLAlchemy / PostGIS" "Concrete implementation handling WKBElement mapping."
            }
        }

        # Relationships / Class Hierarchy
        callForSitesModel -> submitterInfoModel "Contains (Composition)"
        callForSitesModel -> siteMetadataModel "Contains (Composition)"
        splitterOrchestrator -> callForSitesModel "Instantiates for Validation"
        splitterOrchestrator -> submissionRepoInterface "Delegates Persistence"
        sqlalchemyRepo -> submissionRepoInterface "Implements"
    }

    views {
        component ingestionWorker "CodeStructure" "Structural module boundaries and class relationships." {
            include *
            autoLayout
        }

        styles {
            element "Component" {
                background #85bbf0
                color #000000
                shape RoundedBox
            }
        }
    }
}
```

### **Implementation: SQLAlchemy Repository Pattern for PostGIS**

To ensure testability and strict separation between domain logic and spatial persistence, the system utilises the Repository Pattern with **GeoAlchemy2**.

#### **1\. Pydantic Model Class Relationships**

The CallForSitesSubmission class serves as the **Aggregate Root**. It uses Pydantic's composition pattern to nest SubmitterInfo and SiteMetadata. This structural relationship ensures that the SplitterOrchestrator can perform a single validation call on the inbound JSON before the data is passed to the specialised GeospatialParser or SqlAlchemySubmissionRepository.

#### **2\. PostGIS Persistence Logic**

The concrete SqlAlchemySubmissionRepository implements the ISubmissionRepository contract and performs an atomic 8-table insert within a single database transaction. It handles the full lifecycle: resolving or creating the LPA record, converting Shapely geometries into PostGIS-native WKB via from_shape with SRID 4326, persisting the site record with dual-address storage (address_json for internal queries, address_text for PDP/public compliance), followed by the submission, submitter, owner, constraint, and optional assessment records. The save_and_exit table is intentionally excluded — it is write-only from the synchronous Hapi.js layer and read-only for the Ingestion Worker.

Python \- skeleton for writing the SqlAlchemySubmissionRepository class:

```py
class SqlAlchemySubmissionRepository(ISubmissionRepository):
    def save(self, submission: CallForSitesSubmission, session: Session) -> UUID:
        # 1. Insert or resolve lpa
        lpa = self._get_or_create_lpa(submission.lpa_id, session)
        # 2. Insert site (with PostGIS geometry + dual address)
        site = SiteTable(
            name=submission.site_metadata.name,
            address_json=submission.site_metadata.address_json,   # INTERNAL USE ONLY
            address_text=submission.site_metadata.address_text,   # public/PDP-compliant
            boundary=from_shape(geometry, srid=4326),
            current_use=submission.site_metadata.current_use,
            proposed_use=submission.site_metadata.proposed_use,
            ...
        )
        session.add(site)
        session.flush()
        # 3. Insert submission (references site)
        sub = SubmissionTable(
            id=submission.submission_id,
            site_id=site.id,
            lpa_id=submission.lpa_id,
            status="submitted",
            ...
        )
        session.add(sub)
        session.flush()
        # 4. Insert submitter
        submitter = SubmitterTable(
            submission_id=sub.id,
            **submission.submitter.model_dump()
        )
        session.add(submitter)
        # 5. Insert owners (dual address)
        for owner in submission.owners:
            session.add(OwnerTable(
                submission_id=sub.id,
                address_json=owner.address_json,
                address_text=owner.address_text,
                **owner.model_dump(exclude={"address_json", "address_text"})
            ))
        # 6. Insert constraints
        for constraint in submission.constraints:
            session.add(ConstraintTable(site_id=site.id, **constraint.model_dump()))
        # 7. Insert assessment (optional)
        if submission.assessment:
            session.add(AssessmentTable(site_id=site.id, **submission.assessment.model_dump()))
        session.commit()
        return sub.id
```

#### **3\. Transactional Integrity**

The **Taskiq Worker** orchestrates the session lifecycle. A single unit of work (one SQS message) results in a single database transaction. If any part of the insert fails, the session.rollback() is triggered, and the message is returned to SQS for retry, ensuring no partial or "orphan" site data enters the warehouse.

#### **4\. Python Interface as Architectural Blueprint**

The **ISubmissionRepository** serves as a architectural blueprint for data access. It defines *what* operations can be performed on your data, without worrying about *how* they are actually executed.

Here is a breakdown of exactly what it does and why it is crucial for a worker process like the **Call for sites ingestion worker**.

##### **What Exactly Does It Do?**

Because it is an **Abstract Base Class (ABC)** in Python, it doesn't contain actual, working database code. Instead, it acts as a formal contract.

It defines a set of empty methods (using Python's `@abstractmethod` decorator) that any concrete storage class *must* implement. For an ingestion worker, these methods typically look like:

* `save_submission(submission)`  
* `get_submission_by_id(id)`  
* `update_status(id, status)`

It essentially tells the rest of the application: *"Hey, whatever database we end up using, I guarantee it will have these exact capabilities."*

##### **Why Is It Needed?**

There are three major architectural reasons this interface is vital for your ingestion worker:

- ###### **Decoupling the Ingestion Logic from the Database**

Your ingestion worker's primary job is business logic: receiving a "Call for Sites" payload, validating it, processing boundaries, and parsing metadata. It shouldn't care whether that data is being saved to a PostgreSQL database, MongoDB, AWS S3, or a local JSON file. By depending on the `ISubmissionRepository` interface rather than a specific database library, the core ingestion logic remains entirely isolated from infrastructure details.

- ###### **Flawless Mocking and Unit Testing**

Testing workers that interact with databases can be a nightmare if they are tightly coupled. Because you have an abstract interface, you can easily create a "Mock" repository for your unit tests:

##### **Can you skip it for MVP?**

Short answer, yes. What to do instead:

**The Faster MVP Option: Tight Coupling:**

Instead of creating an abstract base class (ISubmissionRepository) and then writing a concrete implementation (like PostgresSubmissionRepository), you can just write a single, straightforward class or function that writes directly to the database.

**Why this moves faster now:**

- Less Boilerplate: Fewer files to create, fewer abstract concepts to map out.  
- Direct Path: The ingestion worker directly calls the database client library (e.g., SQLAlchemy or psycopg2 in Python) and saves the data.  
- Fewer Decisions: You don't have to design a clean, future-proof API interface before you fully understand the data requirements.

**The Risk (Technical Debt):**

If you change your mind about the database later, or if writing unit tests becomes mandatory for a production release, you, the engineers, will have to spend time untangling the code to add the interface back in.

Python

```py
# A mock repository used only for testing, no real database required
class MockSubmissionRepository(ISubmissionRepository):
    def __init__(self):
        self.storage = {}
        
    def save_submission(self, submission):
        self.storage[submission.id] = submission
```

This allows you to test the ingestion worker's logic instantly in your CI/CD pipeline without needing to spin up a real database instance.

## **Implementation & Deployment: Infrastructure Integration**

This section defines the physical deployment of the LPDS within Local Plans infrastructure.

### **C4 Level 5: Deployment Diagram**

![C4 Level 5 Deployment Diagram](./diagrams/c4_level5_deployment_diagram_v2.svg)

Call for Sites Integration view \- Code snippet (written in .dsl Structurizr)

```
workspace "Deployment Environment" "Infrastructure blueprint for Local Plans AWS deployment." {
    model {
        # Software Systems
        localPlansSystem = softwareSystem "Local Plans Digital System"
        govNotify = softwareSystem "Gov.uk Notify" "External API for magic link and notification delivery."

        deploymentEnvironment "Live" {
            awsCloud = deploymentNode "Local Plans AWS Cloud" "UK-South-1" "AWS Infrastructure" {
                vpcNode = deploymentNode "VPC" "10.0.0.0/16" "AWS VPC" {
                    publicSubnet = deploymentNode "Public Subnet" "API Perimeter" "AWS Subnet" {
                        wafGateway = infrastructureNode "WAF / API Gateway" "AWS Managed" "AWS Native"
                    }
                    privateSubnet = deploymentNode "Private Subnet" "Worker Tiers" "AWS Subnet" {
                        fargateCluster = deploymentNode "Fargate ECS Cluster" "Compute Engine" "AWS ECS" {
                            formRunnerInstance = infrastructureNode "Form Runner" "Hapi.js + @defra/forms-engine-plugin"
                            localPlansInstance = infrastructureNode "Ingestion Worker" "Python / Taskiq"
                        }
                        rdsCluster = deploymentNode "Aurora Cluster" "PostGIS Tier" "AWS RDS" {
                            rdsInstance = infrastructureNode "Geospatial Data Warehouse" "PostgreSQL" "RDS"
                        }
                    }
                    cacheSubnet = deploymentNode "Cache Subnet" "Session Cache Tier" "AWS Subnet" {
                        redisCluster = deploymentNode "ElastiCache Cluster" "Redis" "AWS ElastiCache" {
                            sessionCache = infrastructureNode "Session Cache" "Redis via @hapi/catbox-redis"
                        }
                    }
                }
                sqsNode = deploymentNode "Messaging Tier" "Submission Queue" "AWS SQS" {
                    sqsQueue = infrastructureNode "Submission SQS Topic"
                }
            }

            # Deployment Element Relationships
            formRunnerInstance -> wafGateway "Pushes JSON Payload (POST)" "HTTPS/TLS 1.2+"
            formRunnerInstance -> sessionCache "Reads/writes form state" "Catbox/Redis"
            formRunnerInstance -> govNotify "Sends magic link email" "API/HTTPS"
            wafGateway -> sqsQueue "Enqueues Event" "SQS/IAM"
            sqsQueue -> localPlansInstance "Triggers Subscriber" "Taskiq-SQS"
            localPlansInstance -> rdsInstance "Persists Record" "SQL/SQLAlchemy"
        }
    }

    views {
        deployment * "Live" "IntegrationView" "physical distribution of components." {
            include *
            autoLayout lr
        }

        styles {
            element "Software System" {
                background #1168bd
                color #ffffff
            }
            element "Infrastructure Node" {
                shape RoundedBox
                background #1168bd
                color #ffffff
            }
        }
    }
}

```

### **Deployment Breakdown**

1. **The Inbound Bridge:** Our **Form Runner** (Hapi.js incorporating the `@defra/forms-engine-plugin`) runs as a Fargate task within the Local Plans AWS VPC. It pushes validated JSON directly to the **AWS API Gateway**. This bridge is secured via TLS 1.2+ and GDS rate limiting.  
2. **Serverless Compute (Fargate):** To satisfy the **2GB memory requirement** for geospatial joins, the Python and Go workers are deployed as **AWS Fargate** tasks rather than standard Lambdas. This provides predictable performance and prevents 15-minute execution timeouts during heavy batch processing.  
3. **Isolation (VPC):** The core database and worker tiers reside entirely in **Private Subnets**. They are unreachable from the public internet; traffic is only permitted via the **SQS Messaging Tier** the **API Gateway** perimeter, or outbound to **Gov.uk Notify** for email dispatch. 
4. **Session Cache Tier:** A dedicated ElastiCache for Redis cluster sits in its own subnet to serve as the distributed session store for Save & Exit state. The Form Runner writes and reads form state to this cache via the Catbox/Redis protocol, while magic link emails are dispatched through the Gov.uk Notify external API.

## **Pydantic Models for Call For Sites (LPDS Schema)**

Python code for Pydantic models:

```py
from datetime import date, datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field, EmailStr
from enum import Enum


class SubmitterType(str, Enum):
    INDIVIDUAL = "individual"
    COMPANY = "company"
    CHARITY = "charity"
    PUBLIC = "public"
    PARISH_COUNCIL = "parishCouncil"


class SiteConnection(str, Enum):
    LAND_OWNER = "landOwner"
    PROPERTY_OWNER = "propertyOwner"
    DEVELOPER = "developer"
    COMMERCIAL = "commercial"
    LOCAL_RESIDENT = "localResident"
    COMMUNITY_GROUP = "communityGroup"
    OTHER = "other"


class SubmitterInfo(BaseModel):
    name: str = Field(..., min_length=2)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    submitter_type: Optional[SubmitterType] = None
    role: SiteConnection
    role_other: Optional[str] = None
    acting_on_behalf_of: Optional[str] = None
    client_submitter_type: Optional[SubmitterType] = None
    client_connection_to_site: Optional[SiteConnection] = None
    notes: Optional[str] = None
    entry_date: Optional[date] = None


class OwnerInfo(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    address_json: Optional[dict] = None
    address_text: Optional[str] = None
    notes: Optional[str] = None
    entry_date: Optional[date] = None


class SiteMetadata(BaseModel):
    name: str
    address_json: Optional[dict] = None
    address_text: Optional[str] = None
    uprn: Optional[int] = None
    grid_reference: Optional[str] = None
    gross_area_ha: Optional[float] = None
    document_url: Optional[str] = None
    documentation_url: Optional[str] = None
    notes: Optional[str] = None
    organisation_entity: Optional[int] = None
    reference: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    current_use: List[str] = Field(default_factory=list)
    proposed_use: List[str] = Field(default_factory=list)
    is_brownfield: Optional[str] = None
    estimated_jobs: Optional[str] = None
    estimated_homes: Optional[str] = None
    is_existing_lease: Optional[str] = None
    multiple_developments: Optional[str] = None
    is_marketed: Optional[str] = None
    has_access_issues: Optional[bool] = None
    vehicle_access: Optional[str] = None
    has_contamination: Optional[bool] = None
    other_constraints_description: Optional[str] = None


class LpaInfo(BaseModel):
    lpa_id: str
    entity: Optional[int] = None
    reference: Optional[str] = None
    name: str
    type: Optional[str] = None
    statistical_geography: Optional[str] = None
    organisation_entity: Optional[int] = None
    document_url: Optional[str] = None
    documentation_url: Optional[str] = None
    notes: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    contact_name: Optional[str] = None
    contact_email: Optional[EmailStr] = None


class ConstraintInfo(BaseModel):
    constraint_type: str
    constraint_name: Optional[str] = None
    reference: Optional[str] = None
    document_url: Optional[str] = None
    documentation_url: Optional[str] = None
    notes: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    pdp_entity_id: Optional[int] = None
    pdp_entity_url: Optional[str] = None
    source: str = "user_reported"
    status: Optional[str] = None
    mitigation_text: Optional[str] = None


class AssessmentInfo(BaseModel):
    suitability_rag: Optional[str] = None
    assessed_by: Optional[str] = None
    assessment_notes: Optional[str] = None
    processed_at: Optional[datetime] = None
    entry_date: Optional[date] = None


class CallForSitesSubmission(BaseModel):
    submission_id: UUID
    lpa_id: str
    lpa: Optional[LpaInfo] = None
    submitter: SubmitterInfo
    owners: List[OwnerInfo] = Field(default_factory=list)
    site_metadata: SiteMetadata
    constraints: List[ConstraintInfo] = Field(default_factory=list)
    assessment: Optional[AssessmentInfo] = None
    geometry_json: Optional[dict] = None
    file_pointer: Optional[str] = None
    notes: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class SecurityQuestion(str, Enum):
    MEMORABLE_PLACE = "memorable-place"
    CHARACTER_NAME = "character-name"
    AUDIO_RECOMMENDATION = "audio-recommendation"


class SaveAndExitRecord(BaseModel):
    id: UUID
    submission_id: UUID
    magic_link_id: str
    magic_link_group_id: str
    email: EmailStr = Field(..., description="Email address magic link was sent to")
    security_question: SecurityQuestion
    security_answer_hash: str = Field(..., description="argon2id hash of the security answer")
    form_state: dict = Field(..., description="Snapshot of form submission state")
    expires_at: datetime
    invalid_attempts: int = 0
    locked_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    resumed_at: Optional[datetime] = None

```

## **Data Modelling for Site Submissions (DBML)**

![Data Model](./diagrams/png_files/call_for_sites_data_model.png)

Code snippet \- DBML (canonical schema from [`diagrams/call_for_sites_data_model.dbml`](./diagrams/call_for_sites_data_model.dbml)):

```
Project "Local Plans Digital System" {
  database_type: 'PostgreSQL'
  Note: 'Authoritative data store for the 30-month accelerated planning lifecycle.'
}

Table lpa {
  lpa_id varchar [pk, note: 'PDP: local-planning-authority']
  entity bigint [null, note: 'PDP: entity — PDP entity number']
  reference varchar [null, note: 'PDP: reference — persistent identifier']
  name varchar [note: 'PDP: name']
  type varchar [note: 'PDP: local-authority-type']
  statistical_geography varchar [note: 'PDP: statistical-geography']
  organisation_entity bigint [null, note: 'PDP: organisation-entity']
  document_url varchar [null, note: 'PDP: document-url']
  documentation_url varchar [null, note: 'PDP: documentation-url']
  notes text [null, note: 'PDP: notes']
  start_date date [null, note: 'PDP: start-date']
  end_date date [null, note: 'PDP: end-date']
  entry_date date [null, note: 'PDP: entry-date']
  contact_name varchar [note: 'onboarding field, not from PDP']
  contact_email varchar [note: 'onboarding field, not from PDP']
  submission_url_slug varchar [unique]
  is_active boolean [default: true]
}

Table submission {
  id uuid [pk]
  site_id uuid [ref: > site.id]
  lpa_id varchar [ref: > lpa.lpa_id]
  status varchar [note: 'draft, submitted, archived']
  created_at timestamptz [default: `now()`]
  submitted_at timestamptz
  draft_expiry timestamptz [note: '29-day limit']
  retention_expiry timestamptz [note: '6-month statutory limit']
  notes text [null]
  start_date date [null, note: 'PDP: start-date']
  end_date date [null, note: 'PDP: end-date']
  entry_date date [null, note: 'PDP: entry-date — when this record was last updated']
}

Table site {
  id uuid [pk]
  entity_id bigint [null, unique, note: 'PDP entity ID if promoted to dataset; PDP: entity']
  reference varchar [null, note: 'PDP: reference — persistent identifier']
  name varchar [note: 'PDP: name']
  address_json jsonb [note: 'INTERNAL USE ONLY — structured address, not for public exposure per OS/OGL']
  address_text text [null, note: 'PDP: address-text — flat text, paired with uprn']
  boundary "geometry(Polygon, 4326)"
  gross_area_ha float
  uprn bigint [null, note: 'PDP: uprn']
  grid_reference varchar [null]
  document_url varchar [null, note: 'PDP: document-url']
  documentation_url varchar [null, note: 'PDP: documentation-url']
  notes text [null, note: 'PDP: notes']
  organisation_entity bigint [null, note: 'PDP: organisation-entity — LPA entity code']
  start_date date [null, note: 'PDP: start-date']
  end_date date [null, note: 'PDP: end-date']
  entry_date date [null, note: 'PDP: entry-date']
  current_use jsonb [note: 'array of form vals: site.usage.current.*']
  proposed_use jsonb [note: 'array of form vals: site.usage.potential.*']
  estimated_jobs text [null, note: 'text to allow range e.g. "50-200"; form: site.usage.potential.employment.count']
  estimated_homes text [null, note: 'text to allow range e.g. "20-50"; form: site.usage.potential.housing.count']
  is_brownfield varchar [null, note: 'Yes, No, Don\'t know; form: brownfieldSite']
  is_existing_lease varchar [null, note: 'Yes, No, Don\'t know; existing uses with lease']
  multiple_developments varchar [null, note: 'Yes, No, Maybe; willing to join adjacent sites']
  is_marketed varchar [null, note: 'Yes, No; has the site been marketed']
  has_access_issues boolean [null, note: 'access issues e.g. reliance on land owned by another party']
  vehicle_access varchar [null, note: 'Yes, No, New access will be provided']
  has_contamination boolean [null, note: 'contamination or pollution constraints']
  other_constraints_description text [null, note: 'form: site.constraints.other.mitigations']
}

Table submitter {
  id uuid [pk]
  submission_id uuid [ref: > submission.id]
  name varchar
  email varchar
  phone varchar [null]
  submitter_type varchar [null, note: 'individual, company, charity, public, parishCouncil; form: submitter.type']
  role varchar [note: 'landOwner, propertyOwner, developer, commercial, localResident, communityGroup, other; form: submitter.siteConnection']
  role_other text [null, note: 'free text if role is "other"; form: submitter.siteConnectionOther']
  acting_on_behalf_of varchar [null, note: 'Yes, No; submitting on behalf of someone else']
  client_submitter_type varchar [null, note: 'individual, company, charity, public, parishCouncil; form: submitter.client.type']
  client_connection_to_site varchar [null, note: 'form: submitter.client.siteConnection']
  notes text [null]
  entry_date date [null, note: 'PDP: entry-date']
}

Table owner {
  id uuid [pk]
  submission_id uuid [ref: > submission.id]
  name varchar
  email varchar [null]
  address_json jsonb [note: 'INTERNAL USE ONLY — structured address, not for public exposure per OS/OGL']
  address_text text [null, note: 'PDP: address-text — flat text for public/open data']
  notes text [null]
  entry_date date [null, note: 'PDP: entry-date']
}

Table constraint {
  id uuid [pk]
  site_id uuid [ref: > site.id]
  constraint_type varchar [note: 'e.g. designated.conservationArea, flood.zoneThree, greenBelt, tpo']
  constraint_name varchar [null, note: 'human-readable name e.g. "Conservation Area"']
  reference varchar [null, note: 'PDP: reference — persistent identifier']
  document_url varchar [null, note: 'PDP: document-url — link to the designation order']
  documentation_url varchar [null, note: 'PDP: documentation-url — landing page']
  notes text [null, note: 'PDP: notes']
  start_date date [null, note: 'PDP: start-date']
  end_date date [null, note: 'PDP: end-date']
  entry_date date [null, note: 'PDP: entry-date']
  pdp_entity_id bigint [null, note: 'PDP: entity; e.g. 7010002010']
  pdp_entity_url varchar [null, note: 'PDP: full URL to entity page']
  source varchar [default: 'user_reported', note: 'user_reported or pdp_verified']
  status varchar [null, note: 'Yes, No, Don\'t know — does this constraint apply?']
  mitigation_text text [null, note: 'form: property.constraints.planning.mitigations.* — explanation of how submitter will deal with this constraint']
}

Table assessment {
  id uuid [pk]
  site_id uuid [ref: > site.id]
  suitability_rag varchar
  assessed_by varchar
  assessment_notes text
  processed_at timestamptz
  entry_date date [null, note: 'PDP: entry-date']
}

Table save_and_exit {
  id uuid [pk]
  submission_id uuid [ref: > submission.id, note: 'FK to the draft submission being saved']
  magic_link_id varchar [unique, not null, note: 'JWT jti — unique token identifier']
  magic_link_group_id varchar [not null, note: 'UUID grouping multiple resume tokens for same session']
  email varchar [not null, note: 'Email address magic link was sent to']
  security_question varchar [not null, note: 'memorable-place, character-name, audio-recommendation']
  security_answer_hash varchar [not null, note: 'argon2id hash of the security answer']
  form_state jsonb [not null, note: 'Snapshot of form submission state at time of save']
  expires_at timestamptz [not null, note: 'Magic link expiry timestamp']
  invalid_attempts int [default: 0, note: 'Count of failed security answer attempts']
  locked_at timestamptz [null, note: 'Locked after MAX_INVALID_ATTEMPTS failures']
  created_at timestamptz [default: `now()`]
  resumed_at timestamptz [null, note: 'Timestamp when user successfully resumed']
}

```

> **Schema update — Save & Exit:** The canonical data model has been expanded with a `save_and_exit` table to persist draft form state, magic link tokens, and security question data. See the `save_and_exit` table definition in [`diagrams/call_for_sites_data_model.dbml`](./diagrams/call_for_sites_data_model.dbml) and the [Save and Exit - Session Recovery Architecture Addendum](./Save%20and%20Exit%20-%20Session%20Recovery%20Architecture.md) for the full design.

The "gross\_area\_ha" is a point of argument. I added it there as optional. A more robust architecture is to go with a hybrid approach where we "honour" the Planning Data Platform standard while keeping the application performant and easy to query. To achieve this we can use PostgreSQL Generated Columns.

This means that Instead of choosing between storing or calculating, we can define gross\_area\_ha as a column that automatically calculates and stores itself directly inside the database whenever the boundary geometry changes.

The code for that in SQL can look like this:

```sql
ALTER TABLE site ADD COLUMN gross_area_ha FLOAT
GENERATED ALWAYS AS (ST_Area(boundary::geography) / 10000) STORED;
```

## **Data Flow: Asynchronous Ingestion Journey**

![Async Ingestion Pre Signed S3](./diagrams/async_ingestion_pre_signed_s3_url.svg)

```
workspace "Local Plans Digital System" "Asynchronous Ingestion Flow" {
    model {
        # Actors
        developer = person "Developer / Submitter" "Existing actor; provides geospatial data via direct map interaction or file upload."
        
        # Software System & Containers
        localPlansSystem = softwareSystem "Local Plans Digital System" "Central orchestration layer." {
            waf = container "AWS WAF / API Gateway" "AWS Native" "Secure entrance; filters traffic and handles pre-signed URL requests."
            stagingBucket = container "Raw Data Staging" "AWS S3 (SSE-KMS)" "Encrypted storage for raw file uploads." "Database"
            sqsInbound = container "Submission SQS Topic" "AWS SQS" "Asynchronous buffer for multipart form payloads."
            ingestionWorker = container "Call For Sites Ingestion Worker" "Python / FastAPI / Taskiq" "SQS Subscriber; parses GeoJSON/Shapefile and performs ETL."
            auroraDb = container "Geospatial Data Warehouse" "Aurora PostgreSQL/PostGIS" "Authoritative spatial storage." "Database"
        }

        # Definition of Relationships for Dynamic View
        developer -> waf "Interacts with" "HTTPS"
        waf -> developer "Returns data to" "HTTPS/JSON"
        developer -> stagingBucket "Uploads files directly to" "HTTPS/Boto3"
        waf -> sqsInbound "Enqueues event to" "SQS/Event"
        sqsInbound -> ingestionWorker "Delivers messages to" "Taskiq-SQS"
        ingestionWorker -> stagingBucket "Reads files from" "Boto3/HTTPS"
        ingestionWorker -> auroraDb "Writes clean spatial data to" "SQL/SQLAlchemy"
    }

    views {
        # The Dynamic View is rendered as a Sequence Diagram by Structurizr
        dynamic localPlansSystem "AsyncIngestionJourney" "Async Ingestion & S3 Pre-signed URL Sequence" {
            developer -> waf "1. Requests pre-signed S3 upload URL"
            waf -> developer "2. Generates and returns pre-signed URL & unique S3 pointer"
            developer -> stagingBucket "3. Uploads large raw spatial files (Shapefile/GeoJSON) directly"
            developer -> waf "4. Submits metadata (PII, Site History) & S3 file pointer"
            waf -> sqsInbound "5. Enqueues metadata payload and S3 reference"
            waf -> developer "6. Returns asynchronous 202 Accepted acknowledgement to browser"
            sqsInbound -> ingestionWorker "7. Polls and consumes message from queue"
            ingestionWorker -> stagingBucket "8. Retrieves raw spatial files from S3 using pointer"
            ingestionWorker -> auroraDb "9. Performs validation/repair & commits unified database transaction"
            
            autoLayout lr
        }

        styles {
            element "Element" {
                background #1168bd
                color #ffffff
            }
            element "Container" {
                background #438dd5
                color #ffffff
            }
            element "Database" {
                shape Cylinder
                background #1f4e79
            }
            relationship "Relationship" {
                dashed true
                color #707070
            }
        }
    }
}
```

1. **Identity:** Submitter enters their email. Our **Form Runner** (incorporating the Defra Forms engine plugin) handles "Save & Return" natively, with the detailed Save & Exit / Session Recovery design defined in the [Save and Exit - Session Recovery Architecture Addendum](./Save%20and%20Exit%20-%20Session%20Recovery%20Architecture.md).  
2. **GIS Ingestion:** Submitter draws a polygon (GeoJSON) or uploads a Shapefile. If uploading, frontend pushes directly to **S3 Staging** via **Pre-signed URL**.  
3. **Enqueuing:** Payload is pushed to the **Submission SQS Topic**.  
4. **Polling:** **Taskiq Broker** (Python) pulls the message using Long Polling.  
5. **Splitting & Validation:** **Ingestion Worker** validates metadata (Pydantic against LPDS Call for Sites schema) and normalises geometry (Fiona/Shapely).  
6. **Persistence:** The worker executes a repository-driven transaction into **Aurora PostGIS**.  
7. **Sifting:** **EventBridge** triggers the **Assessment Engine** (Go) for automated RAG scoring.  
8. **LPA Retrieval:** LPA Planner logs into the **Dashboard** to view and download reports.

## **Architectural Decision Records**

### **API Layer Technology Selection (FastAPI vs. Lambda)**

FastAPI was selected to handle memory-intensive GIS parsing (at least **2GB shared memory**) and prevent 29-second timeouts during large multipart uploads.

### **Ingestion Orchestration (Taskiq-SQS vs. Raw Boto3)**

**Decision:** Use **Taskiq-SQS** for the polling loop. **Rationale:** It provides high-level abstractions (@broker.task) that reduce boilerplate for developers, accelerating development velocity for the Private Beta.

### **Inbound Magic Link Security vs. Gov.uk Notify {\#adr-magic-link}**

**Decision:** Maintain an internal **API Gateway** and **Magic Link Validator** for inbound traffic. **Rationale:** Gov.uk Notify only handles delivery; the internal system must enforce **29-day temporal limits** and mitigate brute-force attempts on Official-Sensitive data.

**Detailed design:** The full Save & Exit / Session Recovery architecture — including JWT magic link structure, security question challenge, brute-force lockout, and session cache design — is defined in the [Save and Exit - Session Recovery Architecture Addendum](../Save%20and%20Exit%20-%20Session%20Recovery%20Architecture.md).

### **Assessment Engine Language Selection (Go)**

**Decision:** Use Go for parallel spatial joins. **Rationale:** Go's goroutines enable concurrent GIST-indexed queries across national layers with minimal overhead, reducing RAG processing time.

### **Dual-Address Strategy: Structured vs. Flat Address Storage**

**Decision:** Store both `address_json` (structured, JSONB) and `address_text` (flat text) on the `site` and `owner` tables. Similarly, store `submitter_address_json` and `client_address_json` for submitter PII addresses.

**Rationale:** The Planning Data Platform's open data standards (OGL3) cannot include structured Ordnance Survey address data due to OS IP concerns. `address_json` is retained for internal analytical querying (e.g., `WHERE town = 'Reading'`), while `address_text` provides the PDP-compliant flat text for public exposure. Submitter addresses additionally carry PII sensitivity, requiring column-level access controls.

**Rules of the road:**
1. `address_json` (and `submitter_address_json`/`client_address_json`) must be **excluded from all public-facing data exports**, PDP feeds, and OGL3-licensed artifacts.
2. Only `address_text` and UPRN are exposed publicly.
3. Submitter address JSON fields require **column-level access controls** in PostgreSQL and must be filtered at the application/API layer.

### **Form Runner Technology: Consumed Library vs. Custom Build**

**Context:** The Call for Sites service requires a GDS-compliant public-facing form interface with Q&A Save & Return, GeoJSON polygon capture, file upload, session state management, and security question recovery.

**Options considered:**

1. **Custom build** — Develop form rendering, validation, session management, and save-and-return from scratch

2. **Consume @defra/forms-engine-plugin** — Integrate the existing Defra Forms engine as a Hapi.js plugin

**Decision:** Use `@defra/forms-engine-plugin` as a consumed npm library within our Hapi.js Form Runner.

**Rationale:**

- The plugin provides GDS-compliant form rendering, Q&A Save & Return, and session state management off the shelf — avoiding significant reimplementation effort

- The plugin's `SaveAndExitHandler` hook interface allows us to inject our own persistence (Aurora PostgreSQL) and notification (Gov.uk Notify) without forking the plugin

- Defra Forms is already used across UK government digital services, providing a well-tested baseline for the Private Beta timeline

**Explicit boundary:** The plugin handles form capture, client-side validation, and session state only. All downstream processing — submission validation (Pydantic), ingestion (Taskiq), persistence (SQLAlchemy), geospatial parsing (Fiona/Shapely), and assessment (Go) — is fully Local Plans-owned and operates on our infrastructure.

**Risks:**

- Dependency on the plugin's release cycle for bug fixes and security patches

- Plugin API changes may require adapter updates in our Form Runner

- Limited to the Hapi.js ecosystem; future migration to a different framework would require replacing the form layer

### Source Entity Field Strategy: Snapshot vs. Live API Lookup

**Context:** The lpa table copies fields from the Planning Data Platform (name, type, statistical_geography, etc.) and the constraint table copies PDP constraint references. If PDP data changes at source, the local copy becomes stale.
Decision: Snapshot PDP fields at the point of each record's entry_date. Do not perform live API lookups at query time.

**Rationale:**

- LPA metadata (name, type) changes infrequently — a snapshot is sufficient for the 30-month plan-making cycle

- Constraint data pinned to the entry_date provides an audit trail: what constraints applied at the time of assessment matters more than current constraint data

- Live API lookups would add latency to every dashboard load and assessment run, and create a hard dependency on PDP API availability

- A periodic batch sync job (daily/weekly from PDP) can refresh the cached fields as a post-MVP enhancement

**Risk:** If an LPA is restructured or a constraint boundary changes at PDP mid-assessment, our snapshot predates the change. **Mitigated** by the periodic sync job and clear entry_date versioning on every row.

### Submission Object vs. Site Object

**Context:** The current schema stores form question answers (current_use, is_brownfield, has_access_issues, etc.) on the site table rather than the submission table.

**Decision:** Keep question answers on the site object. The submission remains the audit wrapper (status, timestamps, LPA reference).

**Rationale:**

- The site is the set of physical characteristics about a piece of land — boundary, current use, contamination, access constraints. These describe the land, not the submission envelope.

- The submission represents a single submission event (status, retention_expiry, submitted_at). It is transient; the site is persistent.

- A site may receive multiple submissions over time (resubmissions, appeals, re-assessments). The submission table tracks each event while the site record accumulates the authoritative characteristics.

### Structured Columns vs. JSONB Blob for Form Answers

**Context:** Form answers could be stored as individual structured columns on the site table (current design) or as a single JSONB key:value blob.

**Decision:** Use structured columns with explicit types. Do not use a JSONB answers blob.

**Rationale:**

- **Type safety:** has_contamination: boolean is enforced by the schema; a JSONB blob accepts any value for any key

- **PostGIS integration:** boundary must be a geometry(Polygon, 4326) column — it cannot live natively as a spatial type in a JSONB field. If stored in a JSONB field, the database will treat it merely as a text/structure field.

- **Generated columns:** gross_area_ha is a GENERATED ALWAYS AS (ST_Area(boundary::geography) / 10000) STORED — not possible with JSONB

- **Indexing:** GIST indexes on geometry and B-tree indexes on boolean/string columns are far more efficient than JSONB path queries

- **Queryability:** A JSONB blob requires path extraction (WHERE site_answers->>'has_contamination' = 'true') instead of a natural WHERE has_contamination = true

- **Migrations:** New form fields should go through deliberate, version-controlled DB migrations — appropriate for a regulated planning system

**Risk:** Adding a new form question requires a DB migration. For MVP the field set is well-defined from the PlanX prototyping, so migration churn is expected to be low. If the form evolves rapidly post-MVP, migration overhead is acceptable for the benefits above.

## **Conclusion**

The Architectural Framework establishes the Local Plans Digital System as a robust, asynchronous control plane. By incorporating **Data Flow Diagrams (DFDs)** for the "Splitter Logic" and **Pydantic models** for structural validation, the system ensures data integrity through clear "Verification Gates." The hybrid stack — utilising TypeScript for the Dashboard and specialised Python workers for GIS — respects resource constraints while ensuring the spatial-readiness necessary for the 30-month mandate. Our **Form Runner** (Hapi.js incorporating the `@defra/forms-engine-plugin`) provides the public-facing submission interface, with the Defra Forms library acting as a consumed component within the broader Local Plans-owned architecture. The **Save & Exit / Session Recovery** feature extends the architecture with secure draft state persistence, magic link authentication, and distributed session caching via Redis, as detailed in the [Save and Exit - Session Recovery Architecture Addendum](./Save%20and%20Exit%20-%20Session%20Recovery%20Architecture.md).

#### **Works cited**

1. Session Transfer: Local Plans 30-Month Accelerated Process  
2. Project\_Context\_Summary\_May\_2026.pdf  
3. Technical Architecture & Implementation Patterns for Geospatial Data Management within DEFRA: A Strategic Analysis of PostGIS, AWS RDS, and GeoJSON Integration \- V1  
4. Call for sites Form (private beta)  
5. Talk through system designs  
6. Call with Sean, Aman and Defra engineer  
7. notifications.service.gov.uk: A scalable, multi-tenant notification service for sending email, SMS, and other messages via a unified API. \- GitHub, accessed on May 6, 2026, [https://notifications.service.gov.uk/](https://www.notifications.service.gov.uk/)  
8. Housing and economic land availability assessment \- GOV.UK, accessed on May 6, 2026, [https://www.gov.uk/guidance/housing-and-economic-land-availability-assessment](https://www.gov.uk/guidance/housing-and-economic-land-availability-assessment)  
9. Stage 2: Assessing sites \- GOV.UK, accessed on May 6, 2026, [https://www.gov.uk/guidance/assessing-sites-for-local-plans-stage-2](https://www.gov.uk/guidance/assessing-sites-for-local-plans-stage-2)  
10. Multi-Tenant SaaS Database Design Patterns on AWS, accessed on May 6, 2026, [https://builder.aws.com/content/39R5wiQL0HWOdSmRrLppJ1Sb9kC/multi-tenant-saas-database-design-patterns-on-aws](https://builder.aws.com/content/39R5wiQL0HWOdSmRrLppJ1Sb9kC/multi-tenant-saas-database-design-patterns-on-aws)  
11. grillazz/fastapi-postgis \- GitHub, accessed on May 6, 2026, [https://github.com/grillazz/fastapi-postgis](https://github.com/grillazz/fastapi-postgis)  
12. FastAPI Best Practices \- Auth0, accessed on May 6, 2026, [https://auth0.com/blog/fastapi-best-practices/](https://auth0.com/blog/fastapi-best-practices/)   
13. Toblerity/Fiona: Fiona reads and writes geographic data files \- GitHub, accessed on May 6, 2026, [https://github.com/toblerity/fiona](https://github.com/toblerity/fiona)  
14. Accessing Geospatial Data with PyShp, Shapely and Fiona, accessed on May 6, 2026, [https://geospatialtraining.com/accessing-geospatial-data-with-pyshp-shapely-and-fiona/](https://geospatialtraining.com/accessing-geospatial-data-with-pyshp-shapely-and-fiona/)  
15. Guidelines and best practices for making government datasets ready for AI \- GOV.UK, accessed on May 6, 2026, [https://www.gov.uk/government/publications/making-government-datasets-ready-for-ai/guidelines-and-best-practices-for-making-government-datasets-ready-for-ai](https://www.gov.uk/government/publications/making-government-datasets-ready-for-ai/guidelines-and-best-practices-for-making-government-datasets-ready-for-ai)  
16. Serverless generative AI architectural patterns – Part 2 | AWS Compute Blog, accessed on May 6, 2026, [https://aws.amazon.com/blogs/compute/part-2-serverless-generative-ai-architectural-patterns/](https://aws.amazon.com/blogs/compute/part-2-serverless-generative-ai-architectural-patterns/)  
17. ST\_AsGeoJSON \- PostGIS, accessed on May 6, 2026, [https://postgis.net/docs/ST\_AsGeoJSON.html](https://postgis.net/docs/ST_AsGeoJSON.html)  
18. South Warwickshire Housing and Economic Land Availability Assessment (HELAA) Methodology and Summary of Results as at the Preferred Options consultation, accessed on May 6, 2026, [https://www.southwarwickshire.org.uk/doc/213179/name/HELAA%20methodology%20and%20results%20as%20at%20Preferred%20Options.pdf](https://www.southwarwickshire.org.uk/doc/213179/name/HELAA%20methodology%20and%20results%20as%20at%20Preferred%20Options.pdf)  
19. HELAA Methodology \- Buckinghamshire Council, accessed on May 6, 2026, [https://www.buckinghamshire.gov.uk/documents/38798/FINAL\_DRAFT\_Buckinghamshire\_HELAA\_methodology.docx](https://www.buckinghamshire.gov.uk/documents/38798/FINAL_DRAFT_Buckinghamshire_HELAA_methodology.docx)  
20. Security features \- GOV.UK Notify, accessed on May 6, 2026, [https://www.notifications.service.gov.uk/features/security](https://www.notifications.service.gov.uk/features/security)  
21. Save and Exit - Session Recovery Architecture Addendum \- V1, `architecture_docs/Save and Exit - Session Recovery Architecture.md`
