# System architecture

## Components

~~~mermaid
flowchart LR
    U[Citizen, officer or administrator] --> C[React client]
    C --> M[Leaflet map and OpenStreetMap tiles]
    C -->|API requests| V[Vite development proxy]
    V --> A[ASP.NET Core API]
    A --> E[Entity Framework Core and Identity]
    E --> D[(PostgreSQL)]
    A --> F[Local photo uploads]
    V -->|Photo requests| F
~~~

In local development, Vite forwards `/api` and `/uploads` to the API. The API stores report and account data in PostgreSQL. Uploaded photos are served from the server's local uploads directory. The map uses external OpenStreetMap tiles.

## Main data relationships

~~~mermaid
erDiagram
    USER ||--o{ USER_ROLE : has
    ROLE ||--o{ USER_ROLE : includes
    USER o|--o{ REPORT : submits
    USER o|--o{ REPORT : handles
    DEPARTMENT o|--o{ REPORT : receives
    REPORT ||--o{ STATUS_HISTORY : records
    USER ||--o{ CITIZEN_NOTIFICATION : receives
    REPORT ||--o{ CITIZEN_NOTIFICATION : triggers
    REPORT {
        int Id PK
        string CitizenId FK
        string AssignedOfficerId FK
        int DepartmentId FK
        string Title
        string Category
        string AreaName
        string Priority
        string Status
    }
    DEPARTMENT {
        int Id PK
        string Name
        bool IsActive
    }
    ISSUE_CATEGORY {
        int Id PK
        string Name
        bool IsActive
    }
    PILOT_AREA {
        int Id PK
        string Name
        bool IsActive
    }
~~~

The diagram uses simplified names for Identity tables and entities. A report can have a citizen, department and assigned officer. The two user-to-report relationships represent the citizen and assigned officer respectively. Status history and notifications are stored separately.

Issue categories and pilot areas are managed lookup lists. Reports store their selected category and area names as text, so the diagram does not show foreign keys to those lists. Deactivating an entry removes it from new selections while existing reports retain their names.

## Reporting workflow

1. A citizen signs in or registers and submits a report with a category, area and location.
2. The API saves the report with Submitted status and a history entry.
3. An administrator selects a department, officer and priority and saves the assignment.
4. The assigned officer sees the report on their dashboard and can update its status with an optional note.
5. The citizen can view the report history and notifications and mark notifications as read.

Priority values are Low, Normal and High. Status updates include Under Review, Assigned, In Progress and Resolved.
