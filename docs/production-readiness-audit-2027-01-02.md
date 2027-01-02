# Smart Cheap Kart — Production Readiness Audit

Audit date: 2027-01-02 (UTC)

This report records a read-only review of the GitHub Pages deployment, Supabase migration history, and the 11 unused-index advisor findings. It does not apply database changes.

## Canonical storefront URL and 404 finding

- GitHub repository: `divyanshutrivedi900-bot/smart-cheap-kart`
- Repository homepage metadata: `https://divyanshutrivedi900-bot.github.io/smart-cheap-kart/`
- The repository has GitHub Pages enabled.
- The last confirmed Pages deployment for the reviewed build completed successfully, and the corresponding Mobile/Desktop Chromium QA completed successfully.
- The GitHub Pages account hostname must include the `i` after `divyanshutrived`: `divyanshutrivedi900-bot.github.io`.
- An incorrectly typed hostname (for example, omitting that `i`) is a different domain and returns GitHub's generic Pages 404; repository code cannot repair a typo in the hostname.
- `index.html` canonical and Open Graph URLs both point to the canonical homepage above. The tracked `404.html` is branded and links back to `/smart-cheap-kart/`.

## Supabase project snapshot

- Project ref: `lxuvisuylgtxnhplwjgc`
- Region: `ap-south-1`
- Status at audit: `ACTIVE_HEALTHY`
- Public and Storage schemas had 30 and 4 policies respectively.
- The prior read-only security review found RLS enabled on all 10 public tables and no anonymous INSERT/UPDATE/DELETE policies.
- Supabase Advisor: one warning for disabled leaked-password protection; 11 unused-index informational findings.

## The 11 unused-index findings

Observed definitions and current scan counters:

| Index | Table | Scans | Review |
|---|---|---:|---|
| `campaigns_created_by_idx` | campaigns | 0 | Keep for creator ownership/FK lookups as campaigns are introduced. |
| `order_items_product_id_idx` | order_items | 0 | Keep; supports product joins and product-side FK maintenance. |
| `orders_user_id_idx` | orders | 0 | Keep; customer order history and user-side FK lookups are core flows. |
| `product_reviews_order_id_idx` | product_reviews | 0 | Keep; supports order eligibility/joins and FK maintenance. |
| `product_reviews_user_id_idx` | product_reviews | 0 | Keep; supports customer review lookups and FK maintenance. |
| `shipment_events_created_by_idx` | shipment_events | 0 | Keep for audit-actor lookups/FK maintenance. |
| `shipment_events_shipment_time_idx` | shipment_events | 0 | Keep; matches shipment timeline lookup/order pattern `(shipment_id, occurred_at DESC)`. |
| `shipments_assigned_staff_idx` | shipments | 0 | Keep for staff assignment/queue filtering. |
| `shipments_created_by_idx` | shipments | 0 | Keep for shipment creator/audit lookups and FK maintenance. |
| `shipments_order_id_idx` | shipments | 0 | **Strong duplicate candidate:** a separate unique index `shipments_one_per_order_uidx` already indexes only `order_id` and had 77 scans. The unique index can serve equality lookups on that column as well as enforcing one shipment per order. |
| `shipments_tracking_number_idx` | shipments | 0 | Keep for future tracking-number lookup; zero scans may reflect limited current use. |

### Index decision

Do not bulk-drop the 11 findings. The current tables are small (estimated rows: orders 4, products 5, shipments 1, several workflow tables 0). PostgreSQL may prefer sequential scans for small tables, so low scan counts alone are not proof that a future-facing index is unnecessary.

The only well-supported cleanup candidate from the current evidence is `public.shipments_order_id_idx`, because it duplicates the key column of the actively used unique index `public.shipments_one_per_order_uidx`. No index was dropped in this audit. A production drop still requires the owner's separate approval and should be executed with a reviewed migration and post-change verification.

## Migration-history reconciliation — do not run db push yet

Supabase production reports 14 applied migrations:

1. `20270101141345 ecommerce_security_hardening_20270101`
2. `20270101141453 index_order_relations_20270101`
3. `20270101142910 verified_product_reviews_20270101`
4. `20270101143029 index_product_reviews_relations_20270101`
5. `20270101143720 product_gallery_images_20270101`
6. `20270101145741 operations_rls_security_and_staff_workflows_20270101`
7. `20270101151416 shipment_dedup_legacy_orders_marketing_roles_20270101`
8. `20270101151936 create_public_product_image_bucket_admin_only_uploads_20270101`
9. `20270101152514 marketing_campaign_ownership_and_order_delivery_sync_20270101`
10. `20270101154509 shipment_detail_audit_and_hide_demo_catalogue_20270101`
11. `20270101154614 secure_shipment_details_rpc_invoker_fix_20270101`
12. `20270101154805 shipment_details_security_invoker_20270101`
13. `20270101170735 order_return_status_and_pre_shipment_admin_flow_20270101`
14. `20270101173607 split_public_and_authenticated_campaign_read_policies_20270101`

GitHub currently tracks only five SQL files in `supabase/migrations/`:

- `202701010001_shipment_audit_and_demo_catalogue.sql`
- `20270101193100_ecommerce_security_hardening.sql`
- `20270101194500_index_order_relations.sql`
- `20270101200000_verified_product_reviews.sql`
- `20270101201500_index_product_review_relations.sql`

There is no exact version-prefix match between these five files and the 14 production ledger entries. Several filenames appear conceptually related, but their version timestamps differ; nine production migration entries do not have a one-to-one file in the current tracked migration folder. Some tracked files may combine or rename already-applied changes.

**Safety decision:** do not run `supabase db push`, re-apply these tracked migrations, or fabricate nine migration files from names alone. Before future schema work, reconstruct a source-of-truth baseline from the live schema and deployed migration contents, map each production version to its actual DDL, and record any intentional squash/baseline strategy without re-executing production DDL.

## Remaining security item

Supabase Advisor reports `auth_leaked_password_protection` as a warning. Enabling it is an Auth configuration change and was not performed in this audit.

Reference: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
