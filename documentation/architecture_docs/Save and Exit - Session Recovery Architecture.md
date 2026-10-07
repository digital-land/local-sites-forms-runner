# Save & Exit / Session Recovery — Architecture Addendum

## 1. Overview

This document defines the Save & Exit and Session Recovery (magic link) feature for the Local Plans Digital System. It extends the existing container architecture defined in the [Architectural Framework (HLD)](./Architectural%20Framework%20for%20the%20Digital%20Transformation%20of%20Local%20Plan%20Making_%20A%2030-Month%20Accelerated%20Data%20Ecosystem%20-%20V1%20(for%20MHCLG)%20-%20V2.docx) and the [Low Level Design](./LLD%20-%20MongoDB%20to%20PostgreSQL%20Bridge%20-%20Ingestion%20Worker.md).

The existing HLD acknowledges Defra Forms' native "Save & Return" capability and defines an Architectural Decision Record (ADR) for **Inbound Magic Link Security vs. Gov.uk Notify**, establishing that the internal system must enforce temporal limits and mitigate brute-force attempts on Official-Sensitive data. This addendum provides the detailed design for that ADR.

### 1.1 Relationship to Existing Architecture

| HLD Element | Relevance to Save & Exit |
|---|---|
| Forms UI (Defra Plugin) | Renders "Save and exit" buttons natively; calls host-provided handler |
| @defra/forms-engine-plugin | Provides exit.html confirmation view, SaveAndExitHandler type, persistent state management via CacheService |
| @defra/forms-model | Defines SaveAndExitMessage, SaveAndExitRecord, SecurityQuestionsEnum types |
| Notification Broker (Gov.uk Notify) | Sends magic link email |
| Aurora PostgreSQL | Stores save_and_exit records |
| AWS WAF / API Gateway | Rate-limits resume endpoint to prevent brute-force |

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Save & Exit data collection page (email, security Q&A) | LPA administrator reset of save-and-exit records |
| Magic link generation and validation | Mobile app / SMS delivery |
| Security question challenge on resume | SSO / OAuth-based session recovery |
| Distributed session cache (Redis) | Multi-factor authentication for resume |
| Save and exit record persistence | |

## 2. Data Flow

### 2.1 Save & Exit Flow

```
User on any form page (QuestionPage, SummaryPage, RepeatSummary)
  │  clicks "Save and exit" secondary button
  ▼
POST /{slug}/{page-path}   [action: "save-and-exit"]
  │
  ├─ 1. QuestionPageController.handleSaveAndExit()
  │    - Saves form state to catbox cache via CacheService.setState()
  │    - Calls host-provided saveAndExit(request, h, context)
  │
  ├─ 2. saveAndExit handler:
  │    - Generates magicLinkGroupId (UUID v4)
  │    - Stores group ID on session: state.__magicLinkGroupId
  │    - Redirects to GET /save-and-exit?group={groupId}
  │
  ▼
GET /save-and-exit?group={groupId}
  │  Renders save-and-exit form:
  │    - Email address                (govukInput, type=email)
  │    - Confirm email address        (govukInput, type=email)
  │    - Security question            (govukRadios, 3 options)
  │    - Your answer                  (govukInput, type=text)
  │    - [Save progress] button
  ▼
POST /save-and-exit
  │  Payload: { email, confirmEmail, securityQuestion, securityAnswer, group }
  │
  ├─ 3. Validate:
  │    - email === confirmEmail
  │    - securityAnswer is non-empty
  │
  ├─ 4. Hash security answer (argon2id, cost=auto)
  │
  ├─ 5. Generate JWT magic link:
  │    header:  { typ: "JWT", alg: "HS256" }
  │    payload: {
  │      sub: sessionId,
  │      group: magicLinkGroupId,
  │      jti: uuid(),
  │      iat: now,
  │      exp: now + SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS
  │    }
  │
  ├─ 6. INSERT save_and_exit record into Aurora PostgreSQL:
  │    magic_link_id       = jwt.jti
  │    magic_link_group_id = groupId
  │    email               = email
  │    security_question   = securityQuestion
  │    security_answer_hash= argon2id(answer)
  │    form_state          = catbox state (read from cache)
  │    expires_at          = jwt.exp
  │    invalid_attempts    = 0
  │
  ├─ 7. Send email via GOV.UK Notify:
  │    template: save-and-exit-confirmation
  │    to: email
  │    personalisation:
  │      magic_link_url: {baseUrl}/resume?token={jwt}
  │      form_name:      {form.title}
  │      expiry_days:    {SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS}
  │
  ├─ 8. Clear catbox session state (CacheService.clearState)
  │
  └─ 9. Redirect to exit confirmation
       (uses plugin's built-in exit.html view)
       Shows: "Your progress has been saved"
       Shows: "Return to application" link
```

### 2.2 Resume (Magic Link) Flow

```
User clicks magic link in email
  │
  ▼
GET /resume?token={jwt}
  │
  ├─ 1. Validate JWT:
  │    ├─ Signature valid? → No → render "Link invalid" page
  │    ├─ exp > now?       → No → render "Link expired" page
  │    └─ Both pass → extract { sub, group, jti }
  │
  ├─ 2. Look up save_and_exit record WHERE magic_link_id = jti
  │    ├─ Not found → render "Link invalid" page
  │    ├─ locked_at IS NOT NULL → render "Account locked. Contact support." page
  │    ├─ resumed_at IS NOT NULL → redirect to form start (link already used)
  │    └─ Found → proceed
  │
  ├─ 3. Render security question challenge page:
  │    - Displays the user's chosen question
  │    - [Answer] input + [Continue] button
  │    - Hidden field: jti (to identify the record on POST)
  │
  ▼
POST /resume?token={jwt}
  │  Payload: { answer, jti }
  │
  ├─ 4. Verify answer against stored hash (argon2id verify)
  │    ├─ Wrong → increment invalid_attempts
  │    │         if invalid_attempts >= MAX_INVALID_ATTEMPTS:
  │    │           SET locked_at = now()
  │    │           render "Account locked" page
  │    │         else:
  │    │           render challenge page with error "Incorrect answer"
  │    └─ Correct → proceed
  │
  ├─ 5. Restore form state into catbox cache:
  │    - Create new yar session ID
  │    - CacheService.setState(request, record.form_state)
  │
  ├─ 6. UPDATE save_and_exit SET resumed_at = now()
  │
  └─ 7. Redirect to the saved form page
       (uses record.form_state to determine current page path)
```

## 3. Data Model

### 3.1 DBML — New `save_and_exit` Table

Add after the `assessment` table in [`diagrams/call_for_sites_data_model.dbml`](../diagmras/call_for_sites_data_model.dbml):

```dbml
Table save_and_exit {
  id uuid [pk]
  submission_id uuid [ref: > submission.id, note: 'FK to the draft submission being saved']
  magic_link_id varchar [unique, not null, note: 'JWT jti — unique token identifier']
  magic_link_group_id varchar [not null, note: 'UUID grouping multiple resume tokens for same session']
  email varchar [not null, note: 'Email address magic link was sent to']
  security_question varchar [not null, note: 'memorable-place, character-name, audio-recommendation']
  security_answer_hash varchar [not null, note: 'argon2id hash of the security answer']
  form_state jsonb [not null, note: 'Snapshot of form submission state at time of save']
  expires_at timestamptz [not null, note: 'Magic link expiry timestamp']
  invalid_attempts int [default: 0, note: 'Count of failed security answer attempts']
  locked_at timestamptz [null, note: 'Locked after MAX_INVALID_ATTEMPTS failures']
  created_at timestamptz [default: `now()`]
  resumed_at timestamptz [null, note: 'Timestamp when user successfully resumed']
}
```

### 3.2 JSON Data Model

Add to [`diagrams/call_for_sites_data_model.json`](../diagrams/call_for_sites_data_model.json):

```json
"save_and_exit": {
  "columns": {
    "id": { "type": "uuid", "pk": true },
    "submission_id": { "type": "uuid", "fk": { "table": "submission", "column": "id" } },
    "magic_link_id": { "type": "varchar", "unique": true },
    "magic_link_group_id": { "type": "varchar" },
    "email": { "type": "varchar" },
    "security_question": { "type": "varchar" },
    "security_answer_hash": { "type": "varchar" },
    "form_state": { "type": "jsonb" },
    "expires_at": { "type": "timestamptz" },
    "invalid_attempts": { "type": "int", "default": 0 },
    "locked_at": { "type": "timestamptz", "nullable": true },
    "created_at": { "type": "timestamptz", "default": "now()" },
    "resumed_at": { "type": "timestamptz", "nullable": true }
  }
}
```

### 3.3 Pydantic Model

Add to [`diagrams/pydantic_models_call_for_sites.py`](../diagrams/pydantic_models_call_for_sites.py):

```python
from enum import Enum
from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field, EmailStr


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
```

### 3.4 Relationship to `submission` Table

The `save_and_exit` table has an optional FK to `submission.id`. During the save-and-exit flow, there may not yet be a persisted `submission` record (the user is in a draft state). The FK is set at the point of final submission via the normal ingestion pipeline:

| Scenario | `submission_id` value |
|---|---|
| Save & exit before any submission exists | `NULL` (the catbox state contains all answers) |
| Save & exit after partial draft | `NULL` (draft not yet in PostgreSQL) |
| On final submission | The `form_state` is used to reconstruct the full `CallForSitesSubmission`, which is then ingested via the normal pipeline. The `save_and_exit.submission_id` is backfilled. |

For MVP, `submission_id` can remain `NULL` until the submission is finalised. The `form_state` JSONB column is the authoritative source of the form's answers during the draft lifecycle.

## 4. C4 Diagram Changes

### 4.1 Level 2: Container Additions

In the existing Level 2 container diagram (`diagrams/workspace.dsl`), add two new containers:

| Container | Technology | Responsibility |
|---|---|---|
| **Session Cache** | Redis via @hapi/catbox-redis | Distributed session store for form state; replaces single-process catbox-memory |
| **GOV.UK Notify** | External API | Delivers magic link emails to submitters |

New relationships:

```
formUi -> sessionCache "Reads/writes form state" "Catbox/Redis"
formUi -> govNotify "Sends magic link email" "API/HTTPS"
```

### 4.2 Level 3: New Components (within Forms UI container)

| Component | Type | Responsibility |
|---|---|---|
| `SaveAndExitHandler` | TypeScript (Hapi.js) | Orchestrates save flow: generates magic link, persists record, sends email |
| `SessionRecoveryController` | TypeScript (Hapi.js) | Handles GET/POST /resume; validates tokens, challenges security Q&A, restores state |
| `MagicLinkService` | TypeScript | JWT generation, signing, and validation via @hapi/jwt |
| `SecurityQuestionService` | TypeScript | argon2id hashing and verification of security answers |

### 4.3 Save & Exit Sequence (Dynamic View)

Add to `diagrams/workspace.dsl` as a new dynamic view:

```
developer -> formUi: 1. Clicks "Save and exit"
formUi -> sessionCache: 2. Saves form state (CacheService.setState)
formUi -> developer: 3. Redirect to /save-and-exit page
developer -> formUi: 4. Submits email + security Q&A
formUi -> auroraDb: 5. INSERT save_and_exit record
formUi -> sessionCache: 6. Clear session state
formUi -> govNotify: 7. Send magic link email
formUi -> developer: 8. Show exit confirmation
```

### 4.4 Resume Sequence (Dynamic View)

```
developer -> formUi: 1. Clicks magic link in email
formUi -> auroraDb: 2. SELECT save_and_exit record
formUi -> developer: 3. Security question challenge
developer -> formUi: 4. Submits answer
formUi -> auroraDb: 5. UPDATE save_and_exit (resumed_at)
formUi -> sessionCache: 6. Restore form state (CacheService.setState)
formUi -> developer: 7. Redirect to saved form page
```

## 5. Security Architecture

### 5.1 Magic Link JWT

- **Algorithm**: HS256 (HMAC-SHA256)
- **Signing key**: `MAGIC_LINK_JWT_SECRET` — 256-bit (64 hex chars), generated once per environment
- **Claims**:
  - `sub`: Hapi.js yar session ID (who saved the form)
  - `jti`: UUID v4 (unique token identifier, correlates to `save_and_exit.magic_link_id`)
  - `group`: UUID v4 (groups multiple resume attempts)
  - `exp`: `now + SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS`
  - `iat`: issuance timestamp
- **Key rotation**: The `MAGIC_LINK_JWT_SECRET` supports multi-secret rotation via `@hapi/jwt` key lookup functions

### 5.2 Security Question Brute-Force Mitigation

| Layer | Control | Threshold |
|---|---|---|
| Save & Exit record | `invalid_attempts` counter, `locked_at` timestamp | `SAVE_AND_EXIT_MAX_INVALID_ATTEMPTS` (default: 3) |
| AWS WAF | Rate-based rule on `/resume` URI | 10 requests per 5 minutes per IP (as defined in the Security Architecture report) |
| WAF Enhanced | Composite key (IP + User-Agent + session cookie) | Prevents corporate NAT lockouts |

After `MAX_INVALID_ATTEMPTS` failed security answers, the record is locked. The submitter must contact the LPA administrator (who holds the `reset-save-and-exit` scope) or start a new form.

### 5.3 Security Answer Storage

- **Algorithm**: argon2id (memory-hard, resistant to GPU cracking)
- **Salt**: Automatic per-hash (generated by the argon2 library)
- **Never stored**: The answer is hashed before storage; the plaintext is discarded immediately after validation
- **Not used as a password**: The security answer is a single-challenge gate, not an authentication credential. It does not grant access to any other system.

### 5.4 Expiry Cascade

All three layers use the same `SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS` value:

| Layer | Enforcement | Behaviour on Expiry |
|---|---|---|
| JWT token | `exp` claim verified on /resume | "This link has expired. Start a new form." |
| PostgreSQL record | `expires_at` column | Record becomes stale; cleanup via retention job |
| Catbox session | `expiresIn` on cache policy | State evicted from cache; not a concern since state is persisted in `form_state` |

## 6. Configuration

### 6.1 Environment Variables

| Variable | Default | Required | Purpose |
|---|---|---|---|
| `REDIS_HOST` | `localhost` | Yes | Redis host for catbox session cache |
| `REDIS_PORT` | `6379` | Yes | Redis port |
| `REDIS_PASSWORD` | — | No | Redis AUTH password |
| `REDIS_TLS` | `false` | No | Enable TLS for Redis connection |
| `SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS` | `7` | Yes | Magic link TTL in days |
| `SAVE_AND_EXIT_MAX_INVALID_ATTEMPTS` | `3` | Yes | Lock security question after N failures |
| `NOTIFY_SAVE_AND_EXIT_TEMPLATE_ID` | — | Yes | GOV.UK Notify template UUID for magic link emails |
| `MAGIC_LINK_JWT_SECRET` | — | Yes | 64-character hex string for JWT HMAC signing |

### 6.2 docker-compose.yml Additions

```yaml
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  app:
    depends_on:
      redis:
        condition: service_healthy
    environment:
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS=${SAVE_AND_EXIT_MAGIC_LINK_EXPIRY_DAYS:-7}
      - SAVE_AND_EXIT_MAX_INVALID_ATTEMPTS=${SAVE_AND_EXIT_MAX_INVALID_ATTEMPTS:-3}
      - NOTIFY_SAVE_AND_EXIT_TEMPLATE_ID=${NOTIFY_SAVE_AND_EXIT_TEMPLATE_ID:-}
      - MAGIC_LINK_JWT_SECRET=${MAGIC_LINK_JWT_SECRET:-}
```

### 6.3 index.ts — Session Cache Upgrade

Replace the existing catbox-memory configuration:

```typescript
// Before (MVP single-process):
cache: [{
    name: 'session',
    provider: {
        constructor: (await import('@hapi/catbox-memory')).Engine
    }
}]

// After (production distributed):
cache: [{
    name: 'session',
    provider: {
        constructor: (await import('@hapi/catbox-redis')).Engine,
        options: {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            password: process.env.REDIS_PASSWORD,
            tls: process.env.REDIS_TLS === 'true' ? {} : undefined
        }
    }
}]
```

## 7. Implementation Notes

### 7.1 GOV.UK Notify Email Template

Create a new template in GOV.UK Notify with ID `notifySaveAndExitTemplateId`:

| Field | Value |
|---|---|
| Template name | Save and exit — magic link |
| Template type | Email |
| Subject | `Resume your "((form_name))" form` |
| Message body | |

```
# You can resume your form

Use the link below to return to your "((form_name))" form. You will need to answer your security question to continue.

**((magic_link_url))**

This link will expire in ((expiry_days)) days.

If you did not request this link, you can ignore this email.
```

### 7.2 Session State Restoration on Resume

When restoring form state from a `save_and_exit` record, the state object must preserve the following internal keys used by the plugin:

| Key | Purpose |
|---|---|
| `$$__referenceNumber` | Form reference number (generated on first page load) |
| `__stateNotYetValidated` | Partial state for repeater pages (handled by `checkSaveAndExitRepeater`) |
| `__magicLinkGroupId` | Link group ID (set during save-and-exit) |
| `__currentPagePath` | The page path the user was on when they saved |

These keys are read by `FormModel` and the plugin's route handlers to correctly redirect the user on resume — particularly for repeaters with partial state.

### 7.3 Key Files Reference

| File | Change |
|---|---|
| `index.ts` | Add catbox-redis config; register `saveAndExit` handler in plugin options |
| `docker-compose.yml` | Add Redis service + new env vars |
| `package.json` | Add `@hapi/catbox-redis`, `@hapi/jwt` dependencies |
| `src/saveAndExitHandler.ts` | New — the `SaveAndExitHandler` function called by the plugin |
| `src/saveAndExitPage.ts` | New — GET/POST routes for the save-and-exit data collection page |
| `src/resumeController.ts` | New — GET/POST routes for magic link resume + security challenge |
| `src/templates/save-and-exit.njk` | New — GOV.UK-styled save-and-exit form |
| `src/templates/security-question.njk` | New — Security question challenge page |
| `diagrams/call_for_sites_data_model.dbml` | Add `save_and_exit` table |
| `diagrams/call_for_sites_data_model.json` | Add `save_and_exit` table definition |
| `diagrams/pydantic_models_call_for_sites.py` | Add `SaveAndExitRecord` model |
| `diagrams/workspace.dsl` | Add Redis + Notify containers, save-and-exit sequences |

### 7.4 Ingestion Worker Impact

The `save_and_exit` table is **read-only for the Ingestion Worker**. The worker does not process or transform save-and-exit records. The table exists purely for the synchronous Hapi.js layer to persist and retrieve draft session state across browser sessions.

## 8. Risk Register

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Redis outage prevents save-and-exit | Users cannot save progress | Low | Catbox supports fallback; implement circuit breaker to degrade gracefully |
| JWT secret rotation breaks active links | In-flight magic links become invalid | Low | Overlap secrets during rotation; `@hapi/jwt` supports multiple verification keys |
| Large form_state payload impacts DB performance | Slow inserts/reads | Low | `form_state` is JSONB (no indexing needed); cap size at plugin's existing limit |
| Brute-force of security question | Attacker guesses answer | Low | argon2id + invalid_attempts lockout + WAF rate limiting on /resume |
| Email sent to wrong address | PII exposed | Medium | Email confirmation field; log delivery status; Notify provides bounce handling |
