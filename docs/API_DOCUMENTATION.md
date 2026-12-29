# REST reference

Use http://localhost:5000/api followed by the path below. Public routes include rate-limited registration and login (30 attempts combined per IP per 15 minutes). User routes require a session. Admin routes require an active administrator. Send the cookie from GET /auth/csrf-token and its data.token in X-CSRF-Token on every write. Fetch again after login. File fields use multipart/form-data. Other bodies use JSON. A question mark indicates optional query fields. Replace path IDs with positive integers.

Method and path | Access | Fields | Example data (abridged)
---|---|---|---
GET /auth/csrf-token | public | — | `{"token":"…"}`
GET /auth/me | public | — | `null`
POST /auth/register | limited | name,email,phone,role,password,confirmPassword | `{"user_id":1}`
POST /auth/login | limited | email,password | `{"user_id":1}`
POST /auth/logout | user | — | `null`
GET /users/profile | user | — | `{"name":"Asha Rao"}`
PUT /users/profile | user | name,phone | `{"user_id":1}`
POST /users/avatar | user | avatar | `{"user_id":1}`
PUT /users/password | user | currentPassword,password,confirmPassword | `null`
GET /users/dashboard | user | — | `{"total":2}`
GET /categories | public | — | `[]`
GET /items | public | ?q,location,category_id,item_type,status,from,to,sort,page,limit | `{"rows":[],"total":0}`
GET /items/recent | public | — | `[]`
GET /items/stats | public | — | `{"lost":1}`
GET /items/my-reports | user | — | `[]`
GET /items/:id | public | — | `{"item_id":1}`
POST /items | user | item_name,category_id,description,location,item_date,item_type,image,acknowledge | `{"item_id":1,"reference_id":"FI-2026-000001"}`
PUT /items/:id | user | item_name,category_id,description,location,item_date,item_type,image | `{"item_id":1}`
PATCH /items/:id/close | user | — | `null`
DELETE /items/:id | user | — | `null`
GET /matches | user | — | `[]`
GET /matches/item/:id | user | — | `[]`
GET /notifications | user | — | `[]`
GET /notifications/unread-count | user | — | `{"unread":2}`
PATCH /notifications/read-all | user | — | `null`
PATCH /notifications/:id/read | user | — | `null`
GET /favourites | user | — | `[]`
POST /favourites/:itemId | user | — | `null`
DELETE /favourites/:itemId | user | — | `null`
GET /claims/my-claims | user | — | `[]`
GET /claims/:id | user | — | `{"claim_id":1}`
POST /claims | user | item_id,lost_item_id,proof_description,proof_image | `{"claim_id":1}`
GET /admin/stats | admin | — | `{"users":5}`
GET /admin/charts | admin | — | `{"Lost vs found":[]}`
GET /admin/users | admin | ?q,role,account_status,page | `{"rows":[],"total":0}`
PATCH /admin/users/:id/status | admin | account_status | `null`
GET /admin/items | admin | ?q,location,category_id,item_type,status,from,to,sort,page,limit | `{"rows":[],"total":0}`
PATCH /admin/items/:id/close | admin | — | `null`
GET /admin/claims | admin | — | `[]`
GET /admin/claims/:id | admin | — | `{"claim_id":1}`
GET /admin/claims/:id/evidence | admin | — | `WebP binary`
PATCH /admin/claims/:id/approve | admin | — | `null`
PATCH /admin/claims/:id/reject | admin | admin_remarks | `null`
GET /admin/activity-logs | admin | — | `[]`
GET /health | public | — | `{"database":"ok"}`

Success example for GET /health (HTTP 200)

```json
{"success":true,"message":"Connected","data":{"database":"ok"}}
```

Other JSON successes use message "Success". Creation and avatar upload return 201. GET /auth/me returns null for guests. Example failure for an unauthenticated protected call (401)

```json
{"success":false,"message":"Please log in again","data":null}
```

All endpoints can return 500 for storage errors. Invalid IDs, dates, fields or missing rejection reasons give 400. Login failures give 401. Wrong roles, ownership, inactive accounts and invalid CSRF tokens give 403. Missing records give 404. Duplicate entries, locked reports and competing decisions give 409. Large files give 413 and invalid images give 415. Rate limiting gives 429.

Use student or staff for registration, 10–15 phone digits with optional leading +, and passwords with letters and digits from 8 characters to 72 bytes. Reports use lost/found, ISO calendar dates, a 10–2000 character description and optional image. Edits retain type. Filter with inclusive from/to dates, active/matched/claimed/closed, sort oldest or name (default newest), page starting at 1 and limit up to 48 (default 12). Claims need 20–3000 characters. Omit lost_item_id or choose an eligible matching-category report. Proof image is optional. Use active/inactive for account_status. Send boolean verifyLost true for a verified linked return. Administrators and coordinators reviewing pending claims can request evidence through their respective routes. Public photographs and avatars use /uploads/items/{filename} and /uploads/avatars/{filename} on the API origin. Bundled demo SVG names resolve in the client.


## Collection centre endpoints

Use the existing session, CSRF token and response envelope. All paths below are relative to /api. POST /items requires acknowledge=true for new findings (JSON boolean or multipart string). Physical state and reference_id are returned on item and match reads. The old admin direct-return endpoint is removed. Normal users cannot issue codes or confirm receipts. A coordinator changes the temporary password using PUT /users/password before desk access.

Method and path | Access | Request → example data
---|---|---
GET /collection-centre | public | → {"id":1,"name":"Campus Lost & Found Centre","is_active":1}
PATCH /admin/collection-centre | admin | name, building, floor_or_room, location_description, working_days, opening_time and closing_time (HH:mm), contact_phone, contact_email, deposit_instructions, collection_instructions, is_active (boolean or "0"/"1") → updated centre
POST /admin/coordinators | admin | name, phone, email, password, confirmPassword → {"user_id":7} (201)
GET /admin/users?role=coordinator | admin | q, page, account_status → {"rows":[],"total":0}
PATCH /admin/coordinators/:id | admin | name, phone → null
PATCH /admin/users/:id/status | admin | account_status active or inactive → null
GET /{role}/centre-stats | admin or coordinator | → {"physical_returns":2,"in_storage":3}
GET /{role}/custody | admin or coordinator | queue, q, category_id, status, from, to, page → {"rows":[],"total":0}
GET /{role}/custody/:itemId | admin or coordinator | → {"reference_id":"FI-2026-000001","events":[]}
POST /coordinator/items/:itemId/receive | coordinator | physicalMatch and reporterPresent true (legacy on-site reconciliation can send alreadyOnSite=true instead of reporterPresent), item_condition, storage_location, optional internal_notes → null
PATCH /coordinator/items/:itemId/storage | coordinator | storage_location → null
GET /coordinator/claims | coordinator | → pending claim array
GET /coordinator/claims/:id | coordinator | → pending claim object
GET /coordinator/claims/:id/evidence | coordinator | → private WebP for pending review
PATCH /coordinator/claims/:id/approve | coordinator | empty → null
PATCH /coordinator/claims/:id/reject | coordinator | admin_remarks (3–1000 characters) → null
GET /claims/:id/collection | approved claimant | → {"status":"active","expires":"2026-12-31 12:00:00","code":"[redacted]"}
POST /admin/collections/:claimId/revoke | admin | empty → null
POST /admin/collections/:claimId/reissue | admin | empty → null
POST /coordinator/collections/:claimId/verify | coordinator | code → {"verified":true}
POST /coordinator/collections/:claimId/complete | coordinator | code plus all applicable booleans below → {"verified":true}

Replace {role} with admin or coordinator according to the signed-in account. Custody queues are all, deposits, storage, collections and history. q searches references, item names and approved claim IDs. Dates (YYYY-MM-DD inclusive UTC) use creation, receipt, authorization or return according to queue. Pages contain 12 rows. Only send true for campusId, identityMatches, codeChecked, correctItem and handedOver after those checks. Also send verifyLost=true for a verified linked loss. A successful verify response is informational. Complete checks the code again.

Existing admin claim decision paths use the same service. Pre-deposit approval, inactive desk operations, duplicate receipt and invalid verification give 409. Missing handover checks give 400. Cross-role requests give 403. Unrelated claimant requests give 404. Five incorrect attempts require reissue. More than 20 verification/completion requests in a minute per coordinator give 429. Missing or invalid key configuration blocks issue with 503. Code retrieval is private and non-cacheable. Never export live code values, cookies, proof or credentials with Postman.
