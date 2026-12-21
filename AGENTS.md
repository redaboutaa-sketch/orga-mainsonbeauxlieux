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

## Architecture

- **Les règles métier sont appliquées par la base** (déclencheurs et fonctions du schéma `public`) : validation des missions, droits, notifications, historique, stocks. Le code client (`src/lib/rules.ts`, `src/lib/actions.ts`) ne fait que les annoncer plus tôt à l'utilisateur. Pourquoi : les droits doivent tenir même si le navigateur est contourné.
- **Notifications et historique ne sont jamais écrits par le client** : seuls les déclencheurs de la base les créent. Pourquoi : traçabilité fiable.
- **Données** : `src/lib/store.tsx` charge les tables via le client navigateur (RLS) et expose `insert/update/remove/rpc` ; les pages lisent `useData()`. Les opérations privilégiées (invitations, rôles) passent par `src/lib/team.functions.ts`.
- **Pages protégées** sous `src/routes/_authenticated/` ; comptes créés uniquement sur invitation (inscription publique désactivée).
- **Fonctions pures et testées** dans `src/lib/rules.ts` (tests : `src/test/rules.test.ts`, jeu fictif `src/test/fixtures.ts`). Aucune donnée fictive dans l'application.
- **Pièces jointes** : fichiers dans un espace de stockage privé, rattachés par la table `attachments` et lus par liens signés temporaires (`upload`/`removeFile` du store). Pourquoi : jamais d'adresse publique pour un document interne.
- **Accès par activité** : `profiles.modules` + fonction `can_use()` dans des règles restrictives de la base ; le menu (`menuFor`) ne fait que refléter ces droits.
- **Confirmations** : passer le message à `insert/update/remove` du store, qui ne l'affiche qu'après succès de l'enregistrement.
- **Liens envoyés par e-mail** (invitation, mot de passe) : toujours construits avec `linkOrigin()` de `src/lib/app-url.ts`. Pourquoi : un lien vers un aperçu est refusé aux personnes extérieures au projet et consomme l'invitation.
