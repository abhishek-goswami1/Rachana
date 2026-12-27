# Rachana

Rachana is a drag-and-drop UI prototyping platform.

## Project Structure

```text
Rachana/
├── Frontend/   # Vite + React + TypeScript + Konva + Tailwind CSS
└── Backend/    # Node.js + Express + TypeScript
```

## Prerequisites

- Node.js (v20+ recommended; current setup tested on v26.13.1)
- npm (v10+ recommended)

## Setup

### 1. Backend

```bash
cd Backend
npm install
cp .env.example .env
```

Default `Backend/.env` values:

```env
PORT=5001
CLIENT_URL=http://localhost:5173
```

### 2. Frontend

```bash
cd Frontend
npm install
cp .env.example .env
```

Default `Frontend/.env` values:

```env
VITE_API_URL=http://localhost:5001
```

## Running in Development

Run the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend (http://localhost:5001)
cd Backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd Frontend
npm run dev
```

Verify the backend health endpoint:

```bash
curl http://localhost:5001/health
# {"status":"ok"}
```

## Scripts

Both `Frontend/` and `Backend/` support:

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server with reload |
| `npm run build` | Build for production |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |
| `npm run format` | Format files with Prettier |
| `npm run format:check` | Check formatting with Prettier |

In addition:
- `Frontend/`: `npm run preview` previews the production Vite build.
- `Backend/`: `npm start` runs the compiled server from `dist/index.js`.
