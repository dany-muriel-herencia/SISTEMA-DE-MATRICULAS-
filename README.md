# Sistema de Matrículas Universitarias (SGAU - UNJBG)

Sistema web de gestión académica y matrículas universitarias (UNJBG — FAIN / ESIS) desarrollado con **MySQL/MariaDB**, **API REST en PHP 8.1+ (PDO nativo)** y **dos aplicaciones React + Vite + TypeScript** (`Portal del Estudiante` y `Portal Administrativo`).

---

## Arquitectura y Puertos Locales

| Componente | Ruta | Puerto | Descripción |
| :--- | :--- | :---: | :--- |
| **Base de Datos** | `database/` | `3306` | `bd_matricula_universitaria` (27 tablas, vistas, funciones, SPs, triggers y seeds ESIS) |
| **Backend API (PHP)** | `backend/public/` | `8000` | API REST `/api/v1` con autenticación JWT (sin Composer ni ORM obligatorio) |
| **Portal Estudiante** | `apps/portal-estudiante/` | `5173` | Matrícula en línea, horario semanal, deudas y constancia QR |
| **Portal Admin** | `apps/portal-admin/` | `5174` | Padrón de estudiantes, horarios y aulas, rectificaciones, tesorería y seguridad |

---

## Requisitos Previos

1. **Git** para clonar el repositorio.
2. **XAMPP** (incluye **MariaDB/MySQL** y **PHP 8.1+**).
   - Ruta estándar en Windows: `C:\xampp\`
3. **Node.js 18+** y **npm** (incluidos al instalar Node LTS).

---

## 1. Clonar el repositorio

```bash
git clone <URL_DEL_REPOSITORIO>
cd SISTEMA-DE-MATRICULAS-
```

---

## 2. Configurar variables de entorno (`.env`)

En la raíz del proyecto, crea el archivo `.env` copiando `.env.example`:

- **PowerShell:**
  ```powershell
  Copy-Item .env.example .env
  ```
- **CMD / Git Bash:**
  ```bash
  copy .env.example .env
  ```

Contenido base para XAMPP local (`DB_PASSWORD` vacío por defecto):

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=bd_matricula_universitaria
JWT_SECRET=super_secret_jwt_key_unjbg_2026
```

> Si en tu equipo configuraste contraseña para `root` en MySQL, colócala en `DB_PASSWORD`.

---

## 3. Crear y poblar la Base de Datos

1. Abre **XAMPP Control Panel** e inicia el servicio **MySQL**.
2. Carga el instalador maestro `database/install_all.sql` **desde la carpeta `database/`** (para que resuelva correctamente las rutas `SOURCE`) y usando `--default-character-set=utf8mb4` (para conservar tildes y eñes).

### Opción A — Usando CMD (recomendado en Windows)

```cmd
cd database
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < install_all.sql
```

### Opción B — Usando PowerShell

> **Importante:** PowerShell 5.1 no soporta la redirección `<` con archivos; usa `Get-Content` o ejecuta desde `mysql` con `SOURCE`:

```powershell
cd database
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -e "SOURCE install_all.sql;"
```

*(Si tu usuario `root` tiene contraseña, agrega `-p` antes de `--default-character-set=utf8mb4`.)*

### Si ya tenías la base creada y solo quieres recargar los datos ESIS

Desde `database/`:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -e "SOURCE 04_seeds/02_mallas_unjbg_esis_2023_2026.sql; SOURCE 04_seeds/03_estudiantes_docentes_esis_2025_2026.sql; SOURCE 04_seeds/04_docentes_esis_completo.sql; SOURCE 04_seeds/05_ambientes_horarios_esis_2026_II.sql; SOURCE 04_seeds/06_records_academicos_esis_realistas.sql;"
```

---

## 4. Instalar dependencias Frontend

Desde la **raíz del proyecto**, ejecuta una sola vez (usa npm workspaces para ambos portales):

```bash
npm install
```

---

## 5. Levantar el proyecto (3 terminales)

Abre **3 terminales** en la raíz del proyecto:

### Terminal 1 — API Backend PHP (`http://localhost:8000`)

- **Windows con XAMPP:**
  ```bash
  npm run serve:php-api:xampp
  ```
- **Si `php` ya está en tu variable `PATH` (Windows/Linux/Mac):**
  ```bash
  npm run serve:php-api
  ```

### Terminal 2 — Portal del Estudiante (`http://localhost:5173`)

```bash
npm run dev:portal-estudiante
```

### Terminal 3 — Portal Administrativo (`http://localhost:5174`)

```bash
npm run dev:portal-admin
```

> Ambos portales usan proxy `/api` -> `http://localhost:8000` en desarrollo (`vite.config.ts`), por lo que es indispensable tener la Terminal 1 corriendo.

---

## 6. Credenciales de Prueba

### Portal Administrativo (`http://localhost:5174`)

| Rol | Código | Correo | Contraseña |
| :--- | :--- | :--- | :--- |
| Administrador | `ADM-001` | `admin.siga@unjbg.edu.pe` | `Admin123*` |

### Portal del Estudiante (`http://localhost:5173`)

Todos los estudiantes ESIS tienen contraseña **`Est2026*`**. Casos representativos para probar las reglas del sistema:

| Escenario | Código | Correo | Plan / Ciclo | Prom. anterior | Límite de créditos |
| :--- | :--- | :--- | :--- | :---: | :---: |
| Invicto con mérito (`ESIS-2026`) | `2026-119002` | `vcoaquirar@unjbg.edu.pe` | `ESIS-2026` · C1→C2 | `15.50` | **27 cr.** (`23 + 4`) |
| Ingresante sin promedio previo | `2026-119003` | `kgcondorif@unjbg.edu.pe` | `ESIS-2026` · C1→C2 | `NULL` | **23 cr.** (base) |
| Regular sin bono (6to ciclo) | `2021-119031` | `afyucrac@unjbg.edu.pe` | `ESIS-2023` · C6 | `12.50` | **21 cr.** (base) |
| Con curso jalado (arrastre + bloqueo prereq.) | `2017-119049` | `cchurap@unjbg.edu.pe` | `ESIS-2023` · C4 | `11.89` | **22 cr.** (base) |
| Irregular con curso pendiente + mérito | `2024-119055` | `fcanahuac@unjbg.edu.pe` | `ESIS-2023` · C4 | `15.82` | **26 cr.** (`22 + 4`) |

*(Docente de prueba: `etayaa@unjbg.edu.pe` / `Doc2026*`.)*

---

## 7. Verificar que todo funciona (Tests y Build)

Con MySQL encendido en XAMPP:

```bash
# 1. Suite de integración real MySQL + concurrencia PHP (esperado: 11 PASS | 0 FAIL)
C:\xampp\php\php.exe backend/tests/Integration/BackendIntegrationTest.php

# 2. Tests unitarios de ambos portales React
npm test

# 3. Compilación de producción (TypeScript + Vite)
npm run build
```

---

## Solución de Problemas Comunes

- **"`php` no se reconoce como un comando interno o externo":** usa la ruta completa de XAMPP (`C:\xampp\php\php.exe`) o el script `npm run serve:php-api:xampp`.
- **Error con `<` en PowerShell (`The '<' operator is reserved for future use`):** usa CMD para `< install_all.sql` o usa la Opción B con `-e "SOURCE install_all.sql;"`.
- **Tildes o ñ salen con símbolos raros (`Ã¡`, `Ã©`):** vuelve a importar pasando `--default-character-set=utf8mb4` al comando `mysql.exe`.
- **"No se pudo conectar con la API PHP" en el navegador:** verifica que la Terminal 1 esté ejecutándose en el puerto `8000` y que MySQL esté iniciado en XAMPP.
- **No es necesario instalar Composer:** `backend/public/index.php` incluye autoloader PSR-4 nativo para el proyecto.
