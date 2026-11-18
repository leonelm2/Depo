import { useEffect, useState } from 'react'

export function HeaderClock() {
  const [currentDate, setCurrentDate] = useState(() => new Date())

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setCurrentDate(new Date())
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [])

  const formattedDate = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(currentDate)

  const formattedTime = new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(currentDate)

  return (
    <div className="dashboard-datetime">
      <span className="dashboard-datetime-date">{formattedDate}</span>
      <span className="dashboard-datetime-time">{formattedTime}</span>
    </div>
  )
}

export function TabLoadingFallback() {
  return (
    <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
      <div style={{ width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
      <p style={{ fontSize: '0.9rem' }}>Cargando sección...</p>
    </div>
  )
}

export const LOGO_URL = '/logo-sidebar.png'

export const ROLE_LABELS = {
  admin: 'Administrador',
  supervisor: 'Supervisor',
  director_area: 'Director de area',
  directivo: 'Directivo',
  operador: 'Operador',
  area_compras: 'Area Compras',
  consulta: 'Consulta',
  control_ministerio: 'Control Ministerio',
  master: 'Master',
  secretario_administrativo: 'Secretario Administrativo',
  ministro_financiero: 'Ministro Financiero',
}

export function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  )
}

export function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M9 4.5h6" />
      <rect x="6" y="3" width="12" height="18" rx="2.5" />
      <path d="M9 8.5h6M9 12.5h6M9 16.5h4" />
    </svg>
  )
}

export function BuildingIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20.5V6.5A1.5 1.5 0 0 1 5.5 5H12v15.5" />
      <path d="M12 8h6.5A1.5 1.5 0 0 1 20 9.5v11" />
      <path d="M7.5 8.5h1M7.5 12h1M7.5 15.5h1M15.5 11.5h1M15.5 15h1" />
    </svg>
  )
}

export function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M8 6h13M8 12h13M8 18h13" />
      <circle cx="4" cy="6" r="1" />
      <circle cx="4" cy="12" r="1" />
      <circle cx="4" cy="18" r="1" />
    </svg>
  )
}

export function DocumentIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </svg>
  )
}

export function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 2l7 3v5c0 5-3.5 9.7-7 11-3.5-1.3-7-6-7-11V5z" />
    </svg>
  )
}

export function TruckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M1 3h13v13H1z" />
      <path d="M14 8h6v5h-6z" />
      <circle cx="6" cy="19" r="1.5" />
      <circle cx="18" cy="19" r="1.5" />
    </svg>
  )
}

export function ActivityIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 12h4l2-6 4 12 2-6h4" />
    </svg>
  )
}

export function BoxIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M21 16V8a2 2 0 0 0-1-1.73L13 3l-7 3.27A2 2 0 0 0 5 8v8a2 2 0 0 0 1 1.73L11 21l7-3.27A2 2 0 0 0 21 16z" />
    </svg>
  )
}

export function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M4 21v-2a4 4 0 0 1 3-3.87" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

export function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  )
}

export const TABS = [
  { key: 'inicio', label: 'Inicio', permission: null, icon: GridIcon },
  { key: 'usuarios', label: 'Usuarios', permission: 'users.read', rolesAllowed: ['admin', 'master', 'director_area'], icon: UserIcon },
  { key: 'instituciones', label: 'Instituciones', permission: 'instituciones.view', rolesAllowed: ['admin', 'master', 'director_area', 'supervisor', 'area_compras'], hideForRoles: ['supervisor'], icon: BuildingIcon },
  { key: 'productos', label: 'Productos', permission: 'productos.view', rolesAllowed: ['admin', 'master', 'operador', 'area_compras', 'consulta'], icon: BoxIcon },
  { key: 'depositos', label: 'Depositos', permission: 'stock.view', rolesAllowed: ['admin', 'master', 'operador'], icon: BuildingIcon },
  { key: 'proveedores', label: 'Proveedores', permission: 'proveedores.view', rolesAllowed: ['admin', 'master', 'area_compras', 'operador'], icon: TruckIcon },
  { key: 'movimientos', label: 'Movimientos', permission: 'movimientos.view', rolesAllowed: ['admin', 'master', 'operador', 'area_compras', 'consulta'], icon: ActivityIcon },
  { key: 'bajas', label: 'Bajas', permission: 'movimientos.view', rolesAllowed: ['admin', 'master', 'operador', 'area_compras'], icon: ShieldIcon },
  { key: 'diagnostico-stock', label: 'Diagnóstico de Stock', permission: 'stock.view', rolesAllowed: ['admin', 'master', 'operador'], icon: ShieldIcon },
  { key: 'historial', label: 'Historial', permission: 'instituciones.view', rolesAllowed: ['admin', 'master', 'director_area', 'supervisor'], icon: ListIcon },
  { key: 'zonas', label: 'Gestion de Zonas', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: BuildingIcon },
  { key: 'solicitud_anual', label: 'Pedidos', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: ClipboardIcon },
  { key: 'resumen', label: 'Resumen Solicitud Anual', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: ListIcon },
  { key: 'kits', label: 'Kits de Productos', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: BoxIcon },
  { key: 'compras-licitacion', label: 'Licitacion Anual', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: DocumentIcon },
  { key: 'compras-listado-final', label: 'Listado Final a Licitar', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: ListIcon },
  { key: 'compras-refuerzos', label: 'Licitaciones Refuerzos', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: ClipboardIcon },
  { key: 'compras-adjudicacion', label: 'Adjudicacion y Cierre', permission: 'planilla.manage', rolesAllowed: ['area_compras', 'master'], icon: ShieldIcon },
  { key: 'compras-entregas', label: 'Gestion de Entregas', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: TruckIcon },
  { key: 'deposito-recepcion', label: 'Recepcion Licitacion', permission: 'stock.movement.create', rolesAllowed: ['master'], icon: DocumentIcon },
  { key: 'deposito-distribucion', label: 'Distribucion a Escuelas', permission: 'stock.movement.create', rolesAllowed: ['master'], icon: TruckIcon },
  { key: 'solicitudes-retiro', label: 'Retiros Escolares', permission: 'stock.movement.create', rolesAllowed: ['master'], icon: ClipboardIcon },
  { key: 'supervisor', label: 'Patrimonio Escolar', permission: 'pedidos.manage', rolesAllowed: ['supervisor', 'master'], icon: ActivityIcon },
  { key: 'asignar-kit', label: 'Asignar Kit', permission: 'pedidos.manage', rolesAllowed: ['supervisor', 'master'], icon: BoxIcon },
  { key: 'mis-escuelas', label: 'Mis Escuelas', permission: 'instituciones.view', rolesAllowed: ['supervisor', 'master'], icon: BuildingIcon },
  { key: 'pedidos', label: 'Pedidos Escolares', permission: 'pedidos.view', rolesAllowed: ['director_area', 'supervisor', 'directivo', 'operador_escolar', 'area_compras', 'master'], icon: ClipboardIcon },
  { key: 'mi-stock', label: 'Mi Stock y Depósito', permission: 'pedidos.view', rolesAllowed: ['directivo', 'operador_escolar'], icon: BoxIcon },
  { key: 'recepcion-mercaderia', label: 'Recepción de Mercadería', permission: 'pedidos.view', rolesAllowed: ['directivo', 'operador_escolar'], icon: BoxIcon },
  { key: 'deposito-institucion', label: 'Mi Depósito', permission: 'pedidos.view', rolesAllowed: ['master'], hideForRoles: ['directivo', 'operador_escolar'], icon: BuildingIcon },
  { key: 'mi-cuenta', label: 'Mi cuenta', permission: null, icon: UserIcon },
]
