workspace "Ingestion Logic" "Sequential logic for the asynchronous Taskiq worker." {
    model {
        sqsBroker = softwareSystem "Submission SQS" "External message buffer."
        stagingBucket = softwareSystem "Raw Data Staging" "S3 bucket for multipart uploads."
        auroraDb = softwareSystem "Aurora PostGIS" "Final transactional data store."

        ingestionLogic = softwareSystem "Call For Sites Ingestion Logic" {
            taskiqPoller = container "Taskiq Polling Loop" "Python" "Long-polls SQS for submission events."
            streamRouter = container "Stream Router" "Python/Taskiq" "Decouples metadata from spatial parsing."
            pydanticValidator = container "Pydantic Validator" "Python" "Enforces LPDS Call for Sites schema on metadata."
            gisParser = container "Geospatial Parser" "Python (Fiona/Shapely)" "Fetches file, cleans and normalizes geometry."
            transactionManager = container "Persistence Manager" "Python (SQLAlchemy)" "Executes unified atomic DB transaction."
        }
        
        # Explicit relationships for dynamic tracing
        taskiqPoller -> sqsBroker "Fetch Message"
        taskiqPoller -> streamRouter "Trigger Task"
        streamRouter -> pydanticValidator "Forward Metadata"
        streamRouter -> gisParser "Forward Geometry Reference"
        gisParser -> stagingBucket "Download Shapefile"
        pydanticValidator -> transactionManager "Pass Validated Result"
        gisParser -> transactionManager "Pass Normalized WKB"
        transactionManager -> auroraDb "Commit Multi-Table Insert"
    }

    views {
        dynamic ingestionLogic "LogicFlow" "trace of the asynchronous ingestion process." {
            taskiqPoller -> sqsBroker "1. Receives enqueued submission message"
            taskiqPoller -> streamRouter "2. Dispatches task to background process"
            streamRouter -> pydanticValidator "3. Validates contact/metadata JSON"
            streamRouter -> gisParser "4. Initiates coordinate normalization"
            gisParser -> stagingBucket "5. Retrieves raw GIS blob if S3 pointer exists"
            pydanticValidator -> transactionManager "6. Stages validated metadata"
            gisParser -> transactionManager "7. Stages normalized spatial primitive"
            transactionManager -> auroraDb "8. Executes atomic cross-table insert"
            autoLayout
        }

        styles {
            element "Container" {
                background #85bbf0
                color #000000
                shape RoundedBox
            }
        }
    }
}
