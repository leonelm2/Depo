import Modal from '../ui/Modal'

export function CreateProductoModal({
  isOpen,
  onClose,
  onSubmit,
  form,
  setForm,
  categorias
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Crear nuevo producto" maxWidth={760}>
      <form onSubmit={onSubmit} className="responsive-grid-2-sm" style={{ gap: 14 }}>
        <div>
          <label>Código / SKU</label>
          <input type="text" value={form.codigo_sku} onChange={e => setForm({ ...form, codigo_sku: e.target.value })} placeholder="Ej: ART-001" />
        </div>
        <div>
          <label>Nombre del producto *</label>
          <input type="text" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Resma A4 75g" required />
        </div>
        <div>
          <label>Marca / Fabricante</label>
          <input type="text" value={form.marca} onChange={e => setForm({ ...form, marca: e.target.value })} placeholder="Ej: Ledesma" />
        </div>
        <div>
          <label>Categoría</label>
          <select value={form.id_categoria} onChange={e => setForm({ ...form, id_categoria: e.target.value })}>
            <option value="">-- Sin categoría --</option>
            {categorias.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label>Unidad de medida</label>
          <input type="text" value={form.unidad_medida} onChange={e => setForm({ ...form, unidad_medida: e.target.value })} placeholder="Ej: unidad, litro, kg, pack" />
        </div>
        <div>
          <label>Stock mínimo (alerta)</label>
          <input type="number" value={form.stock_minimo} onChange={e => setForm({ ...form, stock_minimo: e.target.value })} placeholder="0" min="0" />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label>Ubicación en Depósito</label>
          <input type="text" value={form.ubicacion_estante} onChange={e => setForm({ ...form, ubicacion_estante: e.target.value })} placeholder="Ej: Pasillo 2 - Estante B" />
        </div>
        <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <input
            type="checkbox"
            id="create-es-perecedero"
            checked={form.es_perecedero}
            onChange={e => setForm({ ...form, es_perecedero: e.target.checked })}
            style={{ width: 'auto', minHeight: 'auto', cursor: 'pointer' }}
          />
          <label htmlFor="create-es-perecedero" style={{ margin: 0, textTransform: 'none', cursor: 'pointer', fontSize: '0.9rem' }}>
            Es producto perecedero (requiere control de fecha de vencimiento)
          </label>
        </div>
        <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <input
            type="checkbox"
            id="create-requiere-autorizacion"
            checked={form.requiere_autorizacion}
            onChange={e => setForm({ ...form, requiere_autorizacion: e.target.checked })}
            style={{ width: 'auto', minHeight: 'auto', cursor: 'pointer' }}
          />
          <label htmlFor="create-requiere-autorizacion" style={{ margin: 0, textTransform: 'none', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600, color: '#92400e' }}>
            🔒 Producto de Cápsula de Seguridad (requiere autorización de Admin para movimientos)
          </label>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label>Descripción / Observaciones</label>
          <textarea
            value={form.descripcion}
            onChange={e => setForm({ ...form, descripcion: e.target.value })}
            placeholder="Detalles adicionales, contenido o especificaciones técnicas..."
            rows={3}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', fontFamily: 'Ubuntu, sans-serif', fontSize: '0.9rem' }}
          />
        </div>
        <div className="mobile-stack" style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
          <button type="button" className="secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" style={{ width: 'auto', margin: 0, padding: '8px 18px' }}>Guardar producto</button>
        </div>
      </form>
    </Modal>
  )
}

export function EditProductoModal({
  isOpen,
  onClose,
  onSubmit,
  editModal,
  setEditModal,
  categorias,
  user
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Editar producto" maxWidth={760}>
      {editModal && (
        <form onSubmit={onSubmit} className="responsive-grid-2-sm" style={{ gap: 14 }}>
          <div>
            <label>Código / SKU</label>
            <input type="text" value={editModal.codigo_sku} onChange={e => setEditModal({ ...editModal, codigo_sku: e.target.value })} placeholder="Ej: ART-001" />
          </div>
          <div>
            <label>Nombre del producto *</label>
            <input type="text" value={editModal.nombre} onChange={e => setEditModal({ ...editModal, nombre: e.target.value })} placeholder="Ej: Resma A4 75g" required />
          </div>
          <div>
            <label>Marca / Fabricante</label>
            <input type="text" value={editModal.marca} onChange={e => setEditModal({ ...editModal, marca: e.target.value })} placeholder="Ej: Ledesma" />
          </div>
          <div>
            <label>Categoría</label>
            <select value={editModal.id_categoria} onChange={e => setEditModal({ ...editModal, id_categoria: e.target.value })}>
              <option value="">-- Sin categoría --</option>
              {categorias.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.nombre}</option>
              ))}
            </select>
          </div>
          <div>
            <label>Unidad de medida</label>
            <input type="text" value={editModal.unidad_medida} onChange={e => setEditModal({ ...editModal, unidad_medida: e.target.value })} placeholder="Ej: unidad, litro, kg, pack" />
          </div>
          <div>
            <label>Stock mínimo (alerta)</label>
            <input type="number" value={editModal.stock_minimo} onChange={e => setEditModal({ ...editModal, stock_minimo: e.target.value })} placeholder="0" min="0" />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label>Ubicación en Depósito</label>
            <input type="text" value={editModal.ubicacion_estante} onChange={e => setEditModal({ ...editModal, ubicacion_estante: e.target.value })} placeholder="Ej: Pasillo 2 - Estante B" />
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <input
              type="checkbox"
              id="edit-es-perecedero"
              checked={editModal.es_perecedero}
              onChange={e => setEditModal({ ...editModal, es_perecedero: e.target.checked })}
              style={{ width: 'auto', minHeight: 'auto', cursor: 'pointer' }}
            />
            <label htmlFor="edit-es-perecedero" style={{ margin: 0, textTransform: 'none', cursor: 'pointer', fontSize: '0.9rem' }}>
              Es producto perecedero (requiere control de fecha de vencimiento)
            </label>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
            <input
              type="checkbox"
              id="edit-requiere-autorizacion"
              checked={editModal.requiere_autorizacion}
              onChange={e => setEditModal({ ...editModal, requiere_autorizacion: e.target.checked })}
              style={{ width: 'auto', minHeight: 'auto', cursor: 'pointer' }}
            />
            <label htmlFor="edit-requiere-autorizacion" style={{ margin: 0, textTransform: 'none', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600, color: '#92400e' }}>
              🔒 Producto de Cápsula de Seguridad (requiere autorización de Admin para movimientos)
            </label>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label>Descripción / Observaciones</label>
            <textarea
              value={editModal.descripcion}
              onChange={e => setEditModal({ ...editModal, descripcion: e.target.value })}
              placeholder="Detalles adicionales, contenido o especificaciones técnicas..."
              rows={3}
              style={{ width: '100%', padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', fontFamily: 'Ubuntu, sans-serif', fontSize: '0.9rem' }}
            />
          </div>
          <div className="mobile-stack" style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
            <button type="button" className="secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" style={{ width: 'auto', margin: 0, padding: '8px 18px' }}>Guardar cambios</button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export function DeleteProductoModal({
  isOpen,
  onClose,
  deleteModal,
  confirmDelete
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Confirmar eliminación" maxWidth={520}>
      {deleteModal && (
        <div>
          <p style={{ marginTop: 8, marginBottom: 20 }}>
            ¿Está seguro que quiere eliminar "{deleteModal.nombre}"?
          </p>
          <div className="mobile-stack" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="secondary" onClick={onClose}>No</button>
            <button type="button" onClick={confirmDelete} style={{ width: 'auto', margin: 0, padding: '10px 18px', background: 'var(--red)' }}>Sí, eliminar</button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export function DetailProductoModal({
  detailModal,
  onClose,
  isOperadorCivico
}) {
  return (
    <Modal
      isOpen={!!detailModal}
      onClose={onClose}
      title={
        <span>
          {detailModal?.producto?.nombre}
          <span style={{ fontSize: '1rem', color: 'var(--muted)', marginLeft: 8, fontWeight: 'normal' }}>
            ({detailModal?.producto?.codigo_sku || `#${detailModal?.producto?.id}`})
          </span>
        </span>
      }
      maxWidth={720}
    >
      {detailModal && (
        <div>
          <div style={{ background: '#f8fafc', padding: 16, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 20 }}>
            <p style={{ margin: '0 0 8px 0' }}><strong>Marca:</strong> {detailModal.producto?.marca || '-'}</p>
            <p style={{ margin: '0 0 8px 0' }}><strong>Categoría:</strong> {detailModal.producto?.categoria_nombre || '-'}</p>
            <p style={{ margin: 0 }}><strong>Descripción:</strong> {detailModal.producto?.descripcion || '-'}</p>
          </div>

          <h4 style={{ marginBottom: 12 }}>📦 Distribución por Depósito</h4>
          {(() => {
            const deps = isOperadorCivico
              ? (detailModal.depositos || []).filter(d => (d.deposito || '').toLowerCase().includes('civico') || (d.deposito || '').toLowerCase().includes('cívico'))
              : (detailModal.depositos || [])
            if (deps.length === 0) {
              return <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No hay stock registrado{isOperadorCivico ? ' en el Centro Cívico' : ' en ningún depósito'}.</p>
            }
            return (
              <table style={{ marginBottom: 24 }}>
                <thead>
                  <tr style={{ background: '#f1f5f9' }}>
                    <th>Depósito</th>
                    <th style={{ textAlign: 'right' }}>Cantidad</th>
                  </tr>
                </thead>
                <tbody>
                  {deps.map((d, idx) => (
                    <tr key={idx}>
                      <td>{d.deposito}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--blue)' }}>{d.cantidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          })()}

          <h4 style={{ marginBottom: 12 }}>📅 Fechas de Vencimiento</h4>
          {detailModal.vencimientos?.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No hay fechas de vencimiento registradas.</p>
          ) : (
            <table>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th>Depósito</th>
                  <th>Fecha Vencimiento</th>
                  <th style={{ textAlign: 'right' }}>Cantidad Ingresada</th>
                </tr>
              </thead>
              <tbody>
                {detailModal.vencimientos.map((v, idx) => {
                  const isExpired = new Date(v.fecha_vencimiento) < new Date()
                  return (
                    <tr key={idx}>
                      <td>{v.deposito}</td>
                      <td style={{ color: isExpired ? 'var(--red)' : 'inherit', fontWeight: isExpired ? 'bold' : 'normal' }}>
                        {new Date(v.fecha_vencimiento).toLocaleDateString()} {isExpired && ' (Vencido)'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{v.cantidad}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Modal>
  )
}

export function ImportProductoModal({
  isOpen,
  onClose,
  importLoading,
  fileInputRef,
  handleImportExcel
}) {
  return (
    <Modal isOpen={isOpen} onClose={() => !importLoading && onClose()} title="Importar Productos (Excel / CSV)" maxWidth={600}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.95rem' }}>
          Selecciona un archivo Excel (<code>.xlsx</code>) o CSV para cargar múltiples productos.
          El archivo debe tener al menos una columna llamada <strong>"Nombre"</strong>.
        </p>
        <ul style={{ margin: 0, color: 'var(--muted)', fontSize: '0.85rem', paddingLeft: 20 }}>
          <li>Otras columnas detectadas automáticamente: <code>SKU</code>, <code>Marca</code>, <code>Stock Actual</code>, <code>Minimo</code>, <code>Categoria</code>, <code>Unidad</code>, <code>Ubicacion</code>, <code>Precio</code>, <code>Perecedero</code>, <code>Descripcion</code>.</li>
          <li>Si el producto tiene stock actual, se ingresará como un movimiento de ingreso automático.</li>
        </ul>

        <div style={{ background: '#f8fafc', padding: 24, borderRadius: 8, border: '2px dashed var(--border)', textAlign: 'center', marginTop: 10 }}>
          <input
            type="file"
            accept=".xlsx, .xls, .csv"
            ref={fileInputRef}
            onChange={handleImportExcel}
            style={{ display: 'none' }}
            id="excel-upload"
            disabled={importLoading}
          />
          <label htmlFor="excel-upload" style={{ cursor: importLoading ? 'wait' : 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '2rem' }}>📊</span>
            <span style={{ fontWeight: 600, color: 'var(--blue)' }}>
              {importLoading ? 'Procesando archivo...' : 'Haz clic para seleccionar el archivo'}
            </span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
          <button type="button" className="secondary" onClick={onClose} disabled={importLoading}>Cancelar</button>
        </div>
      </div>
    </Modal>
  )
}

export function ExportProductoModal({
  isOpen,
  onClose,
  handleExportExcel
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Exportar a Excel" maxWidth={500}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p style={{ margin: 0, color: 'var(--dark)' }}>
          Selecciona qué productos deseas incluir en el archivo exportado:
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            onClick={() => handleExportExcel(false)}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            📄 Exportar Todos los Productos
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => handleExportExcel(true)}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: '#f0fdf4', color: '#166534', borderColor: '#bbf7d0' }}
          >
            📦 Exportar Solo con Stock Actual (&gt; 0)
          </button>
        </div>
      </div>
    </Modal>
  )
}
