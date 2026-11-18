export const ESTADO_BADGE = {
  enviada: 'pendiente',
  aceptada: 'aprobado',
  adjudicada: 'entregado',
  cerrada: 'entregado',
  borrador: 'pendiente'
}

export const NIVELES = ['Inicial', 'Primaria', 'Secundaria', 'Especial', 'Superior', 'Adultos']

export function formatCurrency(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-'
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(Number(value))
}

export function buildQuery(filters) {
  const params = new URLSearchParams()
  if (filters.director_area_id) params.set('director_area_id', filters.director_area_id)
  if (filters.nivel) params.set('nivel', filters.nivel)
  if (filters.estado) params.set('estado', filters.estado)
  return params.toString() ? `?${params.toString()}` : ''
}

export function Filters({ filters, setFilters, directores, compact = false }) {
  const wrapperStyle = compact
    ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }
    : { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 14 }

  return (
    <div style={wrapperStyle}>
      <div>
        <label>Director de Area</label>
        <select value={filters.director_area_id} onChange={(e) => setFilters((prev) => ({ ...prev, director_area_id: e.target.value }))}>
          <option value="">Todos</option>
          {directores.map((director) => (
            <option key={director.id} value={director.id}>{director.nombre}</option>
          ))}
        </select>
      </div>
      <div>
        <label>Nivel educativo</label>
        <select value={filters.nivel} onChange={(e) => setFilters((prev) => ({ ...prev, nivel: e.target.value }))}>
          <option value="">Todos</option>
          {NIVELES.map((nivel) => (
            <option key={nivel} value={nivel}>{nivel}</option>
          ))}
        </select>
      </div>
      <div>
        <label>Estado</label>
        <select value={filters.estado} onChange={(e) => setFilters((prev) => ({ ...prev, estado: e.target.value }))}>
          <option value="">Todos</option>
          <option value="enviada">Enviada</option>
          <option value="aceptada">Aceptada</option>
          <option value="adjudicada">Adjudicada</option>
          <option value="cerrada">Cerrada</option>
        </select>
      </div>
    </div>
  )
}

export function computeListadoPendienteAnual(consolidado, licitacionesAnualesActivas) {
  const consumidoPorProducto = new Map()

  for (const licitacion of licitacionesAnualesActivas) {
    const rawItems = typeof licitacion.items === 'string' ? JSON.parse(licitacion.items) : (licitacion.items || [])
    for (const item of rawItems) {
      const productoId = Number(item.producto_id)
      if (!productoId) continue
      const cantidad = Number(item.cantidad_a_licitar || item.cantidad_solicitada || 0)
      consumidoPorProducto.set(productoId, (consumidoPorProducto.get(productoId) || 0) + cantidad)
    }
  }

  return consolidado
    .map((item) => {
      const consumido = consumidoPorProducto.get(Number(item.producto_id)) || 0
      const pendiente = Math.max(0, Number(item.cantidad_total || 0) - consumido)
      return pendiente > 0 ? { ...item, cantidad_total: pendiente, cantidad_pendiente: pendiente } : null
    })
    .filter(Boolean)
}

export function computeListadoPendienteRefuerzo(refuerzoPendientes, licitacionesRefuerzoActivas) {
  const consumidoPorProducto = new Map()

  for (const licitacion of licitacionesRefuerzoActivas) {
    const rawItems = typeof licitacion.items === 'string' ? JSON.parse(licitacion.items) : (licitacion.items || [])
    for (const item of rawItems) {
      const productoId = Number(item.producto_id)
      if (!productoId) continue
      const cantidad = Number(item.cantidad_a_licitar || item.cantidad_solicitada || 0)
      consumidoPorProducto.set(productoId, (consumidoPorProducto.get(productoId) || 0) + cantidad)
    }
  }

  return refuerzoPendientes
    .map((item) => {
      const consumido = consumidoPorProducto.get(Number(item.producto_id)) || 0
      const pendiente = Math.max(0, Number(item.cantidad_total || 0) - consumido)
      return pendiente > 0 ? { ...item, cantidad_total: pendiente, cantidad_a_licitar: pendiente } : null
    })
    .filter(Boolean)
}

export function exportConsolidadoCSV(consolidado) {
  if (!consolidado.length) return
  const headers = ['Producto', 'Cantidad Total', 'Unidad de Medida']
  const rows = consolidado.map(item => [
    item.producto,
    item.cantidad_total,
    item.unidad_medida
  ])
  const csvContent = [headers, ...rows].map(e => e.join(',')).join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', `licitacion_${new Date().getFullYear()}.csv`)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export function getHeaderBySection(section, licitacionesAnualesActivas) {
  const headerBySection = {
    licitacion: {
      title: `Licitacion Anual ${new Date().getFullYear()}`,
      subtitle: 'Consolidado general de pedidos aprobados por directores de area.'
    },
    'listado-final': {
      title: 'Listado Final a Licitar',
      subtitle: licitacionesAnualesActivas.length > 0
        ? `Ya hay ${licitacionesAnualesActivas.length} licitación${licitacionesAnualesActivas.length === 1 ? '' : 'es'} anual${licitacionesAnualesActivas.length === 1 ? '' : 'es'} creada${licitacionesAnualesActivas.length === 1 ? '' : 's'}. El listado solo muestra pendientes no licitados.`
        : 'Listado detallado por institución para validación y ajuste de cantidades finales.'
    },
    refuerzos: {
      title: 'Licitaciones Refuerzos',
      subtitle: 'Solo aparecen productos de refuerzo sin stock disponible en depósito central.'
    },
    adjudicacion: {
      title: 'Adjudicacion y Cierre de Compra',
      subtitle: 'Gestiona varias licitaciones del mismo año, adjudica cada una y envíalas a depósito por separado.'
    }
  }
  return headerBySection[section] || headerBySection.licitacion
}

export function TrafficLightIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="7" />
      <circle cx="12" cy="7" r="2.5" fill="currentColor" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" />
      <circle cx="12" cy="17" r="2.5" fill="currentColor" />
    </svg>
  )
}

export function HistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <polyline points="3 3 3 8 8 8" />
      <line x1="12" y1="7" x2="12" y2="12" />
      <line x1="12" y1="12" x2="16" y2="14" />
    </svg>
  )
}

export function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    </svg>
  )
}
