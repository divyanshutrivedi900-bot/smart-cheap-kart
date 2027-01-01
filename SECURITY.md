# Smart Cheap Kart — Security baseline

## Important architecture note
This repository is a static GitHub Pages frontend. Browser code and the Supabase publishable key are public by design. Never put a Supabase service_role key, database password, payment secret, or private API key in this repository or browser JavaScript.

## Controls added
- Referrer policy: strict-origin-when-cross-origin.
- Browser content policy: restricts scripts to this site (inline scripts remain allowed for the current app), connections to the configured Supabase project, and blocks objects.
- Permissions policy disables camera, microphone, and geolocation for this storefront.

These are defense-in-depth browser controls, not a guarantee against compromise. GitHub Pages does not provide configurable response headers through this HTML file; important headers such as HSTS, frame-ancestors, and X-Content-Type-Options should be configured at a reverse proxy/CDN/custom hosting layer if used.

## Required before accepting real customer orders
1. In Supabase, enable and verify Row Level Security on every exposed table (products, orders, admin_users, profiles, and any related tables).
2. Make products publicly readable only when active. Only authenticated, authorized admins may insert/update/delete products.
3. Make orders insertable only by the signed-in customer for their own user_id. Customers may read only their own orders. Only admins may read all orders or update status.
4. Do not rely on a frontend check of admin_users. Enforce admin authorization in database policies or trusted server-side code for every operation.
5. Validate order items, product IDs, quantities, prices, stock, totals, customer ownership, and status transitions on a trusted server/database function. Never trust prices or totals sent by the browser.
6. Add rate limits / abuse protection to sign-in, sign-up, password recovery, checkout, and any server endpoints.
7. Enable email verification, strong password rules, MFA for admins, and short/revocable sessions where supported.
8. Keep service-role and payment secrets only in server-side environment variables. Use a payment provider's hosted checkout and verify signed webhooks server-side before marking an order paid.
9. Configure database backups and test restoration. Review Supabase Auth, database, and hosting logs.
10. Use a custom domain/CDN or server-side host when ready to configure response security headers, WAF/bot protection, and monitoring.

## Current limitations
The current checkout is browser-driven and submits item prices and totals from the client. It is not production-safe for paid orders until server-side/database-side price calculation and the policies above are implemented and tested. The Shopping Helper is a local catalogue helper, not an AI service.
