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

- The UI reaches the backend only through the `TunnelServiceAdapter` interface in `src/services/types.ts`; screens never import the mock directly. Why: the mock is to be swapped for a Windows named-pipe client without touching screens.
- The service implementation is selected only by `createTunnelServiceAdapter` in `src/services/index.ts`; `AppStoreProvider` holds shared state (connection, profiles, settings, logs, window). Why: a single swap point and one source of truth.
- UUIDs, REALITY keys and full vless:// links are never rendered or logged unmasked; use `maskSecret` / `redactSensitive` from `src/services/vless.ts`. Why: product requirement.
- No remote calls, accounts, cloud sync or analytics; state is in memory only. Why: prototype scope and privacy stance set by the owner.
- Theme is dark only, defined entirely by tokens in `src/styles.css` (`:root`); components use tokens, never literal colors. Why: the owner plans to replace the theme.
- Seed data uses the fixed `SEED_NOW` and UTC formatting; clock-relative text renders after mount. Why: avoids SSR hydration mismatches.
- The window backdrop (owner's video + poster, CDN assets in `src/assets`) is rendered only by `Backdrop` in `src/components/app/app-shell.tsx`, under a `bg-background` scrim; surfaces above it use the glass utilities. Why: one place to swap or remove the background, and text stays readable.
- Liquid glass is defined once in `src/styles.css`: `--glass-*` tokens plus the `glass` (panels), `glass-overlay` (menus, dialogs, tooltips), `glass-control` (buttons, fields) and `glass-shine` (coloured buttons) utilities; components apply those, never their own blur or highlight values. Why: the look can be retuned or removed from one file.
