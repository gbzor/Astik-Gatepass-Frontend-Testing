# Astik GatePass Frontend

React frontend for Astik GatePass, the campus vehicle sticker and parking system for Ateneo de Naga
University. Built with Vite and React Router. It talks to the
Astik Gate Pass API (the backend repository) (Express + Postgres); the API contract is the
backend's `docs/API.md`.

## Getting started

Requires Node.js 20.19 or newer, and the backend running on port 3000.

```
npm install
npm run dev
```

Open http://localhost:5173. The app opens on the login page.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the production build on your PC (http://localhost:4173) |
| `npm run lint` | Checks the code with oxlint |

## Project structure

```
src/
  main.jsx      Starts React
  App.jsx       The routes, and which roles may open each page
  api.js        Every request to the backend (one function per endpoint)
  utils.js      Date, label and document helpers shared by pages
  index.css     Global styles and design colours
  context/      Who is signed in (AuthContext)
  hooks/        useParkingMap: the live campus map (GET /parking/map + /parking/live stream)
  data/         Fixed campus map outline and landmarks
  components/   Shared pieces: admin/, auth/, map/, student/
  pages/        One folder per page: admin/, auth/, gate/, student/
```

## How it connects to the backend

The frontend never calls the backend's address directly. It always calls `/api/...` on its **own**
address, and that request is forwarded to the backend:

- **On your PC:** Vite forwards `/api` to `http://localhost:3000` (`vite.config.js`).
- **On Vercel:** `vercel.json` forwards `/api` to the deployed backend.

Why: the login cookie is `HttpOnly` and `SameSite=strict`. The browser only sends it to the same
site, so the API must look like part of this site. This also means **no CORS setup** and **no
secrets** in the frontend. The code never sees the login token.

## Deploying to Vercel (free Hobby plan)

Deploy the backend first (see the backend README), then:

1. Open `vercel.json` and check the backend address in the first rewrite:
   `https://astik-gatepass-api.vercel.app/api/:path*`. If Vercel gave the backend a different
   address, put that one there, then commit and push.
2. vercel.com → **Add New → Project** → pick this repository. Framework preset: **Vite**
   (already set in `vercel.json`). No environment variables are needed. Click **Deploy**.
3. Put the frontend's address (e.g. `https://astik-gatepass.vercel.app`) in the backend's
   `CORS_ORIGINS` setting on Vercel, then redeploy the backend.
4. Open `https://<frontend>/status`. You should see "Connected to the server (database: ok)."
5. Try the whole flow: sign up, sign in, register a vehicle with the 4 documents, approve it as
   admin, scan it at the gate as a guard, and watch the campus map update.

What `vercel.json` does:

- forwards `/api/*` to the backend, and sends every other path to `index.html`, so refreshing a
  page such as `/admin/applicants` works;
- adds security headers to every page: a Content Security Policy (scripts only from this site;
  fonts from Google Fonts), no framing, `nosniff`, a strict referrer policy and HSTS. The camera is
  allowed for this site only (the gate's QR scanner);
- caches the files in `/assets` for a year (their names change on every build).

## Notes

- Phone-camera QR scanning needs `https://` (Vercel provides it) and a browser with
  `BarcodeDetector` (Chrome, Edge, Android). USB scanners and typed plate numbers work everywhere.
- Documents are PDF, JPG or PNG, at most 4 MB each (Vercel refuses requests over 4.5 MB).
