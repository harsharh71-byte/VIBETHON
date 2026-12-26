# AURELIA AI — Jewellery Shop Management System

An AI-powered full-stack jewellery discovery, inventory management, transparent price estimation, and business intelligence platform built with React, TypeScript, Tailwind CSS, Express, Mongoose (MongoDB Atlas), and Google Gemini.

## Key Capabilities

- **Intelligent Design Discovery**: Filter available inventory by material (`Gold`, `Silver`, `Platinum`, `Diamond`), relevant category, and preferred weight (`±4 g` configurable) or carat (`±0.5 ct` configurable), sorted by closeness to target.
- **Design ID Validation & Comparison**: Validate any Design ID against material, category, availability, and weight criteria to reveal an itemized backend price estimate and compare up to four designs side by side.
- **Transparent Price Estimation Engine**: Deterministic server-side math covering net metal value, wastage, making charges (per gram, fixed, or percentage), separate stone value (never double-counting diamond weight as metal weight), and tax.
- **Admin Dashboard & Inventory Management**: Role-protected dashboard with Recharts visualizations, full design CRUD, image uploads, quick stock adjustments, archive safeguards, movement history logs, CSV export, and PDF report generation via jsPDF.
- **Manual Metal Rate Management**: Append new material rates while keeping historical rate logs and saved quote snapshots immutable.
- **Aurelia Intelligence (Gemini)**: Natural-language customer search parsing and executive admin Q&A powered server-side via `@google/genai` Interactions API (`gemini-helium`). Never fabricates prices, Design IDs, or stock.

## Environment Variables

Copy `.env.example` to `.env` and configure as needed:

- `GEMINI_API_KEY`: Required for Aurelia Intelligence features (server-side only).
- `MONGODB_URI`: Optional MongoDB Atlas connection string. When provided, all 9 Mongoose models connect directly to MongoDB Atlas. When omitted, the server persists records to `server/data/aurelia-store.json` so all API routes remain fully persistent locally.
- `ADMIN_SETUP_PASSWORD`: Optional initial admin passcode. When omitted, the first visit to `/login` presents a one-time setup form that locks itself once the first administrator account is claimed.
- `CLOUDINARY_*`: Optional external image hosting credentials.

## Commands

- `npm run dev` — Starts the Express + Vite full-stack server on port 3000.
- `npm run build` — Builds the React client for production.
- `npm run lint` — Runs TypeScript type-checking (`tsc --noEmit`).
- `npx --yes tsx --test server/utils/pricing.test.ts` — Runs unit tests for pricing math, discovery tolerance filtering, Design ID validation, and analytics aggregation.
