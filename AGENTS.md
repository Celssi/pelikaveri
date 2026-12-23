<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Pelikaveri – agent rules

- Finnish UI copy; keep tone clear and practical.
- Do not use em dashes or en dashes in user-facing text.
- Stack: Next.js 16 (App Router), React 19, Chakra UI 3, Firebase Auth.
- Google sign-in is limited to `NEXT_PUBLIC_ALLOWED_EMAILS`.
- Auth uses the Kirjasto Firebase project. Games, chunks, and messages live in the named Firestore database `pelikaveri` in GCP project `celssi`, written only through the Admin SDK. Do not deploy rules onto the `(default)` database.
- PDFs live in `gs://celssi-pelikaveri`. Gemini (`gemini-4-argon`) answers rules questions on Vertex AI in project `celssi`, location `eu`. Search-term expansion uses `gemini-3.8-flash`.
- Cloud Run service `pelikaveri` in project `celssi`, region `europe-north1`. Push to `main` deploys via Cloud Build.
- Do not commit or push unless the user explicitly asks.
- Never commit secrets, `.env`, or credentials.
- After React/UI changes: run `npm run doctor`.
