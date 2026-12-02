import { useEffect, useState } from 'react'

const statuses = ['Under Review', 'Assigned', 'In Progress', 'Resolved']
const priorities = ['Low', 'Normal', 'High']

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
  const [officers, setOfficers] = useState([])
  const [departmentName, setDepartmentName] = useState('')
  const [departmentDescription, setDepartmentDescription] = useState('')
  const [savingDepartment, setSavingDepartment] = useState(false)
  const [departmentNotice, setDepartmentNotice] = useState('')
  const [departmentError, setDepartmentError] = useState('')
  const isAdministrator = session.roles?.includes('Administrator') ?? false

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

      setDepartments(departmentData.filter((department) => department.isActive !== false))
      setOfficers(officerData)
    } catch (loadError) {
      setOptionsError(loadError.message || 'Could not load assignment options.')
    }
  }

  useEffect(() => {
    loadAssignmentOptions()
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

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="CivicConnect home">
          <span className="brand-mark">C</span>
          <span>Civic<span className="brand-light">Connect</span></span>
        </a>
        <div className="dashboard-account">
          <span className="header-note"><span className="live-dot" /> Signed in: {session.email}</span>
          <button type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>

      <main id="top">
        <section className="intro">
          <p className="eyebrow">CivicConnect staff</p>
          <h1>{isAdministrator ? 'Administration' : 'Officer dashboard'}<br /><span>Community reports.</span></h1>
          <p className="intro-copy">Review reports, assign the responsible team, and keep citizens informed.</p>
        </section>

        {isAdministrator && (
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

            {departments.length > 0 && (
              <ul className="department-list">
                {departments.map((department) => (
                  <li key={department.id}>
                    <strong>{department.name}</strong>
                    {department.description && <span>{department.description}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="panel reports-panel officer-panel" aria-labelledby="officer-reports-title">
          <div className="panel-heading reports-heading">
            <div>
              <p className="eyebrow">Reports across the community</p>
              <h2 id="officer-reports-title">All reports</h2>
            </div>
            <span className="report-count">{reports.length} total</span>
          </div>

          {notice && <div className="notice success" role="status">{notice}</div>}
          {(error || saveError || optionsError) && (
            <div className="notice error" role="alert">{saveError || optionsError || error}</div>
          )}

          {loading ? (
            <p className="empty-state">Loading reports…</p>
          ) : reports.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">＋</span>
              <strong>No reports yet</strong>
              <span>Citizen reports will show up here.</span>
            </div>
          ) : (
            <div className="report-list">
              {reports.map((report) => {
                const draft = { ...reportDraft(report), ...drafts[report.id] }

                return (
                  <article className="report-card officer-report-card" key={report.id}>
                    <div className="report-card-top">
                      <span className="category-tag">{report.category}</span>
                      <span className={`status-tag status-${report.status.toLowerCase().replaceAll(' ', '-')}`}>
                        {report.status}
                      </span>
                    </div>
                    {report.photoPath && (
                      <img className="report-photo" src={report.photoPath} alt={`Photo for ${report.title}`} loading="lazy" />
                    )}
                    <h3>{report.title}</h3>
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

                    <div className="officer-update assignment-controls">
                      <h3>Department and priority</h3>
                      <div className="assignment-grid">
                        <label>
                          Department
                          <select
                            value={draft.departmentId}
                            onChange={(event) => updateDraft(report, 'departmentId', event.target.value)}
                          >
                            <option value="">Unassigned</option>
                            {departments.map((department) => (
                              <option key={department.id} value={department.id}>{department.name}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Officer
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
                      <button
                        className="secondary-action"
                        type="button"
                        disabled={savingAssignmentId === report.id}
                        onClick={() => saveAssignment(report)}
                      >
                        {savingAssignmentId === report.id ? 'Saving…' : 'Save assignment'}
                      </button>
                    </div>

                    <div className="officer-update">
                      <label>
                        Update status
                        <select
                          value={draft.status}
                          onChange={(event) => updateDraft(report, 'status', event.target.value)}
                        >
                          {statuses.map((status) => <option key={status}>{status}</option>)}
                        </select>
                      </label>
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
                        disabled={savingReportId === report.id}
                        onClick={() => saveStatus(report)}
                      >
                        {savingReportId === report.id ? 'Saving…' : 'Save status update'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer"><span>CivicConnect</span><span>Local issues, visible progress.</span></footer>
    </div>
  )
}
