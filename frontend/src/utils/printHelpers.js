export const printMovimiento = (movimientoOrGroup, instituciones = [], productos = []) => {
  const printWindow = window.open('', '_blank', 'width=800,height=600')
  if (!printWindow) return

  const isGroup = Array.isArray(movimientoOrGroup);
  const movs = isGroup ? movimientoOrGroup : [movimientoOrGroup];
  const primer = movs[0];

  const institucionMatch = instituciones.find(i => i.nombre === primer.institucion_nombre)
  const direccionStr = institucionMatch && institucionMatch.direccion ? institucionMatch.direccion : ''
  const departamentoStr = institucionMatch && institucionMatch.departamento ? institucionMatch.departamento : ''
  const ubicacionParts = [direccionStr, departamentoStr, 'SAN JUAN'].filter(Boolean)
  const ubicacionDestino = primer.dependencia_destino
    ? 'Edificio Centro Cívico'
    : (ubicacionParts.join(' - ') || 'No registrada')

  const institucionNombre = primer.dependencia_destino
    ? `Centro Cívico - ${primer.dependencia_destino}`
    : (primer.institucion_nombre || '-')
  const cueDestino = primer.dependencia_destino
    ? ''
    : String(primer.institucion_cue || (institucionMatch && institucionMatch.cue) || '').trim()
  const depositoOrigen = primer.deposito_nombre || (primer.dependencia_destino ? 'CENTRO CÍVICO' : 'DEPOSITO CENTRAL')

  const parsedDate = primer.created_at ? new Date(primer.created_at) : new Date()
  const dateObj = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate
  const day = dateObj.getDate()
  const month = dateObj.getMonth() + 1
  const year = dateObj.getFullYear()
  const fechaStr = `${day}/${month}/${year}`

  const pad2 = (n) => String(n).padStart(2, '0')
  const ordenDispensacion = `OD${year}${pad2(month)}${pad2(day)}${pad2(dateObj.getHours())}${pad2(dateObj.getMinutes())}${pad2(dateObj.getSeconds())}`



  // Buscar codigo_sku de cada producto
  const getCodigoProducto = (mov) => {
    if (mov.codigo_sku) return mov.codigo_sku
    const prod = productos.find(p =>
      p.nombre === mov.producto_nombre ||
      p.id === mov.id_producto ||
      p.id === mov.producto_id
    )
    return prod && prod.codigo_sku ? prod.codigo_sku : '-'
  }

  const rowsHTML = movs.map((m) => `<tr>
    <td style="padding: 8px 12px; border-bottom: 1px solid #ddd; font-size: 12px; color: #333;">${getCodigoProducto(m)}</td>
    <td style="padding: 8px 12px; border-bottom: 1px solid #ddd; font-size: 12px; color: #333; text-transform: uppercase;">${(m.producto_nombre || m.producto || '-').toUpperCase()}</td>
    <td style="padding: 8px 12px; border-bottom: 1px solid #ddd; font-size: 12px; color: #333; text-align: right;">${Number(m.cantidad || 0).toFixed(2)}</td>
  </tr>`).join('');

  const cantidadItems = movs.length

  printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Orden de Dispensación de Productos</title>
        <style>
          @page {
            margin: 20mm 15mm 20mm 15mm;
            size: A4;
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            color: #222;
            font-size: 12px;
            line-height: 1.4;
            padding: 0;
          }
          .page-container {
            max-width: 720px;
            margin: 0 auto;
            padding: 30px 40px;
          }

          /* HEADER */
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 10px;
            padding-bottom: 0;
          }
          .header-left {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .header-left img {
            height: 42px;
            width: auto;
          }
          .header-left-text {
            line-height: 1.2;
          }
          .header-left-text .gob-name {
            font-size: 14px;
            font-weight: 700;
            color: #1a1a1a;
          }
          .header-left-text .gob-sub {
            font-size: 10px;
            color: #666;
          }
          .header-left-text .ministerio {
            font-size: 10px;
            color: #555;
            border-left: 1px solid #ccc;
            padding-left: 8px;
            margin-left: 8px;
            display: inline-block;
          }


          /* TÍTULO */
          .main-title {
            text-align: center;
            font-size: 16px;
            font-weight: 700;
            color: #111;
            margin: 18px 0 20px 0;
            padding-bottom: 8px;
            border-bottom: 2px solid #333;
            letter-spacing: 0.3px;
          }

          /* INFO SECTION */
          .info-section {
            margin-bottom: 20px;
            font-size: 12px;
            line-height: 1.9;
          }
          .info-row {
            display: flex;
            gap: 12px;
          }
          .info-row .info-left {
            flex: 1;
          }
          .info-row .info-right {
            text-align: right;
            white-space: nowrap;
          }
          .info-section strong {
            color: #111;
          }

          /* TABLE */
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
          }
          thead th {
            background: #f5f5f5;
            border-top: 2px solid #333;
            border-bottom: 2px solid #333;
            padding: 8px 12px;
            text-align: left;
            font-size: 11px;
            font-weight: 700;
            color: #111;
            text-transform: none;
          }
          thead th:last-child {
            text-align: right;
          }
          tbody td {
            padding: 7px 12px;
            border-bottom: 1px solid #e0e0e0;
            font-size: 12px;
          }
          tbody tr:last-child td {
            border-bottom: 2px solid #333;
          }

          /* FOOTER INFO */
          .footer-info {
            margin-top: 20px;
            font-size: 13px;
            font-weight: 600;
            color: #111;
          }

          @media print {
            body { padding: 0; }
            .page-container { padding: 0; max-width: none; }
          }
        </style>
      </head>
      <body>
        <div class="page-container">
          
          <!-- HEADER -->
          <div class="header">
            <div class="header-left">
              <img src="/faviconmin.png" alt="Logo San Juan" />
              <div class="header-left-text">
                <div class="gob-name">San Juan</div>
                <div class="gob-sub">Gobierno</div>
              </div>
              <span class="header-left-text ministerio">Ministerio de<br/>Educación</span>
            </div>
          </div>

          <!-- TÍTULO -->
          <div class="main-title">Orden de Dispensación de Productos</div>

          <!-- INFORMACIÓN -->
          <div class="info-section">
            <div><strong>Orden de Dispensación:</strong> ${ordenDispensacion}</div>
            <div><strong>Fecha:</strong> ${fechaStr}</div>
            <div><strong>Depósito Origen:</strong> ${depositoOrigen.toUpperCase()}</div>
            <div><strong>Destino:</strong> ${institucionNombre.toUpperCase()}</div>
            ${cueDestino ? `<div><strong>CUE:</strong> ${cueDestino}</div>` : ''}
            ${primer.cargo_retira ? `<div><strong>Receptor:</strong> ${primer.cargo_retira}</div>` : ''}
            <div><strong>Ubicación del Destino:</strong> ${ubicacionDestino}</div>
          </div>

          <!-- TABLA DE PRODUCTOS -->
          <table>
            <thead>
              <tr>
                <th style="width: 160px;">Código de Producto</th>
                <th>Descripción del Producto</th>
                <th style="width: 140px; text-align: right;">Cantidad Dispensada</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML}
            </tbody>
          </table>

          <!-- CANTIDAD DE ITEMS -->
          <div class="footer-info">
            Cantidad de Items &nbsp;&nbsp; ${cantidadItems}
          </div>

        </div>
      </body>
      </html>
    `)

  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => {
    printWindow.print()
    printWindow.close()
  }, 400)
}

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const formatDateDMY = (raw) => {
  if (!raw) return '-'
  const str = String(raw)
  if (/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) {
    const [y, m, d] = str.trim().split('-')
    return `${d}/${m}/${y}`
  }
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return '-'
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const y = date.getFullYear()
  return `${d}/${m}/${y}`
}

const formatQtyAR = (qty) =>
  Number(qty || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export const printHistorialMovimientos = ({
  historialTab = 'movimientos',
  groups = [],
  bajas = [],
  hasSelection = false,
  filters = {},
  bajaFilters = {},
  productos = [],
}) => {
  const printWindow = window.open('', '_blank', 'width=1100,height=720')
  if (!printWindow) return

  const findProduct = (item) =>
    productos.find(
      (p) =>
        (item.id_producto && Number(p.id) === Number(item.id_producto)) ||
        (item.producto_id && Number(p.id) === Number(item.producto_id)) ||
        (item.producto_nombre && p.nombre === item.producto_nombre)
    )

  const getCodigo = (item) => {
    if (item.codigo_sku) return item.codigo_sku
    const prod = findProduct(item)
    return prod?.codigo_sku || '-'
  }

  const getRubro = (item) => {
    if (item.categoria_nombre) return item.categoria_nombre
    const prod = findProduct(item)
    return prod?.categoria_nombre || '-'
  }

  const isBajas = historialTab === 'bajas'
  const reportTitle = isBajas ? 'Historial de Bajas de Productos' : 'Historial de Movimientos'

  const paramLeft = isBajas
    ? [
        { label: 'Depósito:', value: bajaFilters.depositoNombre || '[Todos]' },
        { label: 'Fecha Desde:', value: bajaFilters.desde ? formatDateDMY(bajaFilters.desde) : '[Todas]' },
        { label: 'Fecha Hasta:', value: bajaFilters.hasta ? formatDateDMY(bajaFilters.hasta) : '[Todas]' },
      ]
    : [
        { label: 'Origen / Destino:', value: filters.proveedor || '[Todos]' },
        { label: 'Fecha Desde:', value: filters.desde ? formatDateDMY(filters.desde) : '[Todas]' },
        { label: 'Fecha Hasta:', value: filters.hasta ? formatDateDMY(filters.hasta) : '[Todas]' },
      ]

  const paramRight = isBajas
    ? [
        { label: 'Registros:', value: `${bajas.length}` },
      ]
    : [
        { label: 'Tipo:', value: filters.tipo ? filters.tipo.toUpperCase() : '[Todos]' },
        { label: 'Usuario:', value: filters.usuario || '[Todos]' },
        { label: 'Alcance:', value: hasSelection ? `Seleccionados (${groups.length})` : `Todos (${groups.length})` },
      ]

  const renderParamsCol = (items) =>
    items
      .map(
        (p) => `
        <div class="param-row">
          <span class="param-label">${escapeHtml(p.label)}</span>
          <span class="param-value">${escapeHtml(p.value)}</span>
        </div>`
      )
      .join('')

  let tableHeadHtml = ''
  let tableBodyHtml = ''

  if (isBajas) {
    tableHeadHtml = `
      <tr>
        <th style="width: 10%;">Baja N°</th>
        <th style="width: 10%;">Fecha</th>
        <th style="width: 13%;">Código Producto</th>
        <th style="width: 30%;">Descripción del Producto</th>
        <th style="width: 14%;">Rubro</th>
        <th style="width: 8%; text-align: right;">Cant.</th>
        <th style="width: 15%;">Depósito</th>
        <th style="width: 10%;">Estado</th>
      </tr>
    `
    tableBodyHtml =
      bajas.length === 0
        ? `<tr><td colspan="8" style="text-align: center; padding: 18px; color: #64748b;">No hay bajas registradas para los parámetros indicados.</td></tr>`
        : bajas
            .map((b) => {
              const code = getCodigo(b)
              const rubro = getRubro(b)
              const desc = (b.producto_nombre || '-').toUpperCase()
              const dep = (b.deposito_nombre || '-').toUpperCase()
              const estado = (b.estado || '-').toUpperCase()
              return `
              <tr>
                <td>BAJ-${String(b.id || 0).padStart(6, '0')}</td>
                <td>${formatDateDMY(b.created_at)}</td>
                <td>${escapeHtml(code)}</td>
                <td>${escapeHtml(desc)}</td>
                <td>${escapeHtml(rubro.toUpperCase())}</td>
                <td style="text-align: right;">${formatQtyAR(b.cantidad)}</td>
                <td>${escapeHtml(dep)}</td>
                <td>${escapeHtml(estado)}</td>
              </tr>`
            })
            .join('')
  } else {
    const flatItems = groups.flatMap((g) => g.items || [])
    tableHeadHtml = `
      <tr>
        <th style="width: 10%;">Mov. N°</th>
        <th style="width: 9%;">Fecha</th>
        <th style="width: 12%;">Código Producto</th>
        <th style="width: 26%;">Descripción del Producto</th>
        <th style="width: 13%;">Rubro</th>
        <th style="width: 7%; text-align: right;">Cant.</th>
        <th style="width: 13%;">Origen / Destino</th>
        <th style="width: 10%;">Tipo / Estado</th>
      </tr>
    `
    tableBodyHtml =
      flatItems.length === 0
        ? `<tr><td colspan="8" style="text-align: center; padding: 18px; color: #64748b;">No hay movimientos para los parámetros indicados.</td></tr>`
        : flatItems
            .map((m) => {
              const tipo = String(m.tipo || '').toLowerCase()
              const code = getCodigo(m)
              const rubro = getRubro(m)
              const desc = (m.producto_nombre || '-').toUpperCase()
              let destino = '-'
              if (tipo === 'egreso' || tipo === 'devolucion') {
                destino = m.dependencia_destino
                  ? m.dependencia_destino
                  : m.institucion_nombre || '-'
              } else if (tipo === 'ingreso') {
                destino = m.proveedor_nombre || m.deposito_nombre || '-'
              } else {
                destino = m.deposito_nombre || '-'
              }
              const estadoText =
                tipo === 'egreso' && m.estado_egreso
                  ? `${tipo.toUpperCase()} (${String(m.estado_egreso).toUpperCase()})`
                  : tipo.toUpperCase()

              return `
              <tr>
                <td>MOV-${String(m.id || 0).padStart(6, '0')}</td>
                <td>${formatDateDMY(m.created_at)}</td>
                <td>${escapeHtml(code)}</td>
                <td>${escapeHtml(desc)}</td>
                <td>${escapeHtml(rubro.toUpperCase())}</td>
                <td style="text-align: right;">${formatQtyAR(m.cantidad)}</td>
                <td>${escapeHtml(String(destino).toUpperCase())}</td>
                <td>${escapeHtml(estadoText)}</td>
              </tr>`
            })
            .join('')
  }

  const fechaEmision = new Date().toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(reportTitle)}</title>
      <style>
        @page {
          size: A4 landscape;
          margin: 12mm 14mm;
        }
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        body {
          font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
          color: #111827;
          font-size: 10.5px;
          line-height: 1.35;
          padding: 8px 12px;
        }
        .report-header {
          display: grid;
          grid-template-columns: 1fr 2fr 1fr;
          align-items: center;
          padding-bottom: 10px;
          border-bottom: 1px solid #cbd5e1;
          margin-bottom: 12px;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .brand img {
          height: 36px;
          width: auto;
        }
        .brand-gob {
          line-height: 1.15;
          padding-right: 8px;
          border-right: 1px solid #94a3b8;
        }
        .brand-gob .gob-title {
          font-size: 13px;
          font-weight: 700;
          color: #111827;
        }
        .brand-gob .gob-sub {
          font-size: 9.5px;
          color: #475569;
        }
        .brand-min {
          font-size: 9.5px;
          line-height: 1.2;
          color: #334155;
        }
        .title-block {
          text-align: center;
        }
        .title-block .sys-name {
          font-size: 10px;
          color: #475569;
          margin-bottom: 3px;
        }
        .title-block h1 {
          font-size: 16px;
          font-weight: 700;
          color: #0f172a;
          letter-spacing: 0.2px;
        }
        .params-section {
          margin-bottom: 12px;
        }
        .params-title {
          font-size: 10.5px;
          font-weight: 700;
          color: #111827;
          margin-bottom: 6px;
        }
        .params-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
        }
        .param-row {
          display: flex;
          align-items: baseline;
          gap: 8px;
          margin-bottom: 3px;
          font-size: 10px;
        }
        .param-label {
          min-width: 110px;
          text-align: right;
          font-weight: 700;
          font-style: italic;
          color: #1e293b;
        }
        .param-value {
          color: #111827;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 6px;
        }
        thead th {
          text-align: left;
          font-size: 10px;
          font-weight: 700;
          color: #0f172a;
          padding: 6px 6px 5px 6px;
          border-bottom: 1.5px solid #1e293b;
          vertical-align: bottom;
        }
        tbody td {
          padding: 6px 6px;
          font-size: 9.8px;
          color: #1e293b;
          vertical-align: top;
        }
        tbody tr:nth-child(even) {
          background-color: #f8fafc;
        }
        .report-footer {
          margin-top: 18px;
          padding-top: 8px;
          border-top: 1px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          font-size: 9.5px;
          color: #475569;
        }
        @media print {
          body { padding: 0; }
          tbody tr { page-break-inside: avoid; }
        }
      </style>
    </head>
    <body>
      <div class="report-header">
        <div class="brand">
          <img src="/faviconmin.png" alt="Logo San Juan" />
          <div class="brand-gob">
            <div class="gob-title">San Juan</div>
            <div class="gob-sub">Gobierno</div>
          </div>
          <div class="brand-min">Ministerio de<br/>Educación</div>
        </div>
        <div class="title-block">
          <div class="sys-name">Sistema Integral de Gestión Educativa</div>
          <h1>${escapeHtml(reportTitle)}</h1>
        </div>
        <div></div>
      </div>

      <div class="params-section">
        <div class="params-title">Parámetros</div>
        <div class="params-grid">
          <div>${renderParamsCol(paramLeft)}</div>
          <div>${renderParamsCol(paramRight)}</div>
        </div>
      </div>

      <table>
        <thead>${tableHeadHtml}</thead>
        <tbody>${tableBodyHtml}</tbody>
      </table>

      <div class="report-footer">
        <span>${escapeHtml(fechaEmision)}</span>
        <span>${isBajas ? `Total de bajas: ${bajas.length}` : `Total de ítems: ${groups.reduce((acc, g) => acc + (g.items?.length || 0), 0)}`}</span>
      </div>
    </body>
    </html>
  `)

  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => {
    printWindow.print()
    printWindow.close()
  }, 400)
}
