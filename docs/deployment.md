# Despliegue local

## Prerrequisitos
- **Windows 10/11 / macOS:** Docker Desktop (https://www.docker.com/products/docker-desktop). En Windows habilitar WSL 2 (`wsl --install`) y reiniciar.
- **Linux:** Docker Engine + plugin Compose (https://docs.docker.com/engine/install/); agregar el usuario al grupo `docker` (`sudo usermod -aG docker $USER`) y volver a iniciar sesión.
- Verificar: `docker --version` y `docker compose version` (Compose v2+). Puertos libres: 8080 y 3000 (configurables).
- Node.js **no** es necesario para ejecutar; solo para desarrollo fuera de Docker (Node 22+).

## Pasos
```bash
git clone <repo> && cd document-management
cp .env.example .env     # cambiar contraseñas fuera de entornos locales
docker compose up --build
```
Compose levanta `database` (healthcheck `mysqladmin ping`) → `backend` (espera BD sana, aplica migraciones/seeds, healthcheck `/health`) → `frontend` (espera backend sano). UI en http://localhost:8080.

## Variables (`.env.example`)
`MYSQL_*` credenciales; `NODE_ENV`; `ENABLE_DEMO` / `SEED_DEMO` (desactivar en cualquier entorno real); `MAX_FILE_SIZE_MB`; `PROVISIONING_TOKEN`; `BACKEND_PORT`; `FRONTEND_PORT`. Opcional: `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` (por defecto true; seguro solo porque `db_net` es interna; usar TLS en producción).

## Operación
- Reiniciar sin perder datos: `docker compose restart` (volúmenes `db_data` y `documents_data`).
- Reset total: `docker compose down -v`.
- Pruebas: ver README. La BD de pruebas `docmanager_test` se recrea en cada ejecución y es independiente de la de la app.
- Desarrollo sin Docker para la UI: `cd frontend && npm i && npm run dev` (proxy a `localhost:3000`; para ello publicar el backend, ya expuesto en 3000).
- MySQL no está publicado. Para inspeccionarlo: `docker compose exec database mysql -uroot -p docmanager`.

## Producción (no aprovisionada)
Ver resumen en el README: ECS Fargate + ALB, S3/CloudFront, RDS MySQL, S3 para documentos, Secrets Manager y CloudWatch. Antes: sustituir `X-User-Id` por autenticación real, mover el almacenamiento a S3 y desactivar `ENABLE_DEMO`.
