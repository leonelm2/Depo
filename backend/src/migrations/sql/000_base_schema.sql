-- 000_base_schema.sql
-- Esquema canónico base (idempotente) para Depo Stock (PostgreSQL)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_tramite') THEN
    CREATE TYPE estado_tramite AS ENUM ('pendiente', 'en_revision', 'aprobado_parcial', 'aprobado', 'rechazado', 'entregado', 'finalizado', 'cancelado', 'pendiente_director');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_movimiento') THEN
    CREATE TYPE tipo_movimiento AS ENUM ('ingreso', 'egreso', 'ajuste', 'devolucion', 'traslado');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_bien') THEN
    CREATE TYPE tipo_bien AS ENUM ('consumible', 'patrimonial');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS edificio (
    id_edificio SERIAL PRIMARY KEY,
    cui VARCHAR(20) UNIQUE,
    calle VARCHAR(150),
    numero_puerta VARCHAR(20),
    direccion VARCHAR(200),
    localidad VARCHAR(100),
    departamento VARCHAR(100),
    codigo_postal INTEGER,
    latitud NUMERIC,
    longitud NUMERIC,
    te_voip VARCHAR(30),
    letra_zona VARCHAR(5)
);

CREATE TABLE IF NOT EXISTS institucion (
    id_institucion SERIAL PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    cue VARCHAR(20) NOT NULL,
    id_edificio INT REFERENCES edificio(id_edificio),
    establecimiento_cabecera VARCHAR(100),
    nivel_educativo VARCHAR(50),
    categoria VARCHAR(20),
    ambito VARCHAR(20),
    limite_productos INT DEFAULT 0,
    activo BOOLEAN DEFAULT TRUE,
    UNIQUE(cue, nivel_educativo)
);

CREATE TABLE IF NOT EXISTS rol (
    id_rol SERIAL PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE
);

CREATE TABLE IF NOT EXISTS usuario (
    id_usuario SERIAL PRIMARY KEY,
    nombre VARCHAR(50),
    apellido VARCHAR(50),
    dni VARCHAR(20),
    email VARCHAR(100) UNIQUE,
    password VARCHAR(255),
    telefono VARCHAR(20),
    id_institucion INT REFERENCES institucion(id_institucion),
    role VARCHAR(50),
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS usuario_rol (
    id_usuario INT REFERENCES usuario(id_usuario),
    id_rol INT REFERENCES rol(id_rol),
    PRIMARY KEY (id_usuario, id_rol)
);

CREATE TABLE IF NOT EXISTS categoria (
    id_categoria SERIAL PRIMARY KEY,
    nombre VARCHAR(50),
    tipo_bien tipo_bien DEFAULT 'consumible'
);

INSERT INTO categoria (nombre, tipo_bien)
SELECT v.nombre, v.tipo_bien::tipo_bien
FROM (VALUES
    ('Insumos de limpieza', 'consumible'),
    ('Papelería/Librería', 'consumible'),
    ('Higiene', 'consumible'),
    ('Otros', 'consumible')
) AS v(nombre, tipo_bien)
WHERE NOT EXISTS (SELECT 1 FROM categoria c WHERE c.nombre = v.nombre);

CREATE TABLE IF NOT EXISTS producto (
    id_producto SERIAL PRIMARY KEY,
    nombre VARCHAR(100),
    unidad_medida VARCHAR(20),
    stock_actual INT DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo INT DEFAULT 0 CHECK (stock_minimo >= 0),
    id_categoria INT REFERENCES categoria(id_categoria),
    codigo_sku VARCHAR(100),
    marca VARCHAR(120),
    precio_unitario NUMERIC(12,2) DEFAULT 0,
    ubicacion_estante VARCHAR(100),
    descripcion TEXT,
    es_perecedero BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS deposito (
    id_deposito SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    ubicacion VARCHAR(200),
    tipo VARCHAR(40) DEFAULT 'central',
    tipo_deposito VARCHAR(40) DEFAULT 'central',
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_deposito (
    id_deposito INT NOT NULL REFERENCES deposito(id_deposito) ON DELETE CASCADE,
    id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE CASCADE,
    cantidad INT NOT NULL DEFAULT 0,
    reservado INT DEFAULT 0,
    PRIMARY KEY (id_deposito, id_producto)
);

CREATE TABLE IF NOT EXISTS pedido (
    id_pedido SERIAL PRIMARY KEY,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado estado_tramite DEFAULT 'pendiente',
    tipo VARCHAR(20) DEFAULT 'anual',
    id_usuario_solicitante INT REFERENCES usuario(id_usuario),
    id_institucion INT REFERENCES institucion(id_institucion),
    observaciones_generales TEXT,
    aprobado_director_area BOOLEAN
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
    id_detalle_pedido SERIAL PRIMARY KEY,
    id_pedido INT REFERENCES pedido(id_pedido),
    id_producto INT REFERENCES producto(id_producto),
    cantidad_solicitada INT NOT NULL CHECK (cantidad_solicitada > 0),
    observacion TEXT
);

CREATE TABLE IF NOT EXISTS aprobacion_seguimiento (
    id_aprobacion SERIAL PRIMARY KEY,
    id_pedido INT REFERENCES pedido(id_pedido),
    id_rol_interviniente INT REFERENCES rol(id_rol),
    id_usuario_firma INT REFERENCES usuario(id_usuario),
    estado_resultante estado_tramite,
    observacion TEXT,
    fecha_firma TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_aprobacion UNIQUE (id_pedido, id_rol_interviniente)
);

CREATE TABLE IF NOT EXISTS proveedor (
    id_proveedor SERIAL PRIMARY KEY,
    nombre VARCHAR(100),
    cuit VARCHAR(20) UNIQUE,
    contacto VARCHAR(100),
    telefono VARCHAR(30),
    email VARCHAR(100),
    categoria VARCHAR(100),
    activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS licitacion (
    id_licitacion SERIAL PRIMARY KEY,
    nro_expediente VARCHAR(50) UNIQUE,
    fecha_apertura DATE,
    objeto TEXT
);

CREATE TABLE IF NOT EXISTS ingreso (
    id_ingreso SERIAL PRIMARY KEY,
    fecha_recepcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    id_proveedor INT REFERENCES proveedor(id_proveedor),
    id_licitacion INT REFERENCES licitacion(id_licitacion),
    id_usuario_receptor INT REFERENCES usuario(id_usuario)
);

CREATE TABLE IF NOT EXISTS detalle_ingreso (
    id_detalle_ingreso SERIAL PRIMARY KEY,
    id_ingreso INT REFERENCES ingreso(id_ingreso),
    id_producto INT REFERENCES producto(id_producto),
    cantidad_recibida INT NOT NULL CHECK (cantidad_recibida > 0)
);

CREATE TABLE IF NOT EXISTS orden_dispensacion (
    id_orden SERIAL PRIMARY KEY,
    id_pedido INT REFERENCES pedido(id_pedido),
    id_usuario_despacha INT REFERENCES usuario(id_usuario),
    id_institucion INT REFERENCES institucion(id_institucion),
    fecha_despacho TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado estado_tramite DEFAULT 'pendiente'
);

CREATE TABLE IF NOT EXISTS detalle_orden (
    id_detalle_orden SERIAL PRIMARY KEY,
    id_orden INT REFERENCES orden_dispensacion(id_orden),
    id_producto INT REFERENCES producto(id_producto),
    cantidad_entregada INT NOT NULL CHECK (cantidad_entregada > 0)
);

CREATE TABLE IF NOT EXISTS movimiento_stock (
    id_movimiento SERIAL PRIMARY KEY,
    id_producto INT REFERENCES producto(id_producto),
    cantidad INT NOT NULL,
    tipo tipo_movimiento,
    id_detalle_ingreso INT REFERENCES detalle_ingreso(id_detalle_ingreso),
    id_detalle_orden INT REFERENCES detalle_orden(id_detalle_orden),
    fecha_movimiento TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado_producto VARCHAR(50),
    cargo_retira VARCHAR(50),
    id_institucion INT REFERENCES institucion(id_institucion),
    id_usuario INT REFERENCES usuario(id_usuario),
    id_proveedor INT REFERENCES proveedor(id_proveedor),
    motivo TEXT,
    CONSTRAINT chk_movimiento_origen CHECK (
        (id_detalle_ingreso IS NOT NULL AND id_detalle_orden IS NULL)
        OR (id_detalle_ingreso IS NULL AND id_detalle_orden IS NOT NULL)
        OR (id_detalle_ingreso IS NULL AND id_detalle_orden IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_movimiento_producto ON movimiento_stock(id_producto);
CREATE INDEX IF NOT EXISTS idx_pedido_institucion ON pedido(id_institucion);
CREATE INDEX IF NOT EXISTS idx_orden_institucion ON orden_dispensacion(id_institucion);

CREATE TABLE IF NOT EXISTS limite_stock (
    id_limite SERIAL PRIMARY KEY,
    id_institucion INT NOT NULL REFERENCES institucion(id_institucion),
    id_producto INT NOT NULL REFERENCES producto(id_producto),
    cantidad_maxima INT NOT NULL CHECK (cantidad_maxima >= 0),
    periodo VARCHAR(20) DEFAULT 'anual',
    id_usuario_asigna INT REFERENCES usuario(id_usuario),
    fecha_asignacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observacion TEXT,
    UNIQUE(id_institucion, id_producto, periodo)
);

CREATE TABLE IF NOT EXISTS solicitud_informe_supervisor (
    id SERIAL PRIMARY KEY,
    supervisor_id INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    director_area_id INT REFERENCES usuario(id_usuario),
    asunto VARCHAR(180) NOT NULL,
    detalle TEXT,
    fecha_limite DATE,
    estado VARCHAR(20) DEFAULT 'pendiente',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
