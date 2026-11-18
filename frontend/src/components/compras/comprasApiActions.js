import { apiFetch } from '../../api'

export async function fetchAdjudicacionBundle({ token, licitacionIdNum }) {
  const anio = new Date().getFullYear()
  const adjudicacionRes = await apiFetch(`/api/compras/adjudicacion?anio=${anio}&licitacion_id=${licitacionIdNum}`, { token })
  const adjudicacionData = adjudicacionRes.ok ? await adjudicacionRes.json() : { items: [] }

  if (!adjudicacionRes.ok) {
    throw new Error(adjudicacionData.error || 'No se pudo cargar la adjudicación')
  }

  return adjudicacionData
}

export async function fetchWorkflowBundle({ token, section }) {
  const anio = new Date().getFullYear()
  const tipoLicitacion = section === 'refuerzos' ? 'refuerzo' : section === 'listado-final' ? 'anual' : ''
  const shouldLoadHistorial = section === 'adjudicacion'

  const [consolidadoRes, statusRes, finalRes, pubRes, planillasRes, refuerzosRes, historialRes] = await Promise.all([
    apiFetch(`/api/compras/licitacion/anual/consolidado?anio=${anio}`, { token }),
    apiFetch(`/api/compras/licitacion/anual/estado-directores?anio=${anio}`, { token }),
    apiFetch(`/api/compras/licitacion/anual/final-items?anio=${anio}`, { token }),
    apiFetch(`/api/compras/licitacion/anual/publicada-status?anio=${anio}${tipoLicitacion ? `&tipo=${tipoLicitacion}` : ''}`, { token }),
    apiFetch(`/api/compras/planillas?anio=${anio}`, { token }),
    apiFetch(`/api/compras/refuerzos/pendientes-licitacion?anio=${anio}`, { token }),
    shouldLoadHistorial ? apiFetch('/api/compras/adjudicacion/historial', { token }) : Promise.resolve({ ok: true, json: async () => ({ licitaciones: [] }) }),
  ])

  const [consolidadoData, statusData, finalData, pubData, planillasData, refuerzosData, historialData] = await Promise.all([
    consolidadoRes.ok ? consolidadoRes.json() : { items: [] },
    statusRes.ok ? statusRes.json() : { directores: [] },
    finalRes.ok ? finalRes.json() : { items: [] },
    pubRes.ok ? pubRes.json() : { publicada: false },
    planillasRes.ok ? planillasRes.json() : { planillas: [] },
    refuerzosRes.ok ? refuerzosRes.json() : { items: [] },
    historialRes.ok ? historialRes.json() : { licitaciones: [] },
  ])

  return {
    anio,
    consolidadoData,
    statusData,
    finalData,
    pubData,
    planillasData,
    refuerzosData,
    historialData,
  }
}

export async function aceptarPlanillaRequest({ token, id }) {
  const res = await apiFetch(`/api/compras/planillas/${id}/aceptar`, { token, method: 'PATCH' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const faltantes = (data.validacion_cobertura?.faltantes || [])
      .map((item) => `${item.nombre}${item.cue ? ` (${item.cue})` : ''}`)
      .join(', ')
    throw new Error(faltantes ? `${data.error} Faltan: ${faltantes}` : (data.error || 'No se pudo aceptar'))
  }
  return data
}

export async function devolverPlanillaRequest({ token, planillaId, motivo }) {
  const res = await apiFetch(`/api/compras/planillas/${planillaId}/devolver`, {
    token,
    method: 'PATCH',
    body: JSON.stringify({ motivo }),
    headers: { 'Content-Type': 'application/json' }
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'No se pudo devolver la planilla')
  return data
}

export async function publicarLicitacionRequest({
  token,
  section,
  motivoLicitacion,
  listadoPendienteRefuerzo,
  listadoPendienteAnual,
  editQty,
}) {
  const anio = new Date().getFullYear()
  const motivoSanitizado = String(motivoLicitacion || '').trim() || `Licitación Anual ${anio}`
  const itemsSource = section === 'refuerzos' ? listadoPendienteRefuerzo : listadoPendienteAnual
  const payload = {
    anio,
    tipo: section === 'refuerzos' ? 'refuerzo' : 'anual',
    titulo: motivoSanitizado,
    motivo: motivoSanitizado,
    items: itemsSource.map(item => ({
      ...item,
      cantidad_a_licitar: editQty[item.producto_id] !== undefined ? editQty[item.producto_id] : item.cantidad_total
    }))
  }
  const res = await apiFetch('/api/compras/licitacion/anual/publicar', {
    token,
    method: 'POST',
    body: JSON.stringify(payload)
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Error al publicar')
  return data
}

export async function guardarAdjudicacionRequest({
  token,
  licitacionId,
  adjudicacion,
  formByProduct,
}) {
  const payload = {
    licitacion_id: Number(licitacionId),
    items: adjudicacion.map((item) => {
      const current = formByProduct[String(item.producto_id)] || {}
      return {
        producto_id: item.producto_id,
        proveedor_id: Number(current.proveedor_id),
        precio_compra_real: Number(current.precio_compra_real)
      }
    })
  }
  const res = await apiFetch('/api/compras/adjudicacion', { token, method: 'POST', body: JSON.stringify(payload) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'No se pudo guardar la adjudicacion')
  return data
}
