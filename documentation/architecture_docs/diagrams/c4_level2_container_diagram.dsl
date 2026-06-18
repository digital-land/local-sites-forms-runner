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
