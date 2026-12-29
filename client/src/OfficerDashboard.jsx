import { useEffect, useState } from 'react'

const statuses = ['Under Review', 'Assigned', 'In Progress', 'Resolved']
const priorities = ['Low', 'Normal', 'High']
const adminPages = [
  { key: 'users', title: 'Manage users and roles' },
  { key: 'departments', title: 'Manage departments' },
  { key: 'categories', title: 'Manage issue categories' },
  { key: 'areas', title: 'Manage pilot areas' },
]

function getDashboardPage() {
  const match = window.location.hash.match(/^#\/admin\/(users|departments|categories|areas)$/)
  return match?.[1] || 'dashboard'
}

function reportDraft(report) {
  return {
    status: report.status,
    note: '',
    departmentId: report.departmentId ? String(report.departmentId) : '',
    assignedOfficerId: report.assignedOfficerId || '',
    priority: priorities.includes(report.priority) ? report.priority : 'Normal',
  }
}

async function readResponse(response, fallbackMessage) {
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.message || fallbackMessage)
  return data
}

export default function OfficerDashboard({
  session,
  reports,
  loading,
  error,
  onRefresh,
  onSignOut,
}) {
  const [drafts, setDrafts] = useState({})
  const [savingReportId, setSavingReportId] = useState(null)
  const [savingAssignmentId, setSavingAssignmentId] = useState(null)
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [optionsError, setOptionsError] = useState('')
  const [departments, setDepartments] = useState([])
  const [adminDepartments, setAdminDepartments] = useState([])
  const [officers, setOfficers] = useState([])
  const [departmentName, setDepartmentName] = useState('')
  const [departmentDescription, setDepartmentDescription] = useState('')
  const [savingDepartment, setSavingDepartment] = useState(false)
  const [departmentNotice, setDepartmentNotice] = useState('')
  const [departmentError, setDepartmentError] = useState('')
  const [togglingDepartmentId, setTogglingDepartmentId] = useState(null)
  const [issueCategories, setIssueCategories] = useState([])
  const [issueCategoryName, setIssueCategoryName] = useState('')
  const [savingIssueCategory, setSavingIssueCategory] = useState(false)
  const [togglingIssueCategoryId, setTogglingIssueCategoryId] = useState(null)
  const [issueCategoryNotice, setIssueCategoryNotice] = useState('')
  const [issueCategoryError, setIssueCategoryError] = useState('')
  const [pilotAreas, setPilotAreas] = useState([])
  const [pilotAreaName, setPilotAreaName] = useState('')
  const [savingPilotArea, setSavingPilotArea] = useState(false)
  const [togglingPilotAreaId, setTogglingPilotAreaId] = useState(null)
  const [pilotAreaNotice, setPilotAreaNotice] = useState('')
  const [pilotAreaError, setPilotAreaError] = useState('')
  const [adminUsers, setAdminUsers] = useState([])
  const [adminUsersError, setAdminUsersError] = useState('')
  const [updatingAdminUserId, setUpdatingAdminUserId] = useState(null)
  const [deletingAdminUserId, setDeletingAdminUserId] = useState(null)
  const [adminUsersNotice, setAdminUsersNotice] = useState('')
  const [reportFilters, setReportFilters] = useState({ status: '', category: '', area: '', priority: '' })
  const [dashboardPage, setDashboardPage] = useState(getDashboardPage)
  const isAdministrator = session.roles?.includes('Administrator') ?? false
  const activePage = isAdministrator ? dashboardPage : 'dashboard'
  const dashboardStatuses = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved']
  const reportStatuses = [...new Set([...dashboardStatuses, ...reports.map((report) => report.status)])]
  const reportCategories = [...new Set(reports.map((report) => report.category).filter(Boolean))].sort()
  const reportAreas = [...new Set(reports.map((report) => report.areaName).filter(Boolean))].sort()
  const countReports = (predicate) => reports.filter(predicate).length
  const filteredReports = reports.filter((report) => (
    (!reportFilters.status || report.status === reportFilters.status)
    && (!reportFilters.category || report.category === reportFilters.category)
    && (!reportFilters.area || report.areaName === reportFilters.area)
    && (!reportFilters.priority || (report.priority || 'Normal') === reportFilters.priority)
  ))
  const hasActiveFilters = Object.values(reportFilters).some(Boolean)

  useEffect(() => {
    function handlePageChange() {
      setDashboardPage(getDashboardPage())
      window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', handlePageChange)
    return () => window.removeEventListener('hashchange', handlePageChange)
  }, [])

  function clearReportFilters() {
    setReportFilters({ status: '', category: '', area: '', priority: '' })
  }

  async function loadAssignmentOptions() {
    setOptionsError('')

    try {
      const departmentEndpoint = isAdministrator
        ? '/api/admin/departments'
        : '/api/officer/departments'
      const headers = { Authorization: `Bearer ${session.accessToken}` }
      const [departmentResponse, officerResponse] = await Promise.all([
        fetch(departmentEndpoint, { headers }),
        fetch('/api/officer/officers', { headers }),
      ])

      const [departmentData, officerData] = await Promise.all([
        readResponse(departmentResponse, 'Could not load departments.'),
        readResponse(officerResponse, 'Could not load officers.'),
      ])

      if (isAdministrator) setAdminDepartments(departmentData)
      setDepartments(departmentData.filter((department) => department.isActive !== false))
      setOfficers(officerData)
    } catch (loadError) {
      setOptionsError(loadError.message || 'Could not load assignment options.')
    }
  }

  useEffect(() => {
    loadAssignmentOptions()
  }, [session.accessToken, isAdministrator])

  async function loadIssueCategories() {
    try {
      const response = await fetch('/api/admin/categories', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      const data = await readResponse(response, 'Could not load issue categories.')
      setIssueCategories(data)
      setIssueCategoryError('')
    } catch (loadError) {
      setIssueCategoryError(loadError.message || 'Could not load issue categories.')
    }
  }

  useEffect(() => {
    if (isAdministrator) loadIssueCategories()
  }, [session.accessToken, isAdministrator])

  async function loadPilotAreas() {
    try {
      const response = await fetch('/api/admin/areas', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      const data = await readResponse(response, 'Could not load pilot areas.')
      setPilotAreas(data)
      setPilotAreaError('')
    } catch (loadError) {
      setPilotAreaError(loadError.message || 'Could not load pilot areas.')
    }
  }

  useEffect(() => {
    if (isAdministrator) loadPilotAreas()
  }, [session.accessToken, isAdministrator])

  async function loadAdminUsers() {
    try {
      const response = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      const data = await readResponse(response, 'Could not load users.')
      setAdminUsers(data)
      setAdminUsersError('')
    } catch (loadError) {
      setAdminUsersError(loadError.message || 'Could not load users.')
    }
  }

  useEffect(() => {
    if (isAdministrator) loadAdminUsers()
  }, [session.accessToken, isAdministrator])

  function updateDraft(report, field, value) {
    setDrafts((current) => ({
      ...current,
      [report.id]: {
        ...reportDraft(report),
        ...current[report.id],
        [field]: value,
      },
    }))
  }

  async function saveStatus(report) {
    const draft = { ...reportDraft(report), ...drafts[report.id] }
    setSavingReportId(report.id)
    setNotice('')
    setSaveError('')

    try {
      const response = await fetch(`/api/reports/${report.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          status: draft.status,
          note: draft.note.trim() || null,
        }),
      })

      const data = await readResponse(response, 'Could not update this report.')
      setNotice(`Report #${report.id} status updated.`)
      setDrafts((current) => ({
        ...current,
        [report.id]: {
          ...reportDraft(report),
          ...current[report.id],
          status: data.status,
          note: '',
        },
      }))
      await onRefresh()
    } catch (updateError) {
      setSaveError(updateError.message || 'Could not update this report.')
    } finally {
      setSavingReportId(null)
    }
  }

  async function saveAssignment(report) {
    const draft = { ...reportDraft(report), ...drafts[report.id] }
    setSavingAssignmentId(report.id)
    setNotice('')
    setSaveError('')

    try {
      const response = await fetch(`/api/reports/${report.id}/assignment`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          departmentId: draft.departmentId ? Number(draft.departmentId) : null,
          assignedOfficerId: draft.assignedOfficerId || null,
          priority: draft.priority,
        }),
      })

      const data = await readResponse(response, 'Could not save this assignment.')
      setNotice(`Report #${report.id} assignment saved.`)
      setDrafts((current) => ({
        ...current,
        [report.id]: {
          ...reportDraft(report),
          ...current[report.id],
          departmentId: data.departmentId ? String(data.departmentId) : '',
          assignedOfficerId: data.assignedOfficerId || '',
          priority: data.priority,
        },
      }))
      await onRefresh()
    } catch (assignmentError) {
      setSaveError(assignmentError.message || 'Could not save this assignment.')
    } finally {
      setSavingAssignmentId(null)
    }
  }

  async function createDepartment(event) {
    event.preventDefault()
    setSavingDepartment(true)
    setDepartmentNotice('')
    setDepartmentError('')

    try {
      const response = await fetch('/api/admin/departments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          name: departmentName.trim(),
          description: departmentDescription.trim() || null,
        }),
      })

      const createdDepartment = await readResponse(response, 'Could not create this department.')
      setDepartmentName('')
      setDepartmentDescription('')
      setDepartmentNotice(`${createdDepartment.name} department added.`)
      await loadAssignmentOptions()
    } catch (createError) {
      setDepartmentError(createError.message || 'Could not create this department.')
    } finally {
      setSavingDepartment(false)
    }
  }

  async function toggleDepartment(department) {
    setTogglingDepartmentId(department.id)
    setDepartmentNotice('')
    setDepartmentError('')

    try {
      const response = await fetch(`/api/admin/departments/${department.id}/active`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ isActive: !department.isActive }),
      })
      const updatedDepartment = await readResponse(response, 'Could not update this department.')
      setDepartmentNotice(`${updatedDepartment.name} ${updatedDepartment.isActive ? 'activated' : 'deactivated'}.`)
      await loadAssignmentOptions()
    } catch (updateError) {
      setDepartmentError(updateError.message || 'Could not update this department.')
    } finally {
      setTogglingDepartmentId(null)
    }
  }

  async function createIssueCategory(event) {
    event.preventDefault()
    setSavingIssueCategory(true)
    setIssueCategoryNotice('')
    setIssueCategoryError('')

    try {
      const response = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ name: issueCategoryName.trim() }),
      })
      const createdCategory = await readResponse(response, 'Could not create this category.')
      setIssueCategoryName('')
      setIssueCategoryNotice(`${createdCategory.name} category added.`)
      await loadIssueCategories()
    } catch (createError) {
      setIssueCategoryError(createError.message || 'Could not create this category.')
    } finally {
      setSavingIssueCategory(false)
    }
  }

  async function toggleIssueCategory(category) {
    setTogglingIssueCategoryId(category.id)
    setIssueCategoryNotice('')
    setIssueCategoryError('')

    try {
      const response = await fetch(`/api/admin/categories/${category.id}/active`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ isActive: !category.isActive }),
      })
      const updatedCategory = await readResponse(response, 'Could not update this category.')
      setIssueCategoryNotice(`${updatedCategory.name} ${updatedCategory.isActive ? 'activated' : 'deactivated'}.`)
      await loadIssueCategories()
    } catch (updateError) {
      setIssueCategoryError(updateError.message || 'Could not update this category.')
    } finally {
      setTogglingIssueCategoryId(null)
    }
  }

  async function createPilotArea(event) {
    event.preventDefault()
    setSavingPilotArea(true)
    setPilotAreaNotice('')
    setPilotAreaError('')

    try {
      const response = await fetch('/api/admin/areas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ name: pilotAreaName.trim() }),
      })
      const createdArea = await readResponse(response, 'Could not create this pilot area.')
      setPilotAreaName('')
      setPilotAreaNotice(`${createdArea.name} added to pilot areas.`)
      await loadPilotAreas()
    } catch (createError) {
      setPilotAreaError(createError.message || 'Could not create this pilot area.')
    } finally {
      setSavingPilotArea(false)
    }
  }

  async function togglePilotArea(area) {
    setTogglingPilotAreaId(area.id)
    setPilotAreaNotice('')
    setPilotAreaError('')

    try {
      const response = await fetch(`/api/admin/areas/${area.id}/active`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ isActive: !area.isActive }),
      })
      const updatedArea = await readResponse(response, 'Could not update this pilot area.')
      setPilotAreaNotice(`${updatedArea.name} ${updatedArea.isActive ? 'activated' : 'deactivated'}.`)
      await loadPilotAreas()
    } catch (updateError) {
      setPilotAreaError(updateError.message || 'Could not update this pilot area.')
    } finally {
      setTogglingPilotAreaId(null)
    }
  }

  async function toggleOfficerAccess(account) {
    const enabled = !account.roles.includes('Officer')
    setUpdatingAdminUserId(account.id)
    setAdminUsersNotice('')
    setAdminUsersError('')

    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(account.id)}/officer-access`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ enabled }),
      })
      const updatedAccount = await readResponse(response, 'Could not update this user role.')
      setAdminUsers((current) => current.map((item) => (
        item.id === updatedAccount.id ? { ...item, roles: updatedAccount.roles } : item
      )))
      setAdminUsersNotice(`${updatedAccount.email} ${enabled ? 'now has' : 'no longer has'} Officer access.`)
    } catch (updateError) {
      setAdminUsersError(updateError.message || 'Could not update this user role.')
    } finally {
      setUpdatingAdminUserId(null)
    }
  }

  async function deleteCitizenAccount(account) {
    const confirmed = window.confirm(
      `Delete ${account.email || 'this citizen account'}? Their reports will remain without the account link, and any reports assigned to them will become unassigned.`,
    )
    if (!confirmed) return

    setDeletingAdminUserId(account.id)
    setAdminUsersNotice('')
    setAdminUsersError('')

    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(account.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      await readResponse(response, 'Could not delete this citizen account.')
      setAdminUsers((current) => current.filter((item) => item.id !== account.id))
      setAdminUsersNotice(`${account.email || 'Citizen account'} deleted.`)
      await onRefresh()
    } catch (deleteError) {
      setAdminUsersError(deleteError.message || 'Could not delete this citizen account.')
    } finally {
      setDeletingAdminUserId(null)
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#/dashboard" aria-label="CivicConnect home">
          <span className="brand-mark">C</span>
          <span>Civic<span className="brand-light">Connect</span></span>
        </a>
        <div className="dashboard-account">
          <span className="header-note"><span className="live-dot" /> Signed in: {session.email}</span>
          <button type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      <main id="top">
        {activePage === 'dashboard' ? (
          <>
            <section className="intro">
              <p className="eyebrow">CivicConnect staff</p>
              <h1>{isAdministrator ? 'Administration' : 'Officer dashboard'}<br /><span>Community reports.</span></h1>
              <p className="intro-copy">
                {isAdministrator
                  ? 'Review all reports, assign them to the right officer, and keep citizens informed.'
                  : 'Review the reports assigned to your account and keep citizens informed.'}
              </p>
            </section>
            {isAdministrator && (
              <nav className="admin-page-nav" aria-label="Administrator tools">
                {adminPages.map((page) => (
                  <a key={page.key} href={`#/admin/${page.key}`}>{page.title}</a>
                ))}
              </nav>
            )}
          </>
        ) : (
          <div className="admin-page-back">
            <a href="#/dashboard"><span aria-hidden="true">←</span> Back to dashboard</a>
          </div>
        )}

        {isAdministrator && activePage === 'users' && (
          <section className="panel department-admin-panel admin-users-panel" aria-labelledby="admin-users-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Administrator tools</p>
                <h2 id="admin-users-title">Manage users and roles</h2>
              </div>
              <span className="report-count">{adminUsers.length} users</span>
            </div>

            <p className="admin-users-help">
              Registered users appear here. Grant Officer access to let a user review and update reports.
              Role changes require a fresh sign-in. Citizen accounts can also be deleted here; their reports stay in the system without that account link. Administrator access is protected.
            </p>
            {adminUsersNotice && <div className="notice success" role="status">{adminUsersNotice}</div>}
            {adminUsersError && <div className="notice error" role="alert">{adminUsersError}</div>}

            {adminUsers.length === 0 && !adminUsersError ? (
              <p className="empty-state">Loading users…</p>
            ) : (
              <ul className="admin-user-list">
                {adminUsers.map((account) => (
                  <li key={account.id} className="admin-user-item">
                    <div className="admin-user-info">
                      <strong>{account.email || 'No email address'}</strong>
                      <div className="user-role-list" aria-label="Account roles">
                        {account.roles.map((role) => (
                          <span className={`user-role role-${role.toLowerCase()}`} key={role}>{role}</span>
                        ))}
                      </div>
                    </div>
                    {account.isAdministrator ? (
                      <span className="protected-role">Administrator protected</span>
                    ) : (
                      <div className="admin-user-actions">
                        <button
                          className="secondary-action"
                          type="button"
                          disabled={updatingAdminUserId === account.id || deletingAdminUserId === account.id}
                          onClick={() => toggleOfficerAccess(account)}
                        >
                          {updatingAdminUserId === account.id
                            ? 'Saving…'
                            : account.roles.includes('Officer') ? 'Remove Officer role' : 'Grant Officer role'}
                        </button>
                        {account.roles.includes('Citizen') && (
                          <button
                            className="danger-action"
                            type="button"
                            disabled={updatingAdminUserId === account.id || deletingAdminUserId === account.id}
                            onClick={() => deleteCitizenAccount(account)}
                          >
                            {deletingAdminUserId === account.id ? 'Deleting…' : 'Delete citizen account'}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {isAdministrator && activePage === 'departments' && (
          <section className="panel department-admin-panel" aria-labelledby="department-admin-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Administrator tools</p>
                <h2 id="department-admin-title">Manage departments</h2>
              </div>
              <span className="report-count">{departments.length} active</span>
            </div>

            {departmentNotice && <div className="notice success" role="status">{departmentNotice}</div>}
            {departmentError && <div className="notice error" role="alert">{departmentError}</div>}

            <form className="department-form" onSubmit={createDepartment}>
              <label>
                Department name
                <input
                  value={departmentName}
                  onChange={(event) => setDepartmentName(event.target.value)}
                  maxLength="100"
                  placeholder="e.g. Roads and maintenance"
                  required
                />
              </label>
              <label>
                Description (optional)
                <input
                  value={departmentDescription}
                  onChange={(event) => setDepartmentDescription(event.target.value)}
                  maxLength="500"
                  placeholder="What this team handles"
                />
              </label>
              <button className="submit-button" type="submit" disabled={savingDepartment}>
                {savingDepartment ? 'Adding…' : 'Add department'}
              </button>
            </form>

            {adminDepartments.length > 0 && (
              <ul className="department-list">
                {adminDepartments.map((department) => (
                  <li key={department.id}>
                    <div className="department-item-details">
                      <div className="category-admin-name">
                        <strong>{department.name}</strong>
                        <span className={department.isActive ? 'category-state active' : 'category-state'}>
                          {department.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      {department.description && <span>{department.description}</span>}
                    </div>
                    <button
                      className="secondary-action"
                      type="button"
                      disabled={togglingDepartmentId === department.id}
                      onClick={() => toggleDepartment(department)}
                    >
                      {togglingDepartmentId === department.id
                        ? 'Saving…'
                        : department.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {isAdministrator && activePage === 'categories' && (
          <section className="panel department-admin-panel category-admin-panel" aria-labelledby="category-admin-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Administrator tools</p>
                <h2 id="category-admin-title">Manage issue categories</h2>
              </div>
              <span className="report-count">{issueCategories.filter((category) => category.isActive).length} active</span>
            </div>

            {issueCategoryNotice && <div className="notice success" role="status">{issueCategoryNotice}</div>}
            {issueCategoryError && <div className="notice error" role="alert">{issueCategoryError}</div>}

            <form className="category-form" onSubmit={createIssueCategory}>
              <label>
                Category name
                <input
                  value={issueCategoryName}
                  onChange={(event) => setIssueCategoryName(event.target.value)}
                  maxLength="80"
                  placeholder="e.g. Water supply"
                  required
                />
              </label>
              <button className="submit-button" type="submit" disabled={savingIssueCategory}>
                {savingIssueCategory ? 'Adding…' : 'Add category'}
              </button>
            </form>

            {issueCategories.length > 0 && (
              <ul className="department-list category-list">
                {issueCategories.map((category) => (
                  <li key={category.id}>
                    <div className="category-admin-name">
                      <strong>{category.name}</strong>
                      <span className={category.isActive ? 'category-state active' : 'category-state'}>
                        {category.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <button
                      className="secondary-action"
                      type="button"
                      disabled={togglingIssueCategoryId === category.id}
                      onClick={() => toggleIssueCategory(category)}
                    >
                      {togglingIssueCategoryId === category.id
                        ? 'Saving…'
                        : category.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {isAdministrator && activePage === 'areas' && (
          <section className="panel department-admin-panel category-admin-panel" aria-labelledby="pilot-area-admin-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Administrator tools</p>
                <h2 id="pilot-area-admin-title">Manage pilot areas</h2>
              </div>
              <span className="report-count">{pilotAreas.filter((area) => area.isActive).length} active</span>
            </div>

            {pilotAreaNotice && <div className="notice success" role="status">{pilotAreaNotice}</div>}
            {pilotAreaError && <div className="notice error" role="alert">{pilotAreaError}</div>}

            <form className="category-form" onSubmit={createPilotArea}>
              <label>
                Pilot area name
                <input
                  value={pilotAreaName}
                  onChange={(event) => setPilotAreaName(event.target.value)}
                  maxLength="100"
                  placeholder="e.g. Colombo 16"
                  required
                />
              </label>
              <button className="submit-button" type="submit" disabled={savingPilotArea}>
                {savingPilotArea ? 'Adding…' : 'Add pilot area'}
              </button>
            </form>

            {pilotAreas.length > 0 && (
              <ul className="department-list category-list">
                {pilotAreas.map((area) => (
                  <li key={area.id}>
                    <div className="category-admin-name">
                      <strong>{area.name}</strong>
                      <span className={area.isActive ? 'category-state active' : 'category-state'}>
                        {area.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <button
                      className="secondary-action"
                      type="button"
                      disabled={togglingPilotAreaId === area.id}
                      onClick={() => togglePilotArea(area)}
                    >
                      {togglingPilotAreaId === area.id
                        ? 'Saving…'
                        : area.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activePage === 'dashboard' && <section className="panel reports-panel officer-panel" aria-labelledby="officer-reports-title">
          <div className="panel-heading reports-heading">
            <div>
              <p className="eyebrow">{isAdministrator ? 'Reports across the community' : 'Assigned to your account'}</p>
              <h2 id="officer-reports-title">{isAdministrator ? 'All reports' : 'Your assigned reports'}</h2>
            </div>
            <span className="report-count">{reports.length} total</span>
          </div>

          {notice && <div className="notice success" role="status">{notice}</div>}
          {(error || saveError || optionsError) && (
            <div className="notice error" role="alert">{saveError || optionsError || error}</div>
          )}

          <div className="dashboard-summary" aria-label="Report summaries">
            <div className="summary-card">
              <span>Total reports</span>
              <strong>{reports.length}</strong>
            </div>
            <div className="summary-card">
              <span>Submitted</span>
              <strong>{countReports((report) => report.status === 'Submitted')}</strong>
            </div>
            <div className="summary-card">
              <span>In progress</span>
              <strong>{countReports((report) => report.status === 'In Progress')}</strong>
            </div>
            <div className="summary-card">
              <span>Resolved</span>
              <strong>{countReports((report) => report.status === 'Resolved')}</strong>
            </div>
            <div className="summary-card summary-priority">
              <span>High priority</span>
              <strong>{countReports((report) => report.priority === 'High')}</strong>
            </div>
          </div>

          <details className="report-breakdown">
            <summary>Counts by status, category, and area</summary>
            <div className="breakdown-grid">
              <div>
                <h3>Status</h3>
                <ul>
                  {reportStatuses.map((status) => (
                    <li key={status}><span>{status}</span><strong>{countReports((report) => report.status === status)}</strong></li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Category</h3>
                {reportCategories.length ? (
                  <ul>
                    {reportCategories.map((category) => (
                      <li key={category}><span>{category}</span><strong>{countReports((report) => report.category === category)}</strong></li>
                    ))}
                  </ul>
                ) : <p className="field-hint">No category data yet.</p>}
              </div>
              <div>
                <h3>Area</h3>
                {reportAreas.length ? (
                  <ul>
                    {reportAreas.map((area) => (
                      <li key={area}><span>{area}</span><strong>{countReports((report) => report.areaName === area)}</strong></li>
                    ))}
                  </ul>
                ) : <p className="field-hint">No area data yet.</p>}
              </div>
            </div>
          </details>

          <div className="report-filters" aria-label="Filter reports">
            <label>
              Status
              <select value={reportFilters.status} onChange={(event) => setReportFilters((current) => ({ ...current, status: event.target.value }))}>
                <option value="">All statuses</option>
                {reportStatuses.map((status) => (
                  <option key={status} value={status}>{status} ({countReports((report) => report.status === status)})</option>
                ))}
              </select>
            </label>
            <label>
              Category
              <select value={reportFilters.category} onChange={(event) => setReportFilters((current) => ({ ...current, category: event.target.value }))}>
                <option value="">All categories</option>
                {reportCategories.map((category) => (
                  <option key={category} value={category}>{category} ({countReports((report) => report.category === category)})</option>
                ))}
              </select>
            </label>
            <label>
              Area
              <select value={reportFilters.area} onChange={(event) => setReportFilters((current) => ({ ...current, area: event.target.value }))}>
                <option value="">All areas</option>
                {reportAreas.map((area) => (
                  <option key={area} value={area}>{area} ({countReports((report) => report.areaName === area)})</option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select value={reportFilters.priority} onChange={(event) => setReportFilters((current) => ({ ...current, priority: event.target.value }))}>
                <option value="">All priorities</option>
                {priorities.map((priority) => (
                  <option key={priority} value={priority}>{priority} ({countReports((report) => (report.priority || 'Normal') === priority)})</option>
                ))}
              </select>
            </label>
            {hasActiveFilters && (
              <button className="secondary-action clear-filters" type="button" onClick={clearReportFilters}>
                Clear filters
              </button>
            )}
          </div>
          <p className="filter-result-count" aria-live="polite">
            Showing {filteredReports.length} of {reports.length} reports
          </p>

          {loading ? (
            <p className="empty-state">Loading reports…</p>
          ) : reports.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">＋</span>
              <strong>{isAdministrator ? 'No reports yet' : 'No reports assigned yet'}</strong>
              <span>{isAdministrator ? 'Citizen reports will show up here.' : 'When an administrator assigns you a report, it will appear here.'}</span>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="empty-state">
              <strong>No reports match these filters</strong>
              <span>Change a filter or clear them to see all reports.</span>
              <button className="secondary-action" type="button" onClick={clearReportFilters}>Clear filters</button>
            </div>
          ) : (
            <div className="report-list">
              {filteredReports.map((report) => {
                const draft = { ...reportDraft(report), ...drafts[report.id] }

                return (
                  <article className="report-card officer-report-card" key={report.id}>
                    <details className="staff-report-disclosure">
                      <summary><span>{report.title}</span></summary>
                      <div className="staff-report-content">
                    <div className="report-card-top">
                      <span className="category-tag">{report.category}</span>
                      <span className={`status-tag status-${report.status.toLowerCase().replaceAll(' ', '-')}`}>
                        {report.status}
                      </span>
                    </div>
                    {report.photoPath && (
                      <img className="report-photo" src={report.photoPath} alt={`Photo for ${report.title}`} loading="lazy" />
                    )}
                    <p className="report-description">{report.description}</p>
                    <div className="report-meta">
                      <span><span aria-hidden="true">⌖</span> {report.areaName}</span>
                      <span>#{report.id} · {new Date(report.createdAtUtc).toLocaleDateString('en-LK', { day: 'numeric', month: 'short' })}</span>
                    </div>

                    {report.statusHistory?.length > 0 && (
                      <details className="status-history">
                        <summary>Status history ({report.statusHistory.length})</summary>
                        <ul>
                          {report.statusHistory.map((entry) => (
                            <li key={entry.id}>
                              <strong>{entry.newStatus}</strong>
                              {entry.note && <span> — {entry.note}</span>}
                              <time>{new Date(entry.changedAtUtc).toLocaleString('en-LK')}</time>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}

                    {isAdministrator && (
                      <div className="officer-update assignment-controls">
                        <h3>Department and priority</h3>
                        <div className="assignment-grid department-priority-grid">
                          <label>
                            Department
                            <select
                              value={draft.departmentId}
                              onChange={(event) => updateDraft(report, 'departmentId', event.target.value)}
                            >
                              <option value="">Unassigned</option>
                              {draft.departmentId && !departments.some((department) => String(department.id) === draft.departmentId) && (
                                <option value={draft.departmentId}>
                                  {report.departmentName || 'Inactive department'} (inactive)
                                </option>
                              )}
                              {departments.map((department) => (
                                <option key={department.id} value={department.id}>{department.name}</option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Priority
                            <select
                              value={draft.priority}
                              onChange={(event) => updateDraft(report, 'priority', event.target.value)}
                            >
                              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
                            </select>
                          </label>
                        </div>
                        <p className="assignment-summary">
                          Current: {report.departmentName || 'No department'} · {report.assignedOfficerEmail || 'No officer'} · {report.priority || 'Normal'} priority
                        </p>
                      </div>
                    )}

                    <div className="officer-update">
                      <label>
                        Update status
                        <select
                          value={draft.status}
                          onChange={(event) => updateDraft(report, 'status', event.target.value)}
                        >
                          {!statuses.includes(draft.status) && (
                            <option value={draft.status} disabled>{draft.status}</option>
                          )}
                          {statuses.map((status) => <option key={status}>{status}</option>)}
                        </select>
                      </label>
                      {isAdministrator && (
                        <div className="officer-update assignment-controls officer-assignment-inline">
                          <label>
                            Assign officer
                            <select
                              value={draft.assignedOfficerId}
                              onChange={(event) => updateDraft(report, 'assignedOfficerId', event.target.value)}
                            >
                              <option value="">Unassigned</option>
                              {officers.map((officer) => (
                                <option key={officer.id} value={officer.id}>{officer.email}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            className="secondary-action"
                            type="button"
                            disabled={savingAssignmentId === report.id}
                            onClick={() => saveAssignment(report)}
                          >
                            {savingAssignmentId === report.id ? 'Saving…' : 'Save assignment'}
                          </button>
                        </div>
                      )}
                      <label>
                        Note for the citizen (optional)
                        <textarea
                          rows="2"
                          maxLength="500"
                          value={draft.note}
                          onChange={(event) => updateDraft(report, 'note', event.target.value)}
                          placeholder="Add a short progress update…"
                        />
                      </label>
                      <button
                        className="submit-button"
                        type="button"
                        disabled={savingReportId === report.id || !statuses.includes(draft.status)}
                        onClick={() => saveStatus(report)}
                      >
                        {savingReportId === report.id ? 'Saving…' : 'Save status update'}
                      </button>
                    </div>
                      </div>
                    </details>
                  </article>
                )
              })}
            </div>
          )}
        </section>}
      </main>

      <footer className="site-footer"><span>CivicConnect</span><span>Local issues, visible progress.</span></footer>
    </div>
  )
}
