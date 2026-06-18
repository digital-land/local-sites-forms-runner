# Level 2 DFD: Data Sanitization — Ingestion Worker

```mermaid
flowchart TD
    Q1{{Submission Queue}} --> P2.1(2.1 Decouple Multipart Payload)
    
    subgraph SanitizationGates [Verification & Cleaning]
        P2.1 -- "Metadata JSON" --> P2.2(2.2 Pydantic Schema Filter)
        P2.1 -- "GeoJSON/Pointer" --> P2.3(2.3 CRS Normalization EPSG:4326)
        P2.3 -- "Invalid Geometry" --> P2.4(2.4 Shapely Buffer Sanitizer)
    end
    
    P2.2 -- "Validated Model" --> P2.5(2.5 Unified Atomic Transaction)
    P2.4 -- "Repaired WKB" --> P2.5
    P2.5 -- "Unified Upsert" --> DS2[(Geospatial Data Warehouse)]
```

## Process Descriptions

| Node | Name | Maps to C4 Component | Responsibility |
|------|------|----------------------|----------------|
| 2.1 | Decouple Multipart Payload | SplitterOrchestrator | Separates metadata from spatial data stream |
| 2.2 | Pydantic Schema Filter | PydanticValidator | Validates contact/ownership metadata against Defra V2 schema |
| 2.3 | CRS Normalization EPSG:4326 | GisParser | Transforms input geometry to EPSG:4326 via Fiona |
| 2.4 | Shapely Buffer Sanitizer | GisParser (Shapely) | Repairs invalid geometry with a zero-width buffer |
| 2.5 | Unified Atomic Transaction | PersistenceManager | Orchestrates cross-table insert via SqlAlchemySubmissionRepository |

## Data Flows

| Flow | Source → Target | Content |
|------|-----------------|---------|
| Metadata JSON | 2.1 → 2.2 | Submitter PII, site history, ownership data |
| GeoJSON/Pointer | 2.1 → 2.3 | Inline GeoJSON or S3 file pointer |
| Invalid Geometry | 2.3 → 2.4 | Geometry failing ST_IsValid |
| Repaired WKB | 2.4 → 2.5 | Cleaned geometry as WKBElement |
| Validated Model | 2.2 → 2.5 | Pydantic CallForSitesSubmission model |
| Unified Upsert | 2.5 → DS2 | Atomic insert across 8 normalized tables |
