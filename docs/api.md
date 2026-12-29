# API REST

Todas las rutas salvo `/health`, `/api/config`, `/api/plans`, `POST /api/companies` y `/api/demo/*` requieren `X-User-Id`. Errores: `{ "error": { "code", "message", "details?" } }`.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| GET | `/health` | — | Estado del backend y la BD (503 si la BD cae) |
| GET | `/api/plans` | — | Planes (`null` = ilimitado, bytes) |
| POST | `/api/companies` | — (token opcional) | Crea empresa + admin inicial → 201 |
| GET | `/api/me` | todos | Usuario, empresa, plan |
| GET | `/api/usage` | todos | Uso, cupos, `exceeded`, `exceededResources`, reinicio mensual |
| PATCH | `/api/companies/me/plan` | admin | `{ "planCode": "basic" }` |
| GET | `/api/users` | todos | Usuarios y cupos |
| POST | `/api/users` | admin | `{ name, email, role }` → 201 / 409 `USER_LIMIT_EXCEEDED` |
| POST | `/api/documents` | todos | multipart, campo `file` → 201 / 409 / 413 |
| GET | `/api/documents` | todos | `page, pageSize(≤100), search, from, to (YYYY-MM-DD, to inclusivo), order=asc\|desc` |
| GET | `/api/documents/:id/download` | todos | Descarga (404 si es de otra empresa) |
| DELETE | `/api/documents/:id` | admin cualquiera; miembro los propios | 204 |
| GET/POST | `/api/demo/users`, `/api/demo/concurrency-test` | — | Solo con `ENABLE_DEMO=true` y no producción |

## Usuarios de demo
| Id | Usuario | Empresa (plan) | Rol |
|---|---|---|---|
| 1 / 2 | Ana / Beto | Acme (Básico) | admin / member |
| 3 / 4 / 5 | Carla / Diego / Elena | Globex (Profesional) | admin / member / member |
| 6 | Fabio | Initech (Corporativo) | admin |
| 7 / 8 | Gina / Hugo | Último Cupo S.A. (Básico, 19/20 docs) | admin / member |

## Ejemplos cURL
```bash
curl localhost:3000/health
curl localhost:3000/api/plans
curl -H 'X-User-Id: 7' localhost:3000/api/usage
curl -X POST localhost:3000/api/companies -H 'Content-Type: application/json' \
  -d '{"companyName":"Mi Empresa","planCode":"basic","admin":{"name":"Yo","email":"yo@mi.empresa"}}'
curl -H 'X-User-Id: 7' -F file=@informe.pdf localhost:3000/api/documents
curl -H 'X-User-Id: 7' 'localhost:3000/api/documents?search=fact&from=2026-12-01&order=asc&page=1&pageSize=5'
curl -H 'X-User-Id: 7' -o out.pdf localhost:3000/api/documents/1/download
curl -X POST -H 'X-User-Id: 7' -H 'Content-Type: application/json' \
  -d '{"name":"Nuevo","email":"nuevo@x.test","role":"member"}' localhost:3000/api/users
curl -X PATCH -H 'X-User-Id: 3' -H 'Content-Type: application/json' -d '{"planCode":"basic"}' localhost:3000/api/companies/me/plan
curl -X DELETE -H 'X-User-Id: 7' localhost:3000/api/documents/1
curl -X POST localhost:3000/api/demo/concurrency-test
```
Las pruebas de demo modifican datos (p. ej. el cupo de la empresa 4); para restaurar: `docker compose down -v && docker compose up --build`.
