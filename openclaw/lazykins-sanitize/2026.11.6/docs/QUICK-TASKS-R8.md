# Quick Tasks R8 — implementation and operator notes

Target: OpenClaw **2026.11.6**, source `06afb10d3272cc9deaf38ca6a3b7b839d5935638`. This feature branch adds source changes; the R7.3 release ZIP remains unchanged. No production Ubuntu or Telegram task was executed during development. Routines, batches and automatic cross-agent Telegram execution remain future work.

## Browser behavior

Command Deck's task panel now contains Quick Tasks: title/alias search, All/Favorites/Recent filters, Save as task, Edit defaults, Run again, per-run Options and history. Save opens an empty reviewed instruction form, avoiding any broad conversation-reading permission. A run can choose a verified canonical Helm/Jace/Cruz, add a This time instruction and choose brief/full output and Summary/Failures only/Off. Per-run changes do not edit saved defaults. Direct crew chat and mode switching are retained.

Notification modes in this build mean **in-app results while the task panel is open**. They do not send external Telegram, email or OS notifications. Off retains results in history but omits the automatic result area. Normal business actions explicitly requested in the task and ordinary approvals remain under native policy; this option is not a network egress ban. A full result depends on the native completion event's summary; missing final events remain blocked for review, not fabricated as success.

The backend requires a Gateway-authenticated administrator profile for saved tasks, in addition to the native RPC scope. Definitions and run records are private to that profile. The legacy admin queue API filters Quick Tasks from other owners and cannot retry them through the old Retry action. Quick Tasks Run again creates a new immutable run. No Main fallback, new agents, external bots, channel binding changes or Sanitize voice changes occur.

## Execution and storage

The same private SQLite worker and one-worker queue remain authoritative. DB `user_version=2` adds the library row and retains the original `queue-v1` row. A v1 database receives a SQLite-consistent private backup before migration. Old v1 code refuses schema v2; do not downgrade it over the live database. Use the compatible backend or disable it while retaining state. Do not restore a backup over new history without separate owner review.

Each run journals reviewed instructions, owner, exact definition revision, agent config/bootstrap proof, overrides and stable queue intent before native admission. The queue creates an isolated native `at` automation with explicit `agentId`, delivery `none` and `failureAlert:false`. It rechecks authored bootstrap/avatar and config proof immediately before dispatch. The native scheduler and ordinary agent/tool/model policy govern execution. Durable idempotency prevents replay of a retained request after a lost response; unknown native submission is never automatically repeated. Completed native events supply result text and actual session IDs.

Only canonical crew IDs are supported in Quick Tasks initially. A renamed crew agent can still use the existing Command Deck chat; Quick Tasks requires canonical registration until renamed identity support is independently verified. Configuration changes require fresh review, not an automatic fallback to another worker.

## Install and activation

A source checkout is not a ready UI ZIP. Build with the pinned production pipeline and inspect its generated artifact before deployment. A new release ZIP must include that payload and fresh checksum metadata. Do not reuse the R7.3 UI bytes for this feature or claim the old release contains Quick Tasks.

The source wizard adds the optional `--quick-tasks` flag. From a verified **new built bundle**:

```bash
bash install.sh --quick-tasks
```

This runs the existing core crew/UI setup, then offers separate native backend validation and typed `INSTALL QUICK TASKS BACKEND` approval. Review the displayed plugin capabilities before approving. The backend is installed with native local-source acknowledgment/capability consent; normal install policy still applies. Failure or uncertain acknowledgment prints a limit rather than undoing core setup or blindly retrying. Inspect `openclaw --profile default plugins inspect lazykins-command-desk --runtime --json` before retrying.

For an existing installed compatible UI, the same reviewed backend directory can be validated/installed through the native plugin lifecycle. Keep the original service user/profile/state/config. Installing this backend alone does not update the UI. Browser users without an authenticated admin profile see an unavailable action, not a shared global task library.

## Telegram

`/deck` is registered through the native authenticated command system. The default configuration exposes no person's tasks. The Gateway owner must explicitly map the exact Telegram sender/account to a browser profile ID in this plugin's configuration:

```json
{
  "telegramOwners": [
    {"senderId":"REPLACE_WITH_NUMERIC_SENDER_ID", "accountId":"default", "profileId":"REPLACE_WITH_ACTUAL_BROWSER_PROFILE_ID"}
  ],
  "dashboardUrl":"https://YOUR-SECURE-OPENCLAW-HOST/"
}
```

Use actual host values and native plugin settings; the example sender placeholder is not valid production config. Use only owner-approved private DMs. No automatic account linking or bot rebinding occurs. The HTTPS browser link is optional and accepts no credentials/query/fragment; without one, the menu still provides history rather than an unusable loopback link.

Menus list owned task titles, show current defaults and recent run states. Their callback tokens expire after 15 minutes and bind sender/account/conversation/definition revision; forwarded or expired cards reveal no other owner's tasks. `/deck stock` or `/deck again stock` opens a unique matching title/alias. Ambiguous input returns the list without executing work. Buttons use native Telegram command encoding; there is no extra bot poller or webhook.

**Telegram execution is explicitly unavailable in this build.** The inspected pinned native command child API accepts a plugin-owned execution profile, not an arbitrary registered crew agent ID; the interactive callback context does not confer administrator service authority. `/deck` therefore links to authorized browser review and does not dispatch through a stored owner token or the privileged service. This is an intentional capability boundary required by the specification, not full browser/Telegram execution parity. A later SDK adapter requires a verified requester-scoped target/notification contract and host tests.

## Verification and release status

Portable tests cover immutable per-run overrides, persistent deduplication, private history, unknown submissions, revoked worker proof, Telegram sender isolation and v1 backup/migration. Existing installer/preservation and backend tests remain. The new GitHub workflow `commanddeck-quick-tasks.yml` runs them plus the exact native plugin/scheduler proof and pinned production UI/browser/performance pipeline. The browser fixture exercises Jace/Off/This time options and checks one request for a double-click and no defaults mutation. All model runners remain synthetic.

Live Ubuntu browser submission, actual provider replies, Telegram rendering and capability review require a separately authorized host run before a production release ZIP. Routines and cross-agent Telegram execution must not be advertised as shipped. This branch can be reviewed/merged as source work without replacing the immutable R7.3 release.

Final source verification: [run 46725078538 passed](https://github.com/svetlyoh/web-wallet/actions/runs/46725078538), tested commit `e93aab252658a8dad236f6c5735ab0d82a5d8eed`. All 14 backend tests and 68 Linux installer/preservation checks passed, as did native plugin/scheduler integration and the production UI/browser/performance pipeline. [Full implementation report](QUICK-TASKS-R8-IMPLEMENTATION.md). This remains synthetic model/Gateway evidence, with no live provider or Telegram send.
