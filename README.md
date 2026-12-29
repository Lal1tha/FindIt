# FindIt – Campus Lost and Found Management System

**Lost something? Let's FindIt.**

FindIt gives students and staff a shared campus noticeboard. Report a missing bag, check similar findings, submit proof privately and track the outcome. Administrators and coordinators review claims. Only coordinators record physical receipt and verified handover. The goal is to reduce duplicate notices and make ownership decisions traceable.

## Existing installation · Phase 2 upgrade

**Do this once before using the updated app.** Keep both existing .env files. Skip fresh-install setup, admin initialization and the original demo seed. Schema changes require an authorized MySQL administrator in Workbench. The normal app account keeps its existing SELECT, INSERT, UPDATE and DELETE privileges. There are no new package dependencies.

1. Schedule a maintenance window. Pause app use and stop your own development terminals with Ctrl+C before running SQL. Keep MySQL running. Record the counts below. In Workbench choose **Server → Data Export**, select findit_db and all tables, **Dump Structure and Data**, **Export to Self-Contained File** and **Start Export**. Confirm the export completed and test restoration to a separate instance before proceeding. Back up server/uploads and both environment files securely alongside the matching application version. Protect the backup as private data.
2. In the project root PowerShell terminal generate an independent collection key locally. Keep it out of source control, chat and screenshots.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

3. Append **COLLECTION_KEY** with that 64-character hexadecimal value to server/.env. Add **COLLECTION_CODE_DAYS=7** (1–90). Preserve SESSION_SECRET, DB_PUBLIC_KEY, administrator and MySQL settings. Keep a protected key backup. A missing key blocks authorization. A changed key makes outstanding code retrieval and verification fail. Restore the original key or have an administrator explicitly reissue affected codes with a working key. Do not rotate automatically.
4. Open a DBA connection in Workbench to the intended local MySQL 8.0.16+ instance. Open [002_collection_centre.sql](database/migrations/002_collection_centre.sql) using File → Open SQL Script. Verify the target is findit_db, clear any selection and run the whole script once. Check Action Output and refresh Schemas. Do not run schema.sql or seed.sql over an existing installation.
5. Compare the original counts, inspect the new states and check for missing references before restarting.

```sql
USE findit_db;
-- Run before and after the migration while app writes are paused.
SELECT (SELECT COUNT(*) FROM users) accounts,
 (SELECT COUNT(*) FROM items) reports,
 (SELECT COUNT(*) FROM claims) claims_total,
 (SELECT COUNT(*) FROM categories) categories_total,
 (SELECT COUNT(*) FROM matches) matches_total,
 (SELECT COUNT(*) FROM favourites) saved,
 (SELECT COUNT(*) FROM notifications) notices,
 (SELECT COUNT(*) FROM activity_logs) events,
 (SELECT COUNT(*) FROM sessions) sessions_total;
-- After migration
SHOW TABLES;
SHOW COLUMNS FROM users LIKE 'role';
SHOW COLUMNS FROM claims LIKE 'reviewer_role';
SELECT id,name,is_active FROM collection_centres;
SELECT custody_status, COUNT(*) FROM item_custody GROUP BY custody_status;
SELECT COUNT(*) AS missing FROM items i LEFT JOIN item_custody d ON d.item_id=i.item_id
 WHERE i.item_type='found' AND d.item_id IS NULL;
SELECT COUNT(*) AS authorizations FROM item_collections;
```

Expect 13 application tables, one centre, zero missing found reports and zero collection authorizations immediately after the first upgrade. Existing approved claims retain their decisions. Active findings and approved items without receipts need physical reconciliation. Old completed returns keep their timestamps and appear as historical. No verification history is inferred.

**Failure recovery.** MySQL DDL can implicitly commit. Keep the app paused after any failure. Check SHOW CREATE TABLE and the first Workbench error. Resolve permissions, conflicting definitions or space problems first. The migration checks for existing columns and tables, leaves centre settings untouched and backfills missing custody rows only. Rerun the complete migration after fixing the cause. It cannot repair arbitrary incompatible schemas. If recovery is necessary, restore the verified pre-upgrade export and matching files to a separate instance, validate counts there and switch the previous application version to that restored instance. Preserve any post-upgrade data for reconciliation. Avoid running the old direct-return API against the upgraded database.

### Start and configure the desk

Use separate PowerShell terminals at the FindIt root after migration and key configuration.

```powershell
npm.cmd run dev --prefix server
```
```powershell
npm.cmd run dev --prefix client
```

Check [health](http://localhost:5000/api/health), then open [FindIt](http://localhost:5173). Sign in as the existing administrator. In **Centre settings** replace the example hours, building, room, instructions and public contact information. Active status is a manual operating switch. Displayed working hours do not automatically restrict operations. An inactive centre pauses receipt, approval, code issue and handover. Reports remain discoverable.

In **Coordinators → Create coordinator**, enter a name, email, phone and unique temporary password of at least 12 characters with uppercase, lowercase and a digit. Supply the password privately. The coordinator uses common Login, changes the temporary password on Profile and enters the desk dashboard. Account deactivation invalidates existing sessions. Administrators monitor receipts, storage and history under **Custody & returns** and can revoke or reissue a ready item's code. They cannot perform a physical return.

### Demonstrate a black backpack return

1. Student A submits Report Found Item for a black backpack and confirms mandatory deposit. Copy the FI reference from the details screen. The reference is a search aid only.
2. At the counter, a different coordinator opens **Receive found item**, searches the reference, checks the actual backpack against the report, records the reporter handoff, condition and Shelf A-02, then confirms receipt. Use Manage storage to record later moves.
3. Student B searches Found Items, opens the backpack and submits private identifying details, optionally linking an eligible lost report. Pending claims are accepted before deposit. Approval waits for physical custody.
4. An independent administrator or coordinator reviews the claim and evidence. Approval rejects competitors and makes the backpack ready. Rejection requires a reason. An already approved legacy claim receives a code only upon physical reconciliation.
5. Student B opens **My Claims → Show collection code** and brings it and campus ID to the centre. The display hides after 30 seconds. The coordinator finds the ready record, verifies the supplied code, checks campus ID against the claimant in person, confirms the item and any linked loss, hands over the backpack and records completion. The final submission validates the code again. Record no ID numbers or copies.
6. Check Return history, the claimant's notifications and the dashboard. Approval alone never increments physical returns. The original approved claim remains approved with its collection marked completed.

### Optional separate development fixtures

Use only on a disposable development installation with an administrator and active centre. Set DEMO_COORDINATOR_PASSWORD in server/.env temporarily to a unique strong password meeting the coordinator policy. Run `npm.cmd run seed:collection-centre --prefix server` once. Remove that variable afterwards. The demo coordinator is desk@example.com and must change the initial password. Demo students finder@example.com and owner@example.com use CampusDemo42. Five fictional findings demonstrate awaiting receipt, storage, pending review, approved collection and completed return. A demo marker prevents duplicate creation. Existing records are never assigned fictional receipts.

### Operations and limits

Codes expire after seven days by default. Five incorrect attempts lock that code. There is also a shared 20-per-minute verification and completion limit per coordinator. Wait a minute after a rate limit. For expired, lost, locked or compromised codes, confirm the claimant's request privately and use **Custody & returns → Collections → item → reissue code**. Revocation disables collection until reissue. Expiry does not reopen the claim. Codes are absent from notifications and logs. The claimant view shows expiry on demand. There is no scheduled reminder worker. Campus ID checking is a human responsibility. Normal desk intake expects the reporter in person. Only for a legacy object already physically on site, select the unknown-depositor option after checking the item. This records reconciliation now and leaves the original depositor unknown. Archived or closed reports without a return are excluded from operational queues.

For testing, build first and use the commands in section 10. The isolated suite starts a new local MySQL process and runs migration twice on fixtures as well as a fresh schema. Keep the default frontend API URL for browser tests. [Phase 2 endpoints](docs/API_DOCUMENTATION.md), [data relationships](docs/DATABASE_DESIGN.md), [file inventory](docs/PHASE_2.md) and [acceptance checks](testing/TEST_CASES.md) cover the implementation.

## 1. Architecture and technologies

```mermaid
flowchart LR
  U[User] --> R[React Frontend]
  R -->|Axios and cookies| A[Express REST API]
  A --> C[Controllers and Models]
  C --> M[(MySQL)]
  C --> S[Custody and collection services]
  S --> M
  C --> F[Local image folders]
```

- React 19 with JSX, hooks and Context renders forms, dashboards and session-aware navigation. React Router handles URLs. Vite builds the client. Tailwind CSS 4 and custom CSS provide the responsive layout. Inter, Lucide, Recharts and React Hot Toast provide typography, icons, charts and feedback.
- Node 24 and Express 5 serve JSON. mysql2 pools connections. express-session and express-mysql-session store sessions. bcrypt hashes passwords. Helmet, restricted CORS, rate limits and CSRF checks protect requests. Multer collects files and Sharp decodes and re-encodes accepted images. dotenv reads configuration and Nodemon restarts the development API.
- MySQL 8 stores all application records. Workbench runs the SQL. The Node test runner, Playwright Core and Postman support verification.

## 2. Project map

```text
FindIt/
  client/
    public/favicon.svg
    src/
      assets/              Original logo, hero, defaults and demo illustrations
      components/          Forms, navigation, guards, cards and dialogs
      pages/               Public and account pages
        admin/             Charts, users, reports, decisions and audit history
      context/             AuthContext and session restoration
      hooks/               Notification polling
      services/api.js      Axios, CSRF, refresh and error handling
      utils/               Form validation and date display
      App.jsx              Routes
      main.jsx             React entry
      index.css            Tailwind and sunrise theme
    index.html, vite.config.js, .env.example, package.json, package-lock.json
  server/
    config/                db.js and session.js
    controllers/           HTTP request handlers
    models/                Queries and transactional claim operations
    middleware/            Authentication, admin, uploads, CSRF and errors
    routes/                Express routers grouped by resource
    services/              Matching, reports, notifications and logging
    uploads/               items/, avatars/ and private claims/ created on startup
    utils/                 Validation, responses and file management
    scripts/               seedAdmin.js, seedDemo.js and seedCentre.js
    tests/                 matching.test.js, collection.test.js, integration.mjs and browser.mjs
    server.js, .env.example, package.json, package-lock.json
  database/                schema.sql, seed.sql and migrations/002_collection_centre.sql
  testing/                 Postman collection, environment and TEST_CASES.md
  docs/                    API_DOCUMENTATION.md, DATABASE_DESIGN.md, SECTION_A_MAPPING.md
  .gitignore
  README.md
```

## 3. Windows prerequisites

Tested with Node 24.21.0, npm 11.19.0 and MySQL Server 8.0.46. Use Node 24 LTS and MySQL Server 8.0.16 or later in the 8.x family. Use a current desktop browser. The automated browser suite uses Microsoft Edge on Windows.

1. Download [VS Code](https://code.visualstudio.com/download) and install the Windows user edition with PATH integration.
2. Install [Node.js](https://nodejs.org/en/download) including npm using the Windows installer. Reopen the terminal.
3. Install [MySQL Community Server](https://dev.mysql.com/downloads/mysql/) and [MySQL Workbench](https://dev.mysql.com/downloads/workbench/). Install the server even if Workbench is already installed.
4. Install [Postman Desktop](https://www.postman.com/downloads/) for REST testing. Optionally install [Git for Windows](https://git-scm.com/download/win) with its standard settings.
5. Open Workbench and Postman from Start. In PowerShell verify the command-line tools available on PATH.

```powershell
code --version
node --version
npm.cmd --version
git --version
Get-Service *mysql*
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --version
```

Adjust the MySQL version directory if necessary. Git is optional when working with a local copy.

## 4. Open FindIt

In VS Code choose **File → Open Folder**, locate FindIt on the Desktop or in OneDrive Desktop and select the folder containing client, server and database. Choose **Terminal → New Terminal**. Use the + button twice if necessary to get two PowerShell terminals at the project root. Rename them API and Web. Use `Get-Location` and `Get-ChildItem` to check the current folder. Use `Set-Location ..` to go up one level.

## 5. Configure MySQL in Workbench

1. In the MySQL configuration wizard select standalone development use, TCP/IP port 3306 and strong password authentication. Choose a unique root password and keep it private. Register MySQL as a Windows service, enable startup and apply the configuration. For an existing installation use the configured service and credentials.
2. Start Workbench. Open the local connection or use **+** next to MySQL Connections. Choose Standard TCP/IP, host 127.0.0.1, port 3306 and user root. Test the connection and open it.
3. Use **File → Open SQL Script** for `database/schema.sql`. Clear any selection and click the lightning bolt to execute the whole file. Check Action Output for errors. Repeat with `database/seed.sql`. Refresh Schemas. These scripts create missing objects and insert default categories. Back up any existing project before applying schema changes.
4. In a query tab run the following. Expect 13 tables and nine categories. Note the data directory and public key filename.

```sql
USE findit_db;
SHOW TABLES;
SELECT COUNT(*) FROM categories;
SELECT @@datadir;
SHOW VARIABLES LIKE 'caching_sha2_password_public_key_path';
```

5. As the database administrator create a dedicated local application account once. Replace the example value first. Use a unique random password. Keep the database account separate from the application's administrator.

```sql
CREATE USER 'findit_app'@'localhost' IDENTIFIED BY 'Replace-with-a-unique-local-password-72!';
GRANT SELECT, INSERT, UPDATE, DELETE ON findit_db.* TO 'findit_app'@'localhost';
SHOW GRANTS FOR 'findit_app'@'localhost';
```

6. For MySQL's [caching_sha2_password authentication](https://dev.mysql.com/doc/refman/8.0/en/caching-sha2-pluggable-authentication.html), point DB_PUBLIC_KEY at the trusted server public key. A typical Windows path is `C:/ProgramData/MySQL/MySQL Server 8.0/Data/public_key.pem`. Resolve a relative filename against @@datadir. If the service directory is restricted, ask the database administrator for a readable copy of **public_key.pem**. Keep private keys in the server directory. This key is used for authentication. Use verified TLS for network deployments.

## 6. Backend and administrator

In the API terminal, starting from FindIt, run the following once. Copy the example only when .env does not already exist.

```powershell
Set-Location server
npm.cmd ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated string into SESSION_SECRET in server/.env. Keep this value stable across restarts. Configure the other settings as follows.

Variable | Local value or purpose
---|---
PORT, NODE_ENV | 5000 and development
CLIENT_URL | http://localhost:5173 without a trailing slash
DB_HOST, DB_PORT | 127.0.0.1 and 3306
DB_NAME, DB_USER | findit_db and findit_app
DB_PASSWORD | Password from step 5, quoted if it includes # or spaces
DB_PUBLIC_KEY | Absolute path to the trusted public_key.pem using forward slashes
SESSION_SECRET | Random 64-character hex string generated above
SESSION_MAX_AGE | 86400000 milliseconds, one day
ADMIN_NAME, ADMIN_EMAIL | First administrator's display name and unique login email
ADMIN_PASSWORD | Unique strong password with letters and digits, at least 8 characters, maximum 72 UTF-8 bytes
COLLECTION_KEY | Independent 32-byte hex value generated separately using the command in the upgrade section
COLLECTION_CODE_DAYS | 7 by default, permitted range 1–90
MATCH_THRESHOLD | 65, on a scale of 0 to 100

Run these in the same API terminal.

```powershell
npm.cmd run seed:admin
# Optional, development only
npm.cmd run seed:demo
npm.cmd run dev
```

Expect **Administrator created**, optionally **Demo data ready**, then **FindIt API listening on 5000**. Remove ADMIN_PASSWORD from .env once initialization succeeds. The administrator is stored in MySQL. Running the seed again with the same email cannot elevate or overwrite an existing account. Normal startup never seeds accounts.

Visit [API health](http://localhost:5000/api/health). Expect success true and database ok. Alternatively use a separate terminal.

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

## 7. Frontend and everyday startup

In the Web terminal start from FindIt.

```powershell
Set-Location client
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Keep `VITE_API_URL=http://localhost:5000/api` in client/.env. Vite exposes frontend variables to the browser. Keep all credentials on the server. Open [FindIt](http://localhost:5173) in a browser. Use localhost consistently for both HTTP services. Leave both terminals open.

For later sessions start MySQL, then use these commands in separate terminals from the project root. Stop either process with Ctrl+C.

```powershell
npm.cmd run dev --prefix server
```
```powershell
npm.cmd run dev --prefix client
```

### Development-only demo accounts

The optional demo seed expects an active administrator and development mode. It creates 15 illustrated reports, examples of every claim decision, a completed return, saved items, notifications, matches and history. A unique sample marker prevents repeated inserts. It leaves edited data intact.

Login | Role | Local password
---|---|---
asha@example.com | Student | CampusDemo42
kabir@example.com | Staff | CampusDemo42
mira@example.com | Student | CampusDemo42

Use the separate ADMIN_EMAIL and original administrator password for the admin screens. Avoid real personal data in demonstrations. Do not deploy the public demo credentials.

## 8. User guide

1. Choose Register, enter a name, valid email, phone with 10–15 digits and optional leading +, choose student or staff and confirm the password. Log in. The user dashboard shows personal counts and recent activity.
2. Choose Report Lost Item or Report Found Item. Give the item a useful name, select a category, describe it in 10 or more characters, supply the location and date, and optionally attach a photo. Public fields must omit contact details, serial numbers and private identifying marks.
3. Search on Home or open Lost Items or Found Items. Filter by category, location, status and calendar range. Use the all-items search to combine types. Sort results or clear filters. Open View Details.
4. Select the heart to save or remove a report. Open Favourites through the profile menu. Share uses device sharing when available and otherwise copies the public URL. Localhost URLs only work on the host computer.
5. Open My Reports to edit, close or archive eligible reports. Pending and approved claims lock changes. Choose Possible Matches to compare scored candidates. A high score cannot approve a claim.
6. On another person's eligible found item enter at least 20 characters of private evidence, optionally link your open lost report and add a JPEG, PNG or WebP up to 5 MB. The linked report must have the same category and a date no later than the finding. Check My Claims for decisions.
7. Open the bell to read recent notifications or mark all read on the full page. Notifications refresh after actions and poll every 45 seconds. Use Profile to replace your avatar, change name or phone, or enter the current password to set a new one.
8. As administrator open Manage Claims. Compare the report, claimant details, private evidence and any linked loss. Reject with a reason or confirm approval. Approval rejects competing pending claims. The coordinator follows the desk workflow above for a verified return. Check the activity log and returned count.
9. Use Manage Users to filter and deactivate or restore ordinary accounts. Administrators are protected. Manage Items lets you close eligible reports and follow the return workflow. Log out from the profile menu or admin sidebar.

## 9. Postman

In Postman Desktop use Import to select both JSON files in testing. Select **FindIt local** in the environment picker. Keep the cookie jar enabled and baseUrl set to http://localhost:5000/api. Use individual requests in a development database. The collection includes state-changing examples and is not an ordered batch run.

1. With an empty jar send Unauthorized after logout and expect 401. Try Invalid registration for 400. Send the valid registration request once or use a demo login.
2. Set email, password and newPassword locally. Use the same password variable for registration and login. Keep coordinatorEmail, coordinatorPassword and collectionCode local and clear them after each session. Send Login, then GET /auth/me. The cookie jar stores findit.sid. The collection-level pre-request script calls GET /auth/csrf-token before writes and adds X-CSRF-Token. To do this manually copy data.token from that GET and send it with the same cookie. Login rotates the session.
3. Review the [API reference](docs/API_DOCUMENTATION.md). Obtain real resource IDs from listings and set itemId, categoryId, foundId, notificationId, claimId and userId. Use the matching route variable for each request. Use unique names when creating multiple reports. Edit the sample dates and text as needed.
4. In Body → form-data enable the file row and select a local file. Let Postman set the multipart boundary. Avatar requires a file. Add an optional lost_item_id field for linked claims. Claim somebody else's eligible found report.
5. Log out before changing accounts. Use local-only administrator login values to test restricted APIs. Select distinct pending claims for approval and rejection. Confirm return only on an approved item. Clear sensitive values before exporting.

## 10. Testing and builds

From the project root run the following.

```powershell
npm.cmd test --prefix server
npm.cmd run build --prefix client
npm.cmd run test:integration --prefix server
```

The first command needs no database. The second creates client/dist. The third is an optional Windows suite using a fresh MySQL instance, its own random credentials, a temporary folder under server/.lab and headless Edge. Keep ports 35371–35373 free. Build with the default VITE_API_URL so the browser suite can redirect API requests to the isolated instance. Use the default MySQL 8.0 installation or set the executable path before testing.

```powershell
$env:MYSQLD_PATH = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe"
```

The suite initializes a new local data directory offline, assigns a random root password at test startup, uses findit_test and removes its temporary directory on successful shutdown. It does not need your normal MySQL password. It checks registration, CSRF, permissions, real SQL and cookies, image validation, reports, matches, claim evidence access, competing approvals and browser page rendering. Use the [manual checklist](testing/TEST_CASES.md) for the full demonstration. Health checks and Postman steps are above.

## 11. Troubleshooting on Windows

Symptom | What to do
---|---
Node or npm unrecognized | Reopen VS Code after installation. Run `where.exe node` and `where.exe npm`. Repair the Node installation with PATH support if necessary.
PowerShell blocks npm.ps1 or npx.ps1 | Use npm.cmd or npx.cmd, or select Command Prompt in VS Code. Leave global execution policy in place.
MySQL service stopped | Open services.msc, locate the configured MySQL service and start it. Check its error log if startup fails.
Access denied or wrong password | Connect in Workbench as findit_app on the configured host and port. Check the account host, grants and quoted DB_PASSWORD. Reset the dedicated account password as the DBA if needed.
PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED or unreadable key | Verify the server's public_key.pem location, set DB_PUBLIC_KEY to its readable absolute path and restart the API. Never use private_key.pem.
Unknown database or table | Run schema.sql and seed.sql against the same server named in .env. Refresh Schemas.
Port 3306 in use | Check for a running MySQL service first. Use its actual port or configure another free port consistently in Workbench and DB_PORT.
Port 5000 in use | Identify the owner with `Get-NetTCPConnection -LocalPort 5000`. Choose a free API PORT and update VITE_API_URL and Postman baseUrl.
Port 5173 in use | Stop your previous Vite process or run `npm.cmd run dev -- --port 5174` from client, update CLIENT_URL and restart the API.
Missing packages | Run npm.cmd ci in the affected folder, including development dependencies for building and testing.
CORS or connection refused | Check API health first. Match CLIENT_URL exactly to the browser origin, including port. Check VITE_API_URL ends in /api. Restart both processes.
Cookie unavailable or repeated login redirects | Use localhost on both sides, development mode for HTTP and a stable secret. Check browser cookies, account status and the sessions table. Clear stale localhost cookies and sign in again.
CSRF rejection | Fetch a new token using the same cookie jar after login or expiry. Check the Postman environment and pre-request script.
Tailwind styles missing | Start Vite from client. Check index.css imports tailwindcss and vite.config.js enables its plugin. Reinstall from the lockfile and rebuild.
Upload rejected | Choose a genuine JPEG, PNG or WebP no larger than 5 MB and 25 megapixels. Check form field names and write access to server/uploads.
React Router refresh gives 404 | Use the Vite URL for development. On a static host route client page requests back to index.html while preserving API and upload paths.
Missing configuration | Enable filename extensions in Explorer, check for .env.txt, edit the correct .env in each folder and restart from the matching directory.
No demo data | Confirm NODE_ENV=development, initialize an admin first and check the database name. Existing demo markers prevent duplicate seeds.
429 response | Wait for the 15-minute authentication window to reset.

## 12. Database and matching

[Database design and ER diagram](docs/DATABASE_DESIGN.md) explains keys, normalization, timestamps and constraints. The original nine tables are users for accounts, categories for classification, items for reports, claims for proof and review, matches for suggestions, notifications for updates, favourites for saved reports, activity_logs for audit history and sessions for login persistence. Phase 2 adds collection_centres, item_custody, item_collections and collection_codes.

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



Matching requires opposite eligible types, equal categories and a finding on or after the loss. Category contributes 40 points. Token overlap contributes up to 30 for name and 20 for location. Same-day events earn 10, falling by one each day to zero. A score of 65 qualifies by default. An independent coordinator or administrator must approve a claim after receipt.

## 13. Academic use and team split

[Section A mapping](docs/SECTION_A_MAPPING.md) links the ten questions to components, events, JSON rendering, hooks, routing, Tailwind, Express, MySQL, sessions, uploads and REST testing. Question 8 uses MySQL for profile retrieval. MongoDB-specific work is outside this implementation.

Contributor | Suggested responsibility
---|---
Student 1 | React components, responsive design, forms, routes and both dashboard interfaces
Student 2 | Node, Express, MySQL, authentication, REST APIs, matching and transaction-safe claims
Both | Integration, tests, debugging, documentation and a live handover demonstration

## 14. Security, limits and future work

Student and staff identities are self-selected. This application does not establish institutional identity. Administrators should verify claims independently. Photographs and descriptions on reports are public. Administrators review private evidence. Coordinators can access proof during pending review. Claimants can read their own proof text. Use a private filesystem for server/uploads. If the workspace syncs to OneDrive, review its sharing settings before using personal data. Never commit .env, database credentials, session secrets or user uploads.

The project uses MySQL exclusively, local file storage and in-app polling without email or SMS. Images for sample reports are original SVG illustrations. Matching uses words and dates and can miss synonyms or suggest unrelated items. Recomputing the open report pairs and serializing writes suits a small academic dataset. Calendar validation uses UTC, which may differ from the local date near midnight.

Before public deployment use HTTPS, secure secrets, production cookie settings, a verified database transport, backups of both data and files, access controls, retention rules, monitoring and a security review. Configure trusted proxies for the actual hosting topology if TLS terminates upstream. Keep demo accounts out of production.

Potential future work includes college email verification, email notifications, QR item labels, multiple campuses, image similarity and mobile app integration.
