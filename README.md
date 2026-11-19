# Industrial AIoT Monitoring

An industrial safety monitoring prototype combining a computer vision pipeline, an authentication API, and a web dashboard. All source code is managed in a single Git repository at the project root.

## Features

- Read sample videos, webcams, or RTSP/HTTP streams and track people with YOLOv8 and ByteTrack.
- Detect restricted-zone intrusions using polygon boundaries and minimum dwell time.
- Store events, snapshots, and evidence clips; browse history and export CSV/JSON.
- Display camera health, AI results, snapshots, and processing metrics.
- Authenticate users with `admin` / `operator` roles; administrators can create accounts.
- Validate JSON, JSONL/NDJSON, and CSV data directly in the browser.

## Architecture

```text
Camera / RTSP / sample video
          |
          v
cv-api (YOLOv8 + ByteTrack) --> output/ (events, images, clips)
          ^
          | Internal HTTP
          |
Browser --> Frontend / Nginx --> FastAPI backend --> PostgreSQL
            localhost:3000      localhost:8000      accounts, sessions
```

Nginx forwards `/api` requests to the backend. The backend authenticates users and forwards monitoring read requests to the CV API. PostgreSQL and the CV API do not expose ports directly to the host in the current Compose configuration.

## Project structure

```text
aiot/
├── compose.yaml                 # Four Docker Compose services
├── .env.example                 # Environment configuration template
├── aiot-stream-cv/               # Video pipeline, AI, events, and HTTP API
│   ├── aiot/
│   ├── config.yaml              # Configuration for running Python directly
│   ├── config.docker.yaml       # Configuration used in Docker
│   ├── scripts/download_assets.py
│   └── output/                  # Generated data, excluded from Git
└── industrial-aiot-framework/
    ├── backend/                 # FastAPI, SQLAlchemy, Alembic, JWT
    └── frontend/                # React, TypeScript, Vite, Nginx
```

## Run with Docker

Requires Docker Engine or Docker Desktop with Docker Compose v2. The initial build needs Internet access to download images, dependencies, model weights, and sample video. The CV image currently uses Python 3.11 and PyTorch CPU; no GPU is required.

Run the following commands from the project root containing `compose.yaml`.

1. If `.env` does not exist, create it from the template:

   ```bash
   cp .env.example .env
   ```

   If you already have `.env`, keep it and check the variables below.

2. Configure `.env`:

   | Variable | Description |
   |---|---|
   | `POSTGRES_DB` | Database name; defaults to `aiot` |
   | `POSTGRES_USER` | Database user; defaults to `aiot` |
   | `POSTGRES_PASSWORD` | Required database password |
   | `JWT_SECRET_KEY` | JWT signing key, at least 32 characters |
   | `ADMIN_EMAIL` | Initial administrator email |
   | `ADMIN_PASSWORD` | Initial administrator password, 10–128 characters |
   | `COOKIE_SECURE` | `false` for localhost over HTTP; `true` when serving over HTTPS |
   | `ALLOWED_ORIGINS` | Optional JSON array of allowed frontend origins |

   Keep `.env` out of Git. Share configuration templates without secrets through `.env.example`.

3. Build and start the services:

   ```bash
   docker compose up -d --build
   docker compose ps
   ```

4. Open the dashboard at **http://localhost:3000** and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`. Backend API documentation is available at **http://localhost:8000/docs**.

The backend runs migrations automatically and creates the initial administrator only when the users table is empty. Changing `ADMIN_PASSWORD` in `.env` later does not change an existing account's password. Likewise, changing PostgreSQL initialization variables does not reset the database password in an existing volume.

## Configure video sources and restricted zones

Edit [aiot-stream-cv/config.docker.yaml](aiot-stream-cv/config.docker.yaml) to change video sources, zone coordinates, detection thresholds, or evidence retention settings. After editing:

```bash
docker compose restart cv-api
```

- `cam01` plays the sample video `data/vtest.avi` on a loop by default.
- `cam02_offline` intentionally uses an unavailable RTSP address to demonstrate connection failures and reconnection.
- Polygon coordinates use pixels in the original video frame.
- Inside a container, `127.0.0.1` refers to that container itself. For a real camera, use an address reachable from the container.
- To use a video file on the host, add a bind mount in `compose.yaml` and set `uri` to the path inside the container.

## Data storage and operations

| Location | Data |
|---|---|
| Compose Docker volume `postgres_data` | Accounts, sessions, and PostgreSQL data |
| `aiot-stream-cv/output/events.jsonl` | Event history |
| `aiot-stream-cv/output/evidence/` | Evidence images and clips |
| `aiot-stream-cv/output/evidence-metadata/` | Evidence lifecycle states |
| `aiot-stream-cv/output/metrics.json` | Statistics written when the pipeline exits |

Preserve the entire `output/` directory when backing up or moving the project. Evidence retention limits are disabled by default; configure `events.retention_days` and `events.max_evidence_mb` to remove old evidence. Event records remain available after their evidence expires.

```bash
# View recent logs
docker compose logs --tail=100 backend cv-api frontend

# Check backend health and readiness
curl http://localhost:8000/healthz
curl http://localhost:8000/readyz

# Stop the services while preserving the database volume and output directory
docker compose down
```

Running `docker compose down -v` deletes the database volume, including accounts and sessions. The `output/` directory is a separate bind mount and is not deleted by this command.

## Frontend development

Start the services with Compose as described above, then run:

```bash
cd industrial-aiot-framework/frontend
npm ci
npm run dev
```

Open the URL shown by Vite, which defaults to http://localhost:5173. Vite proxies `/api` to the backend at `http://127.0.0.1:8000`. Run `npm run build` to check the frontend build.

Instructions for running Python directly and setting up the backend separately are available in the component READMEs below.

## Source control

The root `.gitignore` works together with the component `.gitignore` files to exclude local environments, dependencies, caches, builds, downloaded models/videos, and runtime data. Keep `.env.example` files, YAML configuration, Dockerfiles, migrations, and `package-lock.json` in Git so the project can be rebuilt.

## Component documentation

- [Computer vision pipeline](aiot-stream-cv/README.md)
- [CV API data contract](aiot-stream-cv/docs/data-contract.md)
- [CV implementation status and limitations](aiot-stream-cv/docs/status.md)
- [Backend and authentication](industrial-aiot-framework/backend/README.md)
- [Frontend dashboard](industrial-aiot-framework/frontend/README.md)
- [Third-party notices](aiot-stream-cv/THIRD_PARTY_NOTICES.md)

This is a prototype. Detection accuracy has not been evaluated on labelled video, and event history currently reads from JSONL. The project has no license file of its own yet; see the third-party notices for Ultralytics YOLOv8 licensing terms.
