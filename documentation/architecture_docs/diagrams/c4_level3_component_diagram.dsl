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
