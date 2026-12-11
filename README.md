# Virtual Event Management Platform

A REST API for running virtual events. Organizers schedule and manage events; attendees register for them and receive a confirmation email.

Built with **Node.js**, **Express 5** and **TypeScript**. Data is held in memory, so **everything is reset when the server restarts**.

**Live demo:** https://virtual-event-management-platform-w5wd.onrender.com (free hosting: the first request after a quiet period can take about a minute)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Quick walkthrough](#quick-walkthrough)
- [API reference](#api-reference)
- [Architecture](#architecture)
- [Testing](#testing)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)

## Features

- **Authentication:** registration and login with bcrypt password hashing and JWT tokens.
- **Roles:** every account is an `organizer` or an `attendee`.
- **Event management:** organizers create, update and delete their own events.
- **Participant management:** attendees register, view their registrations and cancel; organizers see who registered.
- **Email notifications:** sent on account creation and on event registration, without delaying the response.
- **Validation and errors:** every request body is validated, and every response has the same shape.

## Tech stack

| Concern | Library |
|---|---|
| Web server | Express 5, Helmet |
| Language | TypeScript |
| Password hashing | bcrypt |
| Tokens | jsonwebtoken |
| Validation | Joi |
| Email | Nodemailer |
| Tests | Node.js built-in test runner |

## Getting started

### Prerequisites

- Node.js 20 or later
- npm

### Installation

```bash
git clone https://github.com/Atul8108/Virtual-Event-Management-Platform.git
cd Virtual-Event-Management-Platform
npm install
cp .env.example .env
```

On Windows PowerShell or Command Prompt, use `copy .env.example .env` for the last step.

Open `.env` and set `JWT_SECRET`. This command generates a suitable value:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Run

```bash
npm run dev
```

The server listens on `http://localhost:3000` and reloads when a file changes.

For a production build:

```bash
npm run build
npm start
```

## Configuration

Settings are read from environment variables or the `.env` file.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `JWT_SECRET` | **yes** | none | Signs authentication tokens |
| `JWT_EXPIRES_IN` | no | `1h` | Token lifetime: seconds (`3600`) or a number with `s`, `m`, `h` or `d` (`30m`, `7d`) |
| `PORT` | no | `3000` | HTTP port |
| `SMTP_HOST` | no | empty | Mail server |
| `SMTP_PORT` | no | `587` | `465` uses implicit TLS |
| `SMTP_USER` | no | empty | SMTP username |
| `SMTP_PASS` | no | empty | SMTP password |
| `MAIL_FROM` | no | `Virtual Events <no-reply@example.com>` | Sender address |

### Email

With `SMTP_HOST` empty, **no mail is delivered**: each message is printed to the server console, which is enough for local development.

```
[email] to=asha@example.com subject="Welcome to Virtual Events"
Hi Asha,

Your organizer account has been created.
```

To deliver real mail, set the `SMTP_*` variables to the values your mail provider gives you. A failed delivery is logged and does not fail the request.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server with reload on change |
| `npm run build` | Type-checks and bundles to `build/` |
| `npm start` | Runs the built server |
| `npm test` | Builds, then runs the API and end-to-end tests |
| `npm run test:e2e` | Builds, then runs only the end-to-end test |

## Quick walkthrough

These commands use bash syntax (Git Bash on Windows). Start the server first.

```bash
# 1. Create an organizer and an attendee
curl -X POST http://localhost:3000/register -H "Content-Type: application/json" \
  -d '{"name":"Asha","email":"asha@example.com","password":"password123","role":"organizer"}'

curl -X POST http://localhost:3000/register -H "Content-Type: application/json" \
  -d '{"name":"Ravi","email":"ravi@example.com","password":"password123"}'

# 2. Log in as each and copy the "token" from the responses
curl -X POST http://localhost:3000/login -H "Content-Type: application/json" \
  -d '{"email":"asha@example.com","password":"password123"}'

curl -X POST http://localhost:3000/login -H "Content-Type: application/json" \
  -d '{"email":"ravi@example.com","password":"password123"}'

ORGANIZER_TOKEN=paste-asha-token
ATTENDEE_TOKEN=paste-ravi-token

# 3. The organizer creates an event; copy its "id"
curl -X POST http://localhost:3000/events -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ORGANIZER_TOKEN" \
  -d '{"title":"Node Summit","date":"2027-03-15","time":"18:30","description":"All about Node.js"}'

EVENT_ID=paste-event-id

# 4. The attendee registers
curl -X POST http://localhost:3000/events/$EVENT_ID/register -H "Authorization: Bearer $ATTENDEE_TOKEN"

# 5. The organizer checks who registered
curl http://localhost:3000/events/$EVENT_ID/participants -H "Authorization: Bearer $ORGANIZER_TOKEN"
```

## API reference

### Endpoints

| Method | Path | Access | Description | Success |
|---|---|---|---|---|
| GET | `/` | public | Confirms the API is running | 200 |
| POST | `/register` | public | Create an account | 201 |
| POST | `/login` | public | Get a token | 200 |
| GET | `/me` | any user | Own profile | 200 |
| GET | `/events` | any user | List all events | 200 |
| GET | `/events/:id` | any user | Get one event | 200 |
| POST | `/events` | organizer | Create an event | 201 |
| PUT | `/events/:id` | owning organizer | Update an event | 200 |
| DELETE | `/events/:id` | owning organizer | Delete an event | 200 |
| GET | `/events/:id/participants` | owning organizer | List registered attendees | 200 |
| POST | `/events/:id/register` | attendee | Register for an event | 201 |
| DELETE | `/events/:id/register` | attendee | Cancel a registration | 200 |
| GET | `/events/registrations` | attendee | Events you are registered for | 200 |

Every endpoint except `/`, `/register` and `/login` needs the header `Authorization: Bearer <token>`.

### Request bodies

Unknown fields are rejected.

**`POST /register`**

| Field | Rules |
|---|---|
| `name` | required, 1 to 100 characters |
| `email` | required, valid address, stored in lower case |
| `password` | required, 8 to 72 bytes |
| `role` | `organizer` or `attendee`, default `attendee` |

**`POST /login`**: `email` and `password`, both required.

**`POST /events`** and **`PUT /events/:id`**

| Field | Rules |
|---|---|
| `title` | optional, 1 to 150 characters |
| `date` | a real date as `YYYY-MM-DD` |
| `time` | 24-hour `HH:mm` |
| `description` | 1 to 2000 characters |

`POST` requires `date`, `time` and `description`. `PUT` accepts any subset, with at least one field.

### Responses

Successful responses have a `message` and, where there is something to return, a `data` object.

**Login**

```json
{
    "status": "success",
    "message": "Login successful.",
    "data": {
        "token": "eyJhbGciOiJIUzI1NiIs...",
        "user": {
            "id": "5b0f6c1e-9a43-4f0e-8a55-2f6d1c0c7a10",
            "name": "Asha",
            "email": "asha@example.com",
            "role": "organizer",
            "createdAt": "2027-01-10T09:00:00.000Z"
        }
    }
}
```

**Event**

```json
{
    "status": "success",
    "message": "Event fetched.",
    "data": {
        "event": {
            "id": "c1a7e0d4-2b6f-4d7a-9c31-7e5a9f3b2d88",
            "organizerId": "5b0f6c1e-9a43-4f0e-8a55-2f6d1c0c7a10",
            "title": "Node Summit",
            "date": "2027-03-15",
            "time": "18:30",
            "description": "All about Node.js",
            "createdAt": "2027-01-10T09:05:00.000Z",
            "updatedAt": "2027-01-10T09:05:00.000Z",
            "participantCount": 1,
            "isRegistered": false
        }
    }
}
```

Events show `participantCount` and `isRegistered` rather than the participant list, so attendees cannot see each other. The owning organizer gets the list from `/events/:id/participants`.

**Error**

```json
{ "status": "error", "message": "You are already registered for this event." }
```

| Status | Meaning |
|---|---|
| 400 | Invalid body or malformed JSON |
| 401 | Missing, invalid or expired token, or wrong email or password |
| 403 | Your role or ownership does not allow this |
| 404 | Event, registration or route not found |
| 409 | Email already registered, or already registered for the event |
| 413 | Request body too large |
| 500 | Unexpected server error |

## Architecture

```
Request → route → authentication and role check → validation → controller → in-memory store
                                                                    └──────→ email service
Any error thrown along the way → error middleware → JSON error response
```

```
src/
  app.ts          Express app: middleware and route mounting
  index.ts        Starts the server
  consts/         Environment configuration
  controllers/    Request handlers
  db/memory/      In-memory data stores
  enums/          Roles and status codes
  interfaces/     User, event and response types
  middlewares/    Body validation and error handling
  routes/         Endpoint definitions and access rules
  security/       Password hashing, tokens and role checks
  services/       Email
  types/          Express type extensions
  utils/          Shared helpers
  validators/     Joi schemas
test/             API and end-to-end tests
```

### Data model

| User | Event |
|---|---|
| `id` | `id` |
| `name` | `organizerId` (a user `id`) |
| `email` (unique) | `title`, `date`, `time`, `description` |
| `passwordHash` | `participants` (set of user `id`s) |
| `role` | `createdAt`, `updatedAt` |
| `createdAt` | |

Both are stored in a `Map` keyed by `id`. All data access goes through [`src/db/memory/`](src/db/memory/), so that is the place to start when adding a database.

## Testing

```bash
npm test
```

No `.env` file or mail server is needed.

| Suite | Covers |
|---|---|
| [`test/api.test.ts`](test/api.test.ts) | Endpoints, access rules and validation, with the app running in the test process and email mocked |
| [`test/e2e.test.ts`](test/e2e.test.ts) | One organizer and attendee journey against the built server in a separate process, over HTTP with no mocks |

## Security

- Passwords are hashed with bcrypt and never returned by the API.
- Tokens are signed with HS256 and expire after `JWT_EXPIRES_IN`.
- The server refuses to start without `JWT_SECRET`.
- Helmet sets protective HTTP headers.
- `.env` is excluded from git. Never commit real secrets.

## Troubleshooting

| Problem | Fix |
|---|---|
| `JWT_SECRET is not set` | Create `.env` from `.env.example` and set the value |
| `EADDRINUSE` on start | Another process is using the port; set a different `PORT` |
| `401 User no longer exists` | The server restarted and its data was cleared; register again |
| No email arrives | `SMTP_HOST` is empty, so mail is only printed to the console; otherwise look for `[email] failed to send` in the log |

## Limitations

- Data is not persisted and cannot be shared between server instances.
- Anyone can register as an organizer.
- There is no rate limiting or token revocation; add both before exposing the API publicly.
- Event dates and times have no time zone, and past dates are accepted.
