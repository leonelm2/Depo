-- 005_entregas_and_distribucion.sql
-- Migración versionada: distribución por lotes, vales de reposición, entregas de pedidos y solicitudes de retiro

CREATE TABLE IF NOT EXISTS distribucion_lote (
  id SERIAL PRIMARY KEY,
  anio INT NOT NULL,
  zona_id INT,
  id_deposito INT NOT NULL,
  estado VARCHAR(30) NOT NULL DEFAULT 'en_transito',
  observaciones TEXT,
  usuario_id INT,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE IF EXISTS distribucion_lote ADD COLUMN IF NOT EXISTS origen VARCHAR(30) NOT NULL DEFAULT 'distribucion_zonal';
ALTER TABLE IF EXISTS distribucion_lote ADD COLUMN IF NOT EXISTS departamento VARCHAR(120);
ALTER TABLE IF EXISTS distribucion_lote ADD COLUMN IF NOT EXISTS fecha_despacho_real DATE;

CREATE TABLE IF NOT EXISTS distribucion_lote_item (
  id SERIAL PRIMARY KEY,
  lote_id INT NOT NULL REFERENCES distribucion_lote(id) ON DELETE CASCADE,
  id_institucion INT NOT NULL,
  id_producto INT NOT NULL,
  cantidad_planificada NUMERIC(12,2) NOT NULL,
  cantidad_recibida NUMERIC(12,2),
  estado_recepcion VARCHAR(20) NOT NULL DEFAULT 'pendiente',
  observaciones_directivo TEXT,
  reclamo_directivo TEXT,
  directivo_usuario_id INT,
  recibido_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (lote_id, id_institucion, id_producto)
);

ALTER TABLE IF EXISTS distribucion_lote_item ADD COLUMN IF NOT EXISTS cantidad_danada NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS distribucion_lote_item ADD COLUMN IF NOT EXISTS detalle_danio TEXT;
ALTER TABLE IF EXISTS distribucion_lote_item ADD COLUMN IF NOT EXISTS coincide_esperado BOOLEAN DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS distribucion_lote_item_imagen (
  id SERIAL PRIMARY KEY,
  lote_item_id INT NOT NULL REFERENCES distribucion_lote_item(id) ON DELETE CASCADE,
  id_institucion INT NOT NULL,
  id_producto INT NOT NULL,
  nombre VARCHAR(255),
  mime_type VARCHAR(80),
  datos TEXT NOT NULL,
  directivo_usuario_id INT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vale_reposicion (
  id SERIAL PRIMARY KEY,
  codigo_vale VARCHAR(50) UNIQUE NOT NULL,
  lote_id INT REFERENCES distribucion_lote(id) ON DELETE SET NULL,
  id_institucion INT REFERENCES institucion(id_institucion),
  usuario_id INT REFERENCES usuario(id_usuario),
  motivo TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vale_reposicion_item (
  id SERIAL PRIMARY KEY,
  vale_id INT NOT NULL REFERENCES vale_reposicion(id) ON DELETE CASCADE,
  id_producto INT NOT NULL REFERENCES producto(id_producto),
  cantidad_danada NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pedido_entrega (
  id SERIAL PRIMARY KEY,
  id_pedido INT NOT NULL REFERENCES pedido(id_pedido) ON DELETE CASCADE,
  id_movimiento INT REFERENCES movimiento_stock(id_movimiento) ON DELETE SET NULL,
  id_producto INT NOT NULL REFERENCES producto(id_producto),
  cantidad_entregada INT NOT NULL,
  fecha_entrega TIMESTAMP DEFAULT NOW(),
  id_usuario INT REFERENCES usuario(id_usuario),
  observaciones TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE IF EXISTS pedido_entrega ADD COLUMN IF NOT EXISTS id_solicitud_retiro INT;

CREATE TABLE IF NOT EXISTS solicitud_retiro (
  id SERIAL PRIMARY KEY,
  id_pedido INT NOT NULL REFERENCES pedido(id_pedido) ON DELETE CASCADE,
  id_institucion INT NOT NULL REFERENCES institucion(id_institucion),
  id_usuario_solicitante INT NOT NULL REFERENCES usuario(id_usuario),
  fecha_retiro DATE NOT NULL,
  retira_tipo VARCHAR(20) NOT NULL,
  retira_nombre VARCHAR(180),
  retira_dni VARCHAR(30),
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente',
  id_usuario_acepta INT REFERENCES usuario(id_usuario),
  fecha_aceptacion TIMESTAMP,
  id_usuario_entrega INT REFERENCES usuario(id_usuario),
  fecha_entrega TIMESTAMP,
  observaciones TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS id_usuario_acepta INT REFERENCES usuario(id_usuario);
ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS fecha_aceptacion TIMESTAMP;
ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS id_usuario_entrega INT REFERENCES usuario(id_usuario);
ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS fecha_entrega TIMESTAMP;
ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS observaciones TEXT;
ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS solicitar_envio BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS solicitud_retiro ADD COLUMN IF NOT EXISTS departamento_envio TEXT;

CREATE TABLE IF NOT EXISTS solicitud_retiro_detalle (
  id SERIAL PRIMARY KEY,
  id_solicitud_retiro INT NOT NULL REFERENCES solicitud_retiro(id) ON DELETE CASCADE,
  id_producto INT NOT NULL REFERENCES producto(id_producto),
  cantidad_solicitada INT NOT NULL,
  cantidad_entregada INT,
  id_movimiento INT REFERENCES movimiento_stock(id_movimiento) ON DELETE SET NULL,
  UNIQUE (id_solicitud_retiro, id_producto)
);
