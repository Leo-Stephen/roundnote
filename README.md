# Roundnote

A personal tracker for internship applications. When several recruiters reply in the same week, each application has one question attached to it. **What should I do next, and by when?** Roundnote lists those actions in deadline order and shows the next three on a calendar.

![Roundnote desktop view with seven sample applications and upcoming deadlines](docs/desktop.png)

[View the mobile layout](docs/mobile.png)

## Try it locally

Use Node.js 22.20 or a newer compatible release with npm. From the project directory run

```sh
npm ci
npm run demo
```

Open [127.0.0.1:4173](http://127.0.0.1:4173). The demo downloads a MongoDB binary on first use, starts a temporary local database and inserts seven fictional applications. Changes survive a browser refresh. Stopping the process with Ctrl+C clears the demo database.

### A one-minute walkthrough

1. Select a marked calendar date to see the open applications due that day. Select the date again to clear the filter.
2. Choose **New application**. Enter a company and role, select **Applied**, and set a follow-up action for tomorrow.
3. Search for the company. Open its row, move it to **Interview**, and change the next action to preparing a project demo. Refresh the page to check the saved changes.
4. When a process ends, select **Closed** and record the outcome and closing date. The application stays searchable and leaves the upcoming list. Use **Delete** and confirm to remove it permanently.

### Keep your own data

Start a local MongoDB server and run `npm start`. The default database is `mongodb://127.0.0.1:27017/roundnote`. To use a different database or port, create an optional local `.env` file. Give the database its own name in the URI.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/roundnote
PORT=4173
```

Both start commands build the React client before launching Express. Restart after source edits. Demo and test runs use separate temporary databases regardless of the URI setting.

## How a save works

- **React** renders the list and search controls in [main.jsx](src/main.jsx). [Calendar.jsx](src/Calendar.jsx) derives the marked days and upcoming items from the same records. [Editor.jsx](src/Editor.jsx) holds the form open during a failed save so the user can correct it.
- **Node.js and Express** serve the Vite build and the JSON API from one local address. [index.js](server/index.js) connects to MongoDB and [app.js](server/app.js) handles requests.
- **Validation** in [application.js](application.js) runs in the browser and on the server. The API accepts only the five application fields below and trims text before storage. A calendar date is stored as a fixed-width string so sorting works across months and the day stays stable across time zones.
- **MongoDB** stores one document per application. The server sets a revision of 1 at creation. A change must match the document ID and current revision in one database operation. Each edit increments the revision, so two open tabs cannot silently overwrite one another.

### API

| Method | Route | Result |
| --- | --- | --- |
| GET | `/api/applications` | 200, a sorted `items` array and a `demo` flag |
| POST | `/api/applications` | 201, created document with `_id` and `revision` |
| PUT | `/api/applications/:id` | 200, replacement field values and incremented revision |
| DELETE | `/api/applications/:id` | 204, empty response |

A POST body looks like this.

```json
{
  "company": "Orbit",
  "role": "Product Intern",
  "stage": "Applied",
  "action": "Send portfolio link",
  "due": "2027-01-14"
}
```

Use JSON for writes. PUT includes all five fields and the current `revision`. DELETE needs only the current `revision`. Stages are Saved, Applied, Interview, Offer and Closed. Invalid fields or IDs return 400. A stale revision or a record that has already been deleted returns 409. Refresh before retrying a conflict. Database failures return 503.

## Verification

Run `npm test` for the [integration suite](test/api.test.js). It uses Node's test runner, a local HTTP listener on a free port and a temporary MongoDB process. Tests check the stored document directly, verify create/read/update/delete responses and ordering, reject impossible dates and malformed input, and race two edits against the same revision.

Seven tests passed on Node.js 22.20 and MongoDB 8.3.16. Headless Chrome checks also covered adding an application, refreshing after a save, changing a stage, filtering by text and date, and confirming deletion. The layout was checked at widths from 320 to 1440 pixels.

### Scope

Roundnote is a local, single-user app. The server binds to loopback and has no user accounts. Search and filters use the full list in memory. Refresh to see other tabs’ changes. Deadlines are calendar days without time-of-day notifications.

## AI-assisted development

OpenAI Codex agents implemented Roundnote and ran the checks above. Code0 (CodeZero in VS Code) was used with Codex for read-only review during development. The following checks used the local source and separate test runs.

| Task | Code0 finding | Independent check and outcome |
| --- | --- | --- |
| Trace a new application | Followed the form through POST to MongoDB and identified the five permitted fields. | The integration test queried MongoDB directly. It found a trimmed company name, revision 1 and no extra privateFlag field. |
| Check stale edits | Identified the ID and revision filter and a gap in edit versus delete coverage. | Added a simultaneous PUT and DELETE test. Exactly one write succeeded, the other returned 409 and the database matched the winner. |
| Check calendar filtering | Traced how closed applications are kept in storage and excluded from open deadlines. | Compared Calendar.jsx with the selected-day filter in main.jsx. Both exclude closed applications, while the unfiltered list keeps them searchable. |
| Review leap years | Suggested checking the century exception to the four-year rule. | Added an HTTP test. February 29 succeeded in 2000 and returned 400 in 2100. March 1, 2100 succeeded. |
