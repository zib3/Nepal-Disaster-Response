# Workspace

## Overview

Nepal Disaster Response — a full-stack disaster monitoring and management system with a REST API backend and a React dashboard frontend.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Auth**: JWT (jsonwebtoken + bcryptjs), Bearer token in Authorization header
- **Real-time**: Socket.IO (server + client), HTTP long-polling transport, room `disaster-monitoring`
- **Frontend**: React + Vite + Wouter + React Query + Tailwind CSS + Recharts

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (auth, users, alerts, disasters, stats)
│   └── disaster-dashboard/ # React frontend dashboard
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provided)
- `JWT_SECRET` — JWT signing secret
- `JWT_EXPIRE` — Token expiry (default: "30d")
- `PORT` — Server port (auto-assigned)
- `NODE_ENV` — development | production

## API Endpoints

Base URL: `/api`

- POST `/api/auth/register` — Register user
- POST `/api/auth/login` — Login
- GET `/api/auth/me` — Get current user (auth required)
- GET `/api/users` — List users (auth required)
- GET `/api/users/:id` — Get user by ID (auth required)
- GET `/api/alerts` — List alerts (auth required)
- POST `/api/alerts` — Create alert (auth required)
- GET `/api/alerts/recent` — Get 10 most recent alerts with humanized time (auth required)
- GET `/api/disasters` — List disasters (auth required)
- POST `/api/disasters` — Create disaster (auth required)
- GET `/api/disasters/:id` — Get disaster by ID (auth required)
- GET `/api/stats/dashboard` — Dashboard statistics (auth required)
- GET `/api/stats/disasters-by-type` — Disasters grouped by type (auth required)

## Database Schema

- `users` — name, email, password_hash, role (admin/responder/coordinator/viewer), organization, phone, is_active, last_login
- `alerts` — type, location, severity, status, affected, issued_at, resolved_at, message, created_by_id
- `disasters` — type, location, severity, affected, reported_at, description

## TypeScript & Composite Projects

- Always typecheck from root: `pnpm run typecheck`
- Run codegen after spec changes: `pnpm --filter @workspace/api-spec run codegen`
- Push DB schema: `pnpm --filter @workspace/db run push`

## Dev Workflow

- API server: `pnpm --filter @workspace/api-server run dev`
- Frontend: `pnpm --filter @workspace/disaster-dashboard run dev`
