# syntax=docker/dockerfile:1.7
# Image de l'hébergement autonome (VPS) — n'est pas utilisée par Lovable : le build Lovable (Cloudflare) est inchangé.
# NITRO_PRESET=node-server ne s'applique qu'ici. Contexte de build : racine du dépôt.
#   docker build -f deploy/vps/Dockerfile --build-arg VITE_SUPABASE_URL=… --build-arg VITE_SUPABASE_PUBLISHABLE_KEY=… .
# Utilisé par le workflow .github/workflows/vps.yml et par /opt/orga-maisonbeauxlieux/deploy/deploy.sh sur le VPS.

# ---------- dépendances (lockfile Bun figé) ----------
FROM oven/bun:1.3 AS deps
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile

# ---------- vérification bloquante, sous Node 22 (runtime de production) ----------
# ESLint : la règle prettier/prettier est exclue (≈1 600 écarts de formatage historiques dans le code
# Lovable, dont le fichier généré types.ts) ; toutes les autres règles restent bloquantes.
# vitest tourne sous Node : sous Bun, l'import de zod échoue dans app-routing.test.tsx.
FROM node:22-bookworm-slim AS verify
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN rm -f .env .env.* \
 && node node_modules/eslint/bin/eslint.js . --rule 'prettier/prettier: off' \
 && node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json \
 && node node_modules/vitest/vitest.mjs run \
 && touch /verified

# ---------- build ----------
FROM deps AS build
COPY --from=verify /verified /verified
COPY . .
# Valeurs PUBLIQUES uniquement (intégrées au bundle navigateur). Aucun secret ici.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_PROJECT_ID
ARG GIT_SHA=unknown
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_SUPABASE_PROJECT_ID=$VITE_SUPABASE_PROJECT_ID \
    NITRO_PRESET=node-server
RUN rm -f .env .env.* \
 && test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_PUBLISHABLE_KEY" \
 && bun run build \
 && test -f .output/server/index.mjs \
 && grep -q '"preset": "node-server"' .output/nitro.json \
 && echo "$GIT_SHA" > .output/REVISION

# ---------- exécution ----------
FROM node:22-bookworm-slim AS runtime
ARG GIT_SHA=unknown
LABEL org.opencontainers.image.title="orga-maisonbeauxlieux" \
      org.opencontainers.image.source="https://github.com/redaboutaa-sketch/orga-mainsonbeauxlieux" \
      org.opencontainers.image.revision="$GIT_SHA"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 NODE_OPTIONS=--max-old-space-size=256
# npm/npx/corepack inutiles à l'exécution : retirés (surface d'attaque, CVE de dépendances npm).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
WORKDIR /app
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/auth').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
