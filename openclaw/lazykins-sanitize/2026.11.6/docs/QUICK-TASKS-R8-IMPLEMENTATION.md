# Command Deck Quick Tasks R8 implementation report

December 1, 2026. Source work against OpenClaw **2026.11.6**, exact upstream `06afb10d3272cc9deaf38ca6a3b7b839d5935638`.

## GitHub delivery

Implemented on branch [`feat/commanddeck-quick-tasks-r8`](https://github.com/svetlyoh/web-wallet/tree/feat/commanddeck-quick-tasks-r8), with [draft PR #18](https://github.com/svetlyoh/web-wallet/pull/18) based on the existing Command Deck feature branch. The local publishing checkout is `Lazikins_Sanitize/github-publish-2026.11.6`; source paths below that checkout begin `openclaw/lazykins-sanitize/2026.11.6/`.

The R7.3 release ZIP is unchanged. This is source delivery, not a new production installation ZIP. No live Ubuntu host, provider or Telegram bot was accessed. GitHub authentication worked without a new sign-in.

## Implemented behavior

- Quick Tasks within Command Deck's current task panel, using the existing mode and queue owners.
- Reviewed blank Save as task editor, title/alias search, favorites/recent filters, edit defaults and archive.
- Run again with immutable instruction/default snapshots, plus per-run canonical crew, This time input, brief/full output and Summary/Failures only/Off choices.
- Durable owner-private task/run records, persistent request deduplication, unknown-submission recovery and no Main fallback.
- Fresh native isolated jobs with explicit crew agent ID. Authored bootstrap/avatar and agent configuration proofs are checked at admission and before dispatch.
- Result/history projection from native completion events. Notification choices apply to the in-app result area; external notifications are unavailable in this build.
- Native `/deck` Telegram private-DM library and recent-history menus, explicit owner/account/profile links and expiring sender/conversation/revision-bound callback tokens. Optional HTTPS browser review link.
- Optional `--quick-tasks` installer path with native plugin validation and separate capability/installation review.
- Database schema v2 with a SQLite-consistent private v1 backup, existing queue row preservation and old-version refusal.
- A startup repair in the GitHub backend baseline: cold native scheduler reconciliation now starts through the service's native lifetime scheduler rather than blocking the startup deadline.

## Deliberately unavailable capabilities

Telegram cannot execute a selected arbitrary crew agent through this pinned native command contract. Inspected `src/plugins/runtime/types-native-subagent.ts` exposes a plugin-owned execution profile rather than registered `agentId`; `types-scheduled-turns.ts` schedules a command rather than granting arbitrary service-level agent authority. The implementation therefore provides browser review and history, with an explicit unavailable message for Telegram execution. It does not reuse an admin credential, rebind Main's bot or expand global policy. This follows the specification's required fallback for an unsupported authority path.

External completion notifications, routines, batches, renamed-crew execution and automatic transcript extraction are not shipped. The blank Save form avoids adding a broad conversation-reading capability. Existing renamed crew chat remains under the original navigation owner. Native provider/tool policy and approvals remain authoritative.

## Changed source owners

Backend: `recipes.js`, `crew-proof.js`, `telegram-menu.js`, bundled `crew-catalog.json`, and the existing `index.js`, `queue.js`, `store-worker.js`, plugin manifest/package metadata.

UI: `command-quick-tasks-owner.ts`, `command-quick-tasks.tsx`, existing queue panel and scoped task CSS. The chat request guard, crew personalities and native Main routing are not replaced.

Build/setup: optional installer flag; distinct `quick-tasks-r8` build receipt; source transfer validation; exact-source CI workflow with existing preservation checks and new Quick Tasks fixtures.

## Verification

Local portable backend suite: **14 passed**. Local existing installer/preservation suite: **68 discovered, 67 passed, one POSIX-specific skip on Windows**. These are controlled tests, not live provider proof.

GitHub workflow `Verify Command Deck Quick Tasks` additionally runs Linux portable/preservation tests, native plugin/real scheduler integration using synthetic agent runners, and pinned production UI/browser/performance checks. The extended browser fixture requests Jace + Off + This time from a saved task, checks one admission for a double-click, and verifies no defaults mutation. The final code run [46725078538](https://github.com/svetlyoh/web-wallet/actions/runs/46725078538) passed all Linux gates against commit `e93aab252658a8dad236f6c5735ab0d82a5d8eed`: 14 portable backend tests, all 68 installer/preservation checks, native plugin/real scheduler integration and the pinned production UI/browser/performance pipeline. The final UI evidence revision is `quick-tasks-r8`. This proves the synthetic/native boundaries exercised, not live provider or Telegram execution. Documentation-only updates follow the tested source commit.

## Installation and rollback limits

Use the source [operator notes](https://github.com/svetlyoh/web-wallet/blob/feat/commanddeck-quick-tasks-r8/openclaw/lazykins-sanitize/2026.11.6/docs/QUICK-TASKS-R8.md) for the reviewed backend option, Telegram identity configuration and schema rollback details. A built, verified new payload is required; installing the backend alone does not add the new browser UI. Do not use old R7.3 release download commands and expect Quick Tasks.

Before publishing a production ZIP, finish the specification's authorized real Ubuntu browser/provider and Telegram rendering checks. Preserve the new database and its backup. Disabling the UI/backend does not cancel native jobs already submitted, delete agents or undo external effects. Earlier schema-v1 backend code must not be pointed at the migrated schema-v2 database.
