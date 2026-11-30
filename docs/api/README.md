# ClubFlow API contract

This folder is the contract between the React front end (`client/`) and the API.
The PA#3 mock (`mock/server.mjs`) answers exactly as written here; in PA#4 the
Express server replaces the mock on the same port and answers the same way.
The front end calls only the endpoints listed in the table below. When a screen
needs something that is not here, the contract is changed first (with a line in
that file's `## Changes`), then the mock, then the screen.

## Base path

Every endpoint starts with `/api`. The front end uses relative paths only
(`/api/applications`); Vite forwards `/api` to `http://localhost:3001`.

## Who is calling

`POST /api/auth/login` answers with a token. Every other request that needs a
signed-in user sends it in a header:

```text
Authorization: Bearer <token>
```

In the examples, `{{token:<name>}}` stands for the token of a demo account; the
names (`exec`, `studentA`, `int-content`, …) are the *Name in examples* column of
the Demo accounts table in `FRONTEND.md`.

There are three roles: `executive`, `applicant`, `interviewer`. A visitor is a
caller with no token: it may only call the endpoints marked *public*.

## Bodies and formats

- Request and answer bodies are JSON (`Content-Type: application/json`), except
  the application form (`multipart/form-data`, because it carries the CV) and the
  CV download (`application/pdf`).
- Dates are `YYYY-MM-DD`; times of day on the interview date are `HH:MM`
  (24-hour, Asia/Ho_Chi_Minh, UTC+07:00); moments are ISO 8601 with the offset
  (`2026-11-24T09:12:00+07:00`).
- A value that does not exist yet is `null`, never left out: every answer of an
  endpoint has the same field names.
- Lists are answered as `{"items": […]}`.

## One error shape

Every error, for every endpoint, has this shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields need attention.",
    "details": {
      "email": "Enter an e-mail address."
    }
  }
}
```

- `code` — a fixed upper-case name, listed below; the front end decides on it.
- `message` — one sentence a person can read.
- `details` — always present, `{}` when there is nothing more to say. For `400`
  its keys are the paths of the fields in the request body, written the way the
  front end names its inputs: `name`, `departments[0].positions[1].quota`,
  `interviewers[2].availability[0].end`. For `409 SCHEDULE_NOT_READY` its keys are
  the application ids that block confirmation. For `409 DUPLICATE_APPLICATION`
  it holds `applicationId`, the existing application.

## Status codes

| Status | When | `code` values |
| --- | --- | --- |
| `200 OK` | a read, or a change that answers the changed object | |
| `201 Created` | a new application or assessment | |
| `400 Bad Request` | the body or the query breaks a rule; `details` has one message per field | `VALIDATION_ERROR` |
| `401 Unauthorized` | no token, an unknown token, or a wrong e-mail/password | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| `403 Forbidden` | signed in, but this role (or this user) may not do it | `FORBIDDEN` |
| `404 Not Found` | no such application, interview, notification or endpoint | `NOT_FOUND` |
| `409 Conflict` | the request is valid but the state of the campaign does not allow it | `DUPLICATE_APPLICATION`, `CAMPAIGN_CLOSED`, `ALREADY_CLOSED`, `CAMPAIGN_LOCKED`, `POSITION_IN_USE`, `NO_DRAFT`, `NOT_IN_CONFLICT`, `NO_FREE_SLOT`, `SCHEDULE_NOT_READY`, `SCHEDULE_CONFIRMED`, `SCHEDULE_NOT_CONFIRMED`, `NOT_SCHEDULED`, `ALREADY_ASSESSED`, `NO_DECISION`, `RESULT_PUBLISHED` |
| `500 Internal Server Error` | the server failed | `SERVER_ERROR` |

The order of the checks is always: token (`401`) → role (`403`) → the thing
exists (`404`) → state of the campaign (`409`) → body (`400`) → the checks that
compare the body with what is stored (`409 DUPLICATE_APPLICATION`,
`409 POSITION_IN_USE`).

## Endpoints

| Method | Path | Roles | Described in |
| --- | --- | --- | --- |
| POST | /api/auth/login | public | [01-auth.md](01-auth.md) |
| GET | /api/rooms | executive | [02-setup.md](02-setup.md) |
| GET | /api/interview-setup | executive | [02-setup.md](02-setup.md) |
| PUT | /api/interview-setup | executive | [02-setup.md](02-setup.md) |
| GET | /api/applications | executive, applicant (own) | [03-applications.md](03-applications.md) |
| POST | /api/applications | applicant | [03-applications.md](03-applications.md) |
| GET | /api/applications/:id | executive, applicant (own) | [03-applications.md](03-applications.md) |
| GET | /api/applications/:id/cv | executive, applicant (own), interviewer (assigned) | [03-applications.md](03-applications.md) |
| PATCH | /api/applications/:id/status | executive | [03-applications.md](03-applications.md) |
| PUT | /api/applications/:id/note | executive | [03-applications.md](03-applications.md) |
| GET | /api/campaign | public | [04-campaign.md](04-campaign.md) |
| GET | /api/campaign/slots | public | [04-campaign.md](04-campaign.md) |
| GET | /api/campaign/draft | executive | [04-campaign.md](04-campaign.md) |
| PUT | /api/campaign/draft | executive | [04-campaign.md](04-campaign.md) |
| POST | /api/campaign/publish | executive | [04-campaign.md](04-campaign.md) |
| POST | /api/campaign/close | executive | [04-campaign.md](04-campaign.md) |
| GET | /api/schedule | executive | [05-schedule.md](05-schedule.md) |
| POST | /api/schedule/generate | executive | [05-schedule.md](05-schedule.md) |
| PUT | /api/schedule/rows/:applicationId | executive | [05-schedule.md](05-schedule.md) |
| POST | /api/schedule/rows/:applicationId/resolve | executive | [05-schedule.md](05-schedule.md) |
| POST | /api/schedule/save | executive | [05-schedule.md](05-schedule.md) |
| POST | /api/schedule/confirm | executive | [05-schedule.md](05-schedule.md) |
| GET | /api/interviews | executive, interviewer (own) | [06-interviews.md](06-interviews.md) |
| GET | /api/interviews/:applicationId | executive, interviewer (assigned) | [06-interviews.md](06-interviews.md) |
| POST | /api/interviews/:applicationId/assessment | interviewer (assigned) | [06-interviews.md](06-interviews.md) |
| PUT | /api/applications/:id/result | executive | [07-results.md](07-results.md) |
| POST | /api/applications/:id/result/publish | executive | [07-results.md](07-results.md) |
| GET | /api/notifications | applicant (own) | [08-notifications.md](08-notifications.md) |
| POST | /api/notifications/:id/read | applicant (own) | [08-notifications.md](08-notifications.md) |

## Order of the files

The files are numbered so that their examples, sent from top to bottom to one
freshly started mock, follow the story of the brief (section 3.4): sign in, check
the interview setup, review applications (A01 and A02 are shortlisted), publish
and close the campaign, generate and confirm the schedule, assess the
interviews, publish the results, read the notification.

## Changes

- 2026-11-30 — first version of the contract, before any front-end code.
- 2026-11-30 — the human-readable values are English again (prompt 5 in `brief.md`: the team wants one language, the documents' language). Commit `bf15e79` had made them Vietnamese (prompt 4); this reverts its values. Field names, `code` values, status values and paths never changed.
