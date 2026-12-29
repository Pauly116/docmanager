# Arquitectura

```
Navegador ──> frontend (nginx :8080) ──/api──> backend (Express :3000) ──> database (MySQL 8.4)
                                                   └── volumen documents_data (/data/documents)
```
Redes: `edge_net` (frontend↔backend, puertos publicados) y `db_net` (`internal: true`, backend↔database; MySQL sin puertos al host). Volúmenes: `db_data`, `documents_data`.

## Capas del backend (`backend/src`)
`routes/` → `controllers/` (HTTP, validación zod) → `services/` (reglas y transacciones) → `repositories/` (SQL). `middleware/` (autenticación, roles, multer, errores). `db/` (pool, migraciones).

## Concurrencia
Pasos de `uploadDocument` (`services/documents.ts`):
1. Validar archivo; el tamaño es `stat()` del archivo recibido.
2. Mover de `.tmp` a `<empresa>/<uuid>` (mismo volumen, `rename`).
3. Transacción: `lockCompany` (`FOR UPDATE`) → leer plan y contador (`FOR UPDATE`) → validar documentos y almacenamiento → `INSERT documents` → `storage_bytes_used += size` → `documents_uploaded += 1` → commit.
4. Cualquier error: rollback y borrado del archivo.

Todas las operaciones que alteran límites o consumo toman el mismo lock raíz primero (subida, borrado, alta de usuario, cambio de plan), por lo que no hay interbloqueo por orden; además `withTransaction` reintenta ante deadlock/lock-wait. Al serializar por empresa, empresas distintas no se bloquean entre sí. Se verificó por mutación: sin `FOR UPDATE` la prueba falla (`[201, 201]`).

Archivos huérfanos: solo si el proceso muere entre mover el archivo y terminar la transacción. Mitigación futura: barrido periódico. Si un `DELETE` hace commit y falla el `rm`, queda un archivo sin fila (inofensivo).

## Aprovisionamiento inicial
`POST /api/companies` (público) crea empresa + primer administrador en una transacción. Con `PROVISIONING_TOKEN` definido exige `X-Provisioning-Token`. Los siguientes usuarios los crea un administrador.

## Autenticación simulada
`X-User-Id` → `authenticate` carga usuario, rol y empresa desde la BD. No hay secretos: **no apto para producción**. Los recursos de otra empresa devuelven 404 (no revelan existencia).

## Política de downgrade
Permitido siempre. No se elimina nada. `exceeded = used > limit`; `reached = used >= limit`. Subir/agregar usuarios valida `used + 1 (o + tamaño) > limit`, por lo que un recurso excedido bloquea nuevos incrementos. Borrar y descargar siguen permitidos. La cuota mensual cuenta subidas, por lo que borrar no la reduce.

## Errores
Formato único `{ "error": { "code", "message", "details?" } }`. Límites → `409` (`MONTHLY_DOCUMENT_LIMIT_EXCEEDED`, `STORAGE_LIMIT_EXCEEDED`, `USER_LIMIT_EXCEEDED`) con `details` (`limit`, `used`, …). Otros: 400 validación, 401, 403, 404, 413, 500.
