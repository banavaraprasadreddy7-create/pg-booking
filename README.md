# StudentPG

StudentPG is a mobile-first paying guest accommodation marketplace for students and families in India. Browse by college or city, compare rent and other charges, and send visit or booking requests. The marketplace uses INR and supports all 28 states and 8 union territories in its location selector. Listing coverage depends on the data loaded into each instance.

## Run locally

Use Node.js 24 LTS and npm. The browser demo works without a database.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Demo listings are fictional and use illustrative rooms. Demo properties accept neither visit nor booking requests. Accounts and dashboards require PostgreSQL.

## Connect PostgreSQL

1. Create a PostgreSQL database with a dedicated application role. Copy `.env.example` to `.env` and set `DATABASE_URL`. Use a TLS connection for a remote provider.
2. Run `npm run db:migrate` to apply the versioned migrations. Keep the second migration's partial indexes when changing booking or visit models.
3. Run `npm run db:seed` to add states, initial cities, colleges and amenities. The seed is safe to rerun.
4. To provision the first administrator, set `STUDENTPG_ADMIN_EMAIL` and `STUDENTPG_ADMIN_PASSWORD` in the shell before running the seed. The password must have at least 16 characters. The seed creates the admin once and never promotes an existing customer or owner.
5. Run `npm run dev`, then register an owner and approve the owner application in the admin area. The owner can create a draft, add photos and pricing, and submit it for review. After approval the owner can publish it.

For an isolated demo database, use a local database named `studentpg_demo` or `studentpg_qa`. Set `STUDENTPG_SEED_DEMO=1` and a local `STUDENTPG_SEED_PASSWORD` of at least 12 characters for the seed. The seed uses `demo-student@studentpg.test` and `demo-owner@studentpg.test`; it never logs their password. In development, `STUDENTPG_ALLOW_DEMO=1` selects the demo catalogue when connected to a database. With no database configured, that setting can also enable the fictional catalogue in a locally built production preview.

## Using the dashboards

- Students can filter their visit and booking history by status. Each booking retains the price and house rules that were shown when the request was sent. Status notifications link to the relevant request.
- Owners can add photos, choose the gallery cover, remove photos, update the food menu and retire or restore room types. Photo uploads, removals and menu edits return the property to draft. A room with an active request must stay available in the dashboard until that request is finished or cancelled.
- Administrators can search and page through records, edit offers, rename locations, and moderate reviews and owner replies. Property verification requires a record of the facts independently checked. Keep personal documents and contact details out of verification notes.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright discovery suite starts the production build on loopback and tests five representative widths. To run the database browser scenario, set `STUDENTPG_TEST_WITH_DATABASE=1`, provide `DATABASE_URL` for a disposable, already migrated and seeded database, and provide the QA admin credentials in the two `STUDENTPG_ADMIN_*` variables. It creates fictional test accounts and records, so use a separate database. `STUDENTPG_TEST_CHROMIUM` can point to an existing Chromium executable.

## Deployment

Use a Next.js-compatible Node.js runtime that supports native Sharp binaries, PostgreSQL connections and server actions. Run `npm ci`, `npm run build` and `npm run start`. Run `npm run db:migrate` as a release step before serving traffic. Configure `DATABASE_URL` as a secret and serve over HTTPS for production cookies. Seed reference locations once and leave demo variables unset. Run `npm run db:prune` periodically to remove expired session and rate-limit rows in bounded batches.

When upgrading an existing instance with a customized PostgreSQL session time zone, apply the expiration-time migration using the same session time zone as the earlier app. That preserves the expiration times of existing rate-limit entries.

Configure the support address, any official social URLs, and the map tile provider in the environment. Leave social URLs unset until official accounts exist. Tiles load when someone opens a property's map. The built-in map credits OpenStreetMap and supports a configurable tile URL. Review the tile provider's terms for expected traffic. See the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/).

Before public launch, review the draft legal pages, set moderation and independent verification operating procedures, and confirm catalogue coverage and support contact details. Review the scope and verification results in [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Illustrative room assets

The three local WebP files were made with the built-in ImageGen tool and compressed for the site. They illustrate fictional listings and do not depict verified properties.

- `public/images/room-blue.webp` used the prompt “Photorealistic wide editorial interior photograph for the StudentPG student accommodation website homepage. An appealing but believable mid-budget Indian university paying guest shared bedroom, Andhra Pradesh, with two single beds made with navy and off-white linen, light wood study desk with tidy books, warm wood slat headboard, daylight through a window with white gauze on the left, small potted plant, leafy view. Crisp natural architectural photography, cream warm neutrals and quiet light-blue accents, realistic room proportions, wide horizontal composition filling the frame edge-to-edge, attractive arrangement focused towards the center, no people, no human figures, no writing, no text, no logos, no watermark. 3:2 landscape.”
- `public/images/room-clay.webp` used the prompt “A single photorealistic landscape room-listing photo for a fictional mid-budget student paying guest residence in South India. Warm terracotta textiles on two simple single beds, white walls, teak wardrobe, neat tiled floor, a small wood desk by a wide sunny window and olive plants outside, neutral golden daylight. Contemporary ordinary Indian student housing, uncluttered, broad 3:2 horizontal frame, no people, no lettering, no logos or watermarks.”
- `public/images/room-sage.webp` used the prompt “Photorealistic horizontal 3:2 listing photograph for a fictional mid-budget student PG accommodation in South India. An airy furnished modest single student room, crisp off-white bed cover with olive green pillow, framed window, pale grey-blue accent wall, ergonomic study chair beside desk, simple proportions, bright natural daylight, documentary architecture photography. No people, no text, no branding.”
