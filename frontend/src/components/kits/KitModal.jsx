import ActionIcon from '../ui/ActionIcon'

export function emptyForm() {
  return {
    id: null,
    nombre: '',
    descripcion: '',
    items: [{ producto_id: '', cantidad: '' }]
  }
}

export default function KitModal({
  modalOpen,
  closeModal,
  form,
  setForm,
  handleSubmit,
  productosOrdenados,
  updateItem,
  removeItem,
  addItem,
  saving,
}) {
  if (!modalOpen) return null

  return (
    <div
      className="modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
    >
      <div className="modal-content" style={{ padding: 32, maxWidth: 850, overflowY: 'auto' }}>
        <h3 style={{ marginTop: 0, color: '#1e3a8a', fontSize: '1.4rem', fontWeight: 800 }}>{form.id ? 'Editar kit' : 'Nuevo kit'}</h3>
        <form onSubmit={handleSubmit} className="grid">
          <div>
            <label>Nombre del kit</label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              placeholder="Ej: Kit Primaria Turno Manana"
              required
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label>Descripcion</label>
            <input
              type="text"
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              placeholder="Enfoque del kit o nota interna"
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ fontWeight: 600, color: '#334155', marginBottom: 10, display: 'block' }}>Productos del kit</label>
            <div style={{ display: 'grid', gap: 12 }}>
              {form.items.map((item, index) => (
                <div key={`kit-item-${index}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(120px, 150px) auto', gap: 10, alignItems: 'end' }}>
                  <div>
                    <select
                      value={item.producto_id}
                      onChange={(e) => updateItem(index, 'producto_id', e.target.value)}
                      required
                    >
                      <option value="">Seleccionar producto...</option>
                      {productosOrdenados
                        .filter(p => {
                          const selectedProductIds = form.items.map(i => String(i.producto_id)).filter(Boolean)
                          return !selectedProductIds.includes(String(p.id)) || String(p.id) === String(item.producto_id)
                        })
                        .map((producto) => (
                          <option key={producto.id} value={producto.id}>
                            {producto.nombre}{producto.marca ? ` - ${producto.marca}` : ''} ({producto.unidad_medida || 'unidad'})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={item.cantidad}
                      onChange={(e) => updateItem(index, 'cantidad', e.target.value)}
                      placeholder="Cantidad"
                      required
                      style={{ margin: 0 }}
                    />
                  </div>
                  <button 
                    type="button" 
                    onClick={() => removeItem(index)} 
                    disabled={form.items.length === 1}
                    style={{ 
                      width: 'auto', 
                      margin: 0, 
                      padding: '10px 14px', 
                      borderRadius: 8, 
                      background: '#fee2e2', 
                      color: '#991b1b', 
                      fontSize: '0.95rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minHeight: '44px'
                    }}
                  >
                    <ActionIcon name="eliminar" size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button 
              type="button" 
              className="secondary" 
              onClick={addItem}
              style={{ 
                width: 'auto', 
                marginTop: 14, 
                marginBottom: 0, 
                padding: '8px 16px', 
                borderRadius: 8, 
                fontWeight: 600,
                fontSize: '0.9rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer'
              }}
            >
              <ActionIcon name="agregar" size={15} /> Agregar producto
            </button>
          </div>

          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24, borderTop: '1px solid #e2e8f0', paddingTop: 20 }}>
            <button 
              type="button" 
              className="secondary" 
              onClick={closeModal}
              style={{ width: 'auto', margin: 0, padding: '10px 20px', borderRadius: 8, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <ActionIcon name="cancelar" size={14} />
              Cancelar
            </button>
            <button 
              type="submit" 
              disabled={saving}
              style={{ width: 'auto', margin: 0, padding: '10px 20px', borderRadius: 8, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <ActionIcon name="guardar" size={14} />
              {saving ? 'Guardando...' : 'Guardar kit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
