-- 006_instituciones_bajas_and_indexes.sql
-- Migración versionada: stock institucional, notificaciones, patrimonio, bajas e índices de rendimiento

CREATE TABLE IF NOT EXISTS stock_institucion (
  id_institucion INT NOT NULL REFERENCES institucion(id_institucion) ON DELETE CASCADE,
  id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE CASCADE,
  cantidad NUMERIC(12,2) DEFAULT 0,
  PRIMARY KEY (id_institucion, id_producto)
);

CREATE TABLE IF NOT EXISTS consumo_institucion (
  id_consumo SERIAL PRIMARY KEY,
  id_institucion INT NOT NULL REFERENCES institucion(id_institucion) ON DELETE CASCADE,
  id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE CASCADE,
  id_usuario INT REFERENCES usuario(id_usuario),
  cantidad NUMERIC(12,2) NOT NULL,
  fecha TIMESTAMP DEFAULT NOW(),
  motivo TEXT
);

ALTER TABLE IF EXISTS consumo_institucion ADD COLUMN IF NOT EXISTS categoria VARCHAR(60);

CREATE TABLE IF NOT EXISTS notificacion (
  id_notificacion SERIAL PRIMARY KEY,
  id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  titulo VARCHAR(150) NOT NULL,
  mensaje TEXT,
  leida BOOLEAN DEFAULT FALSE,
  tipo VARCHAR(30) DEFAULT 'info',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comentario_pedido (
  id_comentario SERIAL PRIMARY KEY,
  id_pedido INT NOT NULL REFERENCES pedido(id_pedido) ON DELETE CASCADE,
  id_usuario INT NOT NULL REFERENCES usuario(id_usuario),
  mensaje TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patrimonio_ticket (
  id SERIAL PRIMARY KEY,
  institucion_id INT,
  categoria VARCHAR(120),
  descripcion TEXT,
  prioridad VARCHAR(30),
  estado VARCHAR(30) DEFAULT 'pendiente',
  observacion TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.baja_movimientos (
  id SERIAL PRIMARY KEY,
  id_producto INTEGER NOT NULL,
  cantidad INTEGER NOT NULL DEFAULT 1,
  motivo TEXT,
  foto_path VARCHAR(255),
  id_usuario INTEGER NOT NULL,
  id_deposito INTEGER,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.baja_movimientos ADD COLUMN IF NOT EXISTS id_deposito INTEGER;
ALTER TABLE IF EXISTS public.baja_movimientos ADD COLUMN IF NOT EXISTS estado VARCHAR(20) DEFAULT 'pendiente';

CREATE TABLE IF NOT EXISTS public.baja_status_history (
  id SERIAL PRIMARY KEY,
  baja_id INTEGER REFERENCES public.baja_movimientos(id) ON DELETE CASCADE,
  estado_anterior VARCHAR(50),
  estado_nuevo VARCHAR(50) NOT NULL,
  usuario_id INTEGER REFERENCES public.usuario(id_usuario) ON DELETE SET NULL,
  comentarios TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Índices de rendimiento
CREATE INDEX IF NOT EXISTS idx_detalle_pedido_pedido ON detalle_pedido (id_pedido);
CREATE INDEX IF NOT EXISTS idx_detalle_pedido_producto ON detalle_pedido (id_producto);
CREATE INDEX IF NOT EXISTS idx_movimiento_stock_deposito ON movimiento_stock (id_deposito);
CREATE INDEX IF NOT EXISTS idx_movimiento_stock_usuario ON movimiento_stock (id_usuario);
CREATE INDEX IF NOT EXISTS idx_movimiento_stock_institucion ON movimiento_stock (id_institucion);
CREATE INDEX IF NOT EXISTS idx_stock_institucion_producto ON stock_institucion (id_producto);
CREATE INDEX IF NOT EXISTS idx_solicitud_retiro_pedido ON solicitud_retiro (id_pedido);
CREATE INDEX IF NOT EXISTS idx_solicitud_retiro_detalle_solicitud ON solicitud_retiro_detalle (id_solicitud_retiro);
CREATE INDEX IF NOT EXISTS idx_distribucion_lote_item_lote ON distribucion_lote_item (lote_id);
CREATE INDEX IF NOT EXISTS idx_comentario_pedido_pedido ON comentario_pedido (id_pedido);
CREATE INDEX IF NOT EXISTS idx_supervisor_escuela_supervisor ON supervisor_escuela_asignacion (supervisor_id);
CREATE INDEX IF NOT EXISTS idx_supervisor_escuela_institucion ON supervisor_escuela_asignacion (institucion_id);
CREATE INDEX IF NOT EXISTS idx_zona_institucion_institucion ON zona_institucion (institucion_id);
CREATE INDEX IF NOT EXISTS idx_zona_supervisor_supervisor ON zona_supervisor (supervisor_id);
CREATE INDEX IF NOT EXISTS idx_consumo_institucion_inst ON consumo_institucion (id_institucion);
CREATE INDEX IF NOT EXISTS idx_consumo_institucion_fecha ON consumo_institucion (fecha DESC);
