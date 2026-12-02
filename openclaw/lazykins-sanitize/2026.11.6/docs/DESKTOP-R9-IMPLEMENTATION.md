# Command Deck desktop improvements R9

December 1, 2026. Source extension of Quick Tasks R8 for OpenClaw 2026.11.6 only (upstream `06afb10d3272cc9deaf38ca6a3b7b839d5935638`).

## Delivered source

- Results & Attention inbox: owner-private All/Unread/Needs attention views, durable event-specific read status, 100-run pages, full retained result inspection, existing guarded result-conversation navigation, and Run again with options. Off retains manually accessible results without proactive result messages. Marking a result read suppresses its existing in-panel notice; a new status/result event makes it unread again. Filters apply to the displayed page.
- Stable header navigation: persistent Back to chat, existing mode exit controls, distinct existing mode icons, and a trailing dedicated menu slot. Compact headers reserve space for wrapped controls.
- Task launcher: Search tasks button and optional Ctrl/Cmd+K outside text fields, IME composition and native modal layers. It searches the existing authorized library and reviews run choices before submission. Native keyboard focus/return behavior remains with ModalDialog. The separate native command palette is still available through its own button.
- Resizable result/task inspector: existing chat stays mounted; desktop inspector can be resized with pointer or keyboard, reset, closed/reopened and remembers a ratio per browser profile/mode. Quiet Desk defaults closed; Command Deck defaults open on wide screens. Narrow screens use the existing modal drawer. It is a task/result inspector, not a second chat client.
- Routine editor preview: weekdays/daily local-time and IANA timezone selection, next three times including UTC instants, and an explicitly disabled Enable action. Preview skips nonexistent DST times, uses the first repeated local occurrence, and skips elapsed occurrences. No schedules are persisted or dispatched.

## Routine limitation and release gate

Recurring crew execution is unavailable. Inspection of pinned `types-native-subagent.ts` and `types-scheduled-turns.ts` does not establish a retained browser-owner authority that can dispatch arbitrary registered crew after restart/revocation. Scheduled command turns are invocation-bound, deadline/run bounded, and expose different authority semantics. The existing service-level Cron capability does not itself establish the requested owner authorization. No admin credential is retained or authority fabricated. The handoff also requires authorized real Ubuntu/provider acceptance of R8 run-once before enabling routines; that evidence is still absent.

Telegram remains the R8 private menu/history/browser-review implementation. No direct Telegram execution, external notifications, new bots, or routine execution is claimed.

## Source and storage

Publishing checkout: `Lazikins_Sanitize/github-publish-2026.11.6`, branch `feat/commanddeck-quick-tasks-r8`, draft PR https://github.com/svetlyoh/web-wallet/pull/18. Package prefix `openclaw/lazykins-sanitize/2026.11.6/`.

Backend package is now 1.3.0. Inbox read markers are additive fields in existing recipes-v1 run records, protected by the same CAS worker and owner authorization. No new database schema migration or extra database is required beyond R8 schema-v2. The existing R8 SQLite backup/rollback rules still apply; schema-v1 backends cannot open the schema-v2 database. Native execution records remain authoritative. New `commanddesk.runs.read` requires the authenticated operator-admin owner and the exact observed event revision.

The UI uses the existing Gateway client and invalidations. Browser preferences store layout/shortcut choices, not task contents. Lost/blocked presentation storage does not break chat. Native model/auth/channel configuration and authored crew bootstrap files are unchanged.

## Verification and packaging

Local portable backend checks and timezone previews pass (18 total tests). The existing Windows installer suite discovers 68 checks, with 67 passing and one POSIX-only skip. Final GitHub workflow [46787267897](https://github.com/svetlyoh/web-wallet/actions/runs/46787267897) passed against source commit `7657e3938189d02517c2af0910a7d15fc0a71e5d`: all 18 portable backend/timezone tests, all 68 Linux installer checks, native plugin/real scheduler integration and the production UI/browser/performance gates. Documentation-only updates follow this tested code commit.

The production fixture exercises inbox result inspection, disabled routine execution, launcher opening/closing via button and Ctrl+K, keyboard inspector resize and screenshots and header/crew non-overlap assertions at 360/768/1366/1920px alongside the prior R8 run overrides and Main draft preservation. These are synthetic Gateway/provider fixtures. Native provider results, Ubuntu installation and Telegram rendering still need authorized live acceptance.

Build receipt generation is `desktop-r9`; the patched shell output contract is refreshed from a clean exact-source application. Immutable R7.3 assets remain unchanged. There is no new production installation ZIP. A release must not be labeled fully functional routines, and must not reuse old ZIP commands while implying R9 is installed.
