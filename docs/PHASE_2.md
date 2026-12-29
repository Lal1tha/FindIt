# Phase 2 implementation inventory

The original React and Express application now includes a single collection desk. No new dependencies are required. Start with the [README upgrade section](../README.md) before using the updated application. See the [API contract](API_DOCUMENTATION.md) and [ER diagram](DATABASE_DESIGN.md).

## Navigation

- Public /collection-centre and existing Home, report details and About.
- Students and staff keep /dashboard, /report-found, /my-reports, /my-claims and /matches.
- Coordinators use /coordinator/dashboard, /coordinator/deposits, /coordinator/storage, /coordinator/claims, /coordinator/collections, /coordinator/history and /coordinator/all. The shared detail screen at /coordinator/all/:itemId handles receipt, shelf changes, verification and history. Pending review also accepts /coordinator/claims/:claimId. Profile and password changes use /profile.
- Administrators use /admin/collection-centre, /admin/users?role=coordinator, /admin/custody/all and /admin/custody/all/:itemId. The custody monitor also has deposits, storage, collections and history queues. /admin/claims and /admin/activity-logs remain available.

## Added files

- `client/src/components/CentreInfo.jsx`
- `client/src/components/CentreStats.jsx`
- `client/src/components/CustodyEntry.jsx`
- `client/src/components/Handover.jsx`
- `client/src/pages/CentreSettings.jsx`
- `client/src/pages/Custody.jsx`
- `database/migrations/002_collection_centre.sql`
- `docs/PHASE_2.md`
- `server/models/centreModel.js`
- `server/routes/centreRoutes.js`
- `server/scripts/seedCentre.js`
- `server/services/centreService.js`
- `server/services/collectionService.js`
- `server/services/custodyService.js`
- `server/tests/collection.test.js`

## Modified files

- `README.md`
- `client/src/App.jsx`
- `client/src/components/AdminSidebar.jsx`
- `client/src/components/ClaimList.jsx`
- `client/src/components/FilterBar.jsx`
- `client/src/components/Footer.jsx`
- `client/src/components/ItemCard.jsx`
- `client/src/components/Navbar.jsx`
- `client/src/components/ProtectedRoute.jsx`
- `client/src/components/ReportForm.jsx`
- `client/src/components/Review.jsx`
- `client/src/components/StatusBadge.jsx`
- `client/src/components/Steps.jsx`
- `client/src/index.css`
- `client/src/pages/About.jsx`
- `client/src/pages/Dashboard.jsx`
- `client/src/pages/Home.jsx`
- `client/src/pages/ItemDetails.jsx`
- `client/src/pages/Login.jsx`
- `client/src/pages/MyClaims.jsx`
- `client/src/pages/MyReports.jsx`
- `client/src/pages/Profile.jsx`
- `client/src/pages/admin/AdminDashboard.jsx`
- `client/src/pages/admin/ManageUsers.jsx`
- `database/schema.sql`
- `docs/API_DOCUMENTATION.md`
- `docs/DATABASE_DESIGN.md`
- `server/.env.example`
- `server/controllers/adminController.js`
- `server/controllers/itemController.js`
- `server/controllers/userController.js`
- `server/middleware/authMiddleware.js`
- `server/models/claimModel.js`
- `server/models/itemModel.js`
- `server/models/userModel.js`
- `server/package.json`
- `server/routes/adminRoutes.js`
- `server/scripts/seedDemo.js`
- `server/server.js`
- `server/services/reportService.js`
- `server/tests/browser.mjs`
- `server/tests/integration.mjs`
- `testing/FindIt.postman_collection.json`
- `testing/FindIt.postman_environment.json`
- `testing/TEST_CASES.md`

The inventory excludes dependency directories, generated build output and temporary tests. Neither local .env file nor the MySQL public key needs replacement.
