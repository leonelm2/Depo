import { useEffect, useMemo, useState, useRef, lazy, Suspense } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import {
  HeaderClock,
  TabLoadingFallback,
  LOGO_URL,
  ROLE_LABELS,
  TABS,
  GridIcon,
  UserIcon,
  MenuIcon,
} from '../components/dashboard/DashboardNavConfig'
import DashboardErrorBoundary from '../components/dashboard/DashboardErrorBoundary'

const Inicio = lazy(() => import('../components/Inicio'))
const Productos = lazy(() => import('../components/Productos'))
const Movimientos = lazy(() => import('../components/Movimientos'))
const Pedidos = lazy(() => import('../components/Pedidos'))
const SolicitudesRetiro = lazy(() => import('../components/SolicitudesRetiro'))
const Instituciones = lazy(() => import('../components/Instituciones'))
const Proveedores = lazy(() => import('../components/Proveedores'))
const Usuarios = lazy(() => import('../components/Usuarios'))
const HistorialInstitucion = lazy(() => import('../components/HistorialInstitucion'))
const SupervisorDashboard = lazy(() => import('../components/SupervisorDashboard'))
const SupervisorStatsDashboard = lazy(() => import('../components/SupervisorStatsDashboard'))
const AsignarKit = lazy(() => import('../components/AsignarKit'))
const DirectorAreaPanel = lazy(() => import('../components/DirectorAreaPanel'))
const MiStock = lazy(() => import('../components/MiStock'))
const RecepcionMercaderia = lazy(() => import('../components/RecepcionMercaderia'))
const ComprasPanel = lazy(() => import('../components/ComprasPanel'))
const ProductKitsManager = lazy(() => import('../components/ProductKitsManager'))
const MiCuenta = lazy(() => import('../components/MiCuenta'))
const Depositos = lazy(() => import('../components/Depositos'))
const LicitacionesCerradas = lazy(() => import('../components/LicitacionesCerradas'))
const RecepcionLicitacion = lazy(() => import('../components/RecepcionLicitacion'))
const DistribucionEscuelas = lazy(() => import('../components/DistribucionEscuelas'))
const Bajas = lazy(() => import('../components/Bajas'))
const DiagnosticoStock = lazy(() => import('../components/DiagnosticoStock'))
const DepositoInstitucion = lazy(() => import('../components/DepositoInstitucion'))

export default function Dashboard() {
  const { user, logout, hasPermission, token, masterDirectorAreaId, setMasterDirectorAreaId } = useAuth()
  const { tab } = useParams()
  const navigate = useNavigate()
  const activeTab = tab || 'inicio'
  const setActiveTab = (newTab) => navigate(`/dashboard/${newTab}`)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [directoresMaster, setDirectoresMaster] = useState([])
  const masterDirectorIdRef = useRef(masterDirectorAreaId)

  masterDirectorIdRef.current = masterDirectorAreaId

  useEffect(() => {
    if (user?.role !== 'master' || !token) {
      setDirectoresMaster([])
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const res = await apiFetch('/api/users', { token })
        if (!res.ok || cancelled) return
        const data = await res.json()
        const dirs = (data.users || []).filter(
          (u) => String(u.role || '').toLowerCase() === 'director_area' && u.activo !== false
        )
        if (cancelled) return
        setDirectoresMaster(dirs)
        const valid = new Set(dirs.map((d) => String(d.id)))
        const prev = String(masterDirectorIdRef.current || '')
        const next = prev && valid.has(prev) ? prev : dirs[0] ? String(dirs[0].id) : ''
        if (next !== prev) setMasterDirectorAreaId(next)
      } catch {
        if (!cancelled) setDirectoresMaster([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user?.role, token, setMasterDirectorAreaId])

  const visibleTabs = useMemo(() => {
    if (!user) return []

    // Master role sees all tabs with role labels
    if (user.role === 'master') {
      return TABS
    }

    return TABS.filter((tab) => {
      // Excluir explícitamente según el rol
      if (tab.hideForRoles && tab.hideForRoles.includes(user.role)) return false

      // Verificar restricción estricta por rol
      if (tab.rolesAllowed && !tab.rolesAllowed.includes(user.role)) {
        return false
      }

      // Validar permisos granulares del token JWT
      return !tab.permission || hasPermission(tab.permission)
    })
  }, [hasPermission, user])

  const groupedTabs = useMemo(() => {
    const groups = []
    const sectionMap = new Map()

    visibleTabs.forEach((tab) => {
      const sec = tab.section || 'General'
      if (!sectionMap.has(sec)) {
        const group = { section: sec, tabs: [] }
        sectionMap.set(sec, group)
        groups.push(group)
      }
      sectionMap.get(sec).tabs.push(tab)
    })

    return groups
  }, [visibleTabs])

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.key === activeTab)) {
      setActiveTab(visibleTabs[0]?.key || 'inicio')
    }
  }, [activeTab, visibleTabs])

  useEffect(() => {
    const root = document.body
    if (sidebarOpen) {
      root.classList.add('dashboard-nav-open')
    } else {
      root.classList.remove('dashboard-nav-open')
    }

    return () => root.classList.remove('dashboard-nav-open')
  }, [sidebarOpen])

  const closeSidebar = () => setSidebarOpen(false)

  const renderTab = () => {
    switch (activeTab) {
      case 'inicio':
        if (user?.role === 'director_area') {
          return <DirectorAreaPanel initialSection="dashboard" standalone={true} />
        }
        if (user?.role === 'supervisor') {
          return <SupervisorStatsDashboard />
        }
        return <Inicio onNavigate={setActiveTab} />
      case 'zonas':
        return <DirectorAreaPanel initialSection="gestion-escuelas" standalone={true} />
      case 'solicitud_anual':
        return <DirectorAreaPanel initialSection="solicitud-anual" standalone={true} />
      case 'resumen':
        return <DirectorAreaPanel initialSection="resumen-anual" standalone={true} />
      case 'compras-licitacion':
        return <ComprasPanel section="licitacion" onNavigate={setActiveTab} />
      case 'compras-listado-final':
        return <ComprasPanel section="listado-final" onNavigate={setActiveTab} />
      case 'compras-refuerzos':
        return <ComprasPanel section="refuerzos" onNavigate={setActiveTab} />
      case 'compras-adjudicacion':
        return <ComprasPanel section="adjudicacion" onNavigate={setActiveTab} />
      case 'compras-entregas':
        return <LicitacionesCerradas />
      case 'deposito-recepcion':
        return <RecepcionLicitacion />
      case 'deposito-distribucion':
        return <DistribucionEscuelas />
      case 'solicitudes-retiro':
        return <SolicitudesRetiro />
      case 'supervisor':
        return <SupervisorDashboard />
      case 'asignar-kit':
        return <AsignarKit />
      case 'mis-escuelas':
        return <Instituciones supervisorMode />
      case 'productos':
        return <Productos />
      case 'movimientos':
        return <Movimientos />
      case 'pedidos':
        return <Pedidos />
      case 'mi-stock':
        return <MiStock />
      case 'recepcion-mercaderia':
        return <RecepcionMercaderia />
      case 'deposito-institucion':
        return <DepositoInstitucion />
      case 'instituciones':
        return <Instituciones supervisorMode={user?.role === 'supervisor'} />
      case 'historial':
        return <HistorialInstitucion />
      case 'proveedores':
        return <Proveedores />
      case 'usuarios':
        return <Usuarios />
      case 'kits':
        return <ProductKitsManager />
      case 'bajas':
        return <Bajas />
      case 'depositos':
        return <Depositos />
      case 'diagnostico-stock':
        return <DiagnosticoStock />
      case 'mi-cuenta':
        return <MiCuenta />
      default:
        return <Inicio onNavigate={setActiveTab} />
    }
  }

  return (
    <>
      <div className={`dashboard-shell ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <aside className="dashboard-sidebar">
          <div className="dashboard-brand">
            <img className="dashboard-sidebar-logo" src={LOGO_URL} alt="San Juan Gobierno" />
          </div>

          <hr className="dashboard-sidebar-divider" />

          <nav className="dashboard-nav" aria-label="Panel administrativo">
            {groupedTabs.map((group) => {
              const showSectionHeader = group.section && group.section !== 'Principal'
              return (
                <div key={group.section} className="dashboard-nav-group">
                  {showSectionHeader && (
                    <div className="dashboard-nav-section">
                      <span className="dashboard-nav-section-label">{group.section}</span>
                    </div>
                  )}
                  {group.tabs.map((tab) => {
                    const Icon = tab.icon || GridIcon
                    const isActive = activeTab === tab.key
                    const isAreaComprasProducts = user?.role === 'area_compras' && tab.key === 'productos'
                    let label = tab.label
                    if (tab.key === 'usuarios' && user?.role === 'director_area') label = 'Supervisores'
                    const displayLabel = isAreaComprasProducts ? 'Stock de Productos' : label
                    const roleLabel = user?.role === 'master' && tab.roleFor ? tab.roleFor : null

                    return (
                      <button
                        key={tab.key}
                        type="button"
                        className={`dashboard-nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setActiveTab(tab.key)
                          closeSidebar()
                        }}
                        title={roleLabel ? `Rol: ${roleLabel}` : ''}
                      >
                        <span className="dashboard-nav-icon" aria-hidden="true">
                          <Icon />
                        </span>
                        <span className="dashboard-nav-copy">
                          <span className="dashboard-nav-label">{displayLabel}</span>
                          {roleLabel && <span className="dashboard-nav-role">{roleLabel}</span>}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </nav>

          <footer className="dashboard-sidebar-footer">
            <p className="dashboard-sidebar-caption">Depo Panel Administrativo</p>
          </footer>
        </aside>

        <div className="dashboard-main">
          <header className="dashboard-header">
            <div className="dashboard-header-left">
              <button
                type="button"
                className="dashboard-menu-toggle"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label="Abrir navegacion"
              >
                <MenuIcon />
              </button>

              <HeaderClock />
            </div>

            <div className="dashboard-header-center" />

            <div className="dashboard-header-right">
              <div className="dashboard-user-meta">
                <span className="dashboard-user-icon" aria-hidden="true">
                  <UserIcon />
                </span>
                <div className="dashboard-user-copy">
                  <strong>{[user?.nombre, user?.apellido].filter(Boolean).join(' ') || 'Usuario'}</strong>
                  <span>
                    {ROLE_LABELS[user?.role] || user?.role || 'Sin rol'}
                    {user?.institucion?.nombre ? ` - ${user.institucion.nombre}` : ''}
                    {(() => {
                      const n = user?.nivel_educativo || user?.institucion?.nivel_educativo || user?.nivel
                      if (!n) return ''
                      const nClean = n.toLowerCase().startsWith('nivel') ? n : `Nivel ${n}`
                      return ` (${nClean})`
                    })()}
                    {user?.role === 'master' && (
                      <span
                        style={{
                          marginLeft: 6,
                          fontSize: '0.72rem',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          border: '1px solid #bfdbfe',
                          padding: '1px 6px',
                          borderRadius: 4,
                          fontWeight: 700,
                        }}
                      >
                        Solo Lectura
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <button type="button" className="secondary dashboard-logout" onClick={logout}>
                Salir
              </button>
            </div>
          </header>

          {user?.role === 'master' && (
            <div
              className="dashboard-master-context"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '12px 20px',
                padding: '12px 20px',
                margin: '0 20px',
                background: 'linear-gradient(90deg, #f0f7ff 0%, #fff 100%)',
                border: '1px solid #cfe2ff',
                borderRadius: 12,
                fontSize: '0.95rem',
              }}
            >
              <label htmlFor="master-director-select" style={{ fontWeight: 600, color: '#1e3a5f' }}>
                Director de area (contexto de prueba)
              </label>
              <select
                id="master-director-select"
                value={masterDirectorAreaId}
                onChange={(e) => setMasterDirectorAreaId(e.target.value)}
                disabled={directoresMaster.length === 0}
                style={{ minWidth: 260, padding: '8px 10px', borderRadius: 8, border: '1px solid #94a3b8' }}
              >
                {directoresMaster.length === 0 ? (
                  <option value="">Sin directores en el sistema</option>
                ) : (
                  directoresMaster.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {[d.nombre, d.apellido].filter(Boolean).join(' ')}
                      {d.nivel_educativo ? ` — ${d.nivel_educativo}` : ''}
                    </option>
                  ))
                )}
              </select>
              {directoresMaster.length === 0 && (
                <span style={{ color: '#b45309', fontSize: '0.85rem' }}>
                  Creá un usuario con rol Director de area para usar los paneles de direccion y planillas.
                </span>
              )}
              <span
                style={{
                  marginLeft: 'auto',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.82rem',
                  color: '#475569',
                  background: '#e2e8f0',
                  padding: '4px 10px',
                  borderRadius: 6,
                  fontWeight: 600,
                }}
              >
                🔒 Modo Visualización Global (Sin edición)
              </span>
            </div>
          )}

          <div className="dashboard-content">
            <div className="dashboard-view-frame">
              <section className="dashboard-module-card">
                <DashboardErrorBoundary resetKey={activeTab} onReset={() => setActiveTab('inicio')}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    {renderTab()}
                  </Suspense>
                </DashboardErrorBoundary>
              </section>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-label="Cerrar navegacion"
        className="dashboard-sidebar-backdrop"
        onClick={closeSidebar}
      />
    </>
  )
}
