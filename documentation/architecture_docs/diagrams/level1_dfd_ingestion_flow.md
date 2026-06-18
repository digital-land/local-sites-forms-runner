# Level 1 DFD: Global Ingestion Flow

```mermaid
flowchart LR
    S((Submitter)) -- "Raw Payload (JSON)" --> P1(1.0 Inbound Bridge)
    P1 -- "Multipart File" --> DS1[(Raw File Staging)]
    P1 -- "Message" --> Q1{{Submission Queue}}
    Q1 -- "Async Event" --> P2(2.0 Data Sanitization)
    P2 -- "Cleaned & Normalized Record" --> DS2[(Geospatial Data Warehouse)]
    DS2 -- "Commit Event" --> P3(3.0 Assessment Trigger)
    P3 -. "RAG Score" .-> DS2
    P3 -- "Assessment Report" --> DS3[(Report Storage)]
    DS3 -- "Report Ready" --> P4(4.0 LPA Notification)
    P4 -- "Email Alert" --> LPA[LPA Planning Officer]
```

## Process Descriptions

| Node | Name | Responsibility |
|------|------|----------------|
| 1.0 | Inbound Bridge | WAF/API Gateway — receives JSON payload, validates, enqueues message |
| 2.0 | Data Sanitization | Ingestion Worker — validates with Pydantic, normalises geometry with Fiona/Shapely |
| 3.0 | Assessment Trigger | EventBridge → Assessment Engine — automated RAG grading via spatial joins |
| 4.0 | LPA Notification | Notification Broker — dispatches alerts via Gov.uk Notify |

## Data Stores

| Store | Name | Technology |
|-------|------|------------|
| DS1 | Raw File Staging | S3 (SSE-KMS) — pre-signed URL uploads |
| DS2 | Geospatial Data Warehouse | Aurora PostgreSQL/PostGIS — 8 normalized tables |
| DS3 | Report Storage | S3 (SSE-KMS) — generated RAG assessment reports |
