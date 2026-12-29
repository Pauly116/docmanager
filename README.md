# DocManager — gestión documental SaaS multi-tenant

Módulo funcional donde cada empresa administra usuarios y documentos dentro de los límites de su plan (Básico / Profesional / Corporativo). Prioriza **consistencia bajo concurrencia**, **aislamiento por empresa** y **facilidad de demostración**.

## Stack
Node 22 · TypeScript · Express 5 · MySQL 8.4 (InnoDB) · React 19 · Vite · Tailwind 4 · Vitest + Supertest · Docker Compose (3 contenedores: `frontend` nginx, `backend`, `database`).
Cambio respecto del enunciado: MySQL **8.4 LTS** (rama 8.0 llega a fin de vida). Express 5 captura errores async nativamente.

## Ejecución rápida
```bash
cp .env.example .env        # opcional: compose trae valores por defecto de desarrollo
docker compose up --build
```
- UI: http://localhost:8080 · API: http://localhost:3000 (`/health`) · MySQL **no** se publica al host (red interna).
- Al arrancar se aplican migraciones y, con `SEED_DEMO=true`, los datos de demo (usuarios 1-8, ver `docs/api.md`).
- Reiniciar desde cero: `docker compose down -v`.
- Requisitos y despliegue detallado: `docs/deployment.md`.

## Pruebas (MySQL real, BD aislada `docmanager_test`)
```bash
docker compose up -d database
docker compose --profile test run --rm --build backend-test
# solo concurrencia:
docker compose --profile test run --rm backend-test npx vitest run tests/concurrency.test.ts
```
También se puede ejecutar en vivo desde la UI (pestaña **Demostración**) o con `curl -X POST localhost:3000/api/demo/concurrency-test`.

## Decisiones de diseño
- **Concurrencia:** toda operación que altera consumo/límites (subir, borrar, alta de usuario, cambio de plan) abre una transacción y hace primero `SELECT … FROM companies WHERE id=? FOR UPDATE`. Esa fila es el mutex común; la validación de límites y el `INSERT` ocurren en la misma transacción. Funciona con N instancias porque el bloqueo vive en InnoDB. Orden de bloqueo único: `companies` → resto.
- **Límites en BD**, `NULL` = ilimitado. Almacenamiento en **bytes**; 1 GB = 1024³ bytes.
- **Cuota mensual** = *subidas* del mes calendario UTC (tabla `company_monthly_usage`); se reinicia a las 00:00 UTC del día 1. Borrar un documento libera almacenamiento, **no** la cuota mensual (evita eludirla subiendo/borrando).
- **Downgrade:** siempre permitido; no se borra nada; los incrementos de un recurso excedido se bloquean (409); consulta, descarga y eliminación siguen permitidas; la UI muestra banner rojo. Un exceso de documentos mensuales solo se libera al cambiar de mes; un exceso de usuarios no se puede limpiar aún (pendiente).
- **Archivos:** se guardan en volumen; se mueven a su ruta final antes de la transacción y se eliminan si hay rechazo/rollback. Solo un crash del proceso en esa ventana podría dejar un huérfano.
- **Auth simulada** `X-User-Id` (no segura); empresa y rol salen siempre de la BD. Recursos de otra empresa responden 404.
- **Aprovisionamiento:** `POST /api/companies` es público y crea empresa + primer admin; si `PROVISIONING_TOKEN` está definido exige `X-Provisioning-Token`.
- Funciones demo (`/api/demo/*`, pestaña Demostración) solo con `ENABLE_DEMO=true` y `NODE_ENV != production`.

## Funcionalidades implementadas
RF01–RF06 completos (empresas, usuarios y roles, subida transaccional, listado con paginación/filtros/orden, uso, cambio de plan con política de downgrade, aislamiento), UI con 5 pantallas, migraciones SQL versionadas, seeds de demo, 18 pruebas de integración.

## Pendiente y cómo abordarlo
- Autenticación real (JWT/OIDC, hash de contraseñas) reemplazando `X-User-Id`.
- Desactivar/eliminar usuarios (para limpiar exceso de usuarios): `users.deactivated_at` y contar solo activos.
- Job de limpieza de archivos huérfanos (barrido de `.tmp` y claves sin fila).
- Almacenamiento S3 con URLs prefirmadas; antivirus/validación de contenido por magic bytes.
- Rate limiting y límites por usuario.

## Sugerencias de la IA durante el desarrollo
Registro de lo ocurrido en esta sesión; el desarrollador **no** ha revisado ni aprobado estas decisiones, quedan pendientes de su revisión.
1. **Contador mensual separado del conteo de `documents`** (propuesto por la IA, aplicado): permite que borrar no devuelva cupo. Alternativa descartada: `COUNT(*)` del mes.
2. **`allowPublicKeyRetrieval=true`** para la autenticación `caching_sha2_password` de MySQL 8.4 (corregido tras el error `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`): aceptado solo porque `db_net` es interna; en AWS se usaría TLS. Configurable con `DB_ALLOW_PUBLIC_KEY_RETRIEVAL`.
3. **Versiones de dependencias** (corregido): `npm` instaló TypeScript 7 y tipos de Express 4 con Express 5; la IA fijó TypeScript 5.9 y `@types/express@5`.

## Despliegue en AWS (resumen)
1. Backend en ECS Fargate (varias tareas) detrás de un ALB, imagen en ECR, con healthcheck `/health`.
2. Frontend estático en S3 + CloudFront, con `/api/*` hacia el ALB.
3. MySQL en RDS Multi-AZ (los bloqueos de fila funcionan igual con varias tareas); migraciones como tarea previa.
4. Documentos en S3 (cifrado, URLs prefirmadas) en lugar del volumen; credenciales en Secrets Manager.
5. Logs y métricas en CloudWatch (alarmas por 5xx, latencia y conexiones RDS); no se aprovisionó nada real.

## Correcciones pendientes
Dos defectos detectados al probar la UI, documentados con causa, propuesta y pruebas en `docs/known-issues.md`:
1. Eliminar documentos no libera el cupo mensual (el contador cuenta subidas y no se decrementa).
2. No hay gestión de usuarios existentes (modificar rol, desactivar/eliminar), por lo que un exceso de usuarios no se puede corregir.

## Limitaciones conocidas
- La UI no pudo verificarse en un navegador real en esta sesión (extensión de Chrome no conectada); sí se compiló y se comprobó el proxy nginx → API con los mismos endpoints.
- Los documentos de demo tienen un archivo marcador pequeño; su `size_bytes` es ficticio para ilustrar los medidores.

Documentación detallada: `docs/architecture.md`, `docs/database.md`, `docs/api.md`, `docs/deployment.md`.
