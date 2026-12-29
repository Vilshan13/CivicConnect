# CivicConnect

CivicConnect is a community reporting application for submitting local issues and tracking council responses. Citizens submit reports, administrators manage reference data and assign work, and officers update their assigned reports.

## Features

- Citizen registration, report submission, optional photos and map location selection
- Report status history and citizen notifications
- Department, officer and priority assignment
- Separate administrator pages for users and roles, departments, issue categories and pilot areas
- Officer dashboard showing assigned reports
- Browser location selection with a manual map and coordinate alternative

## Project guide

- [Local setup](docs/setup.md)
- [System architecture and data model](docs/architecture.md)
- [User guide](docs/user-guide.md)
- [Functional test report](docs/test-report.md)
- [Hosting on Vercel](docs/hosting.md)

## Technology

The client uses React, Vite, Leaflet and OpenStreetMap tiles. The server uses ASP.NET Core, Entity Framework Core, ASP.NET Core Identity and PostgreSQL.

## Start locally

Follow the [setup guide](docs/setup.md) to prepare the database and account configuration. Start the API from `server` with `dotnet run` and the client from `client` with `npm run dev`. Open the address printed by Vite.
