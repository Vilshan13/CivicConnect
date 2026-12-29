# Local setup

## Prerequisites

- .NET SDK supporting the project's `net11.0` target
- Node.js 20.19+ in the 20.x line or 22.12+ and npm, as required by the installed Vite version
- A running PostgreSQL instance
- The Entity Framework CLI (`dotnet ef`) compatible with the project's EF Core version

If the CLI is not installed, install the matching version with `dotnet tool install --global dotnet-ef --version 11.0.0`.

## Prepare the server

From the project root, enter the server directory.

~~~sh
cd server
dotnet restore
~~~

Create a PostgreSQL database for the project, or use an existing development database. Set the connection string to match your local PostgreSQL instance. The development settings include a local example that may need changing. You can override it with the .NET local configuration store.

~~~sh
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=civicconnect_db;Username=YOUR_DB_USER;Password=YOUR_DB_PASSWORD"
~~~

For a fresh development database, configure the initial administrator and officer accounts if you need to use their dashboards. Replace the example values with your own. These settings create accounts only when the email is not already present. Changing the configured password does not reset an existing account.

~~~sh
dotnet user-secrets set "AdministratorSeed:Email" "admin@example.test"
dotnet user-secrets set "AdministratorSeed:Password" "YOUR_ADMIN_PASSWORD"
dotnet user-secrets set "OfficerSeed:Email" "officer@example.test"
dotnet user-secrets set "OfficerSeed:Password" "YOUR_OFFICER_PASSWORD"
~~~

Apply the database migrations, then start the API.

~~~sh
dotnet ef database update
dotnet run --launch-profile http
~~~

The HTTP launch profile listens on http://localhost:5257. On first startup with empty lookup tables, the application adds the initial categories and Colombo pilot areas. It also creates the application roles if they are missing.

## Start the client

Open a second terminal at the project root.

~~~sh
cd client
npm ci
npm run dev
~~~

Open the URL printed by Vite, usually http://localhost:5173. Vite may choose another port if that one is occupied. Keep both terminals running. The client forwards API and uploaded-photo requests to the local server.

## Build checks

~~~sh
cd client
npm run build
~~~

From the server directory in a separate terminal, run `dotnet build`.

## Common local issues

- If the page opens but data does not load, check that the API terminal shows it is listening on port 5257.
- If the API fails at startup, check that PostgreSQL is running, the connection details match your database and migrations have been applied.
- If a seeded account cannot sign in, check whether the email already existed before the seed settings were added. Existing passwords are unchanged by startup.
- If location is unavailable, use the map or coordinate fields. Browser location requires permission and a supported browser context.
