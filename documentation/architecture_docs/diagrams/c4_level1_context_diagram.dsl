workspace "Local Plans Digital System" "Level 1 — System Context diagram for the Call For Sites ingestion flow." {
    model {
        submitter = person "Submitter" "A member of the public or developer submitting site information."
        lpaPlanner = person "LPA Planning Officer" "Reviews submissions and manages the statutory timeline."

        formRunner = softwareSystem "Form Runner (To-Be)" "Hapi.js + @defra/forms-engine-plugin" "Public-facing submission interface; our Hapi.js service incorporating the Defra Forms engine plugin."
        govNotify = softwareSystem "Gov.uk Notify" "External email notification service."
        pdpIndexer = softwareSystem "PDP Indexer" "National Planning Data Platform indexer."

        localPlansSystem = softwareSystem "Local Plans Digital System" "Central orchestration layer for site ingestion, assessment, and LPA reporting." {
            tags "System"
        }

        submitter -> formRunner "Submits site data (JSON payload + file uploads)" "HTTPS"
        formRunner -> localPlansSystem "Pushes metadata and geometry pointers" "HTTPS/JSON"
        submitter -> localPlansSystem "Uploads large files via Pre-signed URL" "HTTPS/Boto3"

        localPlansSystem -> govNotify "Dispatches email alerts" "API/HTTPS"
        localPlansSystem -> pdpIndexer "Notifies of new endpoint registration" "API/JSON"
        lpaPlanner -> localPlansSystem "Accesses dashboard and downloads reports" "HTTPS"
    }

    views {
        systemContext localPlansSystem "SystemContext" "Level 1 DFD: Global Ingestion Flow." {
            include *
            autoLayout lr
        }

        styles {
            element "Software System" {
                background #1168bd
                color #ffffff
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
