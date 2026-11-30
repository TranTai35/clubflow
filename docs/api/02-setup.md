# Interview setup and rooms

Step C4. Before scheduling, the Executive assigns each interviewer to one or more
positions, enters their available times on the interview date, chooses the rooms
the campaign uses from the club's list, and sets one slot duration for the whole
campaign (brief, scope 4). Interviewers are accounts created in advance; the
Executive does not create people or rooms here.

## GET /api/rooms

The club's existing rooms, to choose from.

- **Who may call it:** executive.
- **Parameters:** none.
- **Success:** `200` with `items`: `id`, `name`.
- **Errors:** `401`, `403`.

### Example — the room list

```http
GET /api/rooms
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "room-a", "name": "Room A (Media Lab)"}, {"id": "room-b", "name": "Room B (Meeting Room)"}, {"id": "room-c", "name": "Room C (Studio)"}]}
```

### Example — an applicant may not read it

```http
GET /api/rooms
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

## GET /api/interview-setup

The current setup of the campaign.

- **Who may call it:** executive.
- **Success:** `200` with `setup`:

| Field | Type | Meaning |
| --- | --- | --- |
| `interviewDate` | string `YYYY-MM-DD` | the one interview date of the campaign (set on the campaign, read-only here) |
| `slotDuration` | number | 15, 20 or 30 minutes, for every interview of the campaign |
| `roomIds` | list of strings | the rooms chosen for the campaign, ids from `GET /api/rooms` |
| `interviewers` | list | every interviewer account: `id`, `name`, `positionIds` (positions they interview for, may be empty), `availability` (`start`, `end` times on the interview date) |
| `locked` | boolean | `true` once the schedule is confirmed: the setup is read-only |

- **Errors:** `401`, `403`.

### Example — the setup the mock starts with

```http
GET /api/interview-setup
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"setup": {"interviewDate": "2026-12-09", "slotDuration": 20, "roomIds": ["room-a", "room-b"], "interviewers": [{"id": "u-int-content", "name": "Trần Minh Khoa", "positionIds": ["pos-content"], "availability": [{"start": "09:00", "end": "11:00"}]}, {"id": "u-int-comms", "name": "Võ Thanh Tâm", "positionIds": ["pos-comms"], "availability": [{"start": "09:00", "end": "11:00"}]}, {"id": "u-int-events", "name": "Ngô Hải Yến", "positionIds": ["pos-events"], "availability": [{"start": "09:00", "end": "09:40"}]}], "locked": false}}
```

## PUT /api/interview-setup

Replaces the setup.

- **Who may call it:** executive.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `slotDuration` | number | yes | `15`, `20` or `30` |
| `roomIds` | list of strings | yes | at least one; each an id from `GET /api/rooms`; no repeats |
| `interviewers` | list | yes | each item is one interviewer account, at most once |
| `interviewers[i].id` | string | yes | the id of an interviewer account |
| `interviewers[i].positionIds` | list of strings | yes | at least one position id of the campaign |
| `interviewers[i].availability` | list | yes | 0–10 ranges |
| `interviewers[i].availability[j].start` | string `HH:MM` | yes | 07:00–20:00, on a 5-minute mark |
| `interviewers[i].availability[j].end` | string `HH:MM` | yes | later than `start`, at most 20:00 |

  Interviewers left out of the list keep no positions and no availability.

- **Success:** `200` with `setup`, as in `GET`.
- **Errors:** `400 VALIDATION_ERROR` with one message per field;
  `409 CAMPAIGN_LOCKED` after the schedule is confirmed; `401`, `403`.

### Example — rules broken

```http
PUT /api/interview-setup
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"slotDuration": 25, "roomIds": [], "interviewers": [{"id": "u-int-content", "positionIds": [], "availability": [{"start": "10:00", "end": "09:00"}]}]}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"slotDuration": "Choose 15, 20 or 30 minutes.", "roomIds": "Choose at least one room.", "interviewers[0].positionIds": "Choose at least one position.", "interviewers[0].availability[0].end": "The end must be later than the start."}}}
```

### Example — save the setup

```http
PUT /api/interview-setup
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"slotDuration": 20, "roomIds": ["room-a", "room-b"], "interviewers": [{"id": "u-int-content", "positionIds": ["pos-content"], "availability": [{"start": "09:00", "end": "11:00"}]}, {"id": "u-int-comms", "positionIds": ["pos-comms"], "availability": [{"start": "09:00", "end": "11:00"}]}, {"id": "u-int-events", "positionIds": ["pos-events"], "availability": [{"start": "09:00", "end": "09:40"}]}]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"setup": {"interviewDate": "2026-12-09", "slotDuration": 20, "roomIds": ["room-a", "room-b"], "interviewers": [{"id": "u-int-content", "name": "Trần Minh Khoa", "positionIds": ["pos-content"], "availability": [{"start": "09:00", "end": "11:00"}]}, …], "locked": false}}
```

The answer to a `PUT` after the schedule is confirmed is shown in
[05-schedule.md](05-schedule.md), where the confirmation happens.

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are English again (prompt 5 in `brief.md`: the team wants one language, the documents' language). Commit `bf15e79` had made them Vietnamese (prompt 4); this reverts its values. Field names, `code` values, status values and paths never changed.
