export const ESTADOS_PRODUCTO = ['nuevo', 'usado', 'dañado', 'reparado']
export const CARGOS = ['director/a', 'vicedirector/a', 'secretario/a', 'rector/a', 'maestro/a a cargo']
export const MINISTERIO_LOGO_URL = '/faviconmin.png'

export const getTodayStr = () => {
  const d = new Date()
  const offset = d.getTimezoneOffset()
  const local = new Date(d.getTime() - (offset * 60 * 1000))
  return local.toISOString().split('T')[0]
}

export const formatFechaCorta = (f) => {
  if (!f) return ''
  const parts = String(f).split('T')[0].split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return String(f)
}

export const buildMockMovimientos = () => {
  const d = new Date()
  return [
    { id: 'mock1', tipo: 'ingreso', producto_nombre: 'Notebook Dell Latitude', cantidad: 50, motivo: 'Compra Licitación 01/2026', proveedor_nombre: 'TecnoGlobal S.A.', usuario_nombre: 'Leonel', created_at: new Date(d.getTime() - 1000 * 60 * 30).toISOString() },
    { id: 'mock2', tipo: 'egreso', producto_nombre: 'Kit Geometría Pizarrón', cantidad: 12, motivo: 'Pedido de urgencia', institucion_nombre: 'Escuela N° 45 "Sarmiento"', cargo_retira: 'Director', fecha_pedido: new Date(d.getTime() - 1000 * 60 * 60 * 48).toISOString(), usuario_nombre: 'Admin', created_at: new Date(d.getTime() - 1000 * 60 * 60 * 2).toISOString(), estado_egreso: 'entregado' },
    { id: 'mock3', tipo: 'devolucion', producto_nombre: 'Sillas Escolares', cantidad: 4, motivo: 'Llegaron rayadas en el transporte', institucion_nombre: 'Escuela Normal', usuario_nombre: 'Leonel', created_at: new Date(d.getTime() - 1000 * 60 * 60 * 24).toISOString(), estado_producto: 'dañado' },
    { id: 'mock4', tipo: 'egreso', producto_nombre: 'Marcadores Pizarra (Caja)', cantidad: 30, motivo: 'Reposición cuatrimestral', institucion_nombre: 'Colegio Nacional', cargo_retira: 'Secretario', usuario_nombre: 'Admin', created_at: new Date(d.getTime() - 1000 * 60 * 60 * 72).toISOString(), estado_egreso: 'despachado' },
    { id: 'mock5', tipo: 'ajuste', producto_nombre: 'Resmas A4', cantidad: -5, motivo: 'Ajuste de inventario', usuario_nombre: 'Leonel', created_at: new Date(d.getTime() - 1000 * 60 * 60 * 96).toISOString() }
  ]
}

export const groupMovimientos = (movimientos) => {
  const grouped = []
  let currentGroup = null

  movimientos.forEach((m) => {
    const timeStr = m.created_at ? new Date(m.created_at).toISOString().slice(0, 16) : ''
    const key = `${m.tipo}|${m.motivo || ''}|${m.institucion_nombre || ''}|${m.cargo_retira || ''}|${m.fecha_pedido || ''}|${m.fecha_salida_camion || ''}|${m.usuario_nombre || ''}|${timeStr}`

    if (currentGroup && currentGroup.key === key) {
      currentGroup.items.push(m)
    } else {
      currentGroup = { key, items: [m] }
      grouped.push(currentGroup)
    }
  })

  return grouped
}
