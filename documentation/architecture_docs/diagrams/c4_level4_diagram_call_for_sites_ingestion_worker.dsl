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