# Functional test report

## Scope

The following checks were performed against a temporary local API and PostgreSQL database with a Vite client. The temporary database was removed after the checks. The existing project database was not used for the test data.

## Results

| Area | Check | Result |
| --- | --- | --- |
| Builds | Client production build and server build | Passed |
| Accounts | Citizen registration and administrator sign-in | Passed |
| Administration | Grant officer access and delete a citizen account | Passed |
| Reference data | Create and deactivate departments, categories and pilot areas | Passed |
| Reports | Submit reports with and without a photo and retrieve the photo | Passed |
| Assignment | Save department, officer and priority | Passed |
| Officer workflow | View assigned reports and update status to In Progress and Resolved | Passed |
| Citizen updates | View status history and notifications, then mark a notification read | Passed |
| Browser navigation | Open the four admin pages and return to the dashboard | Passed |
| Browser reports | Expand and collapse report details, use the report filter and view the citizen form | Passed |
| Location | Enter coordinates and use the map manually | Passed |
| Device GPS | Obtain a real device location | Not verified |

## Notes

The browser check found that a Submitted report could show an unsuitable initial status selection. The selector now shows the current status as a disabled option until a valid update is selected. The revised behavior was checked in the browser.

Real device GPS was not verified because location permission was unavailable in the test session. Check it on the intended device with browser location permission enabled.

## Repeatable demonstration checklist

1. Start the API and client using the [setup guide](setup.md).
2. Register a citizen, submit a report and confirm it appears in recent reports.
3. As administrator, assign a department, officer and priority.
4. As the assigned officer, change the status and add a note.
5. As the citizen, refresh updates and mark the notification read.
6. Record screenshots of the report form, assignment, officer status and citizen update for the final project submission.

These results cover the functional checks above. They do not establish performance under load or production readiness.
