import SelectorTrigger from '../ui/SelectorTrigger'

export default function BajaRegistroModal({
  modalOpen,
  setModalOpen,
  handleSubmit,
  form,
  setForm,
  depositosBajaDisponibles,
  esJefeDeposito,
  isOperadorCivico,
  productos,
  setProdModalOpen,
  stockDisponible,
  loadingStock,
  unidadesBuenas,
  handleFotoChange,
  msg,
  submitting,
}) {
  if (!modalOpen) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000, padding: 16
      }}
      onClick={e => { if (e.target === e.currentTarget) setModalOpen(false) }}
    >
      <div className="custom-modal-sheet" style={{
        background: '#fff', padding: 0, borderRadius: 14, width: 'min(660px, 100%)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        maxHeight: '90vh', overflowY: 'auto'
      }}>
        {/* Header */}
        <div className="custom-modal-header" style={{
          padding: '18px 24px', borderBottom: '1px solid var(--border)',
          background: '#fef2f2', borderRadius: '14px 14px 0 0',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center'
        }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem' }}>🚫 Registrar Baja de Mercadería</h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            style={{
              background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer',
              color: 'var(--muted)', padding: 4, width: 36, height: 36,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 6, margin: 0, minHeight: 0
            }}
          >×</button>
        </div>

        {/* Body */}
        <form className="custom-modal-body" onSubmit={handleSubmit} style={{ padding: 24 }}>
          <div className="grid" style={{ gap: 16 }}>
            {/* Depósito */}
            <div>
              <label>Depósito de origen</label>
              <select
                value={form.depositoId || (depositosBajaDisponibles[0]?.id ? String(depositosBajaDisponibles[0].id) : (isOperadorCivico ? '2' : '1'))}
                onChange={e => setForm(prev => ({ ...prev, depositoId: e.target.value }))}
                disabled={!esJefeDeposito && depositosBajaDisponibles.length <= 1}
              >
                {depositosBajaDisponibles.map(d => (
                  <option key={d.id} value={d.id}>{d.nombre}</option>
                ))}
              </select>
            </div>

            {/* Producto */}
            <div>
              <SelectorTrigger
                label="Producto"
                placeholder="Buscar producto a dar de baja..."
                selectedItem={productos.find(p => String(p.id) === String(form.productoId))}
                onClick={() => setProdModalOpen(true)}
                onClear={() => setForm(prev => ({ ...prev, productoId: '' }))}
                required
              />
            </div>

            {/* Stock info */}
            {form.depositoId && form.productoId && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 14px', borderRadius: 8,
                  background: stockDisponible === 0 ? '#fef2f2' : '#f0fdf4',
                  border: `1px solid ${stockDisponible === 0 ? '#fecaca' : '#bbf7d0'}`
                }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: stockDisponible === 0 ? '#b91c1c' : '#065f46' }}>
                    {loadingStock ? 'Consultando stock...' : `Stock disponible en depósito: ${stockDisponible ?? '—'} unidades`}
                  </span>
                </div>
              </div>
            )}

            {/* Total inspeccionado */}
            <div>
              <label>Total inspeccionado</label>
              <input
                type="number"
                min="1"
                max={stockDisponible ?? undefined}
                placeholder="Cantidad total analizada"
                value={form.totalInspeccionado}
                onChange={e => setForm(prev => ({ ...prev, totalInspeccionado: e.target.value }))}
                required
              />
            </div>

            {/* Unidades dañadas */}
            <div>
              <label>Unidades dañadas (a dar de baja)</label>
              <input
                type="number"
                min="1"
                max={form.totalInspeccionado || undefined}
                placeholder="Unidades en mal estado"
                value={form.unidadesDanadas}
                onChange={e => setForm(prev => ({ ...prev, unidadesDanadas: e.target.value }))}
                required
              />
            </div>

            {/* Resumen inspección */}
            {(parseInt(form.totalInspeccionado, 10) > 0 || parseInt(form.unidadesDanadas, 10) > 0) && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8,
                  padding: 14, borderRadius: 8, background: '#f8fafc',
                  border: '1px solid var(--border)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.4, marginBottom: 4 }}>
                      Inspeccionadas
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--dark)' }}>
                      {parseInt(form.totalInspeccionado, 10) || 0}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.4, marginBottom: 4 }}>
                      Buen estado
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#065f46' }}>
                      {unidadesBuenas()}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.4, marginBottom: 4 }}>
                      Dañadas (baja)
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#b91c1c' }}>
                      {parseInt(form.unidadesDanadas, 10) || 0}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Motivo */}
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Detalle / Motivo del daño</label>
              <textarea
                value={form.motivo}
                onChange={e => setForm(prev => ({ ...prev, motivo: e.target.value }))}
                rows={3}
                placeholder="Describa el motivo de la baja: tipo de daño, circunstancia, etc."
                required
                style={{ resize: 'vertical', minHeight: 72 }}
              />
            </div>

            {/* Foto */}
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Foto de evidencia (obligatoria)</label>
              <input type="file" accept="image/*" onChange={handleFotoChange} required />
              {form.fotoFile && (
                <div style={{ marginTop: 8 }}>
                  <img
                    src={URL.createObjectURL(form.fotoFile)}
                    alt="Preview"
                    style={{ maxWidth: 200, maxHeight: 140, borderRadius: 8, border: '1px solid var(--border)', objectFit: 'cover' }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Mensaje en modal */}
          {msg.text && msg.type === 'error' && (
            <div style={{
              padding: '10px 14px', borderRadius: 8, marginTop: 16,
              background: '#fef2f2', color: '#b91c1c', fontWeight: 500, fontSize: '0.9rem',
              border: '1px solid #fecaca'
            }}>
              {msg.text}
            </div>
          )}

          {/* Actions */}
          <div className="mobile-stack" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button type="button" className="secondary" onClick={() => setModalOpen(false)}>Cancelar</button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                width: 'auto', margin: 0, padding: '12px 24px',
                background: '#b91c1c', opacity: submitting ? 0.6 : 1
              }}
            >
              {submitting ? 'Enviando...' : '🚫 Solicitar Baja'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
