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

        callForSites = softwareSystem "Call For Sites Service (To-Be)" "Standardised ingestion engine (Aurora PostGIS) for Call for Sites submissions; our Form Runner (Hapi.js incorporating the @defra/forms-engine-plugin) provides the public-facing interface." {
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
