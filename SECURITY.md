# Smart Cheap Kart — Security baseline

## Important architecture note
This repository is a static GitHub Pages frontend. Browser code and the Supabase publishable key are public by design. Never put a Supabase service_role key, database password, payment secret, or private API key in this repository or browser JavaScript.

## Controls added
- Referrer policy: strict-origin-when-cross-origin.
- Browser content policy: scripts are limited to this site plus the pinned Supabase JS 2.121.0 package path on jsDelivr (inline scripts remain allowed for the current app), connections to the configured Supabase project, and blocks objects.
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

## Verified application architecture (2027-01-02)
- Storefront is hosted as a static GitHub Pages site; browser code and the Supabase publishable key are public by design.
- Customer email/password, Google OAuth and phone OTP use the Supabase Auth JavaScript SDK with PKCE and automatic token refresh. A signed-in customer can link Google and a verified phone identity to the same Supabase user ID. Google identity linking requires Supabase Auth Manual Linking to be enabled; phone linking requires Phone Auth, an SMS provider, and phone confirmations. Google and SMS providers still require configuration in the Supabase Auth dashboard; UI presence alone does not mean those providers are active. Customers should sign in to their existing account before linking another method so order history and admin role do not split across duplicate users.
- Product listing is public-read for active products. Product image uploads require an authenticated admin identity and update the product row only after Storage upload succeeds.
- Checkout collects delivery details in the browser but sends only product IDs and quantities to the `place_order_secure` database function. The function verifies the authenticated user, validates the cart and delivery fields, reads current prices, locks product rows, checks/decrements stock, and stores the resulting server-calculated order total.
- The current payment method is Cash on Delivery. There is no online payment gateway or payment webhook integration yet; WhatsApp is a separate order-confirmation handoff.
- GitHub Pages does not provide configurable HTTP response headers through this HTML file. The HTML meta CSP is defense-in-depth and cannot replace server-set headers such as HSTS, frame-ancestors, and X-Content-Type-Options.

## Remaining before production launch
1. Configure and test Google OAuth client credentials and the exact allowed Supabase redirect URL.
2. Configure an SMS provider, enable Phone Auth, check India's TRAI DLT requirements, and test OTP rate limits/CAPTCHA.
3. Enable leaked-password protection and consider MFA for administrator accounts.
4. Add an online payment provider only when its hosted checkout and server-verified webhook can be implemented. Never mark an order paid from a browser return URL.
5. Upload a verified product photo for every active product; the Premium Wireless Earbuds record currently has an empty `image_url`.
6. Add an external backup/restore runbook, monitoring and a hosting/CDN layer for response security headers and WAF/bot protections.
7. Perform authenticated end-to-end checks for email login, OAuth, SMS OTP, order creation, stock decrement, shipment transitions, refunds/returns, and admin/customer permission boundaries.

The Shopping Helper is a local catalogue helper, not an AI service.
