-- 004_licitaciones_and_compras.sql
-- Migración versionada: licitaciones publicadas, precios históricos, remitos y recepciones

CREATE TABLE IF NOT EXISTS licitacion_publicada (
  id SERIAL PRIMARY KEY,
  anio INT NOT NULL,
  usuario_id INT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  fecha_publicacion TIMESTAMP DEFAULT NOW(),
  estado VARCHAR(30) NOT NULL DEFAULT 'publicada'
);

ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS usuario_id INT;
ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS fecha_publicacion TIMESTAMP DEFAULT NOW();
ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS estado VARCHAR(30) NOT NULL DEFAULT 'publicada';
ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS titulo VARCHAR(255);
ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS motivo TEXT;
ALTER TABLE IF EXISTS licitacion_publicada ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'anual';
ALTER TABLE IF EXISTS licitacion_publicada DROP CONSTRAINT IF EXISTS licitacion_publicada_anio_key;

CREATE TABLE IF NOT EXISTS compra_precio_historico (
  id SERIAL PRIMARY KEY,
  anio INT NOT NULL,
  id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE CASCADE,
  id_proveedor INT NOT NULL REFERENCES proveedor(id_proveedor),
  precio_compra_real NUMERIC(14,2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS compra_precio_historico DROP CONSTRAINT IF EXISTS compra_precio_historico_anio_id_producto_key;
ALTER TABLE IF EXISTS compra_precio_historico ADD COLUMN IF NOT EXISTS licitacion_id INT REFERENCES licitacion_publicada(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'compra_precio_historico_licitacion_producto_key'
  ) THEN
    ALTER TABLE compra_precio_historico
    ADD CONSTRAINT compra_precio_historico_licitacion_producto_key UNIQUE (licitacion_id, id_producto);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS remito_licitacion (
  id SERIAL PRIMARY KEY,
  numero VARCHAR(30) NOT NULL UNIQUE,
  licitacion_id INT NOT NULL,
  id_deposito INT,
  usuario_id INT,
  observaciones TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recepcion_licitacion (
  id SERIAL PRIMARY KEY,
  licitacion_id INT NOT NULL,
  producto_id INT NOT NULL,
  cantidad_recibida NUMERIC(12,2) NOT NULL,
  usuario_id INT,
  id_deposito INT,
  fecha_vencimiento DATE,
  observaciones TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE IF EXISTS remito_licitacion ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
ALTER TABLE IF EXISTS recepcion_licitacion ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
ALTER TABLE IF EXISTS recepcion_licitacion ADD COLUMN IF NOT EXISTS remito_id INT REFERENCES remito_licitacion(id);
ALTER TABLE IF EXISTS recepcion_licitacion ADD COLUMN IF NOT EXISTS cantidad_danada NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE IF EXISTS recepcion_licitacion ADD COLUMN IF NOT EXISTS obs_danio TEXT;

CREATE TABLE IF NOT EXISTS recepcion_danio_imagen (
  id SERIAL PRIMARY KEY,
  remito_id INT NOT NULL REFERENCES remito_licitacion(id),
  producto_id INT,
  nombre VARCHAR(255),
  mime_type VARCHAR(80),
  datos TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entrega_anual (
  id SERIAL PRIMARY KEY,
  id_institucion INT NOT NULL,
  anio INT NOT NULL,
  id_producto INT NOT NULL,
  cantidad_entregada NUMERIC(12,2) NOT NULL,
  id_deposito INT,
  id_usuario INT,
  observaciones TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
