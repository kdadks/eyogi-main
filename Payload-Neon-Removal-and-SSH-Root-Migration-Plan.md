# Payload, Neon, UploadThing Removal & SSH Root Migration Plan

## Status and scope

- **Status:** Planning only; no implementation has started.
- **This task:** Update this plan only. Do not move or edit application code, dependencies, lockfiles, data, generated assets, or deployment configuration; do not delete anything.
- **Confirmed target:** The SSH University application becomes the sole root-level application. Its code is relocated from `src/SSH/` into the repository's root application structure; the final project must not contain a `src/SSH/` application folder.
- **Framework target:** Transform the SSH application from Vite/React Router into the existing root Next.js application. The framework and interface may change, but no SSH feature, workflow, permission, or functionality may be removed or behaviorally regressed.
- **Content target:** All public eYogi website pages are recreated/migrated into the SSH app's admin-managed CMS, persisted in Supabase, and rendered by the root-level application.
- **Storage target:** All media currently stored in or referenced through UploadThing—including media associated with Payload content—is migrated to Supabase Storage and remains accessible through the SSH app.
- **Retirement target:** Remove PayloadCMS and the Neon database architecture completely after data/content cutover and validation. This includes runtime integrations and package/configuration dependencies, not merely hiding the admin route.
- **Preservation target:** Preserve SSH University functionality, records, auth, RLS, and admin/LMS behavior during relocation. Reorganizing its files and adapting its root mount/integrations are in scope for a later implementation, but no such changes happen in this planning task.

## Important decisions required before implementation

1. **Define the Next.js route/component mapping and compatibility baseline.** The existing root is Next.js/React 19 while SSH is Vite/React 18 with React Router. Choose the supported versions and compatible UI/PDF/editor dependencies, then map every SSH route and stateful workflow into Next.js App Router without changing behavior. Do not blindly merge dependency trees or expose service-role keys in browser code.
2. **Define the Supabase public-page CMS schema and rendering contract.** Confirm the page model, editable sections/blocks, navigation, media references, publishing workflow, slugs, metadata/SEO, and route fallback behavior before migrating content. Existing Phase 2 documents are starting references, not proof that the schema or current CMS editor already supports every Payload feature.
3. **Define media migration and URL compatibility.** Confirm the UploadThing account/export method, Supabase Storage bucket(s), size/type limits, public/private access rules, stable URL strategy, and how existing page content and database rows will be updated. Do not remove source files or old objects until parity and rollback criteria pass.
4. **Define the final root Next.js deployment layout.** The app source must no longer live under `src/SSH/`; map SSH pages/components/APIs into root Next.js conventions, remove the nested Vite build-and-copy pipeline after parity, and define treatment of generated `public/ssh-app/` assets and old `/ssh-app/*` URLs.

## Current architecture found

- The repository root is currently a Next.js 15/React 19 site integrated with PayloadCMS and a PostgreSQL adapter. The SSH University LMS/CMS is a separate Vite/React 18 application under `src/SSH/`, backed by Supabase. The target is to bring SSH into the root Next.js application, not to retain Vite as the production framework.
- Root `yarn build` currently builds Next.js, builds SSH, then copies the SSH output from `src/SSH/dist/` into `public/ssh-app/`. `next.config.js` provides Payload integration, `/ssh-app` rewrites, and UploadThing image host allowlists.
- SSH Vite assets and React Router currently use the `/ssh-app/` base. Converting to Next.js App Router and serving from `/` requires an intentional route/component migration; preserve deep links, auth state, and legacy URLs as part of that cutover.
- The existing SSH custom CMS already manages some public content through Supabase. The migration must extend/verify it so every retained public website page is admin-authored, persisted in Supabase, and rendered by the root-level app.
- Root Next.js API routes already support SSH workflows (including `/api/ssh/*`), while root email/reset-password code contains SSH URLs. Preserve/reorganize these routes as part of the unified Next.js app; do not drop essential APIs while removing Payload routes.
- Existing Phase 2 documents describe Payload/Neon retirement and Supabase CMS work but retain Next.js public pages at `/` and SSH under `/ssh-app`. Reconcile them with the confirmed single-root SSH app target.

## Dependency and integration inventory

### Payload and Neon/Postgres coupling

- **Root manifests/build tooling:** `package.json`, `yarn.lock`, and `package-lock.json` include Payload packages and Payload CLI scripts. The root build and `next.config.js` are coupled to the current integration; the app-root consolidation must also resolve the current separate root/SSH package-manager and React-version setup.
- **Payload runtime/config/schema:** `src/payload.config.ts`, `src/payload-types.ts`, `src/utilities/ensureSchema.ts`, `src/app/(payload)/`, and `src/app/api/migrate-schema/`.
- **CMS models and hooks:** `src/collections/`, `src/globals/`, `src/plugins/`, `src/access/`, `src/fields/`, `src/Header/`, `src/Footer/`, `src/heros/`, `src/search/`, and the CMS-specific hooks/utilities under `src/hooks/` and `src/utilities/`.
- **CMS-dependent public rendering:** Pages under `src/app/(frontend)/` for dynamic slugs, About, Author, Donation, FAQ, Forms, Hinduism/posts, Membership, Privacy Policy, Search, sitemaps, and preview; plus blocks, rich text, media, author/card, redirect, and admin-bar components that import Payload types or query Payload.
- **Other coupled routes/features:** `src/app/api/cleanup/broken-references/`, `src/app/api/uploadthing/`, Payload GraphQL/REST routes, preview/exit-preview behavior, and Payload-specific generated import maps.
- **Database configuration:** `@payloadcms/db-postgres`, Payload's `DATABASE_URI` connection, Neon-specific configuration/docs, and schema self-healing for the Payload media table. The repository also has a Supabase RLS migration utility (`scripts/migrate-supabase-rls.mjs`) using `DATABASE_URL`/`pg`; retain generic PostgreSQL tooling only where still required for Supabase operations.
- **Existing migration target:** Phase 2 references Supabase tables such as `page_settings`, `dynamic_menus`, `blog_posts`, `faqs`, and `media_library`, alongside SSH admin content tooling. Verify the deployed schema and complete collection/feature coverage before relying on these docs.

### UploadThing coupling and media migration

- Root dependencies include `uploadthing` and `@payloadcms/storage-uploadthing`; Payload media config enables the storage adapter. Root code includes `src/lib/uploadthing.ts` and `src/app/api/uploadthing/` handlers.
- SSH also has UploadThing dependencies, routes/server middleware, media UI/API callers, and environment declarations. Some SSH helpers already upload to Supabase Storage but retain UploadThing-compatible names. The global removal must replace remaining UploadThing request paths and remove all runtime/dependency references after caller and stored-URL audits.
- Media scope includes UploadThing objects, Payload Media documents and rich-text/block references, SSH media records and references, and any embedded URLs in page content, email templates, and configuration. Migrate bytes and metadata to Supabase Storage, update references, and verify public/private access and rendering before service shutdown.
- `next.config.js` permits UploadThing/UTFS image hosts; root and SSH configuration/docs refer to UploadThing credentials. Root and SSH manifests/lockfiles are separate today; consolidate and regenerate the final root lockfile(s) with the selected package manager rather than editing entries by hand.
- Preserve the Supabase LMS database and existing SSH Storage assets; this migration is about moving UploadThing-backed media and replacing Payload/Neon, not removing Supabase.

### SSH integration to relocate and preserve

- Relocate the SSH app source, configuration, migration tooling, scripts, assets, and tests from `src/SSH/` into a root-level structure. Update imports, scripts, build output, CI/deployment paths, and developer instructions so no runtime/build workflow depends on `src/SSH/`.
- Preserve SSH's Supabase client, LMS migrations/RLS, auth, roles, routes, admin modules, and data. Consolidate dependencies only after resolving React 18/19 compatibility; do not blindly merge manifests or run root npm installs.
- Replace UploadThing storage operations with the existing or improved Supabase Storage implementation, including upload, delete, watermarked media, and administrative media management. Migrate legacy objects and references before removing old UploadThing code.
- `public/ssh-app/` is generated output today. The new build should emit/serve the root app using the agreed deployment layout; never hand-edit generated output.

### Documentation and repository metadata to reconcile during implementation

Audit and update stale Payload/Neon/UploadThing architecture or setup references in `README.md`, `Architecture.md`, `memory.md`, `Test.md`, `Agents.Md`, `Phase 2 Design.md`, `Phase 2 Implementation Plan.md`, `Phase 2 PRD.md`, and the public agent guidance files. Clearly distinguish root CMS storage from SSH LMS/Supabase storage. Update environment-variable/setup guidance and test checklists only after the actual target behavior is agreed and implemented.

## Recommended implementation sequence

### Phase 0 — Agree the consolidated runtime and route contract

1. Use the existing root Next.js application as the unified framework and serve the SSH University experience at `/`; do not keep the old `/ssh-app/` mount as the primary route.
2. Preserve every SSH LMS, authentication, admin, and public feature and its behavior while converting routing/components to Next.js. Recreate/migrate all public eYogi website routes as CMS-managed pages in the SSH app rather than simply dropping those pages.
3. Keep existing secure Next.js API routes that support SSH, and port any SSH-only server behavior into appropriate Next.js route handlers or server actions. Keep privileged Supabase keys server-side.
4. Define the final root directory layout, package manager, supported React/dependency versions, Next.js build/deploy pipeline, route map, and compatibility redirects before moving code. Do not blindly merge the current React 19 and React 18 dependency trees.

### Phase 1 — Inventory and protect the existing data and behavior

1. Enumerate all Payload collections/globals and records, including relationships, rich text, page blocks, authors, menus, forms, FAQs, memberships, privacy content, donations, redirects, and media metadata.
2. Inspect live Neon and Supabase schemas and RLS policies read-only. Map every retained Payload feature to a Supabase model and an SSH CMS/admin workflow; identify missing schema, editor, permission, and renderer capabilities.
3. Inventory every UploadThing object and reference across Payload media documents, public content, SSH media records, storage helper callers, email templates, and configuration. Record file keys, MIME types, sizes, metadata, URL use, and access expectations.
4. Inventory all routes and APIs currently owned by Next.js. Separate Payload routes from SSH-required auth, permissions, stats, email, password-reset, and other server operations; assign each surviving endpoint to the chosen server runtime.
5. Capture backups, counts, baseline builds/tests, route behavior, deployed environment requirements, and a rollback plan. Do not expose secrets in reports or logs.

### Phase 2 — Build the Supabase CMS, page renderer, and storage destination

1. Review and apply versioned Supabase migrations for a complete public-content CMS schema, with RLS and admin permissions. Keep website content logically organized alongside (not mixed into) LMS records.
2. Implement/verify admin authoring for every retained public page and reusable content type. Define page slugs, navigation, editable blocks/components, draft/published state, metadata/SEO, redirects, and validation.
3. Implement/verify the public renderer in the root SSH app so it loads published page definitions/content from Supabase, handles static SSH routes and CMS page routes without collisions, returns suitable not-found behavior, and generates SEO metadata/sitemaps.
4. Provision the Supabase Storage bucket(s), policies, file limits, and stable URL strategy for all migrated UploadThing media. Preserve private access for non-public files; never make sensitive LMS files public merely to simplify migration.
5. Build an idempotent dry-run migration for Payload data and media. Include per-table/file counts, relationship and URL checks, failed-record reports, retry behavior, and backup/restore instructions.
6. Validate CMS authoring, publishing, page rendering, storage upload/read/delete, and RLS using test content before production cutover. Keep Neon and UploadThing sources intact during validation.

### Phase 3 — Transform SSH from Vite to root Next.js

1. Move SSH application source, tests, assets, Supabase migrations, scripts, and maintenance tooling out of `src/SSH/` into the root Next.js structure (for example, route segments, components, libraries, and root migrations/scripts). Preserve history where possible.
2. Translate React Router routes into Next.js App Router routes and layouts. Preserve route names where practical and migrate guards, nested dashboards, query parameters, modals/deep links, browser history expectations, and not-found behavior.
3. Convert client-only SSH contexts and interactive workflows into suitable Next.js client components/providers while keeping Supabase auth/session behavior, role permissions, and state transitions unchanged. Keep server secrets and privileged operations out of client bundles.
4. Validate every existing SSH feature against a route-by-route and workflow-by-workflow parity matrix. The interface may be redesigned, but student, parent, teacher, admin, CMS, media, finance, schedule, quiz, and compliance functionality must remain available and behave equivalently.
5. Resolve package-manager and React-version conflicts deliberately. Check compatibility of rich text editors, PDF generation, UI libraries, tests, and build tools; replace an incompatible dependency only with a behaviorally equivalent solution and regression coverage.
6. Preserve/reorganize existing root Next.js APIs for SSH auth, permissions, public stats, email, password reset, and other required flows. Port any SSH Express-only behavior into Next.js route handlers or another explicitly approved server-side integration.
7. Replace the nested Vite build-and-copy workflow with the root Next.js build/deploy pipeline. Update routing and deployment for `/`, CMS-managed public slugs, SSH routes/admin routes, APIs, and legacy `/ssh-app/*` redirects. Verify direct navigation, refresh, assets, auth callbacks, and browser history.
8. Confirm no application/build/test/deployment reference to `src/SSH/` remains. Retire the obsolete directory and generated `public/ssh-app/` output only after feature parity and production checks pass.

### Phase 4 — Migrate public content and UploadThing media

1. Migrate Payload documents and relationships into the approved Supabase CMS schema. Convert rich text and block structures into the supported page schema; preserve slugs, published status, SEO data, and redirects.
2. Transfer every UploadThing media object into the appropriate Supabase Storage bucket. Verify bytes/checksums where available, object paths, MIME type, metadata, public/private policy, and successful retrieval.
3. Rewrite media references in migrated page content, media records, menus, and other retained data to Supabase Storage URLs/paths. Keep a mapping from old URLs/file keys to new objects and retain a compatibility strategy during rollout.
4. Compare source and destination counts, relationships, page render output, and media availability. Fix mismatches and rerun the idempotent migration until the acceptance thresholds are met.
5. Cut the public website pages over so `/` and public routes are rendered by the root SSH app from published Supabase CMS content. Verify admin edits appear on the public site through the agreed cache/revalidation behavior.

### Phase 5 — Remove Payload, Neon, and UploadThing completely

1. After successful cutover and rollback-window approval, remove Payload admin/API routes, config, schema helpers, collections/plugins/types, dependent components/utilities, aliases, CLI scripts, and imports.
2. Remove Payload packages and transitive lockfile entries; remove Payload/Neon setup and secrets such as `PAYLOAD_SECRET` and `DATABASE_URI` from application configuration and deployment environments.
3. Remove Neon adapter/database configuration and retire the Neon instance only after verified backups, content parity, and explicit production sign-off. Retain `pg`/`DATABASE_URL` only if still needed for Supabase administration or migration tooling.
4. Remove all UploadThing routes, server middleware, client integrations, configuration, credentials, image host allowlists, and dependencies from the consolidated app. Confirm no UploadThing request is still in use.
5. Keep old Neon records and UploadThing objects recoverable until sign-off and retention requirements are met. Deleting legacy data or files is a later, separately approved retirement action.

### Phase 6 — Documentation, verification, and retirement

1. Update `README.md`, `Architecture.md`, `memory.md`, `Test.md`, `Agents.Md`, Phase 2 documents, public agent guidance, environment setup, and deployment documentation to describe one root-level SSH app, its Supabase CMS/storage, and the final server/API runtime.
2. Run the consolidated root type-check, lint, unit/integration tests, build, and deployment smoke tests. Cover SSH student/parent/teacher/admin workflows, CMS create/edit/publish, public rendering, auth, RLS, APIs, emails/password reset, and media upload/read/delete.
3. Verify all public routes, sitemap/SEO metadata, redirects from old URLs, browser deep links, CMS cache invalidation, and rollback behavior in a production-like environment.
4. Search tracked source/config/manifests for active Payload, Neon/`DATABASE_URI`, UploadThing, and `src/SSH/` references. Resolve active references; historical migration notes may document the retirement but must not imply the old architecture is still operational.
5. Retire Neon and remove legacy records/objects only after explicit approval, tested backups, production parity, and completion of the agreed rollback/retention window.

## Acceptance criteria

- The root-level Next.js application includes the SSH University; no `src/SSH/` folder or Vite build/deployment dependency on that path remains.
- Every existing SSH University feature and workflow is preserved through the Vite-to-Next.js conversion, verified by targeted parity tests; interface redesign does not remove functionality.
- All retained public eYogi pages can be authored in the SSH admin CMS, stored in Supabase, and served from the root Next.js application.
- Supabase is the active CMS/LMS database and media store; all required UploadThing media and references are verified in Supabase Storage before UploadThing is removed.
- No active application, build, dependency, environment, database, or deployment integration depends on PayloadCMS, Neon, or UploadThing.
- Required server APIs, auth, RLS, email/password-reset flows, routes, redirects, SEO, and CMS publishing work in the consolidated architecture.
- Migration counts, relationships, content rendering, media references, route behavior, and rollback procedures are verified before legacy data or services are retired.
- The current planning task changes this plan document only; implementation moves, edits, and deletions remain future work.

## Planning-task result

This plan reflects the clarified target. No source code, SSH files, generated assets, package manifests, lockfiles, databases, or deployment settings are to be moved, changed, or deleted at this stage.
