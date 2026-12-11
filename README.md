# UVLens

Morning-shift intelligence platform for NYC 311 service-request exports: surface aging backlogs, normalize borough demand, detect anomalies, compare extracts, and draft shift handoffs.

## Features

- **Upload & Validation**: Import NYC 311 CSV/XLSX exports or explore with bundled sample extracts (`public/data/requests.csv` and `public/data/baseline_extract.csv`), with schema and data-quality validation.
- **Morning-Shift Dashboard**: High-level KPI overview, timeline trends, problem breakdowns, and global filtering across borough, agency, problem type, status, age bucket, date, and keyword search.
- **Borough Comparison**: Normalized borough demand analysis to compare service-request volume fairly across NYC boroughs.
- **Classification & Aging**: Categorize requests and inspect aging backlogs (`>24h`, `>48h`, `>72h`) with an aging heatmap.
- **Anomaly Detection & Extract Comparison**: Surface unusual volume spikes or shifts and compare current extracts against a baseline extract.
- **Priority Review & Evidence**: Drill into individual 311 service requests by Unique Key ID, review priority items, and export filtered CSVs.
- **Shift Handoff Report**: Draft and export structured morning-shift handoff reports (including PDF export via `jspdf`).
- **AI Copilot**: Server-side Gemini integration (`@google/genai`) with tool-calling support to filter the dashboard, switch views, inspect requests, and export CSVs.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Motion, Lucide React
- **Backend**: Express, `tsx`, `@google/genai`
- **Data & Export**: PapaParse, SheetJS (`xlsx`), jsPDF

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- A Google Gemini API key (`GEMINI_API_KEY`) for AI Copilot features

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` (or `.env`) and set your keys:

   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   APP_URL="http://localhost:3000"
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

   The app runs on `http://localhost:3000` (or the `PORT` specified in your environment).

## Available Scripts

- `npm run dev` — Start the Express + Vite development server with `tsx`
- `npm run build` — Build the production frontend bundle with Vite
- `npm run start` — Start the server with Node (`node server.ts`)
- `npm run preview` — Preview the Vite production build
- `npm run lint` — Type-check the project with `tsc --noEmit`
- `npm run clean` — Remove `dist` and `server.js`

## Project Structure

```text
uvlens/
├── public/data/          # Sample NYC 311 CSV extracts (requests & baseline)
├── src/
│   ├── components/       # UI shell, charts, modals, and workflow pages
│   ├── context/          # OperationsContext & ReviewContext state providers
│   ├── lib/              # Analytics, classifier, CSV/file parsers, date & stats helpers
│   └── types/            # TypeScript definitions for datasets and requests
├── server.ts             # Express server & Gemini AI copilot endpoints
├── index.html            # Application entry HTML
├── vite.config.ts        # Vite configuration
└── package.json          # Dependencies and scripts
```
