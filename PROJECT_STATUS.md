# Project status

Local verification finished on 4 December 2026. The refreshed production-build demo is available at `http://127.0.0.1:3000`. Public launch awaits production configuration and operator review.

| Phase | Implementation |
| --- | --- |
| 1. Foundation | Next.js App Router, strict TypeScript, Tailwind, ESLint, Git, project rules, and npm lockfile |
| 2. Core UI | Responsive home, PG search card, keyboard-accessible navigation drawer, state and city selector, mobile navigation, and original illustrative room photos |
| 3. Discovery | URL filters and sorting, paged results, property pages, total-cost breakdown, gallery, comparison, favourites, and fictional demo catalogue |
| 4. Database | PostgreSQL schema, eight migrations, idempotent seed, an explicitly labelled demo adapter, and bounded cleanup for expired records |
| 5. Authentication | Password hashing, server sessions, and separate student, owner and administrator authorization |
| 6. Requests and reviews | Filterable visit and booking history, saved quotes and house rules, guardian confirmation, a notification inbox, and moderated photographs |
| 7. Owner tools | Approval, photo cover and removal, room retirement and restoration, price and availability management, menu editing, requests, and replies |
| 8. Admin tools | Searchable queues, verification evidence and audit logs, location renames, offer editing, and review and reply moderation |
| 9. Verification | TypeScript, ESLint, 10 unit tests, the production build, nine discovery browser tests and the PostgreSQL browser workflow passed |
| 10. Deployment preparation | Local setup, environment variables and deployment steps are documented in README.md |

## Configuration and follow-up

- Configure a PostgreSQL database, an administrator account, a support address and any official social links before launch.
- Live PG inventory, offers, verification evidence, and public support operating procedures require an operator. Legal pages are drafts requiring review.
- PostgreSQL filters, sorts and paginates the catalogue. Review pages use aggregate ratings alongside a bounded page of approved reviews. Benchmark the expected release volume on the production infrastructure.
- Check speech recognition with a real microphone and the selected browser before relying on voice search at launch.

## Verification results

- All nine discovery tests passed in Chromium against the production build. They covered 360, 390, 768, 1024 and 1440 px widths, image loading, state and college navigation, search filters, comparison, favourites, empty results and microphone start and stop with a test double.
- All eight migrations applied to a fresh, isolated PostgreSQL database. The reference-data seed ran twice successfully, and pruning removed expired sessions and rate-limit records while preserving active records.
- The PostgreSQL browser workflow passed twice in the same isolated database, including with an existing offer. It covered owner approval, listing publication, student requests, guardian confirmation, bed reservation, booking completion, notifications, review and reply moderation, property verification, offer editing, report resolution and city renaming.
- Public offer cards now use level-two headings. The browser workflow verifies the updated offer heading and its link to the selected property.
- The refreshed demo homepage loaded at mobile and desktop widths in Chromium. Browser verification used the installed Chromium and directly started production servers because Playwright's server teardown stalled in the Windows sandbox.
