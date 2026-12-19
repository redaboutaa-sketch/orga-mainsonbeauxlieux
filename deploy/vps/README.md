# Hébergement autonome (VPS)

En plus de l'hébergement Lovable, l'application est servie sur https://orga.maisonbeauxlieux.com par un VPS (Node 22, conteneur Docker derrière Traefik). Le backend reste Supabase Lovable Cloud. Rien ici ne change le build ni la publication Lovable.

| Fichier | Rôle |
|---|---|
| `deploy/vps/Dockerfile` | image de production : `bun install --frozen-lockfile` → vérifications sous Node 22 → build `NITRO_PRESET=node-server` → image `node:22-bookworm-slim`, utilisateur `node`, sans npm |
| `.github/workflows/vps.yml` | CI sur chaque PR et push ; déploiement après **approbation manuelle** (environnement `production`) |

## Pipeline
1. Installation figée depuis `bun.lock`.
2. TypeScript (`tsc --noEmit`).
3. ESLint, sans la règle `prettier/prettier` : environ 1 600 écarts de formatage historiques, dont le fichier généré `types.ts`.
4. Tests vitest sous Node 22 : sous Bun, l'import de zod échoue.
5. Build `NITRO_PRESET=node-server`.
6. Image `orga-maisonbeauxlieux:<sha12>`.
7. Analyse de sécurité :
   - recherche de secrets dans l'image ;
   - Trivy sur l'image, bloquant si une vulnérabilité CRITICAL a un correctif ;
   - Trivy sur le dépôt (dépendances et secrets), informatif.
8. Approbation dans GitHub (*Review deployments*), puis `ssh orga-deploy@VPS deploy <sha>` → `deploy.sh` sur le VPS.
9. Contrôles de santé locaux et HTTPS.
10. Rollback automatique, par `deploy.sh` ou par ce workflow si le contrôle HTTPS externe échoue.

## Accès au VPS
- **Utilisateur `orga-deploy`** : dédié au pipeline, hors du groupe docker, sans mot de passe.
- **Clé SSH** : propre au pipeline, avec les options `restrict` et `command=` dans `authorized_keys`.
- **Commandes possibles** : uniquement `sudo` sur `ci-gate.sh`, qui n'accepte que `deploy <sha40 de main>`, `rollback`, `status` et `health`.
- **Secrets de l'environnement `production`** :
  - `VPS_SSH_KEY` : clé privée du pipeline ;
  - `VPS_KNOWN_HOSTS` : empreinte du serveur, épinglée.

Aucun secret applicatif dans GitHub : les valeurs serveur restent sur le VPS (`/opt/orga-maisonbeauxlieux/env/`, droits 600).
