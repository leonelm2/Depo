import { useAuth } from '../context/AuthContext'
import { useMiStock } from '../hooks/useMiStock'
import MiStockResumenTab from './mistock/MiStockResumenTab'
import MiStockKitTab from './mistock/MiStockKitTab'
import MiStockInventarioTab from './mistock/MiStockInventarioTab'
import MiStockConsumoTab from './mistock/MiStockConsumoTab'
import MiStockHistorialTab from './mistock/MiStockHistorialTab'

export default function MiStock() {
  const { token, user } = useAuth()
  const {
    activeTab,
    setActiveTab,
    loading,
    refreshing,
    error,
    msg,
    setMsg,
    kit,
    itemsKit,
    institucion,
    depositoItems,
    historialRetiros,
    historialConsumos,
    historialDistribuciones,
    historialFilter,
    setHistorialFilter,
    searchQuery,
    setSearchQuery,
    stockStatusFilter,
    setStockStatusFilter,
    consumos,
    setConsumos,
    savingConsumo,
    loadData,
    totalStockActual,
    totalConsumido,
    totalRecibido,
    productosConStock,
    totalPendienteRetirar,
    anualItems,
    refuerzoItems,
    productosPendientesDeRetiro,
    handleQuickConsumir,
    handleGuardarConsumo,
    timelineFlujos,
    filteredStockItems,
  } = useMiStock(token)

  if (loading) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
        <div style={{
          width: 32,
          height: 32,
          border: '3px solid #e2e8f0',
          borderTopColor: '#0f172a',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
          margin: '0 auto 12px',
        }} />
        <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569' }}>Cargando información de stock y depósito...</p>
      </div>
    )
  }

  const isMaster = user?.role === 'master'
  const nivelStr = institucion?.nivel_educativo || user?.nivel_educativo || user?.institucion?.nivel_educativo || ''
  const nivelBadge = nivelStr ? (nivelStr.toLowerCase().startsWith('nivel') ? nivelStr : `Nivel ${nivelStr}`) : ''

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* ── CABECERA PRINCIPAL (Sobria, limpia, sin emojis) ── */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        padding: '18px 22px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 14,
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.3px' }}>
              Mi Stock y Depósito
            </h2>
            {nivelBadge && (
              <span style={{
                background: '#f1f5f9',
                color: '#334155',
                fontSize: '0.78rem',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
              }}>
                {nivelBadge}
              </span>
            )}
            {kit ? (
              <span style={{
                background: '#f8fafc',
                color: '#0f172a',
                fontSize: '0.78rem',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
              }}>
                Kit: {kit.nombre} {kit.cantidad_alumnos ? `(${kit.cantidad_alumnos} alumnos)` : ''}
              </span>
            ) : (
              <span style={{
                background: '#f8fafc',
                color: '#64748b',
                fontSize: '0.78rem',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
              }}>
                Sin kit asignado
              </span>
            )}
          </div>
          <p style={{ margin: '5px 0 0', color: '#64748b', fontSize: '0.88rem' }}>
            {institucion?.nombre || user?.institucion?.nombre || 'Institución Escolar'}
            {institucion?.cue ? ` · CUE: ${institucion.cue}` : ''} — Control de existencias, kits asignados y consumos internos.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            className="secondary"
            onClick={() => loadData(true)}
            disabled={refreshing}
            style={{ padding: '8px 14px', fontSize: '0.85rem' }}
          >
            {refreshing ? 'Actualizando...' : 'Actualizar'}
          </button>
          {!isMaster && (
            <button
              type="button"
              className="primary"
              onClick={() => { setActiveTab('consumo'); setMsg(null) }}
              style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            >
              Registrar Consumo
            </button>
          )}
        </div>
      </div>

      {/* ── TARJETAS MÉTRICAS (Balanceadas, fondo blanco neutro, tipografía sobria) ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: 12,
      }}>
        {/* 1. Stock disponible en escuela */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          padding: '14px 18px',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
        }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Stock en Escuela
          </div>
          <div style={{ margin: '6px 0 2px', fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {totalStockActual}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            {productosConStock} producto{productosConStock !== 1 ? 's' : ''} con existencias
          </div>
        </div>

        {/* 2. Por retirar del Kit */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            padding: '14px 18px',
            boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
            cursor: kit ? 'pointer' : 'default',
          }}
          onClick={() => { if (kit) setActiveTab('kit') }}
          title={kit ? 'Click para ver detalle del kit' : ''}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Por Retirar del Kit
          </div>
          <div style={{ margin: '6px 0 2px', fontSize: '1.75rem', fontWeight: 800, color: totalPendienteRetirar > 0 ? '#0369a1' : '#0f172a', lineHeight: 1.1 }}>
            {kit ? totalPendienteRetirar : '—'}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            {kit ? (totalPendienteRetirar > 0 ? `${productosPendientesDeRetiro.length} productos pendientes` : 'Retiro completado') : 'Sin kit asignado'}
          </div>
        </div>

        {/* 3. Consumido */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          padding: '14px 18px',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
        }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Consumo Acumulado
          </div>
          <div style={{ margin: '6px 0 2px', fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {totalConsumido}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Unidades utilizadas
          </div>
        </div>

        {/* 4. Total Recibido */}
        <div style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          padding: '14px 18px',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
        }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Total Recibido
          </div>
          <div style={{ margin: '6px 0 2px', fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {totalRecibido}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Histórico ingresado
          </div>
        </div>
      </div>

      {/* Alertas informativas discretas */}
      {isMaster && !institucion && (
        <div className="msg show" style={{ margin: 0, background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
          ℹ️ Esta vista corresponde al depósito interno de una escuela asignada a un usuario Directivo. El rol Super Administrador (Master) no posee una institución vinculada y accede en modo solo lectura.
        </div>
      )}
      {error && <div className="msg show msg-error" style={{ margin: 0 }}>{error}</div>}
      {msg && <div className={`msg show msg-${msg.type}`} style={{ margin: 0 }}>{msg.text}</div>}

      {/* ── NAVEGACIÓN POR PESTAÑAS (Sobria, limpia, sin emojis) ── */}
      <div style={{
        display: 'flex',
        gap: 4,
        borderBottom: '1px solid #cbd5e1',
        overflowX: 'auto',
      }}>
        {[
          { key: 'resumen', label: 'Resumen' },
          { key: 'kit', label: 'Kit y Pendientes' },
          { key: 'stock', label: 'Stock en Escuela' },
          { key: 'consumo', label: 'Registrar Consumo' },
          { key: 'historial', label: 'Historial' },
        ].map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => { setActiveTab(tab.key); setMsg(null) }}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '10px 16px',
                fontWeight: isActive ? 700 : 500,
                color: isActive ? '#0f172a' : '#64748b',
                borderBottom: isActive ? '2px solid #0f172a' : '2px solid transparent',
                marginBottom: -1,
                fontSize: '0.9rem',
                whiteSpace: 'nowrap',
                transition: 'color 0.15s ease, border-color 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'resumen' && (
        <MiStockResumenTab
          kit={kit}
          itemsKit={itemsKit}
          totalPendienteRetirar={totalPendienteRetirar}
          productosPendientesDeRetiro={productosPendientesDeRetiro}
          depositoItems={depositoItems}
          totalStockActual={totalStockActual}
          timelineFlujos={timelineFlujos}
          setActiveTab={setActiveTab}
          handleQuickConsumir={handleQuickConsumir}
        />
      )}

      {activeTab === 'kit' && (
        <MiStockKitTab
          kit={kit}
          itemsKit={itemsKit}
          totalPendienteRetirar={totalPendienteRetirar}
          anualItems={anualItems}
          refuerzoItems={refuerzoItems}
        />
      )}

      {activeTab === 'stock' && (
        <MiStockInventarioTab
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          stockStatusFilter={stockStatusFilter}
          setStockStatusFilter={setStockStatusFilter}
          setActiveTab={setActiveTab}
          filteredStockItems={filteredStockItems}
          depositoItems={depositoItems}
          handleQuickConsumir={handleQuickConsumir}
        />
      )}

      {activeTab === 'consumo' && (
        <MiStockConsumoTab
          depositoItems={depositoItems}
          consumos={consumos}
          setConsumos={setConsumos}
          savingConsumo={savingConsumo}
          handleGuardarConsumo={handleGuardarConsumo}
          isMaster={isMaster}
        />
      )}

      {activeTab === 'historial' && (
        <MiStockHistorialTab
          timelineFlujos={timelineFlujos}
          historialRetiros={historialRetiros}
          historialDistribuciones={historialDistribuciones}
          historialConsumos={historialConsumos}
          historialFilter={historialFilter}
          setHistorialFilter={setHistorialFilter}
        />
      )}
    </div>
  )
}
