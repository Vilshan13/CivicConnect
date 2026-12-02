import { useState } from 'react'

const statuses = ['Under Review', 'Assigned', 'In Progress', 'Resolved']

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
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')

  function updateDraft(report, field, value) {
    setDrafts((current) => ({
      ...current,
      [report.id]: {
        status: report.status,
        note: '',
        ...current[report.id],
        [field]: value,
      },
    }))
  }

  async function saveStatus(report) {
    const draft = drafts[report.id] ?? { status: report.status, note: '' }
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

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(data?.message || 'Could not update this report.')
      }

      setNotice(`Report #${report.id} status updated.`)
      setDrafts((current) => ({
        ...current,
        [report.id]: { status: data.status, note: '' },
      }))
      await onRefresh()
    } catch (updateError) {
      setSaveError(updateError.message || 'Could not update this report.')
    } finally {
      setSavingReportId(null)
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
          <h1>Officer dashboard<br /><span>Community reports.</span></h1>
          <p className="intro-copy">Review submitted issues and keep citizens informed as work progresses.</p>
        </section>

        <section className="panel reports-panel officer-panel" aria-labelledby="officer-reports-title">
          <div className="panel-heading reports-heading">
            <div>
              <p className="eyebrow">Reports across the community</p>
              <h2 id="officer-reports-title">All reports</h2>
            </div>
            <span className="report-count">{reports.length} total</span>
          </div>

          {notice && <div className="notice success" role="status">{notice}</div>}
          {(error || saveError) && <div className="notice error" role="alert">{saveError || error}</div>}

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
                const draft = drafts[report.id] ?? { status: report.status, note: '' }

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
