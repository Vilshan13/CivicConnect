import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import AuthPanel from './AuthPanel'
import LocationPicker from './LocationPicker'
import OfficerDashboard from './OfficerDashboard'


const emptyForm = {
  title: '',
  description: '',
  category: '',
  areaName: '',
  latitude: '',
  longitude: '',
}

function App() {
  const [reports, setReports] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [maxPhotoSizeMb, setMaxPhotoSizeMb] = useState(5)
  const locationRequestRef = useRef(0)
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [locationError, setLocationError] = useState('')
  const [gpsMapTarget, setGpsMapTarget] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [categoriesError, setCategoriesError] = useState('')
  const [pilotAreas, setPilotAreas] = useState([])
  const [pilotAreasLoading, setPilotAreasLoading] = useState(false)
  const [pilotAreasError, setPilotAreasError] = useState('')
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [markingNotificationId, setMarkingNotificationId] = useState(null)
  const photoInputRef = useRef(null)
  const isOfficer = session?.roles?.some((role) =>
    ['Officer', 'Administrator'].includes(role),
  ) ?? false

  useEffect(() => {
    fetch('/api/app-config')
      .then((response) => response.ok ? response.json() : null)
      .then((config) => {
        if (config?.maxPhotoSizeMb) setMaxPhotoSizeMb(config.maxPhotoSizeMb)
      })
      .catch(() => {})
  }, [])

  const loadReports = useCallback(async () => {
  if (!session?.accessToken) return

  const endpoint = session.roles?.some((role) =>
    ['Officer', 'Administrator'].includes(role),
  )
    ? '/api/officer/reports'
    : '/api/reports'

  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  })

  if (!response.ok) {
    if (response.status === 401) throw new Error('Your sign-in expired. Please sign in again.')
    if (response.status === 403) throw new Error('This account cannot view these reports.')
    throw new Error('Could not load reports.')
  }
  setReports(await response.json())
}, [session?.accessToken, session?.roles])

  const loadNotifications = useCallback(async () => {
    if (!session?.accessToken || isOfficer) {
      setNotifications([])
      return
    }

    setNotificationsLoading(true)
    setNotificationsError('')

    try {
      const response = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })

      if (!response.ok) {
        if (response.status === 401) throw new Error('Your sign-in expired. Please sign in again.')
        throw new Error('Could not load notifications.')
      }

      setNotifications(await response.json())
    } catch (loadError) {
      setNotificationsError(loadError.message || 'Could not load notifications.')
    } finally {
      setNotificationsLoading(false)
    }
  }, [session?.accessToken, isOfficer])

  const loadCategories = useCallback(async () => {
    if (!session?.accessToken || isOfficer) return

    setCategoriesLoading(true)
    setCategoriesError('')

    try {
      const response = await fetch('/api/categories', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })

      if (!response.ok) {
        if (response.status === 401) throw new Error('Your sign-in expired. Please sign in again.')
        throw new Error('Could not load issue categories.')
      }

      const activeCategories = await response.json()
      setCategories(activeCategories)
      setForm((current) => ({
        ...current,
        category: activeCategories.some((category) => category.name === current.category)
          ? current.category
          : activeCategories[0]?.name || '',
      }))
    } catch (loadError) {
      setCategories([])
      setCategoriesError(loadError.message || 'Could not load issue categories.')
    } finally {
      setCategoriesLoading(false)
    }
  }, [session?.accessToken, isOfficer])

  const loadPilotAreas = useCallback(async () => {
    if (!session?.accessToken || isOfficer) return

    setPilotAreasLoading(true)
    setPilotAreasError('')

    try {
      const response = await fetch('/api/areas', {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })

      if (!response.ok) {
        if (response.status === 401) throw new Error('Your sign-in expired. Please sign in again.')
        throw new Error('Could not load pilot areas.')
      }

      const activeAreas = await response.json()
      setPilotAreas(activeAreas)
      setForm((current) => ({
        ...current,
        areaName: activeAreas.some((area) => area.name === current.areaName)
          ? current.areaName
          : activeAreas[0]?.name || '',
      }))
    } catch (loadError) {
      setPilotAreas([])
      setPilotAreasError(loadError.message || 'Could not load pilot areas.')
    } finally {
      setPilotAreasLoading(false)
    }
  }, [session?.accessToken, isOfficer])

 useEffect(() => {
  if (!session?.accessToken) return

  setLoading(true)
  loadReports()
    .catch(() => setError('Could not connect to CivicConnect. Check that the API is running.'))
    .finally(() => setLoading(false))
}, [loadReports, session?.accessToken])

  useEffect(() => {
    if (!session?.accessToken || isOfficer) {
      setNotifications([])
      return
    }

    loadNotifications()
  }, [loadNotifications, session?.accessToken, isOfficer])

  useEffect(() => {
    if (!session?.accessToken || isOfficer) {
      setCategories([])
      return
    }

    loadCategories()
  }, [loadCategories, session?.accessToken, isOfficer])

  useEffect(() => {
    if (!session?.accessToken || isOfficer) {
      setPilotAreas([])
      return
    }

    loadPilotAreas()
  }, [loadPilotAreas, session?.accessToken, isOfficer])

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview('')
      return undefined
    }

    const previewUrl = URL.createObjectURL(photoFile)
    setPhotoPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [photoFile])

  function updateField(event) {
    const { name, value } = event.target
    if (name === 'latitude' || name === 'longitude') {
      locationRequestRef.current += 1
      setLocating(false)
    }
    setForm((current) => ({ ...current, [name]: value }))
  }

  function applyLocation(coords) {
    const latitude = coords.latitude.toFixed(6)
    const longitude = coords.longitude.toFixed(6)
    setForm((current) => ({ ...current, latitude, longitude }))
    setGpsMapTarget({ latitude: coords.latitude, longitude: coords.longitude })
  }

  function handleMapLocationSelect(latitude, longitude) {
    locationRequestRef.current += 1
    setLocating(false)
    setLocationError('')
    setLocationMessage('Map pin updated.')
    setForm((current) => ({
      ...current,
      latitude: latitude.toFixed(6),
      longitude: longitude.toFixed(6),
    }))
  }

  function handlePhotoChange(event) {
    const selectedFile = event.target.files?.[0] ?? null

    if (!selectedFile) {
      setPhotoFile(null)
      return
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(selectedFile.type)) {
      setPhotoFile(null)
      event.target.value = ''
      setError('Choose a JPG, PNG, or WebP image.')
      return
    }

    if (selectedFile.size > maxPhotoSizeMb * 1024 * 1024) {
      setPhotoFile(null)
      event.target.value = ''
      setError(`The image must be ${maxPhotoSizeMb} MB or smaller.`)
      return
    }

    setError('')
    setPhotoFile(selectedFile)
  }

  function useCurrentLocation() {
    const requestId = locationRequestRef.current + 1
    locationRequestRef.current = requestId
    setLocationMessage('')
    setLocationError('')

    if (!navigator.geolocation) {
      setLocationError('This browser does not support location. Pin the map or enter coordinates instead.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locationRequestRef.current) return

        applyLocation(coords)
        setLocationMessage('Approximate location pinned. Getting a more accurate GPS fix…')

        navigator.geolocation.getCurrentPosition(
          ({ coords: accurateCoords }) => {
            if (requestId !== locationRequestRef.current) return

            applyLocation(accurateCoords)
            setLocationMessage('Accurate current location added to the report.')
            setLocating(false)
          },
          () => {
            if (requestId !== locationRequestRef.current) return

            setLocationMessage('Approximate location added. You can adjust the pin on the map.')
            setLocating(false)
          },
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
        )
      },
      (geoError) => {
        if (requestId !== locationRequestRef.current) return

        const messageByCode = {
          1: 'Location permission was denied. Allow location access in your browser and try again.',
          2: 'Your location could not be determined. Try again or pin it on the map.',
          3: 'Finding your location timed out. Try again or pin it on the map.',
        }
        setLocationError(messageByCode[geoError.code] || 'Could not get your location. Try again or pin it on the map.')
        setLocating(false)
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 },
    )
  }

  async function submitReport(event) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')

    const report = {
      ...form,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
    }

    try {
      const headers = {
        Authorization: `Bearer ${session.accessToken}`,
      }
      let requestBody = JSON.stringify(report)
      let requestUrl = '/api/reports'

      if (photoFile) {
        const formData = new FormData()
        Object.entries(report).forEach(([key, value]) => {
          formData.append(key, String(value))
        })
        formData.append('photo', photoFile)
        requestBody = formData
        requestUrl = '/api/reports/with-photo'
      } else {
        headers['Content-Type'] = 'application/json'
      }

      const response = await fetch(requestUrl, {
        method: 'POST',
        headers,
        body: requestBody,
      })

      if (!response.ok) {
        const responseData = await response.json().catch(() => null)
        throw new Error(responseData?.message || 'Could not submit this report. Please check the details.')
      }

      const createdReport = await response.json()
      setForm({
        ...emptyForm,
        category: categories[0]?.name || '',
        areaName: pilotAreas[0]?.name || '',
      })
      setPhotoFile(null)
      if (photoInputRef.current) photoInputRef.current.value = ''
      setMessage(`Report #${createdReport.id} submitted successfully.`)
      await loadReports()
    } catch (submitError) {
      setError(submitError.message || 'Something went wrong. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function markNotificationAsRead(notificationId) {
    setMarkingNotificationId(notificationId)
    setNotificationsError('')

    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })

      if (!response.ok) throw new Error('Could not mark this update as read.')
      await loadNotifications()
    } catch (markError) {
      setNotificationsError(markError.message || 'Could not update this notification.')
    } finally {
      setMarkingNotificationId(null)
    }
  }

  if (!session) {
  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="CivicConnect home">
          <span className="brand-mark">C</span>
          <span>Civic<span className="brand-light">Connect</span></span>
        </a>
        <span className="header-note">
          <span className="live-dot" /> Colombo District pilot
        </span>
      </header>

      <main id="top" style={{ maxWidth: 480, paddingTop: 48 }}>
        <section className="intro" style={{ padding: '16px 0 24px' }}>
          <p className="eyebrow">Your community, connected</p>
          <h1>Welcome to<br /><span>CivicConnect.</span></h1>
          <p className="intro-copy">
            Sign in or create a citizen account to continue.
          </p>
        </section>

        <AuthPanel onAuthenticated={setSession} />
      </main>

      <footer className="site-footer">
        <span>CivicConnect</span>
        <span>Local issues, visible progress.</span>
      </footer>
    </div>
  )
}

  if (isOfficer) {
    return (
      <OfficerDashboard
        session={session}
        reports={reports}
        loading={loading}
        error={error}
        onRefresh={loadReports}
        onSignOut={() => setSession(null)}
      />
    )
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="CivicConnect home">
          <span className="brand-mark">C</span>
          <span>Civic<span className="brand-light">Connect</span></span>
        </a>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
  <span className="header-note">
    <span className="live-dot" /> Signed in: {session.email}
  </span>
  <button type="button" onClick={() => setSession(null)}>
    Sign out
  </button>
</div>
      </header>

      <main id="top">
        <section className="intro">
          <p className="eyebrow">A better neighbourhood starts with a report</p>
          <h1>See an issue?<br /><span>Let’s get it moving.</span></h1>
          <p className="intro-copy">Report a local problem and follow its progress in one place. Share what happened and where it needs attention.</p>
        </section>

        <div className="workspace-grid">
          <section className="panel form-panel" aria-labelledby="form-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Community report</p>
                <h2 id="form-title">Tell us what’s happening</h2>
              </div>
              <span className="step-badge">01 <span>/ 01</span></span>
            </div>

            {message && <div className="notice success" role="status">{message}</div>}
            {error && <div className="notice error" role="alert">{error}</div>}
            {categoriesError && <div className="notice error" role="alert">{categoriesError}</div>}
            {pilotAreasError && <div className="notice error" role="alert">{pilotAreasError}</div>}

            <form onSubmit={submitReport}>
              <label>
                Issue title
                <input name="title" value={form.title} onChange={updateField} placeholder="e.g. Damaged road near the junction" maxLength="120" required />
              </label>

              <div className="field-row">
                <label>
                  Category
                  <select
                    name="category"
                    value={form.category}
                    onChange={updateField}
                    disabled={categoriesLoading || categories.length === 0}
                    required
                  >
                    <option value="">{categoriesLoading ? 'Loading categories…' : 'Choose a category'}</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.name}>{category.name}</option>
                    ))}
                  </select>
                  {!categoriesLoading && !categoriesError && categories.length === 0 && (
                    <span className="field-hint">No issue categories are available. Contact an administrator.</span>
                  )}
                </label>
                <label>
                  Pilot area
                  <select
                    name="areaName"
                    value={form.areaName}
                    onChange={updateField}
                    disabled={pilotAreasLoading || pilotAreas.length === 0}
                    required
                  >
                    <option value="">{pilotAreasLoading ? 'Loading areas…' : 'Choose a pilot area'}</option>
                    {pilotAreas.map((area) => (
                      <option key={area.id} value={area.name}>{area.name}</option>
                    ))}
                  </select>
                  {!pilotAreasLoading && !pilotAreasError && pilotAreas.length === 0 && (
                    <span className="field-hint">No active pilot areas are available. Contact an administrator.</span>
                  )}
                </label>
              </div>

              <label>
                Description
                <textarea name="description" value={form.description} onChange={updateField} placeholder="Add a few details to help the team understand the issue…" maxLength="2000" rows="4" required />
                <span className="field-hint">Include useful details such as nearby landmarks.</span>
              </label>

              <label className="photo-field">
                Add a photo (optional)
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                />
                <span className="field-hint">JPG, PNG, or WebP · up to {maxPhotoSizeMb} MB.</span>
                {photoPreview && (
                  <img className="photo-preview" src={photoPreview} alt="Selected report" />
                )}
              </label>

              <div className="location-heading">
                <span className="location-icon" aria-hidden="true">⌖</span>
                <div>
                  <strong>Pinpoint the location</strong>
                  <span>Use GPS, click the map, or enter coordinates.</span>
                </div>
                <button
                  className="location-action-button"
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={locating}
                >
                  {locating ? 'Finding location…' : 'Use my location'}
                </button>
              </div>

              {locationMessage && <div className="notice success location-feedback" role="status">{locationMessage}</div>}
              {locationError && <div className="notice error location-feedback" role="alert">{locationError}</div>}

              <LocationPicker
                latitude={form.latitude}
                longitude={form.longitude}
                recenterTarget={gpsMapTarget}
                onLocationSelect={handleMapLocationSelect}
              />

              <div className="field-row coordinates">
                <label>
                  Latitude
                  <input name="latitude" type="number" step="any" min="-90" max="90" value={form.latitude} onChange={updateField} placeholder="6.9271" required />
                </label>
                <label>
                  Longitude
                  <input name="longitude" type="number" step="any" min="-180" max="180" value={form.longitude} onChange={updateField} placeholder="79.8612" required />
                </label>
              </div>

              <button className="submit-button" type="submit" disabled={saving || categoriesLoading || categories.length === 0 || Boolean(categoriesError) || pilotAreasLoading || pilotAreas.length === 0 || Boolean(pilotAreasError)}>
                {saving ? 'Submitting…' : 'Submit report'}
                <span aria-hidden="true">↗</span>
              </button>
              <p className="privacy-note">Your report will be saved with a reference number and status.</p>
            </form>
          </section>

          <section className="panel reports-panel" aria-labelledby="reports-title">
            <div className="panel-heading reports-heading">
              <div>
                <p className="eyebrow">Keeping things moving</p>
                <h2 id="reports-title">Recent reports</h2>
              </div>
              <span className="report-count">{reports.length} total</span>
            </div>

            {loading ? (
              <p className="empty-state">Loading reports…</p>
            ) : reports.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">＋</span>
                <strong>No reports yet</strong>
                <span>Submitted reports will show up here.</span>
              </div>
            ) : (
              <div className="report-list">
                {reports.map((report) => (
                  <article className="report-card" key={report.id}>
                    <div className="report-card-top">
                      <span className="category-tag">{report.category}</span>
                      <span className={`status-tag status-${report.status.toLowerCase().replaceAll(' ', '-')}`}>{report.status}</span>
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
                  </article>
                ))}
              </div>
            )}

            <section className="notifications-section" aria-labelledby="notifications-title">
              <div className="notifications-heading">
                <div>
                  <p className="eyebrow">Status changes from the council</p>
                  <h3 id="notifications-title">Your updates</h3>
                </div>
                <div className="notifications-actions">
                  <span className="report-count">
                    {notifications.filter((notification) => !notification.isRead).length} unread
                  </span>
                  <button type="button" className="refresh-button" onClick={loadNotifications}>
                    Refresh
                  </button>
                </div>
              </div>

              {notificationsError && <div className="notice error" role="alert">{notificationsError}</div>}
              {notificationsLoading ? (
                <p className="notification-empty">Loading updates…</p>
              ) : notifications.length === 0 ? (
                <p className="notification-empty">No updates yet. Status changes will appear here.</p>
              ) : (
                <div className="notification-list">
                  {notifications.map((notification) => (
                    <article
                      className={`notification-item${notification.isRead ? '' : ' unread'}`}
                      key={notification.id}
                    >
                      <div>
                        <strong>{notification.reportTitle || `Report #${notification.reportId}`}</strong>
                        <p>{notification.message}</p>
                        <time>{new Date(notification.createdAtUtc).toLocaleString('en-LK')}</time>
                      </div>
                      {!notification.isRead && (
                        <button
                          type="button"
                          disabled={markingNotificationId === notification.id}
                          onClick={() => markNotificationAsRead(notification.id)}
                        >
                          {markingNotificationId === notification.id ? 'Saving…' : 'Mark read'}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </section>
        </div>
      </main>

      <footer className="site-footer"><span>CivicConnect</span><span>Local issues, visible progress.</span></footer>
    </div>
  )
}

export default App
