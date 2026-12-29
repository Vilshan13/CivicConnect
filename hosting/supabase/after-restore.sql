-- Run once in the Supabase SQL Editor after restoring the local
-- CivicConnect dump (or after EF Core migrations first create the tables).
--
-- CivicConnect does not use the Supabase Data API or Supabase Auth. The
-- ASP.NET Core server connects directly to PostgreSQL and manages its own
-- Identity users. Enabling row level security with no public policies keeps
-- these tables from being exposed through the Data API, while the server's
-- direct database connection continues to work.

alter table public."AspNetRoleClaims" enable row level security;
alter table public."AspNetRoles" enable row level security;
alter table public."AspNetUserClaims" enable row level security;
alter table public."AspNetUserLogins" enable row level security;
alter table public."AspNetUserRoles" enable row level security;
alter table public."AspNetUserTokens" enable row level security;
alter table public."AspNetUsers" enable row level security;
alter table public."CitizenNotifications" enable row level security;
alter table public."Departments" enable row level security;
alter table public."IssueCategories" enable row level security;
alter table public."PilotAreas" enable row level security;
alter table public."ReportStatusHistories" enable row level security;
alter table public."Reports" enable row level security;
alter table public."__EFMigrationsHistory" enable row level security;
