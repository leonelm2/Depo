import { apiFetch } from '../../api'
import { getTodayStr } from './movimientosHelpers'

export async function executeEgresoSubmit({
  token,
  loteEgreso,
  depositos,
  egresoInst,
  egresoDeposito,
  instituciones,
  egresoCargo,
  egresoFechaPedido,
  egresoFechaSalidaCamion,
  egresoMotivo,
  setMsg,
  onSuccessEgreso,
  onSuccessTraslado,
}) {
  const destDeposito = depositos.find(d => d.nombre.toLowerCase() === egresoInst.trim().toLowerCase())

  if (egresoDeposito && !destDeposito) {
    const instMatch = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
    if (!instMatch || !egresoCargo) {
      setMsg({ text: 'Seleccione institucion y cargo', type: 'error' })
      return
    }
    for (const item of loteEgreso) {
      const res = await apiFetch(`/api/depositos/${egresoDeposito}/egreso`, {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_producto: item.producto_id,
          cantidad: item.cantidad,
          id_institucion: instMatch.id,
          cargo_retira: egresoCargo,
          fecha_pedido: egresoFechaPedido || null,
          fecha_salida_camion: egresoFechaSalidaCamion || null,
          motivo: egresoCargo + ': ' + egresoMotivo.trim()
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error al registrar egreso', type: 'error' })
        return
      }
    }
    onSuccessEgreso(true)
    return
  }

  if (destDeposito) {
    if (!egresoDeposito || destDeposito.id == egresoDeposito) {
      setMsg({ text: 'Seleccione un depósito de origen válido y distinto al destino', type: 'error' })
      return
    }
    for (const item of loteEgreso) {
      const payload = {
        id_producto: item.producto_id,
        cantidad: item.cantidad,
        origen_id: parseInt(egresoDeposito, 10),
        destino_id: destDeposito.id,
        motivo: egresoMotivo.trim() || 'Traslado entre depósitos'
      }
      const res = await apiFetch('/api/depositos/mover', { token, method: 'POST', body: JSON.stringify(payload) })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error en traslado', type: 'error' })
        return
      }
    }
    onSuccessTraslado()
    return
  }

  const instMatch = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
  if (!instMatch || !egresoCargo) {
    setMsg({ text: 'Seleccione institucion y cargo', type: 'error' })
    return
  }

  const payload = {
    tipo: 'egreso',
    institucion_id: instMatch.id,
    cargo_retira: egresoCargo,
    fecha_pedido: egresoFechaPedido || null,
    fecha_salida_camion: egresoFechaSalidaCamion || null,
    motivo: egresoMotivo.trim() || null,
    productos: loteEgreso
  }

  const res = await apiFetch('/api/movimientos/directo', {
    token,
    method: 'POST',
    body: JSON.stringify(payload)
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    setMsg({ text: data.error || 'Error al registrar egreso', type: 'error' })
    return
  }

  onSuccessEgreso(false)
}

export async function executeIngresoSubmit({
  token,
  loteIngreso,
  ingresoDeposito,
  ingresoMotivo,
  setMsg,
  onSuccess,
}) {
  for (const item of loteIngreso) {
    const isTransfer = String(item.proveedor_id).startsWith('dep-')
    const targetId = String(item.proveedor_id).split('-')[1]

    if (isTransfer) {
      const res = await apiFetch('/api/depositos/mover', {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_producto: item.producto_id,
          cantidad: item.cantidad,
          origen_id: targetId,
          destino_id: ingresoDeposito,
          motivo: ingresoMotivo.trim() || 'Traslado entre depósitos'
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.details || data.error || 'No se pudo registrar traslado', type: 'error' })
        return
      }
    } else {
      const provId = targetId || null
      const res = await apiFetch(`/api/depositos/${ingresoDeposito}/ingreso`, {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_producto: item.producto_id,
          cantidad: item.cantidad,
          motivo: ingresoMotivo.trim() || null,
          fecha_vencimiento: item.fecha_vencimiento,
          id_proveedor: provId
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.details || data.error || 'No se pudo registrar ingreso', type: 'error' })
        return
      }
    }
  }
  onSuccess()
}

export async function executeDevolucionSubmit({
  token,
  loteDevolucion,
  devolucionDeposito,
  devolucionMotivo,
  devolucionMantenerReserva,
  instMatch,
  setMsg,
  onSuccess,
}) {
  for (const item of loteDevolucion) {
    const res = await apiFetch(`/api/depositos/${devolucionDeposito}/devolucion`, {
      token,
      method: 'POST',
      body: JSON.stringify({
        id_producto: item.producto_id,
        cantidad: item.cantidad,
        motivo: devolucionMotivo.trim() || null,
        mantener_reserva: devolucionMantenerReserva,
        id_institucion: instMatch ? instMatch.id : null
      })
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.details || data.error || 'No se pudo registrar la devolución', type: 'error' })
      return
    }
  }
  onSuccess()
}
