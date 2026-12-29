# FindIt acceptance tests

Use a separate local development database with sample data. Never point test scripts at a shared campus installation. Use separate browser profiles for A (student), B (staff), C (another student) and D (admin) and E (coordinator). Use two valid images, a 6 MB file and a text file renamed .png. For each row record actual result, pass/fail, browser and date in your own test log. These are manual procedures, not claims of execution.

# | Steps | Expected
---|---|---
1 | Register A with a unique email, phone and matching passwords | Account created and login opens
2 | Repeat as staff B | Profile shows staff
3 | Register again with A's email in uppercase | 409, no second account
4 | Try incorrect password | 401, no protected access
5 | Sign in as each role | Admin lands at /admin, others at /dashboard
6 | Refresh, then restart API with same secret and reload before expiry | Session survives
7 | As A request /admin and GET /api/admin/users, then register with role admin | Dashboard redirect, 403 and 400 respectively
8 | Change name and phone, refresh. Try altering role in PUT | Updated fields persist, role unchanged
9 | Select two successive avatars | Preview and updated profile. Previous upload removed
10 | A reports lost Blue phone in Library today | Active and visible in My Reports
11 | B reports found Blue phone in Library on same day and acknowledges mandatory deposit | Both reports matched
12 | Repeat A's report with different case and punctuation | 409. A distinct name succeeds
13 | Search phone, narrow category/location/dates, sort, paginate, clear | Counts and order follow filters
14 | Check the identical pair, then run npm test | 100 for the pair, earlier finds excluded
15 | Open A's bell, follow the match then mark all read | Link opens, count clears
16 | A submits 20+ characters, evidence and lost link for B's item | Pending, listed privately
17 | A resubmits the claim | 409 and a single record
18 | Try the admin evidence URL as guest, A and D. Try /uploads/claims/filename | 401, 403, WebP and 404 respectively
19 | C competes. E receives the item. D approves A | Approved, competing claim rejected, item claimed
20 | On another pending claim reject first without then with reason | Empty reason refused. Claimant sees supplied reason
21 | Send two approvals together for another deposited found item | One 200, one 409. Only one approved row
22 | E verifies the collection code, campus ID, correct item and verified linked pair, confirms physical return, then closes an unrelated report | Both linked reports close. Returned count rises once
23 | Save a report, refresh Favourites and remove | Saved state persists until removed
24 | Share and open link signed out | Public detail opens, no claimant or proof
25 | Send renamed text or SVG via Postman | 415, no persisted file
26 | Send 6 MB image | 413, no change
27 | Log out and revisit profile API | 401 and old session unusable
28 | Deactivate B while logged in, reactivate and try old cookie | Existing session stays revoked. Fresh login succeeds
29 | Inspect at 375, 768 and 1440 pixels, tab through menu and dialogs | Readable controls, visible focus, no page overflow
30 | Stop API, refresh listings, restart and retry. Also try unknown URL | Service error and recovery, custom 404 for missing page

Additional checks. Submit a write with a missing token and expect 403. Use another account's edit URL and expect 403 on PUT. Edit a matched item's category before any claims and verify both sides lose their obsolete match. Attempt to close or delete a pending report and expect 409. Try to disable an administrator and expect 403. Verify a new password works and the previous password fails.

Run the automated commands in README.md. The isolated integration suite uses HTTP clients with separate cookie jars, a new MySQL directory and a browser against the built client. Its width checks detect horizontal overflow and runtime errors. Keyboard use, physical handover and OS-level sharing require human review.

## Collection desk acceptance

Use fictional details only on a disposable development installation. Use the README procedure for configuring the centre and creating an operator. For concurrent operations and direct expiry checks use the isolated integration command. Keep secrets and evidence out of test logs.

Case | Procedure | Expected
---|---|---
31 | Compare counts across migration and rerun. Check existing historical return | All original rows retained, stable references, no invented receipts
32 | Attempt coordinator registration. Then create through admin and log in | Public request rejected. Protected desk requires temporary password change
33 | Try desk URL as student and user management as coordinator. Disable coordinator | Server rejects wrong roles and old session
34 | Omit acknowledgement then accept and submit a finding | First blocked. Reference and awaiting deposit visible on second
35 | Submit claim before receipt, try approval | Pending allowed. Approval blocked
36 | Search FI reference, compare physical object, record condition and Shelf A-02. Try twice | One receipt and one conflict. Notification reaches finder
37 | Move to Locker B-03 and open history | Both shelf labels and actor recorded
38 | Verify an approved legacy item physically on site without known depositor | Existing approval retained. Authorization created only now
39 | Try reviewing your own finding, claim or competing claim | Independent reviewer required
40 | Approve with either review role. Compare statistics | Exactly one authorization, physical return count unchanged
41 | Attempt to read code as reporter, another student or reviewer | Only the approved claimant can reveal the active code
42 | Try wrong code, another item's code, expired, revoked and replaced values | Generic rejection. Five failures lock the current code. Reissue restores access
43 | Exceed combined verify/complete limit | HTTP 429. Wait one minute before further trials
44 | Verify, revoke, then attempt completion. Omit each physical checkbox | No return without fresh valid code and all applicable confirmations
45 | Race two valid complete requests | Single success, code consumed, one physical count increment, linked loss closed only after confirmation
46 | Turn centre inactive. Reload public info and attempt receipt | Inactive badge, operations paused. Settings survive migration rerun
47 | Inspect public lists, notification text and audit descriptions | No collection codes, proof, private notes or contact credentials in public responses
48 | Check both login redirects, browser back and mobile widths | Centre queues open for coordinators, admin tools stay restricted

For Postman select the updated environment, fill local secrets only, and keep the cookie jar enabled. The verification and completion requests use collectionCode. Never save or sync active code values. Simulate campus checks only with test data. Validate real ID handling and handover separately with campus staff.
