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
  operador: 'Operador Depósito',
  operador_civico: 'Operador Cívico',
  jefe_deposito: 'Jefe de Depósito',
  area_compras: 'Area Compras',
  consulta: 'Consulta',
  control_ministerio: 'Control Ministerio',
  master: 'Super Administrador (Master)',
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
  // Principal
  { key: 'inicio', label: 'Inicio', section: 'Principal', permission: null, icon: GridIcon },

  // Administración
  { key: 'usuarios', label: 'Usuarios', section: 'Administración', permission: 'users.read', rolesAllowed: ['admin', 'master', 'director_area'], icon: UserIcon },
  { key: 'instituciones', label: 'Instituciones', section: 'Administración', permission: 'instituciones.view', rolesAllowed: ['admin', 'master', 'director_area', 'supervisor', 'area_compras'], hideForRoles: ['supervisor'], icon: BuildingIcon },
  { key: 'proveedores', label: 'Proveedores', section: 'Administración', permission: 'proveedores.view', rolesAllowed: ['admin', 'master', 'area_compras', 'operador', 'operador_civico', 'jefe_deposito'], icon: TruckIcon },

  // Stock y Depósito Central
  { key: 'productos', label: 'Productos', section: 'Stock y Depósito', permission: 'productos.view', rolesAllowed: ['admin', 'master', 'operador', 'operador_civico', 'jefe_deposito', 'area_compras', 'consulta'], icon: BoxIcon },
  { key: 'depositos', label: 'Depositos', section: 'Stock y Depósito', permission: 'stock.view', rolesAllowed: ['admin', 'master', 'operador', 'operador_civico', 'jefe_deposito'], icon: BuildingIcon },
  { key: 'movimientos', label: 'Movimientos', section: 'Stock y Depósito', permission: 'movimientos.view', rolesAllowed: ['admin', 'master', 'operador', 'operador_civico', 'jefe_deposito', 'area_compras', 'consulta'], icon: ActivityIcon },
  { key: 'bajas', label: 'Bajas', section: 'Stock y Depósito', permission: 'movimientos.view', rolesAllowed: ['admin', 'master', 'operador', 'operador_civico', 'jefe_deposito', 'area_compras'], icon: ShieldIcon },
  { key: 'diagnostico-stock', label: 'Diagnóstico de Stock', section: 'Stock y Depósito', permission: 'stock.view', rolesAllowed: ['admin', 'master', 'operador', 'operador_civico', 'jefe_deposito'], icon: ShieldIcon },
  { key: 'deposito-institucion', label: 'Mi Depósito', section: 'Stock y Depósito', permission: 'pedidos.view', rolesAllowed: ['master'], hideForRoles: ['directivo', 'operador_escolar'], icon: BuildingIcon },

  // Compras y Licitaciones
  { key: 'compras-licitacion', label: 'Licitacion Anual', section: 'Compras y Licitaciones', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: DocumentIcon },
  { key: 'compras-listado-final', label: 'Listado Final a Licitar', section: 'Compras y Licitaciones', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: ListIcon },
  { key: 'compras-refuerzos', label: 'Licitaciones Refuerzos', section: 'Compras y Licitaciones', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: ClipboardIcon },
  { key: 'compras-adjudicacion', label: 'Adjudicacion y Cierre', section: 'Compras y Licitaciones', permission: 'planilla.manage', rolesAllowed: ['area_compras', 'master'], icon: ShieldIcon },
  { key: 'compras-entregas', label: 'Gestion de Entregas', section: 'Compras y Licitaciones', permission: 'planilla.view', rolesAllowed: ['area_compras', 'master'], icon: TruckIcon },

  // Logística y Despacho
  { key: 'deposito-recepcion', label: 'Recepcion Licitacion', section: 'Logística y Despacho', permission: 'stock.movement.create', rolesAllowed: ['master'], icon: DocumentIcon },
  { key: 'deposito-distribucion', label: 'Distribucion a Escuelas', section: 'Logística y Despacho', permission: 'stock.movement.create', rolesAllowed: ['master'], icon: TruckIcon },
  { key: 'solicitudes-retiro', label: 'Retiros Escolares', section: 'Logística y Despacho', permission: 'stock.movement.create', rolesAllowed: ['master'], icon: ClipboardIcon },

  // Dirección de Área
  { key: 'zonas', label: 'Gestion de Zonas', section: 'Dirección de Área', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: BuildingIcon },
  { key: 'solicitud_anual', label: 'Pedidos Anuales', section: 'Dirección de Área', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: ClipboardIcon },
  { key: 'resumen', label: 'Resumen Solicitud Anual', section: 'Dirección de Área', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: ListIcon },
  { key: 'kits', label: 'Kits de Productos', section: 'Dirección de Área', permission: 'supervision.manage', rolesAllowed: ['director_area', 'master'], icon: BoxIcon },

  // Supervisión y Escuelas
  { key: 'supervisor', label: 'Patrimonio Escolar', section: 'Supervisión y Escuelas', permission: 'pedidos.manage', rolesAllowed: ['supervisor', 'master'], icon: ActivityIcon },
  { key: 'asignar-kit', label: 'Asignar Kit', section: 'Supervisión y Escuelas', permission: 'pedidos.manage', rolesAllowed: ['supervisor', 'master'], icon: BoxIcon },
  { key: 'mis-escuelas', label: 'Mis Escuelas', section: 'Supervisión y Escuelas', permission: 'instituciones.view', rolesAllowed: ['supervisor', 'master'], icon: BuildingIcon },
  { key: 'pedidos', label: 'Pedidos Escolares', section: 'Supervisión y Escuelas', permission: 'pedidos.view', rolesAllowed: ['director_area', 'supervisor', 'directivo', 'operador_escolar', 'area_compras', 'master'], icon: ClipboardIcon },
  { key: 'historial', label: 'Historial', section: 'Supervisión y Escuelas', permission: 'instituciones.view', rolesAllowed: ['admin', 'master', 'director_area', 'supervisor'], icon: ListIcon },
  { key: 'mi-stock', label: 'Mi Stock y Depósito', section: 'Supervisión y Escuelas', permission: 'pedidos.view', rolesAllowed: ['directivo', 'operador_escolar'], icon: BoxIcon },
  { key: 'recepcion-mercaderia', label: 'Recepción de Mercadería', section: 'Supervisión y Escuelas', permission: 'pedidos.view', rolesAllowed: ['directivo', 'operador_escolar'], icon: BoxIcon },

  // Cuenta
  { key: 'mi-cuenta', label: 'Mi cuenta', section: 'Cuenta', permission: null, icon: UserIcon },
]
