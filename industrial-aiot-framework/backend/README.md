# AIoT authentication backend

FastAPI + PostgreSQL + SQLAlchemy async. This stage provides JWT login and administrator-created
accounts. Event history, cameras, rules and evidence remain in the existing CV service.

## Start with Docker

Backend source lives in `industrial-aiot-framework/backend`. Run Docker commands from the shared
workspace two levels above this folder, containing `compose.yaml` and `.env`:

```bash
docker compose up -d --build
```

The workspace `.env` must provide `POSTGRES_PASSWORD`, `JWT_SECRET_KEY` (at least 32 characters),
`ADMIN_EMAIL` and `ADMIN_PASSWORD` (10–128 characters). `.env.example` documents the variables.
For a new checkout, copy the example, fill those values, then start Compose. Do not commit `.env`.

- Web: http://localhost:3000
- Backend/OpenAPI: http://localhost:8000/docs
- Health/readiness: `/healthz`, `/readyz`
- PostgreSQL is reachable only inside Compose, with a persistent named volume.

Startup runs `alembic upgrade head`. The first admin is seeded only when the users table is empty.
Changing `ADMIN_PASSWORD` later does not reset an existing account. Keep the same `.env` and DB volume
across restarts. PostgreSQL initialization variables do not reset the password of an existing DB volume.

## Accounts and sessions

Login uses email/password. Admins can list/create accounts with role `admin` or `operator`.
There is no public signup, account editing, password reset or account deletion endpoint in this stage.
Passwords are hashed with Argon2 and never returned. Account emails are case-insensitive.

| Method | Path | Permission |
|---|---|---|
| POST | `/api/auth/login` | Public, JSON `{ "email": "...", "password": "..." }` |
| POST | `/api/auth/refresh` | Refresh cookie + CSRF header |
| GET | `/api/auth/me` | Authenticated |
| POST | `/api/auth/logout` | Authenticated + CSRF header |
| GET | `/api/users?limit=20&offset=0` | Admin |
| POST | `/api/users` | Admin + CSRF; `{ display_name, email, password, role }` |

Access JWT lasts 15 minutes. Refresh JWT is rotated and expires seven days after login; only a hash
is stored in `auth_sessions`. Logout revokes the session, invalidating its access and refresh tokens.
The database user/session status is checked for each protected request.

JWTs use HttpOnly cookies. The readable `aiot_csrf` cookie must also be sent as `X-CSRF-Token` for
refresh, logout and account creation. The frontend handles this and single-flight refresh automatically.
API responses do not expose the JWTs and the frontend does not use localStorage for them.

For HTTP localhost use `COOKIE_SECURE=false`. Set it to true when serving HTTPS. `ALLOWED_ORIGINS`
is a JSON array; extend it for a LAN hostname before using that hostname. Use the same hostname for
normal browsing and API calls so browser cookies remain consistent. Swagger can log in through the
login endpoint and use its cookies; mutations also need the CSRF header.

## CV gateway

Authenticated GET requests to the existing monitoring/history/snapshot/evidence routes are forwarded
to `CV_API_URL`. Other paths/methods are not forwarded. User cookies and credentials are not sent to CV.
Media responses stream through the gateway and retain range/download headers. A database connection
is not held open while streaming a clip. CV outages return 503 and do not prevent login/readiness.

Database errors return 503 without being interpreted as logout. Unauthorized requests return 401;
operator access to account administration returns 403; duplicate email returns 409.

For local Python development, install `requirements.txt`, configure the environment and provide a
reachable PostgreSQL instance, then run `alembic upgrade head` and `uvicorn app.main:app --reload`.
The standard Compose setup deliberately does not publish PostgreSQL on the host.
