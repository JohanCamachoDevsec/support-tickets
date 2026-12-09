[![CI](https://img.shields.io/github/actions/workflow/status/JohanCamachoDevsec/support-tickets/ci.yml?branch=master&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/JohanCamachoDevsec/support-tickets/actions/workflows/ci.yml)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-v20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

# Soporte de Tickets

Demo: https://supportickets.johandevsec.com

| Rol | Email | Contraseña |
| --- | --- | --- |
| Cliente | `cliente@demo.example.com` | `Demo1234!` |
| Agente | `agente@demo.example.com` | `Demo1234!` |
| Admin | `admin@demo.example.com` | `Demo1234!` |

La demo corre en [modo demo](#demo-pública): solo se entra con estas cuentas y no se pueden registrar ni crear usuarios. Los datos se restablecen cada noche.

Plataforma de tickets de soporte donde clientes abren incidencias, agentes las toman y resuelven, y administradores asignan y auditan. Cada ticket sigue una máquina de estados validada en el backend, cada cambio queda registrado automáticamente en un historial y los permisos se aplican por rol (RBAC).

## Arquitectura

```mermaid
flowchart LR
    B[Navegador] --> N[Nginx]
    N -- "/" --> F[Frontend<br/>React + Vite]
    N -- "/api" --> A[Backend<br/>Express + TypeORM]
    A --> D[(PostgreSQL)]
```

En Docker Compose, Nginx es el único servicio expuesto; Postgres solo es accesible desde la red interna.

## Stack

- **Backend:** Node.js 20, Express 5, TypeScript, TypeORM 0.3, Zod 4, JWT.
- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS, shadcn/ui (Radix), TanStack Query, React Hook Form.
- **Base de datos:** PostgreSQL 17.
- **Tests:** Vitest + Supertest (backend).
- **Infraestructura:** Docker Compose y Nginx como reverse proxy.

## Estructura del proyecto

### Backend (`/backend`)
- `src/app.ts` / `src/index.ts`: creación de la app Express (testeable sin abrir puerto) y arranque del servidor.
- `src/config`: conexión a la BD y variables de entorno validadas con Zod.
- `src/entities`: entidades de TypeORM (`Ticket`, `User`, `TicketComment`, `TicketHistory`).
- `src/migrations`: migraciones del esquema.
- `src/services`: lógica de negocio, permisos por rol y máquina de estados.
- `src/controllers`: handlers HTTP como funciones exportadas.
- `src/validations`: esquemas Zod de body, params y query.
- `src/middlewares`: autenticación/autorización, rate limit y manejador de errores.
- `src/subscribers`: subscriber de TypeORM que escribe el historial de cambios.
- `src/errors`: jerarquía de `AppError` con código HTTP y código de error.
- `tests`: tests de integración HTTP con Supertest (la BD está mockeada).

### Frontend (`/frontend`)
- `src/components`: componentes de la aplicación; `components/ui` son los componentes generados por shadcn/ui.
- `src/hooks`: queries y mutations con TanStack Query.
- `src/lib`: cliente Axios (inyecta el JWT y cierra sesión ante un 401) y helper de mensajes de error.
- `src/pages`: Login, Registro, Dashboard y Detalle de ticket.
- `src/services`: llamadas a la API.
- `src/types`: tipos que reflejan las respuestas del backend.

## Máquina de estados

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS
    IN_PROGRESS --> CLOSED
    CLOSED --> REOPENED
    REOPENED --> IN_PROGRESS
    REOPENED --> CLOSED
```

Cualquier otra transición responde `422` con código `INVALID_STATUS_TRANSITION`.

## Roles y permisos

- **CLIENT:** crea tickets, comenta y reabre sus propios tickets cerrados. Solo ve sus tickets y no ve los comentarios internos.
- **AGENT:** puede tomar (*claim*) un ticket sin asignar que no esté cerrado. Solo cambia estado y prioridad de los tickets asignados a él. Puede escribir comentarios internos.
- **ADMIN:** acceso total: asigna y desasigna tickets, gestiona usuarios y consulta la auditoría.

## Instalación

### Requisitos
- Docker y Docker Compose, para instalar con Docker.
- Node.js 20 o superior y un PostgreSQL accesible, para desarrollo sin Docker.

### Qué `.env` usa cada modo

| Modo | Archivo | Ejemplo |
| --- | --- | --- |
| Docker Compose | `.env` en la raíz | `.env.example` |
| Backend sin Docker | `backend/.env` | `backend/.env.example` |
| Frontend sin Docker (opcional) | `frontend/.env` | `frontend/.env.example` |

Cada proceso lee solo su archivo: el backend sin Docker no ve el `.env` de la raíz, y Vite solo lee `frontend/.env`.

### Con Docker

1. Clonar el repositorio:
   ```bash
   git clone https://github.com/JohanCamachoDevsec/support-tickets
   cd support-tickets
   ```

2. Crear `.env` y poner un `JWT_SECRET` propio (el backend no arranca con el valor de ejemplo):
   ```bash
   cp .env.example .env
   openssl rand -hex 32   # pega el resultado en JWT_SECRET
   ```
   `.env.example` documenta el resto. `FRONTEND_URL` es la URL desde la que se abre la app: `http://localhost` en local.

3. Construir y levantar:
   ```bash
   docker compose up --build
   ```
   El contenedor corre siempre con `NODE_ENV=production`. Al arrancar, el backend aplica las migraciones pendientes (`node dist/migrate.js`), así que una BD vacía queda con el esquema completo. Postgres no se expone al host; si lo necesitas en local, copia `docker-compose.override.example.yml` a `docker-compose.override.yml` (no en producción).

4. Abrir `http://localhost`. Nginx sirve el frontend y redirige `/api` al backend. Si el puerto 80 está ocupado, pon otro en `HTTP_PORT` (ej. `8080`), abre `http://localhost:8080` y usa esa misma URL en `FRONTEND_URL`.

5. Opcional, para entrar con las cuentas de demo y datos de ejemplo:
   ```bash
   docker compose exec backend node dist/seed-demo.js
   ```
   Para replicar la demo pública tal cual (solo cuentas demo y botones en el login), pon `DEMO_MODE=true` en `.env` y vuelve a ejecutar `docker compose up --build`. Ver [Demo pública](#demo-pública).

### En un servidor propio (HTTPS)

Nginx solo escucha HTTP; el HTTPS lo pone algo delante:

- **Cloudflare** (proxy activado) apuntando al puerto de `HTTP_PORT`, con SSL en modo *Full* y un certificado de origen si quieres cifrar también el tramo hasta el servidor.
- **Un reverse proxy en el host** (Caddy, o Nginx con certbot) que termine TLS y reenvíe a `http://localhost:HTTP_PORT`. Con Caddy basta `tickets.midominio.com { reverse_proxy localhost:8080 }` y `HTTP_PORT=8080`.

En ambos casos pon `FRONTEND_URL=https://tickets.midominio.com` y no expongas Postgres (no crees `docker-compose.override.yml`).

### Desarrollo local (sin Docker)

1. Backend: crea `backend/.env`, pon un `JWT_SECRET` propio y los datos de tu PostgreSQL, y arranca:
   ```bash
   cd backend
   cp .env.example .env   # edita JWT_SECRET (openssl rand -hex 32) y DB_*
   npm install
   npm run dev
   ```
   Si no tienes Postgres instalado, puedes levantar solo el de Docker: con `.env` en la raíz y `docker-compose.override.yml` copiado del ejemplo, `docker compose up -d db` lo expone en `localhost:5432`.

2. Frontend, en otra terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Abre `http://localhost:5173`. `frontend/.env` es opcional: por defecto la API es `http://localhost:3000/api`.

`backend/.env.example` trae `NODE_ENV=development`: TypeORM sincroniza el esquema y loguea el SQL. En cualquier otro entorno ambos están desactivados y el esquema solo cambia por migraciones:
- `npm run migration:generate -- src/migrations/NombreDelCambio`: genera una migración comparando las entidades con la BD.
- `npm run migration:run` / `npm run migration:revert`: aplica o revierte migraciones (desde `src`, con tsx).

### Demo pública

Las cuentas de demo no las crea ninguna migración: se siembran a mano para que no aparezcan en cualquier entorno.

- `npm run seed:demo` (o `docker compose exec backend node dist/seed-demo.js`): crea o restaura las tres cuentas (nombre, rol y contraseña) y, si el cliente demo no tiene tickets, siembra cuatro de ejemplo con comentarios e historial. Es idempotente; volver a ejecutarlo es la forma de restablecer las cuentas.
- `npm run seed:demo:reset` (o `node dist/seed-demo.js --reset`): borra antes todos los tickets, comentarios e historial, y deja la demo como recién sembrada. Solo se ejecuta con `DEMO_MODE=true`, así nunca vacía una BD que no sea la de la demo.
- `DEMO_MODE=true` en el backend responde `403 DEMO_MODE_RESTRICTED` al registro público, a la creación de usuarios y al login de cualquier cuenta que no sea de demo. Con Docker Compose activa también `VITE_DEMO_MODE`, que muestra las cuentas en la pantalla de login con un botón por rol para rellenar el formulario.

En el servidor de la demo, un cron restablece los datos cada noche (`-T` porque cron no tiene TTY):

```cron
0 4 * * * cd /ruta/a/support-tickets && docker compose exec -T backend node dist/seed-demo.js --reset >> /var/log/demo-reset.log 2>&1
```

## Tests y lint

```bash
cd backend
npm test           # Vitest, una pasada (npm run test:watch para modo watch)
npm run lint       # ESLint

cd ../frontend
npm run lint       # ESLint
```

Los tests del backend levantan la app Express con Supertest y mockean el acceso a datos, así que no necesitan una BD. Cubren login, expiración del token, rate limit, CORS, validación de entorno y de params, permisos sobre tickets, asignación, claim y modo demo.

## Historial de cambios (auditoría)

Un subscriber de TypeORM (`TicketSubscriber`) compara la entidad antes y después de cada `save()` y escribe una fila en `TicketHistory` por cada cambio de estado, prioridad o agente asignado, con el usuario que lo hizo y la fecha. El claim usa un `UPDATE` condicional que no pasa por el subscriber, así que escribe su entrada de historial él mismo.

## Decisiones y trade-offs

- **Zod como única capa de validación.** Valida body, params, query y variables de entorno con los mismos esquemas, y los tipos se infieren de ellos. Se descartó class-validator/class-transformer para no tener dos sistemas de validación ni decoradores en las entidades.
- **Controladores como funciones exportadas.** Los controladores no tienen estado; las clases solo añadían `this` y binding sin aportar nada. La lógica vive en los servicios.
- **Auditoría con subscriber en vez de llamadas explícitas.** Ningún servicio puede olvidarse de registrar un cambio hecho con `save()`. El coste es que las escrituras que no pasan por `save()` (query builder) quedan fuera y tienen que registrarse a mano, como hace el claim.
- **Rol leído de la BD en cada petición.** El JWT solo identifica al usuario; el middleware lo carga desde la BD y autoriza con su rol actual. Un cambio de rol o un usuario eliminado tiene efecto inmediato a cambio de una consulta por petición.
- **Migraciones en vez de `synchronize`.** `synchronize` solo está activo en desarrollo. En producción el esquema cambia únicamente con migraciones versionadas, que el contenedor aplica al arrancar.
- **Claim atómico.** Tomar un ticket es un `UPDATE ... WHERE assignedTo IS NULL AND status != 'CLOSED'`; si dos agentes lo intentan a la vez, solo uno gana y el otro recibe `409`.
- **Seguridad HTTP.** CORS solo acepta el origen de `FRONTEND_URL` y el login tiene rate limit por IP (10 intentos cada 15 minutos).
- **Formato de error único.** Todos los errores pasan por un `errorHandler` que responde `{ success, code, message, details, timestamp }`; el frontend muestra el `message` del backend.

## Deuda técnica conocida

- **Acceso a datos acoplado a TypeORM.** Los servicios usan `AppDataSource.getRepository()` directamente. Una interfaz de repositorio permitiría testear los servicios sin mockear TypeORM.
- **Sin DTOs de respuesta.** La API devuelve entidades de TypeORM, así que la forma de la respuesta depende del modelo de BD.
- **Sin tests contra una BD real.** Los tests mockean la capa de datos; las migraciones, las relaciones y el `UPDATE` condicional del claim no se prueban contra Postgres.
- **Frontend sin tests.** Solo tiene lint y chequeo de tipos en el build.
- **JWT en `localStorage`.** Es accesible desde JavaScript ante un XSS; una cookie `httpOnly` lo evitaría, con el coste de gestionar CSRF. Tampoco hay refresh token: la sesión dura 24 h.
- **Rate limit en memoria.** El contador vive en el proceso; con varias instancias del backend haría falta un store compartido (p. ej. Redis).
