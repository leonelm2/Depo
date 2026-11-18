import { apiFetch } from '../../api'

export async function printLoteComprobante({ loteId, token, setMsg }) {
  try {
    const res = await apiFetch(`/api/entregas/solicitudes-envio/seguimiento/${loteId}`, { token })
    if (!res.ok) {
      setMsg({ text: 'No se pudo cargar la información para imprimir el comprobante', type: 'error' })
      return
    }
    const data = await res.json()
    const { lote, instituciones } = data

    if (!lote) {
      setMsg({ text: 'Información del lote no encontrada', type: 'error' })
      return
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) return

    const fmtDate = v => v ? new Date(v).toLocaleDateString('es-AR') : '-'

    const resumenMap = {}
    for (const inst of (instituciones || [])) {
      for (const item of (inst.items || [])) {
        const key = item.producto_nombre
        if (!resumenMap[key]) resumenMap[key] = { nombre: key, unidad: item.unidad_medida || 'unidad', total: 0 }
        resumenMap[key].total += Number(item.cantidad_planificada || 0)
      }
    }
    const resumenList = Object.values(resumenMap)
    const resumenHtml = resumenList.map(r =>
      '<tr>' +
      '<td style="border:1px solid #d1d5db;padding:6px 8px;font-weight:600">' + r.nombre + '</td>' +
      '<td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;font-weight:bold;font-size:1.1rem;color:#ff8200">' + r.total + '</td>' +
      '<td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;color:#555">' + r.unidad + '</td>' +
      '</tr>'
    ).join('')

    let itemsHtml = ''
    for (const inst of (instituciones || [])) {
      const rowsHtml = (inst.items || []).map(item =>
        '<tr>' +
        '<td style="border:1px solid #d1d5db;padding:6px 8px">' + item.producto_nombre + '</td>' +
        '<td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;font-weight:bold">' + item.cantidad_planificada + '</td>' +
        '<td style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;color:#555">' + (item.unidad_medida || 'unidad') + '</td>' +
        '</tr>'
      ).join('')
      itemsHtml +=
        '<div style="margin-top:20px;border:1px solid #e2e8f0;border-radius:8px;padding:12px;page-break-inside:avoid">' +
        '<div style="font-weight:bold;font-size:1.05rem;border-bottom:1px solid #e2e8f0;padding-bottom:6px;margin-bottom:10px">' +
        inst.institucion_nombre + ' (CUE: ' + (inst.cue || '-') + ')' +
        '</div>' +
        '<table style="width:100%;border-collapse:collapse">' +
        '<thead><tr style="background:#f3f4f6">' +
        '<th style="border:1px solid #d1d5db;padding:6px 8px;text-align:left">Producto</th>' +
        '<th style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;width:120px">Cantidad</th>' +
        '<th style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;width:120px">Unidad</th>' +
        '</tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
        '</table></div>'
    }

    const modalidad = lote.tipo_envio === 'escuela_sede' ? 'Agrupado en Escuela Sede' : 'Envío Directo a Escuelas'
    const operador = ((lote.usuario_nombre || '') + ' ' + (lote.usuario_apellido || '')).trim()
    const obsHtml = lote.observaciones
      ? '<div style="grid-column:1/-1"><strong>Observaciones:</strong> ' + lote.observaciones + '</div>'
      : ''

    const html =
      '<!DOCTYPE html><html><head>' +
      '<title>Comprobante Lote #' + lote.lote_id + '</title>' +
      '<style>' +
      '* { box-sizing: border-box; font-family: Arial, sans-serif; }' +
      'body { margin: 24px; color: #111827; font-size: 13px; }' +
      'table { width: 100%; border-collapse: collapse; page-break-inside: avoid; }' +
      '@media print { .no-print { display:none; } body { margin: 12px; } }' +
      '</style></head><body>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #FF8200;padding-bottom:12px;margin-bottom:18px">' +
      '<div style="display:flex;align-items:center;gap:12px">' +
      '<img src="/faviconmin.png" alt="Logo" style="height:44px;width:auto" />' +
      '<div><strong style="font-size:1.1rem;display:block">San Juan Gobierno</strong>' +
      '<span style="color:#666;font-size:0.85rem">Ministerio de Educación</span></div>' +
      '</div>' +
      '<div style="text-align:right">' +
      '<strong style="font-size:1.1rem;display:block">Comprobante de Egreso Consolidado</strong>' +
      '<span style="color:#666;font-size:0.9rem">Lote de Envío #' + lote.lote_id + '</span>' +
      '</div></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;background:#f8fafc;padding:12px;border-radius:6px;border:1px solid #e2e8f0">' +
      '<div><strong>Departamento Destino:</strong> ' + (lote.departamento || '-') + '</div>' +
      '<div><strong>Depósito de Origen:</strong> ' + (lote.deposito_nombre || '-') + '</div>' +
      '<div><strong>Fecha Emisión:</strong> ' + fmtDate(lote.created_at) + '</div>' +
      '<div><strong>Modalidad:</strong> ' + modalidad + '</div>' +
      '<div style="grid-column:1/-1"><strong>Operador Emisor:</strong> ' + operador + '</div>' +
      obsHtml +
      '</div>' +
      '<h3 style="margin-top:20px;border-bottom:2px solid #FF8200;padding-bottom:6px;color:#ff8200">Resumen Total de Productos a Egresar</h3>' +
      '<table style="margin-bottom:20px">' +
      '<thead><tr style="background:#fff7ed">' +
      '<th style="border:1px solid #d1d5db;padding:6px 8px;text-align:left">Producto</th>' +
      '<th style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;width:120px">Total</th>' +
      '<th style="border:1px solid #d1d5db;padding:6px 8px;text-align:center;width:120px">Unidad</th>' +
      '</tr></thead>' +
      '<tbody>' + resumenHtml + '</tbody>' +
      '</table>' +
      '<h3 style="margin-top:20px;border-bottom:1px solid #e2e8f0;padding-bottom:6px;color:#ff8200">Detalle de Entregas por Institución</h3>' +
      itemsHtml +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:60px;page-break-inside:avoid">' +
      '<div style="border-top:1px solid #111827;padding-top:8px;text-align:center">Firma de Operador de Depósito</div>' +
      '<div style="border-top:1px solid #111827;padding-top:8px;text-align:center">Firma y Sello de Recepción</div>' +
      '</div>' +
      '</body></html>'

    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => { printWindow.print(); printWindow.close() }, 300)
  } catch {
    setMsg({ text: 'Error de conexión al cargar comprobante del lote', type: 'error' })
  }
}

export async function printValeReposicion({ valeId, token, setMsg }) {
  try {
    const res = await apiFetch(`/api/entregas/vales/${valeId}`, { token })
    if (!res.ok) {
      setMsg({ text: 'No se pudo cargar el vale de reposición', type: 'error' })
      return
    }
    const data = await res.json()
    const { vale, items } = data

    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) return

    const fmtDate = v => v ? new Date(v).toLocaleDateString('es-AR') : '-'

    const itemsHtml = (items || []).map(it =>
      '<tr>' +
      '<td style="border:1px solid #d1d5db;padding:8px 10px;font-weight:600">' + it.producto_nombre + '</td>' +
      '<td style="border:1px solid #d1d5db;padding:8px 10px;text-align:center;font-weight:bold;color:#b91c1c;font-size:1.1rem">' + it.cantidad_danada + '</td>' +
      '<td style="border:1px solid #d1d5db;padding:8px 10px;text-align:center;color:#555">' + (it.unidad_medida || 'unidad') + '</td>' +
      '</tr>'
    ).join('')

    const html =
      '<!DOCTYPE html><html><head>' +
      '<title>Vale de Reposición #' + vale.codigo_vale + '</title>' +
      '<style>' +
      '* { box-sizing: border-box; font-family: Arial, sans-serif; }' +
      'body { margin: 24px; color: #111827; font-size: 13px; }' +
      'table { width: 100%; border-collapse: collapse; page-break-inside: avoid; }' +
      '@media print { .no-print { display:none; } body { margin: 12px; } }' +
      '</style></head><body>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #dc2626;padding-bottom:12px;margin-bottom:18px">' +
      '<div style="display:flex;align-items:center;gap:12px">' +
      '<img src="/faviconmin.png" alt="Logo" style="height:44px;width:auto" />' +
      '<div><strong style="font-size:1.1rem;display:block">San Juan Gobierno</strong>' +
      '<span style="color:#666;font-size:0.85rem">Ministerio de Educación - Depósito Central</span></div>' +
      '</div>' +
      '<div style="text-align:right">' +
      '<strong style="font-size:1.1rem;display:block;color:#dc2626">VALE DE REPOSICIÓN POR DAÑO/ROTURA</strong>' +
      '<span style="color:#666;font-size:0.9rem;font-weight:bold">#' + vale.codigo_vale + '</span>' +
      '</div></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;background:#fef2f2;padding:12px;border-radius:6px;border:1px solid #fca5a5">' +
      '<div><strong>Institución Destino:</strong> ' + (vale.institucion_nombre || '-') + '</div>' +
      '<div><strong>CUE:</strong> ' + (vale.cue || '-') + '</div>' +
      '<div><strong>Lote de Origen:</strong> #' + (vale.lote_id || '-') + '</div>' +
      '<div><strong>Depósito Emisor:</strong> ' + (vale.deposito_nombre || 'Depósito Central') + '</div>' +
      '<div><strong>Fecha Emisión:</strong> ' + fmtDate(vale.created_at) + '</div>' +
      '<div><strong>Emisor responsable:</strong> ' + (vale.usuario_nombre || '') + ' ' + (vale.usuario_apellido || '') + '</div>' +
      '<div style="grid-column:1/-1"><strong>Motivo del Vale:</strong> ' + (vale.motivo || 'Rotura / daño en transporte') + '</div>' +
      '</div>' +
      '<h3 style="margin-top:20px;border-bottom:2px solid #dc2626;padding-bottom:6px;color:#dc2626">Detalle de Mercadería Dañada a Reponer</h3>' +
      '<table style="margin-bottom:24px">' +
      '<thead><tr style="background:#fee2e2">' +
      '<th style="border:1px solid #d1d5db;padding:8px 10px;text-align:left">Producto</th>' +
      '<th style="border:1px solid #d1d5db;padding:8px 10px;text-align:center;width:120px">Cantidad Dañada</th>' +
      '<th style="border:1px solid #d1d5db;padding:8px 10px;text-align:center;width:120px">Unidad</th>' +
      '</tr></thead>' +
      '<tbody>' + itemsHtml + '</tbody>' +
      '</table>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:60px;page-break-inside:avoid">' +
      '<div style="border-top:1px solid #111827;padding-top:8px;text-align:center">Firma de Emisión Depósito Central</div>' +
      '<div style="border-top:1px solid #111827;padding-top:8px;text-align:center">Firma Transportista / Encargado</div>' +
      '</div>' +
      '</body></html>'

    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => { printWindow.print(); printWindow.close() }, 300)
  } catch {
    setMsg({ text: 'Error al imprimir vale de reposición', type: 'error' })
  }
}
