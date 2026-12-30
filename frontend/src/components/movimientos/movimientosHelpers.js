export const ESTADOS_PRODUCTO = ['nuevo', 'usado', 'dañado', 'reparado']
export const CARGOS = ['director/a', 'vicedirector/a', 'secretario/a', 'rector/a', 'maestro/a a cargo']
export const MINISTERIO_LOGO_URL = '/faviconmin.png'

export const CARGOS_CENTRO_CIVICO = [
  'Jefe/a de Área / Departamento',
  'Director/a',
  'Subdirector/a',
  'Secretario/a',
  'Administrativo/a',
  'Personal de Servicio',
  'Técnico/a / Asesor/a',
  'Mesa de Entradas',
  'Otro'
]

export const isCivico = (d) => {
  if (!d) return false
  const tipo = (d.tipo || d.tipo_deposito || '').toLowerCase()
  const nombre = (d.nombre || '').toLowerCase()
  return tipo === 'centro_civico' || nombre.includes('civico') || nombre.includes('cívico')
}

// Reduce la foto a JPEG (máx. 1280px) para no superar el límite de tamaño del request
export function comprimirImagen(file, maxLado = 1280, calidad = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'))
    reader.onload = (ev) => {
      const img = new Image()
      img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida'))
      img.onload = () => {
        const escala = Math.min(1, maxLado / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * escala)
        canvas.height = Math.round(img.height * escala)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve({
          nombre: file.name.replace(/\.[^.]+$/, '') + '.jpg',
          mime_type: 'image/jpeg',
          datos: canvas.toDataURL('image/jpeg', calidad)
        })
      }
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  })
}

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
    const key = `${m.tipo}|${m.motivo || ''}|${m.dependencia_destino || ''}|${m.institucion_nombre || ''}|${m.cargo_retira || ''}|${m.fecha_pedido || ''}|${m.fecha_salida_camion || ''}|${m.usuario_nombre || ''}|${timeStr}`

    if (currentGroup && currentGroup.key === key) {
      currentGroup.items.push(m)
    } else {
      currentGroup = { key, items: [m] }
      grouped.push(currentGroup)
    }
  })

  return grouped
}

const TIPO_LABELS = {
  ingreso: 'Ingreso',
  egreso: 'Egreso',
  devolucion: 'Devolución',
  ajuste: 'Ajuste',
}

export const getMovimientoGroupId = (group, index) => {
  const firstId = group?.items?.[0]?.id
  return firstId !== undefined && firstId !== null ? String(firstId) : `${group?.key || 'mov'}::${index}`
}

export const summarizeMovimientoGroup = (group) => {
  const items = group?.items || []
  const first = items[0] || {}
  const tipo = String(first.tipo || '').toLowerCase()
  const tipoLabel = TIPO_LABELS[tipo] || (tipo ? tipo.charAt(0).toUpperCase() + tipo.slice(1) : '-')
  const totalCantidad = items.reduce((sum, item) => sum + Number(item.cantidad || 0), 0)
  const isNegative = tipo === 'egreso' || (tipo === 'ajuste' && totalCantidad < 0)
  const cantidadDisplay = `${isNegative ? '-' : '+'}${Math.abs(items.length > 1 ? totalCantidad : Number(first.cantidad || 0))}`

  const productosUnicos = [...new Set(items.map((item) => item.producto_nombre).filter(Boolean))]
  const productosResumen = productosUnicos.length === 0
    ? '-'
    : productosUnicos.length <= 2
      ? productosUnicos.join(', ')
      : `${productosUnicos.slice(0, 2).join(', ')} (+${productosUnicos.length - 2} más)`

  const proveedores = [...new Set(items.map((item) => item.proveedor_nombre).filter(Boolean))]
  let origenDestino = '-'
  if (tipo === 'egreso' || tipo === 'devolucion') {
    origenDestino = first.dependencia_destino
      ? `Centro Cívico - ${first.dependencia_destino}`
      : (first.institucion_nombre || '-')
  } else if (tipo === 'ingreso') {
    origenDestino = proveedores.length > 0 ? proveedores.join(', ') : '-'
  } else if (proveedores.length > 0) {
    origenDestino = proveedores.join(', ')
  }

  return {
    fecha: first.created_at ? formatFechaCorta(first.created_at) : '-',
    tipo,
    tipoLabel,
    productosResumen,
    cantidadDisplay,
    origenDestino,
    deposito: first.deposito_nombre || '-',
    responsable: first.usuario_nombre || '-',
  }
}
