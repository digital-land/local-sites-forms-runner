workspace "Local Plans Digital System - Save & Exit / Session Recovery" "C4 model for the Save & Exit and magic link resume feature." {
    model {
        # Actors
        developer = person "Developer / Submitter" "Existing actor; fills in Call for Sites form and uses Save & Exit."

        # External Software Systems
        formRunner = softwareSystem "Form Runner (To-Be)" "Hapi.js + @defra/forms-engine-plugin" "Renders form pages, handles 'Save and exit' clicks, hosts the SaveAndExitHandler and SessionRecoveryController. Our Hapi.js service incorporating the Defra Forms engine plugin."
        govNotify = softwareSystem "GOV.UK Notify" "External API" "Delivers magic link emails to submitters."

        # Software System (Local Plans tenancy)
        localPlansSystem = softwareSystem "Local Plans Digital System" "Central orchestration layer." {
            sessionCache = container "Session Cache" "Redis via @hapi/catbox-redis" "Distributed session store for form state; replaces single-process catbox-memory."
            auroraDb = container "Geospatial Data Warehouse" "Aurora PostgreSQL/PostGIS" "Authoritative spatial storage; persists save_and_exit records with form state snapshots." "Database"
        }

        # Relationships
        developer -> formRunner "Fills form, clicks Save & Exit, clicks magic link" "HTTPS"
        formRunner -> sessionCache "Reads/writes form state" "Catbox/Redis"
        formRunner -> auroraDb "INSERT/UPDATE/SELECT save_and_exit records" "SQL"
        formRunner -> govNotify "Sends magic link email" "API/HTTPS"
    }

    views {
        # Save & Exit Sequence
        dynamic localPlansSystem "SaveAndExitSequence" "Save & Exit flow: user clicks save, enters email + security Q&A, receives magic link." {
            developer -> formRunner "1. Clicks 'Save and exit' on form page"
            formRunner -> sessionCache "2. Saves form state (CacheService.setState)"
            formRunner -> developer "3. Redirect to /save-and-exit page"
            developer -> formRunner "4. Submits email + security Q&A"
            formRunner -> auroraDb "5. INSERT save_and_exit record"
            formRunner -> sessionCache "6. Clear session state"
            formRunner -> govNotify "7. Send magic link email"
            formRunner -> developer "8. Show exit confirmation page"

            autoLayout lr
        }

        # Resume (Magic Link) Sequence
        dynamic localPlansSystem "ResumeSequence" "Resume flow: user clicks magic link, answers security question, restores form state." {
            developer -> formRunner "1. Clicks magic link in email"
            formRunner -> auroraDb "2. SELECT save_and_exit record (validate JWT + check locks)"
            formRunner -> developer "3. Security question challenge page"
            developer -> formRunner "4. Submits answer"
            formRunner -> auroraDb "5. UPDATE save_and_exit (set resumed_at)"
            formRunner -> sessionCache "6. Restore form state (CacheService.setState)"
            formRunner -> developer "7. Redirect to saved form page"

            autoLayout lr
        }

        styles {
            element "Software System" {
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
