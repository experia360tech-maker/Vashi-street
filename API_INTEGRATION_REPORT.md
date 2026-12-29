# API integration report

## Client setup

`src/api.js` builds requests from `VITE_API_URL` plus `/api/v1`, sends bearer tokens, serializes JSON and multipart bodies, supports blob responses, and converts API errors into errors with status and validation fields. The token is tab-persistent in `sessionStorage`; `/auth/me` validates it after refresh. `.env.local` is ignored and contains the configured API origin locally.

The configured origin is `https://vashi-street-api.onrender.com`. A live health check could not be completed because DNS resolution failed in this environment (`curl` reported `Could not resolve host: vashi-street-api.onrender.com`). Browser CORS, credentials, response shapes and server authorization therefore remain unverified.

## Contract route coverage

`src/api.js` has callable helpers for the documented API route groups below. A helper being present means the frontend has a request path; it does not establish a successful live request. The main portal surfaces the marked operational subsets.

| API group | Methods and paths used | UI caller |
| --- | --- | --- |
| Health, auth and profile | `GET /health`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/register`, `POST /auth/vendor/register`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/email/resend`, `GET /auth/email/verify/{id}/{hash}`, `PUT /profile`, `PUT /profile/password` | `src/App.jsx`, `src/account.jsx` |
| Public catalog | `GET /products`, `GET /products/{slug}`, `GET /products/{slug}/reviews`, `GET /products/{slug}/recommendations`, `GET /categories`, `GET /categories/{slug}`, `GET /latest-arrivals`, `GET /images/{image}` | `src/App.jsx` |
| Customer cart and checkout | `GET/DELETE /cart`, `POST /cart/items`, `PUT/DELETE /cart/items/{item}`, `POST /cart/merge`, `GET/POST/PUT/PATCH/DELETE /addresses`, `PATCH /addresses/{address}/default`, `GET /checkout`, `GET/POST /orders`, `GET /orders/{order}`, `POST /orders/{order}/cancel`, `GET /orders/{order}/invoice` | `src/checkout.jsx`, `src/account.jsx` |
| Customer saved items and activity | `GET /wishlist`, `GET /wishlist/ids`, `POST /wishlist`, `DELETE /wishlist/{product}`, `POST /wishlist/{product}/move-to-cart`, `GET/POST/DELETE /recently-viewed`, `GET /recommendations` | `src/App.jsx`, `src/checkout.jsx`, `src/account.jsx` |
| Customer reviews and returns | `GET /reviews/eligible`, `GET /reviews/mine`, `POST /reviews`, `PUT/DELETE /reviews/{review}`, `GET/POST /returns` | `src/App.jsx`, `src/account.jsx` |
| Vendor | `GET /vendor/dashboard`, `GET /vendor/orders`, `GET /vendor/orders/counts`, `GET /vendor/orders/{order}`, `PATCH /vendor/orders/{order}/status`, `GET/POST/PUT/DELETE /vendor/products`, product image `POST/DELETE` and primary `PATCH`, `GET /vendor/reviews`, `PUT/DELETE /vendor/reviews/{review}/reply` | `src/portals.jsx`; session bootstrap in `src/App.jsx` |
| Admin | Dashboard; vendor, product, category, coupon, customer and order list/detail/write routes; return and review moderation; report routes; latest-arrivals setting | `src/portals.jsx`; session bootstrap in `src/App.jsx` |

## Known request/UX limits

- Admin dashboard and report payloads are shown as JSON until their live schemas can be confirmed. A chart/date filter must not be inferred from guessed response fields.
- Category and coupon forms expose only a subset of fields documented by the API. Vendor profile, payouts, private documents, suspension/reactivation, payment processing, and commission configuration have no documented routes.
- Invoice endpoints return authenticated HTML as a blob. Invoice windows are opened from user actions; browser print is used for PDF output.
- The API is authoritative for price, stock, eligibility and authorization. Client state is a view cache only.

## Live check

Not completed: network name resolution failed before an HTTP response. See `ROLE_WORKFLOW_TEST_REPORT.md` for exact evidence and scope.

