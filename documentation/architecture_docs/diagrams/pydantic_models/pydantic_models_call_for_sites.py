from datetime import date, datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field, EmailStr
from enum import Enum


class SubmitterType(str, Enum):
    INDIVIDUAL = "individual"
    COMPANY = "company"
    CHARITY = "charity"
    PUBLIC = "public"
    PARISH_COUNCIL = "parishCouncil"


class SiteConnection(str, Enum):
    LAND_OWNER = "landOwner"
    PROPERTY_OWNER = "propertyOwner"
    DEVELOPER = "developer"
    COMMERCIAL = "commercial"
    LOCAL_RESIDENT = "localResident"
    COMMUNITY_GROUP = "communityGroup"
    OTHER = "other"


class SubmitterInfo(BaseModel):
    name: str = Field(..., min_length=2)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    submitter_type: Optional[SubmitterType] = None
    role: SiteConnection
    role_other: Optional[str] = None
    acting_on_behalf_of: Optional[str] = None
    client_submitter_type: Optional[SubmitterType] = None
    client_connection_to_site: Optional[SiteConnection] = None
    notes: Optional[str] = None
    entry_date: Optional[date] = None


class OwnerInfo(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    address_json: Optional[dict] = None
    address_text: Optional[str] = None
    notes: Optional[str] = None
    entry_date: Optional[date] = None


class SiteMetadata(BaseModel):
    name: str
    address_json: Optional[dict] = None
    address_text: Optional[str] = None
    uprn: Optional[int] = None
    grid_reference: Optional[str] = None
    gross_area_ha: Optional[float] = None
    document_url: Optional[str] = None
    documentation_url: Optional[str] = None
    notes: Optional[str] = None
    organisation_entity: Optional[int] = None
    reference: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    current_use: List[str] = Field(default_factory=list)
    proposed_use: List[str] = Field(default_factory=list)
    is_brownfield: Optional[str] = None
    estimated_jobs: Optional[str] = None
    estimated_homes: Optional[str] = None
    is_existing_lease: Optional[str] = None
    multiple_developments: Optional[str] = None
    is_marketed: Optional[str] = None
    has_access_issues: Optional[bool] = None
    vehicle_access: Optional[str] = None
    has_contamination: Optional[bool] = None
    other_constraints_description: Optional[str] = None


class LpaInfo(BaseModel):
    lpa_id: str
    entity: Optional[int] = None
    reference: Optional[str] = None
    name: str
    type: Optional[str] = None
    statistical_geography: Optional[str] = None
    organisation_entity: Optional[int] = None
    document_url: Optional[str] = None
    documentation_url: Optional[str] = None
    notes: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    contact_name: Optional[str] = None
    contact_email: Optional[EmailStr] = None


class ConstraintInfo(BaseModel):
    constraint_type: str
    constraint_name: Optional[str] = None
    reference: Optional[str] = None
    document_url: Optional[str] = None
    documentation_url: Optional[str] = None
    notes: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    pdp_entity_id: Optional[int] = None
    pdp_entity_url: Optional[str] = None
    source: str = "user_reported"
    status: Optional[str] = None
    mitigation_text: Optional[str] = None


class AssessmentInfo(BaseModel):
    suitability_rag: Optional[str] = None
    assessed_by: Optional[str] = None
    assessment_notes: Optional[str] = None
    processed_at: Optional[datetime] = None
    entry_date: Optional[date] = None


class CallForSitesSubmission(BaseModel):
    submission_id: UUID
    lpa_id: str
    lpa: Optional[LpaInfo] = None
    submitter: SubmitterInfo
    owners: List[OwnerInfo] = Field(default_factory=list)
    site_metadata: SiteMetadata
    constraints: List[ConstraintInfo] = Field(default_factory=list)
    assessment: Optional[AssessmentInfo] = None
    geometry_json: Optional[dict] = None
    file_pointer: Optional[str] = None
    notes: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    entry_date: Optional[date] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class SecurityQuestion(str, Enum):
    MEMORABLE_PLACE = "memorable-place"
    CHARACTER_NAME = "character-name"
    AUDIO_RECOMMENDATION = "audio-recommendation"


class SaveAndExitRecord(BaseModel):
    id: UUID
    submission_id: UUID
    magic_link_id: str
    magic_link_group_id: str
    email: EmailStr = Field(..., description="Email address magic link was sent to")
    security_question: SecurityQuestion
    security_answer_hash: str = Field(..., description="argon2id hash of the security answer")
    form_state: dict = Field(..., description="Snapshot of form submission state")
    expires_at: datetime
    invalid_attempts: int = 0
    locked_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    resumed_at: Optional[datetime] = None