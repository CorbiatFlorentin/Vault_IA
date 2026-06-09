# ⬡ Vault IA

**Coffre-fort documentaire personnel avec assistant IA intégré.**  
Gérez vos notes et documents depuis une interface Obsidian-like, puis interrogez-les en langage naturel grâce à un RAG propulsé par Claude.

---

## Fonctionnalités

- **Vault organisé** — arborescence de dossiers, création/édition/suppression de notes Markdown, import de fichiers (PDF, texte, etc.)
- **Éditeur Markdown** — édition en direct avec rendu instantané
- **Visionneuse PDF** — lecture des PDFs stockés dans le vault
- **Recherche plein texte** (`Ctrl+K`) — recherche par mots-clés avec highlighting dans tous vos documents
- **Assistant IA RAG** — posez des questions en langage naturel ; l'IA récupère les passages pertinents de vos documents et répond en citant ses sources
- **Streaming** — les réponses de l'IA s'affichent en temps réel via Server-Sent Events
- **Paramètres** (`Ctrl+,`) — configuration de la clé API Anthropic et du chemin du vault

---

## Stack technique

| Couche | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, TailwindCSS, Zustand |
| **Backend** | Node.js, Express, TypeScript (tsx) |
| **Base de données** | sql.js (SQLite WASM) — indexation FTS |
| **IA** | Anthropic Claude (`claude-sonnet-4-6`) via `@anthropic-ai/sdk` |
| **Parsing** | gray-matter (Markdown frontmatter), pdf-parse (PDF) |

---

## Architecture

```
vault-ia/
├── server/                  # Backend Express (port 3001)
│   ├── index.ts             # Routes API REST + SSE
│   ├── db.ts                # Init SQLite & schéma FTS
│   ├── vault-service.ts     # CRUD fichiers / arborescence
│   ├── indexer-service.ts   # Extraction texte & indexation
│   ├── rag-service.ts       # Recherche + streaming Claude
│   └── settings-service.ts  # Clé API & config vault path
│
├── src/                     # Frontend React
│   ├── App.tsx              # Layout principal + raccourcis clavier
│   ├── store/vault-store.ts # État global Zustand
│   ├── api/index.ts         # Client HTTP vers le backend
│   └── components/
│       ├── sidebar/         # Arborescence des fichiers
│       ├── viewer/          # Éditeur / visionneuse documents
│       ├── ai-chat/         # Panneau assistant IA
│       ├── search/          # Overlay recherche plein texte
│       └── settings/        # Modal paramètres
│
└── index.html               # Entrypoint Vite
```

### Fonctionnement du RAG

```
Question utilisateur
       │
       ▼
Recherche full-text (sql.js)  ──►  Top 8 documents
       │
       ▼
Construction du contexte (5 extraits max, 1800 chars/doc)
       │
       ▼
Prompt système injecté dans Claude Sonnet
       │
       ▼
Réponse streamée (SSE) avec citation des sources
```

---

## Prérequis

- **Node.js** ≥ 18
- **Clé API Anthropic** — obtenir sur [console.anthropic.com](https://console.anthropic.com)

---

## Installation & démarrage

```bash
# Cloner le projet
git clone https://github.com/CorbiatFlorentin/Vault_IA.git
cd Vault_IA

# Installer les dépendances
npm install

# Lancer en mode développement
npm run dev
```

Ouvrez [http://localhost:5173](http://localhost:5173) dans votre navigateur.

> Au premier lancement, allez dans **Paramètres** (`Ctrl+,`) pour renseigner votre clé API Anthropic et choisir le dossier de votre vault.

---

## Scripts

| Commande | Description |
|---|---|
| `npm run dev` | Lance le serveur Express + Vite en parallèle (hot reload) |
| `npm run build` | Build de production du frontend |
| `npm run start` | Build + démarre le serveur en mode production |
| `npm run preview` | Prévisualise le build Vite |

---

## Raccourcis clavier

| Raccourci | Action |
|---|---|
| `Ctrl+K` | Ouvrir la recherche plein texte |
| `Ctrl+,` | Ouvrir les paramètres |

---

## Licence

Projet personnel — tous droits réservés.
