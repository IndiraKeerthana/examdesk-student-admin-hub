<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Screens call only `src/services/api.ts`; each function names the REST endpoint it stands for. Why: swapping sample data for the Express backend must not touch screens.
- Sample data lives in `src/mocks` (browser storage). Do not add Lovable Cloud tables unless the user asks. Why: the user's target backend is Node/Express/MongoDB.
- Access, scoring and proctoring rules are pure functions in `src/lib/assessment-rules.ts`, tested in `src/test`. Why: the backend must repeat the same rules.
- Signed-in areas are the pathless layouts `_student` and `_admin` with `ssr: false` and `requireRole`. Why: the session is in browser storage.
- Query keys come from `src/lib/queries.ts`; pages use `useSuspenseQuery` inside the shell's Suspense.
- Admin theme is the `theme-admin` class on `<html>`. Why: dialogs render outside the shell.
