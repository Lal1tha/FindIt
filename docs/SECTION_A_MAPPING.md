# Section A mapping

Question | Concept | Implementation and viva example
---|---|---
1 | Arrow functions, template literals, listeners | client/src/services/api.js listens for reloadData. client/src/components/SearchBar.jsx handles submission. server/services/activityService.js formats entity references with a template literal.
2 | JSON rendering | client/src/components/Grid.jsx maps API rows to cards. pages/admin/ManageUsers.jsx renders paged users.
3 | Reusable components | Navbar, Footer, SearchBar, StatusBadge and ItemCard in client/src/components accept shared presentation responsibilities.
4 | Forms and state | Form.jsx tracks submission with useState, Password.jsx toggles visibility and ReportForm.jsx shares lost and found fields.
5 | Router and hooks | client/src/App.jsx nests protected routes. ItemDetails.jsx reads useParams and AuthContext.jsx provides account state.
6 | Tailwind | client/src/index.css imports Tailwind. AdminDashboard.jsx uses responsive grid, gap and spacing utilities.
7 | Node and MySQL | server/config/db.js pools connections. controllers/authController.js inserts validated accounts with parameterized SQL.
8 | Express profile route | server/routes/userRoutes.js and middleware/authMiddleware.js load a profile from MySQL. The MongoDB-specific portion of Question 8 is not implemented because FindIt exclusively uses MySQL.
9 | Cookies, sessions and avatars | server/config/session.js persists sessions and userController.js replaces avatars via uploadMiddleware.js.
10 | REST, Postman, access and errors | server/server.js mounts the route modules, adminMiddleware.js protects privileged requests and errorMiddleware.js standardizes failures. Import both JSON files under testing.
