# DistriFlow — Distribution & Wholesale Management

A fully client-side React app for managing distribution and wholesale operations: suppliers, products, goods receipts, sales, stock transfers, returns, client payments, disputes, daily reports, and more.

The app is **self-contained — no backend or external service is required** to run it. All data lives in the browser's local storage via a mock API layer, and authentication is simulated with seeded demo users. Images are served from the original Base44 media CDN URLs.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- npm (bundled with Node)

## Getting Started

1. Clone the repository using the project's Git URL.
2. Navigate to the project directory.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the dev server:

   ```bash
   npm run dev
   ```

5. Open the URL Vite prints (typically `http://localhost:5173`).

No environment variables, backend, or login are required — the app works out of the box.

## Demo Login

Auth is simulated locally. Use one of the seeded demo accounts (password for all: `password123`):

| Email | Role |
| --- | --- |
| `admin@distributor.app` | Admin |
| `owner@distributor.app` | Owner |
| `manager@distributor.app` | Sales Manager |
| `agent1@distributor.app` | Sales Agent |
| `agent2@distributor.app` | Sales Agent |
| `agent3@distributor.app` | Sales Agent |

The Google/OTP registration and password-reset flows are mocks — any 6-digit code is accepted, and request/resend calls succeed without sending emails.

## Data & Storage

- Seed data (17 entities across all roles) is loaded automatically on first run.
- All create/update/delete operations persist to the browser's **localStorage** (`localStore` engine in `src/api/`).
- Clearing browser storage (or using a fresh/incognito profile) resets the app back to the seeded state.

## Available Scripts

From the project root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server (local, no backend needed) |
| `npm run build` | Build a production bundle to `dist/` |
| `npm run lint` | Lint the codebase with ESLint |
| `npm run typecheck` | Type-check with `tsc` against `jsconfig.json` |
| `npm run preview` | Preview the production build locally |

## Tech Stack

- **React** + **Vite** (`vite.config.js`)
- **React Router** for page navigation
- **Tailwind CSS** + **shadcn/ui** components (`src/components/ui/`, TypeScript + a couple of JSX helpers)
- **lucide-react** icons
- Local mock API (`src/api/base44Client.js`), localStorage data engine (`src/api/localStore.js`), and seed data (`src/api/seedData.js`)

## Project Structure

- `src/pages/` — route pages (24 pages)
- `src/components/` — shared components and `ui/` (shadcn)
- `src/lib/` — auth context, URL helpers
- `src/api/` — mock client, data store, and seed data
