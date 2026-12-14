# Lingry: edit and deploy word creation

## Scope

Work in a current checkout of https://github.com/svetlyoh/web-wallet, branch `master`.
The Windows Lingry project normally lives at
`C:\Users\Svet\Documents\Sugarchain_Blackjack\Lingry`. Check the remote before pushing:
some older local copies use `svetlyoh` for this repository and `origin` for a different project.
Read AGENTS.md. Inspect local work first; do not overwrite a dirty or outdated checkout.
Fetch and fast-forward only when safe, or use a clean checkout.

The public site is https://lingry.net/#/. Use `public/index.html`, not the legacy root
`index.html`. Wrangler serves `public/` through `src/worker.mjs` with `wrangler.jsonc`.
The deployment target is the **web-wallet** Worker. Do not deploy the separate search config.

## Product goals

Let visitors get an editable word before asking them to create an account.
Keep the stream visible below the composer. Preserve the logo, green palette,
language picker, account recovery, and existing feed, sharing, and rankings.

1. In the stream's **What needs a word?** field, accept an original idea or let one of three examples fill it. Examples should be specific experiences, not categories. Never submit on selection.
2. **Create word** runs Prompt for New Word. Reject whitespace inline. **Surprise me** runs AI Generate without sending the typed idea as a prompt. Both should work from the stream with one action, in guest and signed-in states. Never generate on page load.
3. Show the request in progress and prevent double submission. Keep prior drafts accessible on failure. Offer retry, editable word and meaning, part of speech, origin, and an explicit decision to coin below the editor.
4. Show **My drafts** and its count when drafts exist. Selecting a draft must not call the model. Keep separate active selections for prompt and random during the current page session. Reload restores the saved list, not a guaranteed active selection. Drafts are browser-local, not synced to an account; do not promise cross-device recovery.
5. **Sign in to coin** opens the existing signup/recovery flow. Return to the same edited draft after success or cancellation. Never auto-coin on authentication. Only **Coin It** may initiate the existing transaction path.

## Edit map

- `public/index.html`: `word-studio-template` and `setupWordStudio` create both stream composers. Keep unique label targets. `enterWordStudio` selects the draft; `refreshWordStudio` controls busy, guest, and posted states. Check both `#sugarwords` and `#sugarwords-prompt`.
- Reuse `generateRandomSugarWord`, `generateSugarWordFromPrompt`, and `requestSugarWordGeneration`. Endpoints: `/api/generate-word` and `/api/invent-word-from-prompt`. MiniMax credentials stay in Worker secrets. Preserve the selected language at request time; never retag an old draft for a new generation.
- `public/word-studio.css` loads after the legacy styles. Scope changes to the composer or word creators. Increment the CSS query version after stylesheet changes. Test label wrapping and button focus, not just colors.
- Keep `public/lingry-auth.js`, the key vault, transaction construction, fees, grant logic, balance sources, D1, and Worker bindings unchanged for UI work. Never print or commit a private key, token, PIN, environment file, or Wrangler state.

## Validate

Use Node 24 and the locked Wrangler version from the checkout. In PowerShell:

```powershell
git status -sb
git remote -v
npm.cmd ci
node --test "test/*.test.mjs"
git diff --check
npx.cmd wrangler deploy --dry-run
```

The root `npm test` also discovers separate OpenClaw integration scripts with their own setup. Report their results separately. Do not mark them passed based on the focused suite.

For a local Worker with isolated D1, use a test-only session secret in ignored
`.dev.vars`. Never copy production funding credentials. Disable grants. Use a
stubbed AI provider for deterministic UI tests or a separately approved development API key.

```powershell
npx.cmd wrangler d1 migrations apply LINGRY_DB --local
npx.cmd wrangler dev --local --ip 127.0.0.1 --port 8787 --var LINGRY_SUGAR_GRANTS_ENABLED:false
```

In a second terminal, run `npm.cmd run smoke:auth` against that local Worker only.
Use an empty test browser profile, not the owner's vault. Test at 390 x 844, 320 px
wide, and desktop. Check both signed-in and guest menus, keyboard navigation,
focus, no horizontal overflow, flag, wrong/empty prompt, repeated taps, slow
response, failure then retry, and returning from an account flow. Confirm random
and prompt responses differ. Edit one meaning, switch tabs twice, and verify
the change survives. Reload and reopen My drafts. Change language, generate
again and verify the previous draft retains its language. Verify signup/recovery
with disposable credentials locally. Never publish a test word, send money,
or trigger a funded production signup as part of routine QA.

## Publish

1. Review `git diff` and new files. Stage only the intended files. Confirm the target remote and branch again, then commit and push to the authorized branch without force. For a clean checkout with the correct origin:

```powershell
git add -- public/index.html public/word-studio.css docs/CODEX_WORD_CREATION_AND_DEPLOY.md
git diff --cached --stat
git diff --cached --check
git commit -m "Create word drafts directly from the Lingry stream"
git push origin HEAD:master
git ls-remote origin refs/heads/master
```

2. If Cloudflare Workers Builds is connected, check the build for this exact commit and verify production before deploying again. A push or dry run is not proof of a release.
3. For an authorized manual release, run `npx.cmd wrangler whoami`. If expired, have the owner run `npx.cmd wrangler login` and approve the browser prompt. Never request credentials in chat. Confirm the account, existing secrets, Worker, custom domain, bindings, and previous healthy version. Stop on any unexpected config or secrets warning.

```powershell
npx.cmd wrangler deployments list
npx.cmd wrangler deploy --dry-run
npm.cmd run deploy:cloud
npx.cmd wrangler deployments list
```

4. Do not migrate remote D1 or change DNS for a frontend-only release. Verify a fresh uncached https://lingry.net/ response contains `word-studio-template` and that the linked CSS loads. Test both guest generators and the stream on the live page without coining. Report the commit, deployment ID if available, and verified results separately.
5. If production regresses, stop further releases. With authorization roll back to the previous known-good Worker version, verify the domain, and revert the corresponding Git commit with a new commit before the next automatic build. Never force-push.

## Measure adoption

Compare comparable weeks before and after release. The primary metric is first-time
visits with a successful draft divided by first-time visits. Also compare median
time to first draft, prompt vs. random completion, retries, signup completion
after a draft, and successful coins per draft session. Count successful responses,
not just clicks; exclude test traffic. These are proposed metrics, not a measured
multiplier. Use only authorized aggregate telemetry; do not log prompts, keys,
addresses, or draft text. No new tracking is required for this UI change.
