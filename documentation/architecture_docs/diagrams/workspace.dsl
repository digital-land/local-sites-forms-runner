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
