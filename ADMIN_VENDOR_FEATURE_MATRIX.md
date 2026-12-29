# Admin and vendor feature matrix

Assessment date: 2026-12-29. The target is a Vite/React frontend. It has no writable application backend in this repository. The frontend uses the external API described in `/Users/admin/Downloads/API.md`.

The BandraStreet GitHub repository could not be fetched from this environment (`github.com` DNS resolution failed), so reference implementation details are unverified. This matrix uses the supplied API and frontend documents as the available contract.

| Reference feature | Target status | Target implementation / evidence | Backend dependency or limit |
| --- | --- | --- | --- |
| Admin dashboard and marketplace metrics | Implemented but Unverified | `src/portals.jsx` calls `GET /admin/dashboard` | Live response and chart field shape were not available to verify. The current view renders the API result directly. |
| Admin date filters and revenue/order trend charts | Blocked | `src/portals.jsx` | API dashboard has no documented date query contract; sales report supports `group_by`, but no supported date-range contract is documented. |
| Vendor application list, details, approval and rejection reason | Implemented but Unverified | `src/portals.jsx`, `src/api.js` | Vendor reject sends a required reason. Live authorization and effects were not exercised. |
| Vendor suspension/reactivation | Blocked | `src/api.js` exposes documented approve/reject operations only | No suspend/reactivate operation or policy is documented. |
| Vendor business profile editing | Blocked | `src/portals.jsx` | No vendor profile update endpoint is in the supplied API. |
| Vendor application status page | Implemented but Unverified | `src/account.jsx` | Registration is submitted to `/auth/vendor/register`; no application status endpoint is documented for a pending vendor to refresh status. |
| Vendor document upload and private document storage | Blocked | `src/account.jsx` | Registration API has no document fields or upload endpoint. |
| Vendor bank/payout details and earnings ledger | Blocked | `src/api.js` | No payout, commission, settlement or vendor banking endpoint is documented. The dashboard explicitly reports gross sales fields, not payouts. |
| Vendor dashboard, order counts and sales summary | Implemented but Unverified | `src/portals.jsx`, `src/api.js` | Requests the documented dashboard and counts endpoints. Current dashboard output is rendered as returned JSON. |
| Vendor product CRUD, variants and image management | Implemented but Unverified | `src/portals.jsx`, `src/api.js` | API supports per-option products and images. Public server behavior and moderation policy need live verification. |
| Vendor product status/approval/rejection reason display | Implemented but Unverified | `src/portals.jsx` | Product status is shown; full detail is available via API. UI does not currently surface rejection reason as a dedicated field. |
| Vendor order details and fulfillment | Implemented but Unverified | `src/portals.jsx` | Uses vendor order list/detail/status, including carrier/tracking/reason fields. Ownership is enforced by the backend contract, unverified live. |
| Vendor review replies | Implemented but Unverified | `src/portals.jsx` | Uses reply create/update and delete endpoints. |
| Admin vendor/product/customer/order management | Implemented but Unverified | `src/portals.jsx`, `src/api.js` | Main CRUD and status operations call documented routes. Several details use a JSON alert and browser prompts rather than dedicated detail/edit pages. |
| Admin category management | Implemented but Unverified | `src/portals.jsx` | Create, show, hide, sort and delete are wired. Full category edit and parent/subcategory form are incomplete. Delete dependency safety is delegated to API response. |
| Admin coupons/promotions | Implemented but Unverified | `src/portals.jsx` | Create/edit/delete calls exist. Current create/edit UI exposes only a subset of date, threshold, usage and active fields. |
| Admin orders, payment state and invoices | Implemented but Unverified | `src/portals.jsx`, `src/api.js` | Admin order detail/edit/payment/vendor fulfillment/invoice operations are wired. |
| Returns and manual refunds | Implemented but Unverified | `src/portals.jsx`, `src/account.jsx` | Uses return status and receipt reference. API documentation states refund recording does not move money; no payment provider integration is documented. |
| Review moderation | Implemented but Unverified | `src/portals.jsx` | Hide/publish/delete operations use admin routes. |
| Sales/vendor/product/customer/inventory/coupon reports and CSV | Implemented but Unverified | `src/portals.jsx`, `src/api.js` | Report routes and CSV export are wired. Live file formats and permissions were not exercised. |
| Latest arrivals setting | Implemented but Unverified | `src/portals.jsx`, `src/App.jsx` | Read/write setting and public latest-arrivals route are wired. Storefront no longer substitutes a different product list when arrivals are empty. |
| Shared API-backed storefront catalog and customer checkout | Implemented but Unverified | `src/App.jsx`, `src/checkout.jsx`, `src/account.jsx` | Public products/categories and customer cart/order flows use the API contract; live CORS and server behavior are unverified. |
| Authenticated session after browser refresh | Implemented but Unverified | `src/store.js`, `src/App.jsx` | Session token is kept in tab-scoped `sessionStorage` and revalidated with `/auth/me`. Backend token persistence/revocation was not tested. |
| Backend role checks, vendor ownership, approval enforcement and cross-account isolation | Implemented but Unverified | External API contract; frontend calls in `src/api.js` | These protections must be enforced by the external server. This frontend cannot establish or replace them. |
| Database schema/migrations/controllers | Blocked | No backend source is present in target repository | External API is outside the writable target. No database changes can be made here. |
| Existing target theme and customer-facing layout | Implemented and Tested | `src/app.css`, existing storefront components in `src/App.jsx` | Production build succeeds; detailed viewport testing is not available in this run. |

