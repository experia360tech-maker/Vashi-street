# vashistreet storefront

## Website

**[Open Vashistreet on GitHub Pages](https://prernaingale501-bit.github.io/Vashi-street/)**

To publish the site, enable GitHub Pages in the repository’s **Settings → Pages** and select **GitHub Actions** as the build and deployment source. After that one-time setup, pushes to `main` deploy through `.github/workflows/deploy-pages.yml`.

React, Vite, and Redux Toolkit marketplace frontend for Vashistreet. The storefront reads products and categories from the Vashistreet API, and sign-in uses its bearer-token authentication endpoints.

## Marketplace API

Set the API origin in the root `.env` file:

```sh
VITE_API_URL=https://vashi-street-api.onrender.com
```

The client appends `/api/v1`. A local `.env.local` value overrides `.env`, so keep both aligned if you use it. Restart the Vite server after changing either file. During local development, Vite proxies `/api` requests to this origin so the browser does not block them with CORS. Production builds call the API directly, so the API must allow the deployed site's origin through CORS. Login credentials and bearer tokens are not stored in the repository or bundled into the site.

## Supabase foundation

The initial marketplace schema and row-level security policies are in `supabase/migrations/202612020001_marketplace_core.sql`. It creates profiles, vendor applications and documents, stores, catalog, customer carts and addresses, parent orders and vendor suborders, payment records, commissions, payouts, reviews, returns, refunds, notifications, banners, support tickets, settings, and audit logs.

To apply it, install the Supabase CLI, create a Supabase project, then run:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The migration intentionally does not let browsers create orders or mark payments complete. Those operations need trusted Edge Functions that validate current prices, inventory, coupon rules, and Razorpay signatures. No project URL, anon key, Razorpay credentials, or Edge Functions are configured in this repository yet. Never put a Supabase service-role key or Razorpay secret in frontend environment variables.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build` and preview it with `npm run preview`.
