# Role workflow test report

Assessment date: 2026-12-29.

## Automated local checks

| Check | Result | Evidence |
| --- | --- | --- |
| Production build | Implemented and Tested | `npm run build` completed successfully. |
| Whitespace/conflict check | Implemented and Tested | `git diff --check` completed successfully after report additions. |
| Unit/integration test suite | Not Applicable | `package.json` defines no test script or test framework. |
| API live smoke test | Blocked | DNS resolution for `vashi-street-api.onrender.com` failed before HTTP. |

## Role workflows

| Workflow | Status | Evidence / limit |
| --- | --- | --- |
| Customer, vendor and admin login request wiring | Implemented but Unverified | Panel-aware login calls are present in `src/account.jsx`. No server response was available. |
| Session restoration and revocation | Implemented but Unverified | `src/store.js` restores a tab-scoped token; `src/App.jsx` calls `/auth/me`; 401 handling clears private state. Server behavior was not exercised. |
| Vendor submits onboarding application | Implemented but Unverified | `src/account.jsx` posts supplied registration fields to `/auth/vendor/register`. |
| Admin approves/rejects vendor and rejection reason | Implemented but Unverified | `src/portals.jsx` uses admin vendor action routes and sends the entered reason on rejection. |
| Vendor product CRUD, image management and review reply | Implemented but Unverified | Vendor portal calls the corresponding documented endpoints. No authenticated test account/API response was available. |
| Vendor fulfillment and customer order synchronization | Implemented but Unverified | Vendor/admin status updates and customer order refresh use shared API records. Not exercised across accounts. |
| Category/coupon/customer/order/return/review/report administration | Implemented but Unverified | Corresponding methods are wired; mutations were not run against production data. |
| Vendor A/B isolation; customer blocked from admin/vendor | Blocked | Requires server-side authenticated tests. Frontend route checks are not evidence of server enforcement. |
| Suspended vendor loses selling access | Blocked | No suspend/reactivate endpoint is documented; no server policy can be changed in this frontend repository. |
| Product approval visibility and inventory oversell prevention | Blocked | Requires live backend/catalog/order transactions. This frontend cannot prove transaction behavior. |
| Refund/payout correctness | Blocked | API says refund records are manual and do not move money; no payment/payout ledger endpoint is documented. |

No real production mutation was sent. No seeded/demo account data was introduced by these checks.

