# Guía Paso a Paso de Pruebas para el Equipo — SGAU UNJBG

Esta guía explica **exactamente qué hacer clic a clic**, qué datos escribir, en qué orden ejecutar cada prueba y **dónde guardar cada captura de pantalla** para completar el informe [INFORME_PRUEBAS_FUNCIONAMIENTO.md](INFORME_PRUEBAS_FUNCIONAMIENTO.md) antes de la entrega.

---

## 1. Preparación e Inicio Rápido (5 minutos)

### Paso A: Encender MySQL y cargar la base de datos limpia
1. Abre **XAMPP Control Panel** y enciende **MySQL** (puerto `3306`).
2. Abre una consola en la carpeta `database/` del proyecto y carga todo el instalador maestro:
   - **En CMD:**
     ```cmd
     cd /d "c:\xampp\htdocs\BASE DE DATOS SOFTWARE\SISTEMA-DE-MATRICULAS-\database"
     C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < install_all.sql
     ```
   - **En PowerShell:**
     ```powershell
     cd "c:\xampp\htdocs\BASE DE DATOS SOFTWARE\SISTEMA-DE-MATRICULAS-\database"
     cmd /c "C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < install_all.sql"
     ```
   *(Debe terminar en ~15 segundos sin errores).*

### Paso B: Levantar Backend y Frontends (3 terminales en la raíz del proyecto)
- **Terminal 1 (API PHP en `http://localhost:8000`):**
  ```powershell
  npm run serve:php-api:xampp
  ```
  *(Si `php` ya está en tu PATH también funciona `npm run serve:php-api`)*.
- **Terminal 2 (Portal Admin en `http://localhost:5174`):**
  ```powershell
  npm run dev:portal-admin
  ```
- **Terminal 3 (Portal Estudiante en `http://localhost:5173`):**
  ```powershell
  npm run dev:portal-estudiante
  ```

### Paso C: Dónde guardar las capturas
1. Crea la carpeta **`docs/capturas/`**.
2. Guarda cada imagen en formato `.png` con el **nombre exacto** indicado en cada prueba (por ejemplo `docs/capturas/TC01_login_rbac.png`).
3. **Importante sobre el orden:** las pruebas `TC-14`, `TC-16`, `TC-17` y `TC-20` modifican datos reales en MySQL (matriculan alumnos o pagan deudas). Si quieres repetir una prueba desde cero con los datos originales, vuelve a correr el comando del **Paso A** (`install_all.sql`).

---

## 2. Reparto Sugerido Entre los 3 Integrantes

| Integrante | Bloque asignado | Casos que ejecuta y captura |
| :--- | :--- | :--- |
| **Integrante 1** | Seguridad + Estudiantes + Académico | **TC-01** a **TC-09** (`9` capturas) |
| **Integrante 2** | Horarios + Colas + Matrícula + Rectificaciones | **TC-10** a **TC-17** (`8` capturas) |
| **Integrante 3** | Tesorería + Reportes + Tests Automatizados | **TC-18** a **TC-25** (`8` capturas) |

---

## 3. Instrucciones Detalladas por Caso de Prueba (`TC-01` a `TC-25`)

### Bloque 1 — Seguridad, Estudiantes y Académico

#### `TC-01` — Login Multi-Rol y Control JWT
- **URL:** `http://localhost:5174/login`
- **Qué hacer:**
  1. Primero prueba ingresar una contraseña errónea con `admin.siga@unjbg.edu.pe` para ver el mensaje de error.
  2. Luego inicia sesión correctamente con **`admin.siga@unjbg.edu.pe`** / **`Admin123*`**.
  3. *(Opcional)* Prueba abrir una pestaña con `http://localhost:5173` e iniciar sesión con **`2017-119049`** / **`Est2026*`** para mostrar ambos accesos.
- **Qué capturar:** El login o el panel Admin recién ingresado mostrando el nombre del administrador (`Carlos Vargas Luna`) y el periodo `2026-II`.
- **Guardar como:** `docs/capturas/TC01_login_rbac.png`

#### `TC-02` — Usuarios, Roles y Protección de Integridad
- **URL:** `http://localhost:5174/seguridad`
- **Qué hacer:**
  1. En **Usuarios y Roles**, filtra por rol (`DOCENTE` o `ADMINISTRADOR`).
  2. Haz clic en **Nuevo Usuario** o en **Editar** sobre un usuario docente/admin y verifica que puedes actualizar sus datos o estado (`ACTIVO`/`INACTIVO`).
  3. Verifica también el aviso/bloqueo al elegir el rol `ESTUDIANTE` (indicando que los estudiantes se crean desde su módulo para generarles expediente y ficha médica).
- **Qué capturar:** La tabla de `/seguridad` con el modal de usuario abierto o el toast de guardado exitoso.
- **Guardar como:** `docs/capturas/TC02_usuarios_roles.png`

#### `TC-03` — Auditoría Automática (`trg_usuarios_auditoria_upd`)
- **URL:** `http://localhost:5174/seguridad`
- **Qué hacer:**
  1. Justo después de editar un usuario en `TC-02`, cambia a la pestaña **Auditoría** dentro de **Usuarios y Roles**.
  2. Verifica en las primeras filas el registro automático generado con la fecha actual y el detalle del cambio.
- **Qué capturar:** La tabla de **Auditoría** mostrando las filas recientes de eventos.
- **Guardar como:** `docs/capturas/TC03_auditoria.png`

#### `TC-04` — Padrón de Estudiantes y Filtros en Cascada
- **URL:** `http://localhost:5174/estudiantes`
- **Qué hacer:**
  1. Verifica el conteo total (`2,502 Estudiantes`).
  2. En **Facultad**, elige **`FIAG`** y mira cómo **Escuela** muestra solo las escuelas de FIAG (`ARQ`, `ARTES`, `CIVIL`, `GEOGEOT`).
  3. Cambia **Facultad** a `Todas` y pon **Deuda: `Con deuda pendiente`** (debe mostrar los `29` estudiantes con deuda).
  4. Escribe en el buscador un nombre sin tildes (ej. `cordova` o `caceres`) o código (`2021-134001`).
- **Qué capturar:** La tabla de `/estudiantes` con los filtros aplicados y la barra de paginación inferior visible.
- **Guardar como:** `docs/capturas/TC04_estudiantes_filtros.png`

#### `TC-05` — Kárdex Académico y Ficha Médica
- **URL:** `http://localhost:5174/estudiantes`
- **Qué hacer:**
  1. Busca al alumno **`2017-119049`** (o `2021-134001`).
  2. Haz clic en el icono de **Ver Kárdex y Ficha Médica** (o directamente sobre su nombre).
  3. Revisa la pestaña **Historial de Cursos** y luego cambia un momento a **Ficha Médica** para confirmar contacto de emergencia y estado **Apto**.
- **Qué capturar:** El Drawer lateral abierto mostrando los 4 cuadros resumen (`PPA`, `Créditos`, `Aprob / Desap`, `Deuda`) y la lista de cursos del historial.
- **Guardar como:** `docs/capturas/TC05_kardex_ficha_medica.png`

#### `TC-06` — Aplicación de Resolución Académica
- **URL:** `http://localhost:5174/estudiantes`
- **Qué hacer:**
  1. Sobre un alumno de prueba (por ejemplo `2017-119007`), haz clic en el botón **Aplicar Resolución / Movilidad** (icono de documento).
  2. Llena Tipo: `TRASLADO` o `REINCORPORACION`, N° Resolución: `RR-2026-101`, Fecha: hoy, Descripción: `Prueba de movilidad académica`.
  3. Guarda y verifica el toast verde de confirmación.
- **Qué capturar:** El modal de resolución lleno o el mensaje de confirmación tras guardarlo.
- **Guardar como:** `docs/capturas/TC06_resolucion_estudiante.png`

#### `TC-07` — Facultades, Escuelas, Planes y Malla Curricular
- **URL:** `http://localhost:5174/academico`
- **Qué hacer:**
  1. Entra a **Académico** y pasa a la pestaña **Malla Curricular**.
  2. Selecciona un plan distinto a ESIS para demostrar la carga completa (por ejemplo **`CIV-2022`** de FIAG o **`MEDHUM-2022`** de FACS).
  3. Recorre los cursos listados del ciclo I al X con sus créditos y horas.
- **Qué capturar:** La pestaña **Malla Curricular** mostrando el plan elegido y su tabla/tarjetas de cursos por ciclo.
- **Guardar como:** `docs/capturas/TC07_academico_mallas.png`

#### `TC-08` — Prerrequisitos y Prevención de Ciclos Circulares
- **URL:** `http://localhost:5174/academico`
- **Qué hacer:**
  1. En **Malla Curricular**, selecciona **`ESIS-2023`** y ubica un curso de ciclo 4 o 6 con prerrequisitos (ej. `Base de Datos II` o `Investigación Operativa II`).
  2. Abre el botón de **Prerrequisitos** de un curso y verifica cómo muestra los prerrequisitos actuales o intenta agregar como prerrequisito un curso posterior/dependiente para ver el rechazo por dependencia circular.
- **Qué capturar:** La malla mostrando los prerrequisitos de los cursos o el modal de asignación de prerrequisitos.
- **Guardar como:** `docs/capturas/TC08_prerrequisitos.png`

#### `TC-09` — Periodos Académicos y Apertura / Cierre de Ventanas
- **URL:** `http://localhost:5174/academico`
- **Qué hacer:**
  1. Haz clic en la pestaña **Periodos**.
  2. Verifica la tabla con **`2026-I`** (`CERRADO`) y **`2026-II`** (`ACTIVO`), junto con sus fechas de inicio y fin de matrícula/rectificación.
  3. *(Opcional)* Prueba editar o usar los controles de apertura/cierre de matrícula dejando finalmente `2026-II` **abierto** para los tests siguientes.
- **Qué capturar:** La pestaña **Periodos** mostrando `2026-II` activo con sus fechas y botones de control.
- **Guardar como:** `docs/capturas/TC09_periodos_apertura.png`

---

### Bloque 2 — Horarios, Colas, Matrícula y Rectificaciones

#### `TC-10` — Horarios y Aulas por Facultad, Escuela y Ciclo
- **URL:** `http://localhost:5174/horarios`
- **Qué hacer:**
  1. En **Horarios y Aulas**, selecciona Facultad **`FAIN`**, Escuela **`ESIS`** y Ciclo **`6`** (o prueba otra facultad como `FIAG` → `CIVIL`).
  2. Cambia a la vista **Horario por Ciclo** para ver los bloques semanales de lunes a viernes/sábado.
- **Qué capturar:** La grilla horaria semanal por ciclo con filtros aplicados y tarjetas de cursos con aula y docente.
- **Guardar como:** `docs/capturas/TC10_horarios_por_ciclo.png`

#### `TC-11` — Detección de Cruce de Aula y Docente
- **URL:** `http://localhost:5174/horarios`
- **Qué hacer:**
  1. En la tabla de secciones de **ESIS** (ej. ciclo 6), haz clic en editar horarios de una sección.
  2. Intenta agregar un bloque en un día/hora que choque con otro curso en la misma aula (ej. `AULA-03` Lunes `08:40–10:20`) o con el mismo docente.
  3. Observa el mensaje de cruce detectado sin borrar el horario existente.
- **Qué capturar:** El modal de bloques horarios mostrando el aviso/error de cruce de aula o docente.
- **Guardar como:** `docs/capturas/TC11_validacion_cruce_aula.png`

#### `TC-12` — Cola 1 en Vivo (Automática / Manual) y Temporizador
- **URLs:** `http://localhost:5174/matricula` (Admin) y `http://localhost:5173` (Estudiante)
- **Qué hacer:**
  1. En **Portal Admin → Matrículas y Colas**, prueba el selector de modo (**Modo Manual** vs. **Modo Automático** con tiempo en minutos). Déjalo primero en **Modo Manual**.
  2. En **Portal Estudiante** (`localhost:5173`), inicia sesión con **`2017-119049`** / **`Est2026*`** y entra a la cola de matrícula (verás la sala de espera con tu posición).
  3. En Admin haz clic en **Dar Pase** (o cambia a **Modo Automático**). Al recibir turno, el alumno verá el temporizador regresivo **`MM:SS`** arriba en su pantalla de matrícula.
- **Qué capturar:** La pestaña **Cola de Turnos** del Admin (con el switch Automático/Manual) y/o la pantalla del alumno mostrando el contador `MM:SS`.
- **Guardar como:** `docs/capturas/TC12_cola_turnos_vivo.png`

#### `TC-13` — Oferta Curricular Personalizada del Estudiante
- **URL:** `http://localhost:5173` (con `2017-119049` / `Est2026*`, con turno activo)
- **Qué hacer:**
  1. Ya dentro de la pantalla de matrícula del estudiante, revisa la lista de cursos ofertados.
  2. Verifica que aparecen sus cursos de ciclo actual + adelanto `+2` con prerrequisitos cumplidos, y que los cursos que no cumplen prerrequisito aparecen bloqueados/indicados.
- **Qué capturar:** El catálogo de cursos ofertados en el Portal Estudiante mostrando créditos, secciones y etiquetas de prerrequisitos.
- **Guardar como:** `docs/capturas/TC13_oferta_estudiante.png`

#### `TC-14` — Confirmación Transaccional de Matrícula, Créditos y Cruces
- **URL:** `http://localhost:5173` (continuación de `TC-13` con `2017-119049`)
- **Qué hacer:**
  1. Selecciona varias secciones hasta llenar el horario de la semana (prueba intentar agregar dos secciones en la misma hora para comprobar la alerta de cruce, o pasar el tope de créditos).
  2. Deja una selección válida sin cruces y pulsa **Confirmar Matrícula**.
  3. Verifica que la matrícula quede en estado **`CONFIRMADA`** con el horario final y el botón **Constancia QR** habilitado.
- **Qué capturar:** La pantalla final del Portal Estudiante tras confirmar, mostrando los cursos inscritos, créditos totales y el horario semanal.
- **Guardar como:** `docs/capturas/TC14_confirmacion_matricula_estudiante.png`

#### `TC-15` — Lista de Espera en Sección Llena y Promoción (Cola 2)
- **URL:** `http://localhost:5174/matricula` (pestaña **Lista de Espera**) y `http://localhost:5173`
- **Qué hacer:**
  1. Si una sección tiene `0` vacantes libres (puedes ajustar temporalmente las vacantes de una sección a `1` en Horarios/Sobrevacante y matricular a 1 alumno para llenarla), inscribe a otro alumno en **Lista de Espera**.
  2. En Admin (**Matrículas y Colas → Lista de Espera**), visualiza la fila `EN_ESPERA`, amplía 1 vacante o retira un inscrito y pulsa **Promover**.
- **Qué capturar:** La pestaña **Lista de Espera** en `/matricula` mostrando la cola de la sección y el resultado de promoción.
- **Guardar como:** `docs/capturas/TC15_lista_espera_cola2.png`

#### `TC-16` — Matrícula Manual en Admin (Buscador + Horario Visual + Excepción)
- **URL:** `http://localhost:5174/matricula` (pestaña **Matrícula Manual**)
- **Qué hacer:**
  1. Entra a **Matrículas y Colas → Matrícula Manual**.
  2. En el buscador de alumno, escribe el código **`2021-134001`** (de Civil) o un alumno de ESIS que aún no esté matriculado en `2026-II` (ej. **`2012-36146`**) y selecciónalo.
  3. Marca 2 o 3 cursos y observa cómo se dibujan en el **horario semanal derecho**; prueba marcar la casilla de **Excepción con RD** (ej. `CRUCE_HORARIO` + `RD-2026-09`) y confirma.
- **Qué capturar:** La vista de **Matrícula Manual** mostrando el alumno buscado, los cursos elegidos y el horario semanal a la derecha.
- **Guardar como:** `docs/capturas/TC16_matricula_manual_admin.png`

#### `TC-17` — Rectificación Presencial con Borrador y Confirmación
- **URL:** `http://localhost:5174/rectificacion`
- **Qué hacer:**
  1. Ingresa a **Rectificaciones** y selecciona al alumno recién matriculado en `TC-14` (`2017-119049`).
  2. Agrega 1 curso nuevo o retira 1 curso inscrito: verás que primero se acumula en el **Borrador de Rectificación** y actualiza la vista previa del horario y créditos.
  3. Pulsa **Confirmar Rectificación** y comprueba el toast de confirmación.
- **Qué capturar:** La pantalla de **Rectificaciones** con el borrador de movimientos visible y el botón **Confirmar Rectificación**. *(Toma la captura justo antes de confirmar o inmediatamente después con el toast).*
- **Guardar como:** `docs/capturas/TC17_rectificacion_presencial.png`

---

### Bloque 3 — Tesorería, Reportes y Pruebas Automatizadas

#### `TC-18` — Tesorería: Seguimiento de Deudas por Defecto y Filtros
- **URL:** `http://localhost:5174/pagos`
- **Qué hacer:**
  1. Al entrar a **Pagos**, verifica que el filtro de estado arranca en **`Solo con deuda pendiente`** mostrando las `30` deudas con saldo de las 7 facultades.
  2. Prueba filtrar por **Facultad** (ej. `FCJE`) y observa cómo filtra Escuelas y filas.
  3. Vuelve a `Todas las Facultades`, cambia el estado a **`Pagado`**, y escribe **`B001-000108`** (o **`llimap`**) en el buscador para comprobar que encuentra por N° de boleta.
  4. Regresa el filtro a `Solo con deuda pendiente` antes de pasar a `TC-19`.
- **Qué capturar:** La pantalla `/pagos` con los 4 KPIs superiores, el filtro `Solo con deuda pendiente` activo y la tabla de deudas.
- **Guardar como:** `docs/capturas/TC18_tesoreria_seguimiento.png`

#### `TC-19` — Emisión Individual de Cobro y Emisión Masiva (Cursor #1)
- **URL:** `http://localhost:5174/pagos`
- **Qué hacer:**
  1. Haz clic en **Cobro Individual / Alumno**.
  2. Escribe **`2017-119049`** (o `chura peralta`) en el buscador del modal y selecciona al alumno.
  3. Haz clic en **Ver Estado de Cuenta** (opcional para ver su drawer) o elige **`TUPA-CON-03 — Constancia de Matrícula y Estudios (S/ 15.00)`** y pulsa **Emitir Orden de Pago**.
  4. También abre un momento **Generar Cuotas Masivas** para verificar el modal del Cursor #1 *(no hace falta ejecutarlo sobre los 2,500 si no deseas llenar la tabla, o puedes ejecutarlo con `TUPA-CAR-02` si quieres probar la paginación de 2,400+ filas)*.
- **Qué capturar:** El modal de **Cobro Individual y Consulta de Alumno** con el alumno seleccionado y listo para emitir la orden de pago.
- **Guardar como:** `docs/capturas/TC19_emision_cuotas_individual.png`

#### `TC-20` — Cobro en Ventanilla y Boleta Electrónica QR
- **URL:** `http://localhost:5174/pagos`
- **Qué hacer:**
  1. Busca al alumno **`2011-119056`** (deuda `PENDIENTE` de S/ 35.00) o **`2015-119066`** (`FRACCIONADO` con saldo S/ 15.00).
  2. Haz clic en el botón verde **Cobrar**.
  3. Elige canal **`VENTANILLA`**, mantén el monto, verifica el N° de operación y pulsa **Confirmar Pago y Emitir Boleta**.
  4. Cambia el filtro de estado a **`Todos los estados`** o **`Pagado`**, ubica al alumno y haz clic en el icono de **Impresora** (Ver comprobante electrónico).
- **Qué capturar:** El modal de **Comprobante Electrónico Institucional** (`Boleta Electrónica B001-...`) mostrando el escudo UNJBG, el código QR y el hash SHA-256.
- **Guardar como:** `docs/capturas/TC20_boleta_pago_qr.png`

#### `TC-21` — Constancia Oficial de Matrícula con QR
- **URL:** `http://localhost:5173` (con **`2017-119049`**, ya matriculado en `TC-14`)
- **Qué hacer:**
  1. En el Portal Estudiante con matrícula `CONFIRMADA`, haz clic en **Ver / Imprimir Constancia**.
  2. Verifica que aparecen los datos del estudiante, la lista de cursos inscritos, el total de créditos y el código QR institucional.
- **Qué capturar:** La ventana/modal de la **Constancia Oficial de Matrícula** completa lista para imprimir.
- **Guardar como:** `docs/capturas/TC21_constancia_matricula_qr.png`

#### `TC-22` — Reportes CSV y Cierre de Semestre (Cursor #2)
- **URLs:** `http://localhost:5174/estudiantes` y `http://localhost:5174/pagos`
- **Qué hacer:**
  1. En **Estudiantes**, aplica un filtro (ej. Facultad `FAIN` o `Deuda: Con deuda pendiente`) y pulsa **Exportar CSV**.
  2. En **Pagos**, pulsa **CSV**.
  3. Abre uno de los archivos `.csv` descargados en Excel/LibreOffice para verificar que las columnas, tildes y montos salen limpios. *(No ejecutes Cierre de Semestre sobre `2026-II` si aún vas a seguir matriculando; solo verifica el botón en Académico → Periodos o deja la prueba para el final).*
- **Qué capturar:** El archivo CSV exportado abierto en pantalla (junto o superpuesto al botón de descarga).
- **Guardar como:** `docs/capturas/TC22_reportes_csv_cierre.png`

#### `TC-23` — Suite Unitaria PHP y Auditoría 0 % ORM
- **Terminal en raíz del proyecto:**
  ```powershell
  C:\xampp\php\php.exe backend\tests\Unit\BackendUnitTest.php
  ```
- **Qué capturar:** Toda la salida de consola mostrando las `17` pruebas `[PASS]` y la línea `RESUMEN UNITARIO: 17 PASS | 0 FAIL`.
- **Guardar como:** `docs/capturas/TC23_php_unit_tests.png`

#### `TC-24` — Suite de Integración MySQL y Concurrencia Real
- **Terminal en raíz del proyecto (con MySQL encendido):**
  ```powershell
  C:\xampp\php\php.exe backend\tests\Integration\BackendIntegrationTest.php
  ```
- **Qué capturar:** La salida completa mostrando los `11` bloques `[PASS]`, la línea `ISSUE-14 Concurrencia Real -> Exitos=2, SinVacantes=2, Ocupadas=2/2` y `RESUMEN INTEGRACIÓN: 11 PASS | 0 FAIL`.
- **Guardar como:** `docs/capturas/TC24_php_integration_concurrency.png`

#### `TC-25` — Build TypeScript/Vite y Tests Frontend (Vitest)
- **Terminal en raíz del proyecto:**
  ```powershell
  npm run build
  npm test
  ```
- **Qué capturar:** La salida mostrando los builds de `portal-admin` y `portal-estudiante` exitosos y `Tests 6 passed (6)` de Vitest.
- **Guardar como:** `docs/capturas/TC25_frontend_build_vitest.png`

---

## 4. Cómo Convertir el Informe Markdown a PDF para Entregar

Una vez que los 3 integrantes hayan guardado sus `25` capturas dentro de `docs/capturas/` y completado cualquier observación en [INFORME_PRUEBAS_FUNCIONAMIENTO.md](INFORME_PRUEBAS_FUNCIONAMIENTO.md):

1. Abre `docs/INFORME_PRUEBAS_FUNCIONAMIENTO.md` en **VS Code**.
2. Instala la extensión **Markdown PDF** (de *yzane*) o abre la vista previa (`Ctrl+Shift+V`) y usa imprimir/exportar a PDF:
   - Con *Markdown PDF*: `Ctrl+Shift+P` → **`Markdown PDF: Export (pdf)`**.
3. Verifica en el PDF generado que las `25` imágenes se vean nítidas y no queden enlaces rotos.
4. Sube el PDF final junto con la carpeta del proyecto y el PDF del Modelo Relacional al Aula Virtual antes del **jueves 17 de diciembre a las 21:00 h**.
