# Depo Stock — Ministerio de Educación (Gobierno de San Juan)

Aplicación web integral para la gestión de stock de depósitos, pedidos institucionales anuales y de refuerzo, supervisión por niveles y zonas, licitaciones/compras y distribución logística a establecimientos educativos.

## Stack Tecnológico

- **Backend**: Node.js + Express (Arquitectura en capas: `routes` → `controllers` → `services` → `db.pg.js`)
- **Base de Datos**: PostgreSQL (Pool nativo `pg` con soporte de transacciones atómicas y migraciones versionadas)
- **Frontend**: React 18 + Vite (Componentes modulares y hooks personalizados)
- **Documentación API**: OpenAPI 3.0 (`/api/openapi.json`) + Visor interactivo **Scalar** (`/api/docs`)

## Estructura Principal

- `backend/src/routes`: Definición de rutas HTTP y middlewares RBAC (`authenticate`, `authorizePermissions`)
- `backend/src/controllers`: Adaptadores HTTP delgados (`< 200` líneas, sin acceso directo a base de datos)
- `backend/src/services`: Lógica de dominio modularizada por subdominio (`< 400` líneas por módulo)
- `backend/src/migrations/sql`: Fuente canónica única de esquema base y migraciones SQL versionadas (`000_base_schema.sql` a `006_...sql`)
- `backend/openapi.json`: Especificación OpenAPI 3.0 sincronizada con `backend/ENDPOINTS.md`
- `frontend/src/components` y `frontend/src/pages`: Vistas y subcomponentes modulares (`< 500` líneas)
- `frontend/src/hooks`: Hooks personalizados de estado y comunicación con la API
- `tests/`: Suites automatizadas con Playwright y Supertest (`nivel-1-smoke`, `nivel-2-api`, `nivel-3-seguridad`, `nivel-4-e2e`)

## Requisitos Previos

- Node.js 18+
- PostgreSQL 14+

## Configuración de Variables de Entorno

Copiar `.env.example` como `.env` en la raíz del proyecto y completar los valores:

```bash
cp .env.example .env
```

Variables principales (ver descripción detallada en `.env.example`):

- `NODE_ENV`: `development` | `test` | `production`
- `PORT`: Puerto del backend (por defecto `4000`)
- `JWT_SECRET`: Secreto criptográfico para firma de tokens JWT (**obligatorio en producción**)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (o `DATABASE_URL` para conexión por URI/Pooler)
- `CORS_ORIGINS`: Lista de orígenes permitidos separados por coma (**obligatorio en producción**)

## Instalación y Puesta en Marcha

### 1. Instalar dependencias

```bash
npm install
cd frontend && npm install
```

### 2. Inicializar y migrar la base de datos PostgreSQL

Para crear la base de datos local, aplicar todas las migraciones versionadas (`backend/src/migrations/sql/`) y configurar el usuario administrador inicial:

```bash
npm run setup
```

Para aplicar únicamente migraciones versionadas pendientes sobre una base existente:

```bash
npm run db:migrate
```

### 3. Ejecutar en Desarrollo

- **Backend** (`http://localhost:4000`):
  ```bash
  npm run dev
  ```
- **Frontend Vite** (`http://localhost:5173`):
  ```bash
  cd frontend
  npm run dev
  ```

### 4. Compilación para Producción

```bash
npm run build
```

Verifica la sintaxis del servidor, compila el bundle de producción en `frontend/dist` y sincroniza `dist/`.

## Endpoints de Verificación y Documentación

- **Health Check (PostgreSQL)**: `GET http://localhost:4000/api/health`
- **Especificación OpenAPI 3.0**: `GET http://localhost:4000/api/openapi.json`
- **Visor Interactivo Scalar**: `http://localhost:4000/api/docs` (protegido bajo rol `admin` en producción)

## Documentación Técnica y de Negocio Relacionada

- [ENDPOINTS.md](file:///c:/Users/Docente/Depo/backend/ENDPOINTS.md): Contrato detallado de endpoints REST, payloads y códigos HTTP.
- [ROLES_Y_PERMISOS.md](file:///c:/Users/Docente/Depo/ROLES_Y_PERMISOS.md): Matriz RBAC de roles y permisos del sistema.
- [GUIA_ROLES_SISTEMA.md](file:///c:/Users/Docente/Depo/GUIA_ROLES_SISTEMA.md): Reglas de negocio operativas por perfil de usuario.
- [DIAGRAMA_Y_FLUJO_SISTEMA.md](file:///c:/Users/Docente/Depo/DIAGRAMA_Y_FLUJO_SISTEMA.md): Flujos de pedidos anuales/refuerzo, licitaciones y distribución a escuelas.
- [PDR.md](file:///c:/Users/Docente/Depo/PDR.md): Documento de requerimientos y arquitectura del producto.
