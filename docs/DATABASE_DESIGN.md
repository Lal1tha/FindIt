# Database design

The application uses findit_db on MySQL 8, InnoDB and utf8mb4. Run schema.sql followed by seed.sql. Neither script drops tables. CREATE IF NOT EXISTS does not migrate an older schema.

```mermaid
erDiagram
  collection_centres ||--o{ item_custody : stores
  items ||--o| item_custody : tracks
  users o|--o{ item_custody : receives
  users o|--o{ item_custody : deposits
  item_custody ||--o| item_collections : releases
  collection_centres ||--o{ item_collections : processes
  claims ||--o| item_collections : authorizes
  users ||--o{ item_collections : collects
  users o|--o{ item_collections : verifies
  item_collections ||--|{ collection_codes : authorizations
  users ||--o{ collection_codes : issues
  collection_centres {
    int id PK
    boolean is_active
  }
  item_custody {
    int item_id PK,FK
    varchar reference_id UK
    int collection_centre_id FK
    int deposited_by FK
    int received_by FK
    datetime deposited_at
  }
  item_collections {
    int claim_id PK,FK
    int item_id UK,FK
    int claimant_id FK
    int verified_by FK
    datetime collected_at
  }
  collection_codes {
    int code_id PK
    int claim_id FK
    int current_claim UK
    int issued_by FK
  }
  users ||--o{ items : reports
  categories ||--o{ items : classifies
  users ||--o{ claims : submits
  users o|--o{ claims : reviews
  items ||--o{ claims : found
  items o|--o{ claims : lost
  items ||--o{ matches : missing
  items ||--o{ matches : recovered
  users ||--o{ favourites : saves
  items ||--o{ favourites : saved
  users ||--o{ notifications : receives
  users o|--o{ activity_logs : performs
  users {
    int user_id PK
    varchar email UK
    int session_version
  }
  categories {
    int category_id PK
    varchar category_name UK
  }
  items {
    int item_id PK
    int user_id FK
    int category_id FK
    date item_date
    datetime returned_at
  }
  claims {
    int claim_id PK
    int item_id FK
    int user_id FK
    int lost_item_id FK
    int reviewed_by FK
    int approved_item UK
  }
  matches {
    int match_id PK
    int lost_item_id FK
    int found_item_id FK
    int match_score
  }
  favourites {
    int favourite_id PK
    int user_id FK
    int item_id FK
  }
  notifications {
    int notification_id PK
    int user_id FK
    int reference_id
  }
  activity_logs {
    int activity_id PK
    int user_id FK
    int entity_id
  }
  sessions {
    varchar session_id PK
    int expires
    mediumtext data
  }
```

## Data dictionary

Table | Responsibility and constraints
---|---
users | Account, normalized unique email, bcrypt hash, avatar filename, student/staff/admin/coordinator role and revocation counter
categories | One unique display name per category
items | A lost or found report with a public description, location, event day, image filename and lifecycle timestamps
claims | Private text and evidence filename, one row per claimant and found item, optional lost link and reviewer
matches | One scored pair per lost and found report, with a factor breakdown
notifications | Recipient, read flag and typed link to an item or claim
favourites | Unique user and report pair
activity_logs | Historical actor, action and typed entity reference
collection_centres | Singleton id 1, public operating details and active switch
item_custody | Found report PK, unique FI reference, deposit parties, condition, location and timestamps
item_collections | One approved claim and unique item, claimant, verified coordinator and physical completion
collection_codes | One row per issuance, unique keyed digest, encrypted claimant copy and single active slot per claim
sessions | Session library payload, binary-collated key and Unix expiry in seconds

The design separates account and category facts from reports. Junction tables remove repeating groups. Every attribute describes the row identified by its key. Stored scores and report state are derived for faster reads and refreshed together. Session payloads use the store's schema and contain an application user ID rather than an SQL foreign key. Typed log and notification targets can refer to several tables. They are resolved by the application. Foreign keys restrict hard deletion. Archival sets deleted_at. Indexes cover account filters, event dates, type/status, name, location, claims, recipients and relationships. Substring searches still scan candidate rows.

## Integrity and time

All application connections use UTC. DATETIME fields represent UTC and the UI converts timestamps to local time. DATE represents a calendar day. Future-date validation uses UTC. Expiration in the environment is milliseconds.

A report starts active. An eligible pair makes it matched. The service uses lowercase Unicode tokens, removes punctuation and computes intersection size divided by union size separately for name and location. Category equality contributes 40. Name and location contribute up to 30 and 20, rounded separately. Dates add max(0, 10 − elapsed days). A found date before the loss, identical report types, different categories, archival or a closed/claimed state disqualifies a pair. At 65 or more by default a pair is stored. For example, identical names and categories, unrelated locations and a two-day gap score 78. No score establishes ownership.

Transactions lock a common category row before changing the report graph. This intentionally serializes graph mutations at classroom scale. Approval also locks claim and item rows. The generated approved_item column contains the item ID only on approved claims. Its unique index allows many NULLs and only one non-null value per found item. Other pending claims become rejected in the same transaction. A return closes the found item and records returned_at once. An associated lost report closes only after explicit verification, without a second returned_at. Pending or approved links freeze report editing, closure and archival. A lost report can back one live claim at a time.

## Phase 2 migration and transactions

See [Windows upgrade and recovery](../README.md). The original nine table identities stay intact. users adds coordinator and must_change_password. claims adds reviewer_role and retains the generated approved_item uniqueness guard. Historical roles are left unknown. The FI reference uses the immutable creation year plus the complete auto-increment ID, padded to at least six digits. Lost references are computed from the same indexed primary key. Only findings receive custody rows. New findings require acknowledgement and start awaiting_deposit. Historic unreturned findings start legacy_unverified. A confirmed receipt changes either to in_storage and records the receiving operator. Storage moves log old and new locations. Historical returns have returned_at but no synthetic item_collections row.

Approval and physical reconciliation of an existing approved claim create the collection and initial code in the same transaction as ready_for_collection. Normal approval needs an active centre and in_storage receipt. Decisions use the same locked service for both roles. The separate collection_codes table preserves issuance attempts, revocation and use history. The generated unique current_claim slot enforces one unconsumed authorization per claim. Revocation or use clears the encrypted copy. Codes use Node randomInt, a keyed SHA-256 digest and AES-256-GCM with per-code nonce, authentication tag and claim/item/owner context. Separate derived keys come from COLLECTION_KEY. The server rechecks association, expiry, attempts and code inside the final locked transaction. Failed code attempts commit independently of successful handover. Completion consumes the code, records verified_by, verified_at and collected_at, closes verified reports, writes notifications and logs and updates the physical count. No campus ID number or scan is stored. Daily statistics use UTC.
