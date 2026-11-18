import { apiFetch } from '../../api'

export function countEntriesWithPositiveQty(mapObj) {
  return Object.values(mapObj).filter((items) =>
    Object.values(items || {}).some((qty) => Number(qty) > 0)
  ).length
}

export function computeEscuelasSede(detalleDepartamento) {
  if (!detalleDepartamento?.solicitudes) return []
  const unique = new Map()
  for (const sol of detalleDepartamento.solicitudes) {
    if (sol.id_institucion && !unique.has(sol.id_institucion)) {
      unique.set(sol.id_institucion, {
        id_institucion: sol.id_institucion,
        nombre: sol.institucion_nombre,
        cue: sol.cue,
        establecimiento_cabecera: sol.establecimiento_cabecera
      })
    }
  }
  return Array.from(unique.values()).sort((a, b) => a.nombre.localeCompare(b.nombre))
}

export function computeResumenEgresos(detalleDepartamento) {
  const map = new Map()
  if (!detalleDepartamento?.solicitudes) return []
  for (const sol of detalleDepartamento.solicitudes) {
    for (const item of (sol.productos_pedido_anual || [])) {
      if (!item.en_solicitud || !item.cantidad_solicitada_solicitud) continue
      const qty = Number(item.cantidad_solicitada_solicitud)
      if (qty <= 0) continue
      const id = Number(item.producto_id)
      if (!map.has(id)) {
        map.set(id, {
          producto_id: id,
          producto_nombre: item.producto_nombre,
          unidad_medida: item.unidad_medida,
          cantidad: 0
        })
      }
      map.get(id).cantidad += qty
    }
  }
  return Array.from(map.values())
}

export async function fetchModalResultadoData({ loteId, token, setMsg, onLoaded }) {
  try {
    const res = await apiFetch(`/api/entregas/solicitudes-envio/seguimiento/${loteId}`, { token })
    if (res.ok) {
      const data = await res.json()
      const initialMap = {}
      for (const inst of (data.instituciones || [])) {
        for (const item of (inst.items || [])) {
          const key = `${inst.id_institucion}:${item.id_producto}`
          initialMap[key] = {
            id_institucion: inst.id_institucion,
            id_producto: item.id_producto,
            cantidad_planificada: item.cantidad_planificada,
            cantidad_recibida: item.cantidad_planificada,
            cantidad_danada: 0,
            motivo_danio: ''
          }
        }
      }
      onLoaded(data.lote, data.instituciones || [], initialMap)
    } else {
      setMsg({ text: 'No se pudo cargar el detalle del lote', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error al abrir panel de resultado', type: 'error' })
  }
}

export async function executeGuardarResultadoEntrega({
  loteId, token, resultadoTipo, observacionesResultado, itemsDanosMap, setSavingEnvio, setMsg, onSuccess
}) {
  if (!loteId) return
  const payloadItems = Object.values(itemsDanosMap).map(item => ({
    id_institucion: item.id_institucion,
    id_producto: item.id_producto,
    cantidad_recibida: Number(item.cantidad_recibida || 0),
    cantidad_danada: Number(item.cantidad_danada || 0),
    motivo_danio: item.motivo_danio || ''
  }))

  setSavingEnvio(true)
  try {
    const res = await apiFetch(`/api/entregas/lote/${loteId}/registrar-resultado`, {
      method: 'POST',
      token,
      body: JSON.stringify({
        resultado: resultadoTipo,
        observaciones: observacionesResultado,
        items: payloadItems
      })
    })
    if (res.ok) {
      const data = await res.json()
      setMsg({ text: data.message || 'Resultado de entrega registrado correctamente.', type: 'success' })
      onSuccess(data.vale_id)
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'Error al registrar resultado', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de conexión al guardar resultado de entrega', type: 'error' })
  } finally {
    setSavingEnvio(false)
  }
}

export async function executeConfirmarDespachoLote({
  loteId, token, fechaDespachoReal, obsDespacho, setSavingEnvio, setMsg, onSuccess
}) {
  if (!loteId) return
  setSavingEnvio(true)
  try {
    const res = await apiFetch(`/api/entregas/lote/${loteId}/despachar`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({
        fecha_despacho_real: fechaDespachoReal,
        observaciones: obsDespacho
      })
    })
    if (res.ok) {
      setMsg({ text: `Lote #${loteId} despachado exitosamente. Fecha real de salida: ${fechaDespachoReal}`, type: 'success' })
      onSuccess()
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo despachar el lote', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de conexión al despachar lote', type: 'error' })
  } finally {
    setSavingEnvio(false)
  }
}

export async function executeConfirmarEnvioOperadorDirecto({
  selectedDeposito, opEntregas, token, anioActual, opDepartamento, opFechaSalida, setSavingOp, setMsg, onSuccess
}) {
  if (!selectedDeposito) {
    setMsg({ text: 'Seleccione un depósito de origen', type: 'error' })
    return
  }

  const payloadEntregas = Object.entries(opEntregas)
    .map(([idInstitucion, productos]) => {
      const items = Object.entries(productos || {})
        .filter(([, qty]) => Number(qty) > 0)
        .map(([idProducto, qty]) => ({ id_producto: Number(idProducto), cantidad: Number(qty) }))
      return { id_institucion: Number(idInstitucion), items }
    })
    .filter((row) => row.items.length > 0)

  if (payloadEntregas.length === 0) {
    setMsg({ text: 'Cargue al menos una cantidad para enviar a una escuela', type: 'error' })
    return
  }

  setSavingOp(true)
  try {
    const res = await apiFetch('/api/entregas/operador-directo', {
      token,
      method: 'POST',
      body: JSON.stringify({
        anio: anioActual,
        id_deposito: Number(selectedDeposito),
        departamento: opDepartamento || 'Varios',
        fecha_despacho_real: opFechaSalida,
        observaciones: `Envío directo armado por operador - ${opDepartamento || 'Escuelas seleccionadas'}`,
        entregas: payloadEntregas,
      }),
    })

    if (res.ok) {
      const data = await res.json()
      setMsg({ text: `Envío de palet armado con éxito en Estado 1 (Armado). Lote #${data.lote_id}`, type: 'success' })
      onSuccess(data.lote_id)
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo crear el envío directo', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de conexión al crear envío directo', type: 'error' })
  } finally {
    setSavingOp(false)
  }
}

export async function executeConfirmarEgresoMultiple({
  detalleZona, selectedDeposito, entregas, token, anioActual, setSaving, setMsg, onSuccess
}) {
  if (!detalleZona?.zona?.id) {
    setMsg({ text: 'Seleccione una zona para distribuir', type: 'error' })
    return
  }
  if (!selectedDeposito) {
    setMsg({ text: 'Seleccione un depósito de origen', type: 'error' })
    return
  }

  const payloadEntregas = Object.entries(entregas)
    .map(([idInstitucion, productos]) => {
      const items = Object.entries(productos || {})
        .filter(([, qty]) => Number(qty) > 0)
        .map(([idProducto, qty]) => ({ id_producto: Number(idProducto), cantidad: Number(qty) }))
      return { id_institucion: Number(idInstitucion), items }
    })
    .filter((row) => row.items.length > 0)

  if (payloadEntregas.length === 0) {
    setMsg({ text: 'Cargue al menos una cantidad para una escuela de la zona', type: 'error' })
    return
  }

  setSaving(true)
  try {
    const res = await apiFetch('/api/depositos/distribucion/egreso-multiple', {
      token,
      method: 'POST',
      body: JSON.stringify({
        zona_id: Number(detalleZona.zona.id),
        anio: anioActual,
        id_deposito: Number(selectedDeposito),
        observaciones: `Distribución zonal ${detalleZona.zona.nombre}`,
        entregas: payloadEntregas,
      }),
    })

    if (res.ok) {
      const data = await res.json()
      setMsg({ text: `Egreso múltiple registrado. Lote #${data.lote_id}`, type: 'success' })
      onSuccess()
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo registrar el egreso múltiple', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de conexión al registrar egreso múltiple', type: 'error' })
  } finally {
    setSaving(false)
  }
}

export async function executeConfirmarEgresoDepartamento({
  detalleDepartamento, selectedDeposito, tipoEnvio, selectedSede, token, setSavingEnvio, setMsg, onSuccess
}) {
  if (!detalleDepartamento?.departamento) {
    setMsg({ text: 'Seleccione un departamento para distribuir', type: 'error' })
    return
  }
  if (!selectedDeposito) {
    setMsg({ text: 'Seleccione un depósito de origen', type: 'error' })
    return
  }
  if (tipoEnvio === 'escuela_sede' && !selectedSede) {
    setMsg({ text: 'Debe seleccionar una Escuela Sede cabecera', type: 'error' })
    return
  }

  const payloadEntregas = (detalleDepartamento.solicitudes || [])
    .map((sol) => {
      const items = (sol.productos_pedido_anual || [])
        .filter(p => p.en_solicitud && Number(p.cantidad_solicitada_solicitud) > 0)
        .map(p => ({ id_producto: Number(p.producto_id), cantidad: Number(p.cantidad_solicitada_solicitud) }))
      return { id_solicitud: Number(sol.id), items }
    })
    .filter((row) => row.items.length > 0)

  if (payloadEntregas.length === 0) {
    setMsg({ text: 'No hay productos solicitados para egresar en este departamento', type: 'error' })
    return
  }

  setSavingEnvio(true)
  try {
    const res = await apiFetch('/api/entregas/solicitudes-envio/egreso-multiple', {
      token,
      method: 'POST',
      body: JSON.stringify({
        departamento: detalleDepartamento.departamento,
        id_deposito: Number(selectedDeposito),
        observaciones: `Distribución por envío - ${detalleDepartamento.departamento}`,
        entregas: payloadEntregas,
        tipo_envio: tipoEnvio,
        id_institucion_sede: tipoEnvio === 'escuela_sede' ? Number(selectedSede) : null,
      }),
    })

    if (res.ok) {
      const data = await res.json()
      setMsg({ text: `Egreso por departamento registrado. Lote: #${data.lote_id}`, type: 'success' })
      onSuccess(data.lote_id)
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo registrar el egreso por departamento', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de conexión al registrar egreso por departamento', type: 'error' })
  } finally {
    setSavingEnvio(false)
  }
}

export async function executeEntregarSede({ solicitudId, token, setSavingEnvio, setMsg, onSuccess }) {
  if (!window.confirm('¿Confirmar la entrega final de esta solicitud desde la Sede?')) return
  setSavingEnvio(true)
  try {
    const res = await apiFetch(`/api/entregas/sedes/${solicitudId}/entregar`, { method: 'POST', token })
    if (res.ok) {
      setMsg({ text: 'Entrega confirmada correctamente.', type: 'success' })
      onSuccess()
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'Error al confirmar la entrega', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de conexión', type: 'error' })
  } finally {
    setSavingEnvio(false)
  }
}
