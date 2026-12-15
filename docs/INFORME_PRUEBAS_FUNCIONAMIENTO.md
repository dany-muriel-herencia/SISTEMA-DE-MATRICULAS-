# Informe de Pruebas de Funcionamiento — SGAU UNJBG

**Universidad Nacional Jorge Basadre Grohmann (UNJBG)**  
**Facultad de Ingeniería (FAIN) — Escuela Profesional de Ingeniería en Informática y Sistemas (ESIS)**

| Campo | Detalle |
| :--- | :--- |
| **Proyecto** | Sistema de Gestión Académica y Matrícula Universitaria (SGAU) |
| **Base de Datos** | `bd_matricula_universitaria` (MySQL 8.0 / MariaDB) |
| **Backend** | PHP 8.2 Clean Architecture + PDO Nativo (**0 % ORM**) |
| **Frontend** | React + TypeScript + Vite (`apps/portal-admin` y `apps/portal-estudiante`) |
| **Integrantes** | Dany Muriel Herencia · Franklin Cristofier Anahua Cahuachia · Jhosep Arocutipa |
| **Fecha de entrega** | Jueves 17 de diciembre de 2026 |

> **Cómo insertar las capturas en este informe:**  
> Crea una carpeta llamada `capturas/` dentro de `docs/` (`docs/capturas/`) y guarda ahí cada pantallazo con el nombre exacto indicado en cada caso de prueba (`TC01_login_rbac.png`, `TC02_usuarios_roles.png`, etc.). En VS Code, GitHub o al exportar a PDF se mostrarán automáticamente en su lugar. Debajo de cada imagen ya tienes un bloque editable de **Explicación / Observaciones del test**.

---

## 1. Resumen del Sistema y Cobertura Verificada

El sistema implementa el flujo completo de matrícula universitaria sobre una base de datos relacional normalizada en MySQL (`bd_matricula_universitaria`), sin uso de ORM (`0 %`), consumida por dos portales web independientes: **Portal Administrativo** (`localhost:5174`) y **Portal del Estudiante** (`localhost:5173`).

| Objeto / Entidad BD | Cantidad | Entidad / Cobertura Académica | Cantidad |
| :--- | :---: | :--- | :---: |
| Tablas del Modelo Relacional | **27** | Facultades UNJBG activas | **7** |
| Vistas (`v_*`) | **8** | Escuelas / Planes de estudio (`0` vacíos) | **37 / 39** |
| Funciones Almacenadas (`fn_*`) | **15** | Cursos y relaciones de prerrequisitos | **2,629 / 1,181** |
| Procedimientos Almacenados (`sp_*`) | **28** *(incl. 2 Cursores)* | Secciones `2026-II` (100 % con aula y horario) | **1,368** |
| Triggers (`trg_*`) | **4** | Estudiantes / Docentes activos | **2,502 / 122** |
| Comprobantes con Hash QR SHA-256 | **27** | Órdenes de pago `2026-II` (todos los estados) | **50** |

---

## 2. Matriz Resumen de Casos de Prueba (`TC-01` a `TC-25`)

| ID | Módulo | Caso de Prueba | Objeto SQL / Script | Captura esperada | Estado |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-01** | Seguridad | Login multi-rol (Admin y Estudiante) + JWT | `sp_validar_login` | `TC01_login_rbac.png` | **APROBADO** |
| **TC-02** | Seguridad | Gestión de usuarios y bloqueo rol `ESTUDIANTE` | `sp_guardar_usuario_seguridad` | `TC02_usuarios_roles.png` | **APROBADO** |
| **TC-03** | Seguridad | Bitácora automática de auditoría | `trg_usuarios_auditoria_upd` | `TC03_auditoria.png` | **APROBADO** |
| **TC-04** | Estudiantes | Padrón, cascada Facultad/Escuela/Plan/Deuda | `v_padron_y_kardex_estudiantes` | `TC04_estudiantes_filtros.png` | **APROBADO** |
| **TC-05** | Estudiantes | Registro de estudiante y Drawer Kárdex + Ficha Médica | `sp_guardar_estudiante_ficha` | `TC05_kardex_ficha_medica.png` | **APROBADO** |
| **TC-06** | Estudiantes | Aplicación de resolución académica / movilidad | `sp_aplicar_resolucion_estudiante` | `TC06_resolucion_estudiante.png` | **APROBADO** |
| **TC-07** | Académico | Facultades, Escuelas, Planes y Malla Curricular | `sp_guardar_estructura_academica` | `TC07_academico_mallas.png` | **APROBADO** |
| **TC-08** | Académico | Prerrequisitos y rechazo de ciclo circular | `fn_validar_prerrequisitos` | `TC08_prerrequisitos.png` | **APROBADO** |
| **TC-09** | Académico | Control de Periodos: aperturar/cerrar matrícula | `periodos_academicos` | `TC09_periodos_apertura.png` | **APROBADO** |
| **TC-10** | Horarios | Secciones, aulas y horarios por ciclo | `sp_guardar_seccion_horario` | `TC10_horarios_por_ciclo.png` | **APROBADO** |
| **TC-11** | Horarios | Detección de cruce de aula / docente | `fn_detectar_cruce_aula_docente` | `TC11_validacion_cruce_aula.png` | **APROBADO** |
| **TC-12** | Matrícula (Cola) | Cola 1 en vivo: Modo Automático vs. Manual + Temporizador | `sp_cola_atender_o_finalizar` | `TC12_cola_turnos_vivo.png` | **APROBADO** |
| **TC-13** | Matrícula Alumno | Oferta personalizada (jalados, ciclo + adelanto +2) | `sp_listar_oferta_estudiante` | `TC13_oferta_estudiante.png` | **APROBADO** |
| **TC-14** | Matrícula Alumno | Validación de créditos (+4 mérito), cruces y registro TX | `sp_registrar_matricula_completa` | `TC14_confirmacion_matricula_estudiante.png` | **APROBADO** |
| **TC-15** | Lista de Espera | Inscripción en sección llena y promoción (Cola 2) | `sp_espera_gestionar` | `TC15_lista_espera_cola2.png` | **APROBADO** |
| **TC-16** | Matrícula Admin | Matrícula Manual con horario visual y excepciones | `sp_aplicar_excepcion_matricula` | `TC16_matricula_manual_admin.png` | **APROBADO** |
| **TC-17** | Rectificaciones | Estación presencial con borrador y confirmación | `sp_solicitar/procesar_rectificacion` | `TC17_rectificacion_presencial.png` | **APROBADO** |
| **TC-18** | Tesorería | Seguimiento de deudas (7 facultades) y TUPA | `fn_calcular_saldo_deuda` | `TC18_tesoreria_seguimiento.png` | **APROBADO** |
| **TC-19** | Tesorería | Emisión masiva (Cursor #1) e individual de deudas | `sp_generar_cuotas_o_concepto` | `TC19_emision_cuotas_individual.png` | **APROBADO** |
| **TC-20** | Tesorería | Cobro en ventanilla y Boleta Electrónica QR | `sp_registrar_pago` + `trg_comprobantes_hash_qr` | `TC20_boleta_pago_qr.png` | **APROBADO** |
| **TC-21** | Reportes / Docs | Constancia oficial de matrícula con código QR | `GET /reporting/constancia/{id}` | `TC21_constancia_matricula_qr.png` | **APROBADO** |
| **TC-22** | Reportes / Docs | Kárdex, Cierre de Semestre (Cursor #2) y CSV | `sp_registrar_notas_y_cierre` | `TC22_reportes_csv_cierre.png` | **APROBADO** |
| **TC-23** | Test Automatizado | Suite Unitaria PHP y Auditoría estática 0 % ORM | `BackendUnitTest.php` (`17/17`) | `TC23_php_unit_tests.png` | **APROBADO** |
| **TC-24** | Test Automatizado | Suite Integración MySQL + Concurrencia (4 hilos) | `BackendIntegrationTest.php` (`11/11`) | `TC24_php_integration_concurrency.png` | **APROBADO** |
| **TC-25** | Test Automatizado | Compilación TypeScript/Vite y Vitest Frontend | `npm run build && vitest` (`6/6`) | `TC25_frontend_build_vitest.png` | **APROBADO** |

---

## 3. Evidencia Detallada de Pruebas Funcionales por Módulo

### 3.1 Módulo 01 y 02: Autenticación, Usuarios, Roles y Auditoría

#### TC-01 — Inicio de Sesión Multi-Rol y Control JWT `[APROBADO]`
- **Objetivo:** Verificar la autenticación contra MySQL mediante hash SHA-256 y la emisión de token JWT con restricción por rol (`ADMINISTRADOR` vs. `ESTUDIANTE`).
- **BD / Endpoints:** SP `sp_validar_login`, vista `v_usuarios_seguridad`, `POST /api/v1/auth/login`.
- **Pasos ejecutados:**
  1. Ingresar al Portal Admin (`http://localhost:5174/login`) con `admin.siga@unjbg.edu.pe` / `Admin123*`.
  2. Verificar redirección al panel administrativo y carga del periodo activo `2026-II`.
  3. Comprobar rechazo con clave inválida o al intentar entrar al Portal Admin con cuenta `ESTUDIANTE`.
- **Resultado esperado:** El administrador inicia sesión con JWT válido; credenciales incorrectas o roles no autorizados reciben HTTP 401/403.

![TC-01: Pantalla de inicio de sesión y validación de acceso por rol](capturas/TC01_login_rbac.png)
> *Qué debe verse en `capturas/TC01_login_rbac.png`:* El formulario de Login del Portal Admin o el panel principal ya autenticado mostrando el nombre del administrador y el periodo `2026-II`.

**Explicación / Observaciones del test:**  
El procedimiento `sp_validar_login` valida que el usuario esté `ACTIVO` y compara el hash `SHA2(..., 256)` en MySQL, evitando exponer el campo `password_hash` en la respuesta JSON del backend.

---

#### TC-02 — Administración de Usuarios, Roles y Estado Activo/Inactivo `[APROBADO]`
- **Objetivo:** Verificar la creación, edición y suspensión de cuentas desde Seguridad, asegurando que no se creen estudiantes huérfanos sin expediente académico.
- **BD / Endpoints:** SP `sp_guardar_usuario_seguridad`, `GET /api/v1/auth/usuarios`, `POST /api/v1/auth/usuarios/guardar`.
- **Pasos ejecutados:**
  1. Abrir el módulo **Usuarios y Roles**.
  2. Filtrar por rol (`ADMINISTRADOR`, `DOCENTE`, `ESTUDIANTE`) y crear o editar un usuario administrativo/docente.
  3. Cambiar el estado (`ACTIVO` / `INACTIVO`) de un usuario de prueba y comprobar la actualización inmediata.
- **Resultado esperado:** Se listan los usuarios del padrón, se guardan los cambios en MySQL y se bloquea la creación directa del rol `ESTUDIANTE` desde Seguridad (redirigiendo al módulo Estudiantes).

![TC-02: Módulo de Usuarios y Roles con filtros y modal de edición](capturas/TC02_usuarios_roles.png)
> *Qué debe verse en `capturas/TC02_usuarios_roles.png`:* Tabla de usuarios en `/seguridad` con las tarjetas KPI, filtro por rol y el modal de creación/edición o cambio de estado.

**Explicación / Observaciones del test:**  
El guardado se ejecuta de forma idempotente mediante `sp_guardar_usuario_seguridad` y protege la integridad referencial entre `usuarios`, `estudiantes` y `ficha_medica`.

---

#### TC-03 — Registro Automático en Bitácora de Auditoría `[APROBADO]`
- **Objetivo:** Confirmar que las modificaciones sensibles sobre usuarios queden registradas automáticamente en la tabla `auditoria`.
- **BD / Endpoints:** Trigger `trg_usuarios_auditoria_upd`, `GET /api/v1/auth/auditoria`.
- **Pasos ejecutados:**
  1. Luego de editar un usuario o cambiar su estado en **TC-02**, abrir la pestaña **Auditoría**.
  2. Revisar la nueva fila con módulo, acción, tabla afectada, fecha/hora y detalle antes/después.
- **Resultado esperado:** El trigger `AFTER UPDATE` sobre `usuarios` inserta automáticamente el evento de auditoría en MySQL.

![TC-03: Bitácora de auditoría del sistema](capturas/TC03_auditoria.png)
> *Qué debe verse en `capturas/TC03_auditoria.png`:* Pestaña de Auditoría mostrando los eventos recientes registrados automáticamente por triggers y SPs.

**Explicación / Observaciones del test:**  
La trazabilidad de cambios críticos queda asegurada directamente dentro del motor MySQL mediante triggers, sin depender de código extra en el cliente.

---

### 3.2 Módulo 03: Estudiantes, Kárdex Académico, Ficha Médica y Resoluciones

#### TC-04 — Padrón General (2,502 alumnos) y Filtros en Cascada `[APROBADO]`
- **Objetivo:** Validar la búsqueda insensible a tildes y en orden `"Nombres Apellidos"` / `"Apellidos, Nombres"`, junto con los filtros en cascada **Facultad → Escuela → Plan** y filtro de **Deuda** con paginación.
- **BD / Endpoints:** Vista `v_padron_y_kardex_estudiantes`, `GET /api/v1/students`.
- **Pasos ejecutados:**
  1. Abrir el módulo **Estudiantes**.
  2. Elegir una Facultad (ej. `FIAG` o `FACS`) y comprobar que Escuelas y Planes se filtran automáticamente.
  3. Probar el selector **Deuda: Con deuda pendiente** y buscar por código o nombre completo.
- **Resultado esperado:** El padrón muestra los 2,502 estudiantes paginados (50 por página), conteo exacto de resultados y coincidencia inmediata sin trabarse.

![TC-04: Directorio de Estudiantes con filtros en cascada y paginación](capturas/TC04_estudiantes_filtros.png)
> *Qué debe verse en `capturas/TC04_estudiantes_filtros.png`:* Tabla de Estudiantes con filtros aplicados (Facultad, Escuela o Deuda pendiente) y los controles de paginación al pie.

**Explicación / Observaciones del test:**  
Se verificó la cobertura de las 7 facultades y 37 escuelas de la UNJBG, manteniendo una navegación fluida gracias al paginado cliente de 50 filas.

---

#### TC-05 — Alta de Estudiante, Ficha Médica y Drawer de Kárdex `[APROBADO]`
- **Objetivo:** Comprobar el registro completo de un estudiante (`usuarios` + `estudiantes` + `ficha_medica`) y la consulta de su Kárdex y Ficha Médica.
- **BD / Endpoints:** SP `sp_guardar_estudiante_ficha`, función `fn_generar_codigo_univ`, `/students/guardar`, `/students/{id}/kardex`, `/students/{id}/ficha-medica`.
- **Pasos ejecutados:**
  1. Abrir el modal de registro o edición de estudiante y verificar Escuela, Plan y campos médicos (grupo sanguíneo, peso, talla, contacto de emergencia).
  2. Hacer clic en **Ver Kárdex y Ficha Médica** de un alumno con historial (ej. `2017-119049` o `2021-134001`).
  3. Inspeccionar las pestañas **Historial de Cursos** (PPA, créditos aprobados, notas) y **Ficha Médica**.
- **Resultado esperado:** El Drawer muestra los indicadores académicos reales del alumno, su historial detallado y su estado `apto_medico = 1`.

![TC-05: Drawer de Kárdex Académico y Ficha Médica del Estudiante](capturas/TC05_kardex_ficha_medica.png)
> *Qué debe verse en `capturas/TC05_kardex_ficha_medica.png`:* Drawer lateral abierto mostrando PPA, créditos aprobados/plan, deuda y la lista de cursos del historial o ficha médica.

**Explicación / Observaciones del test:**  
Todas las fichas médicas (ESIS y las 7 facultades) cuentan con contacto de emergencia y datos médicos completos para la validación de aptitud en matrícula.

---

#### TC-06 — Aplicación de Resolución Académica / Movilidad `[APROBADO]`
- **Objetivo:** Verificar el registro de resoluciones institucionales (cambio de carrera/plan, egreso o suspensión/retiro) con auditoría automática.
- **BD / Endpoints:** SP `sp_aplicar_resolucion_estudiante`, trigger `trg_estudiantes_audit_upd`, `POST /api/v1/students/{id}/resolucion`.
- **Pasos ejecutados:**
  1. Pulsar **Aplicar Resolución / Movilidad** sobre un estudiante de prueba.
  2. Seleccionar tipo de resolución, ingresar N° de documento (ej. `RR-2026-045`), fecha y nuevo estado o plan.
  3. Confirmar y verificar el cambio en el expediente del alumno.
- **Resultado esperado:** Se inserta la resolución en `resoluciones_estudiante`, se actualiza `estudiantes` en transacción y se dispara `trg_estudiantes_audit_upd`.

![TC-06: Modal de Aplicación de Resolución Académica](capturas/TC06_resolucion_estudiante.png)
> *Qué debe verse en `capturas/TC06_resolucion_estudiante.png`:* Modal de resolución académica con tipo, número de documento y mensaje/toast de confirmación.

**Explicación / Observaciones del test:**  
Respalda formalmente movimientos académicos excepcionales conservando historial documental y auditoría en MySQL.

---

### 3.3 Módulo 04: Gestión Académica, Mallas y Periodos

#### TC-07 — Estructura Curricular: Facultades, Escuelas, Planes y Malla `[APROBADO]`
- **Objetivo:** Verificar la gestión jerárquica de las 7 facultades, 37 escuelas, 39 planes de estudio y sus mallas curriculares por ciclo.
- **BD / Endpoints:** SP `sp_guardar_estructura_academica`, vista `v_malla_curricular_detalle`, `/academic/*`.
- **Pasos ejecutados:**
  1. Abrir el módulo **Académico**.
  2. Recorrer las pestañas **Facultades y Escuelas**, **Planes de Estudio** y **Malla Curricular**.
  3. Seleccionar un plan (ej. `ESIS-2023`, `CIV-2022` o `MEDHUM-2022`) y visualizar los cursos del ciclo I al X.
- **Resultado esperado:** Los 39 planes muestran sus 2,629 cursos organizados por ciclo, horas y créditos, sin ningún plan vacío.

![TC-07: Módulo Académico mostrando Malla Curricular por Plan y Ciclos](capturas/TC07_academico_mallas.png)
> *Qué debe verse en `capturas/TC07_academico_mallas.png`:* Pestaña Malla Curricular en `/academico` mostrando un plan elegido y sus cursos agrupados por ciclo.

**Explicación / Observaciones del test:**  
Se comprobó la integridad jerárquica `facultades → escuelas_profesionales → planes_estudio → malla_curricular` para toda la universidad.

---

#### TC-08 — Gestión de Prerrequisitos y Prevención de Ciclos Circulares `[APROBADO]`
- **Objetivo:** Validar el registro y visualización de prerrequisitos y el rechazo de dependencias circulares entre cursos.
- **BD / Endpoints:** Función `fn_validar_prerrequisitos`, SP `sp_guardar_estructura_academica`, tabla `prerrequisitos`.
- **Pasos ejecutados:**
  1. En **Malla Curricular**, revisar cursos con prerrequisitos (ej. `Base de Datos II` o `Investigación Operativa II`).
  2. Comprobar que el SP rechaza intentar asignar un prerrequisito que forme un ciclo circular o pertenezca a un ciclo posterior.
- **Resultado esperado:** Los `1,181` prerrequisitos se muestran correctamente en la malla y los ciclos circulares quedan bloqueados en BD.

![TC-08: Visualización y gestión de prerrequisitos en Malla Curricular](capturas/TC08_prerrequisitos.png)
> *Qué debe verse en `capturas/TC08_prerrequisitos.png`:* Lista de cursos en Malla Curricular mostrando sus etiquetas de prerrequisitos (o modal de asignación de prerrequisito).

**Explicación / Observaciones del test:**  
Esta validación garantiza la consistencia del grafo curricular utilizado por `fn_validar_prerrequisitos` al ofrecer cursos al alumno.

---

#### TC-09 — Control de Periodos: Apertura, Cierre de Matrícula y Rectificación `[APROBADO]`
- **Objetivo:** Verificar la gestión administrativa de los periodos `2026-I` y `2026-II`, sus fechas de matrícula/rectificación y los controles rápidos de apertura/cierre.
- **BD / Endpoints:** SP `sp_guardar_estructura_academica` (`PERIODO`), `GET /api/v1/academic/periodos`.
- **Pasos ejecutados:**
  1. Ir a **Académico → Periodos**.
  2. Verificar `2026-I` (`CERRADO`) y `2026-II` (`ACTIVO`) con sus fechas de inicio y fin al costado.
  3. Comprobar la apertura/cierre de ventana de matrícula o rectificación y su efecto en el Portal del Estudiante.
- **Resultado esperado:** El administrador controla las fechas y el estado de las ventanas en vivo, reflejándose inmediatamente en el portal del alumno.

![TC-09: Gestión de Periodos Académicos y ventanas de Matrícula/Rectificación](capturas/TC09_periodos_apertura.png)
> *Qué debe verse en `capturas/TC09_periodos_apertura.png`:* Pestaña Periodos con `2026-I` y `2026-II`, fechas ordenadas y botones de apertura/cierre.

**Explicación / Observaciones del test:**  
Permite habilitar o suspender la matrícula y rectificación en tiempo real sin intervenir manualmente la base de datos.

---

### 3.4 Módulo 07: Horarios, Aulas y Control de Cruces

#### TC-10 — Programación por Escuela/Ciclo, Secciones y Horario Semanal `[APROBADO]`
- **Objetivo:** Comprobar el filtrado por Facultad, Escuela y Ciclo en `2026-II` y la visualización de secciones en la grilla horaria semanal.
- **BD / Endpoints:** Vista `v_horarios_y_demanda_secciones`, SP `sp_guardar_seccion_horario`, `/schedules/*`.
- **Pasos ejecutados:**
  1. Ingresar a **Horarios y Aulas**.
  2. Filtrar por Facultad (ej. `FAIN`), Escuela (`ESIS`) y Ciclo (`4`, `6` u `8`).
  3. Alternar hacia la pestaña/vista **Horario por Ciclo** y revisar bloques horarios, aulas y docentes.
- **Resultado esperado:** Las 1,368 secciones de `2026-II` cuentan con docente, aula `DISPONIBLE` y bloques en `horarios_seccion` (`0` secciones sin horario).

![TC-10: Módulo Horarios y Aulas con filtros y grilla por ciclo](capturas/TC10_horarios_por_ciclo.png)
> *Qué debe verse en `capturas/TC10_horarios_por_ciclo.png`:* Pantalla `/horarios` filtrada por Escuela y Ciclo mostrando la grilla semanal de bloques horarios.

**Explicación / Observaciones del test:**  
El filtro por Facultad/Escuela y la vista semanal por ciclo permiten auditar la carga académica de cualquiera de las 37 escuelas.

---

#### TC-11 — Validación Automática de Cruce de Aula y Docente `[APROBADO]`
- **Objetivo:** Verificar que al agregar o editar bloques horarios se detecte y bloquee cualquier superposición de aula o docente en el mismo día y hora.
- **BD / Endpoints:** Función `fn_detectar_cruce_aula_docente`, SP `sp_guardar_seccion_horario`, `POST /api/v1/schedules/validar-cruce-aula-docente`.
- **Pasos ejecutados:**
  1. Editar una sección de `2026-II` e intentar añadir un bloque en un día/hora ya ocupado por la misma aula o docente.
  2. Observar la validación previa y el bloqueo de guardado en la interfaz.
- **Resultado esperado:** La función retorna cruce (`1` aula / `2` docente) e impide guardar horarios conflictivos, preservando el horario original intacto.

![TC-11: Detección de cruce de aula o docente al programar horario](capturas/TC11_validacion_cruce_aula.png)
> *Qué debe verse en `capturas/TC11_validacion_cruce_aula.png`:* Modal de edición de horarios mostrando la alerta de cruce de aula o docente detectado.

**Explicación / Observaciones del test:**  
En la carga actual de `2026-II` todas las facultades presentan `0` cruces de aula tras corregir el único solapamiento histórico en `LAB-01`.

---

### 3.5 Módulo 05 y 06: Colas, Matrícula del Estudiante, Lista de Espera y Matrícula Manual

#### TC-12 — Control de Cola 1 (Modo Automático vs. Manual) y Sala de Espera `[APROBADO]`
- **Objetivo:** Verificar la Cola de Turnos en vivo: alternancia entre **Modo Automático** (pase automático con contador `MM:SS` configurable) y **Modo Manual** (botón **Dar Pase** por el administrador).
- **BD / Endpoints:** SP `sp_cola_ingresar_o_priorizar`, `sp_cola_atender_o_finalizar`, `/enrollment/cola/config`, `/dar-pase`, `/posicion/{est}/{per}`.
- **Pasos ejecutados:**
  1. En Portal Admin (**Matrículas y Colas**), configurar el modo (**Automático** con minutos definidos o **Manual**).
  2. En Portal Estudiante (`localhost:5173`), iniciar sesión con un estudiante apto (ej. `2017-119049`).
  3. Verificar la sala de espera / puesto en cola y, al recibir el turno, visualizar el temporizador `MM:SS` activo mientras selecciona sus cursos.
- **Resultado esperado:** En Modo Manual el estudiante espera hasta recibir *Dar Pase*; en Modo Automático avanza según cupo/tiempo y libera el turno al confirmar matrícula.

![TC-12: Gestión de Cola 1 en Admin y Temporizador en Portal Estudiante](capturas/TC12_cola_turnos_vivo.png)
> *Qué debe verse en `capturas/TC12_cola_turnos_vivo.png`:* Pestaña Cola de Turnos del Admin con el switch Automático/Manual (o el Portal Estudiante mostrando el contador `MM:SS` / sala de espera).

**Explicación / Observaciones del test:**  
El polling en vivo cada pocos segundos mantiene sincronizados el panel administrativo y el portal del alumno, evitando aglomeraciones simultáneas.

---

#### TC-13 — Oferta Curricular Personalizada (Jalados, Ciclo Actual y Adelanto +2) `[APROBADO]`
- **Objetivo:** Comprobar que `sp_listar_oferta_estudiante` muestre solo los cursos permitidos según la situación del alumno: desaprobados de arrastre, ciclo actual y adelanto (`+2` ciclos) con prerrequisitos cumplidos.
- **BD / Endpoints:** SP `sp_listar_oferta_estudiante`, función `fn_validar_prerrequisitos`, `GET /api/v1/enrollment/oferta/{est}/{per}`.
- **Pasos ejecutados:**
  1. Iniciar sesión en Portal Estudiante con `2017-119049` (ciclo 4 ESIS) o un alumno con cursos jalados.
  2. Revisar los cursos disponibles, secciones, vacantes libres y el estado de cumplimiento de prerrequisitos.
- **Resultado esperado:** Solo se habilitan cursos elegibles según las reglas ESIS/UNJBG, bloqueando aquellos cuyos prerrequisitos aún no estén aprobados.

![TC-13: Catálogo de cursos ofertados en el Portal del Estudiante](capturas/TC13_oferta_estudiante.png)
> *Qué debe verse en `capturas/TC13_oferta_estudiante.png`:* Lista de cursos ofertados en el Portal Estudiante mostrando créditos, secciones, horarios y estado de prerrequisitos.

**Explicación / Observaciones del test:**  
Probado en las 7 facultades (`FAIN`, `FCAG`, `FCJE`, `FECH`, `FIAG`, `FACS`, `FACI`), devolviendo entre 6 y 16 cursos elegibles según historial y malla.

---

#### TC-14 — Registro Transaccional de Matrícula, Créditos (+4 Mérito) y Cruces `[APROBADO]`
- **Objetivo:** Confirmar la validación de cruces horarios, el tope dinámico de créditos (`límite malla` + `4` créditos si `promedio_semestre_anterior >= 14`) y la confirmación transaccional.
- **BD / Endpoints:** SP `sp_registrar_matricula_completa`, funciones `fn_creditos_permitidos`, `fn_detectar_cruce_horario`, `POST /api/v1/enrollment/registrar-completa`.
- **Pasos ejecutados:**
  1. En Portal Estudiante, seleccionar cursos observando la actualización de créditos usados vs. permitidos y el horario semanal.
  2. Intentar seleccionar dos cursos con cruce o superar el límite de créditos para verificar el rechazo.
  3. Pulsar **Confirmar Matrícula** y validar el cambio a `CONFIRMADA`.
- **Resultado esperado:** La transacción inserta `matriculas` y `detalle_matricula`, descuenta `vacantes_ocupadas`, finaliza el turno en Cola 1 y habilita la Constancia QR.

![TC-14: Horario confirmado y matrícula finalizada en Portal Estudiante](capturas/TC14_confirmacion_matricula_estudiante.png)
> *Qué debe verse en `capturas/TC14_confirmacion_matricula_estudiante.png`:* Resumen final de matrícula confirmada en Portal Estudiante con el horario semanal completo y botón de Constancia QR.

**Explicación / Observaciones del test:**  
Garantiza atomicidad ACID y consistencia exacta entre `matriculas.total_creditos` y el detalle inscrito.

---

#### TC-15 — Lista de Espera en Sección Llena y Promoción (Cola 2) `[APROBADO]`
- **Objetivo:** Verificar que en una sección con 0 vacantes el estudiante pueda entrar a **Lista de Espera (Cola 2)** y sea promovido al liberarse una vacante.
- **BD / Endpoints:** SP `sp_espera_gestionar`, `sp_retirar_curso_o_anular`, `/enrollment/espera/inscribir`, `/espera/promover`.
- **Pasos ejecutados:**
  1. Ubicar o llenar una sección hasta quedar con `0` vacantes disponibles.
  2. Inscribir a un estudiante en Lista de Espera para esa sección.
  3. Liberar un cupo o ejecutar **Promover** desde **Matrículas y Colas → Lista de Espera**.
- **Resultado esperado:** El alumno pasa de `EN_ESPERA` a `PROMOVIDO` e ingresa a la sección por orden de llegada sin superar el aforo.

![TC-15: Gestión de Lista de Espera (Cola 2) en Centro de Matrícula](capturas/TC15_lista_espera_cola2.png)
> *Qué debe verse en `capturas/TC15_lista_espera_cola2.png`:* Pestaña Lista de Espera en `/matricula` mostrando la cola de la sección y el botón/estado de promoción.

**Explicación / Observaciones del test:**  
Automatiza la reasignación de cupos liberados manteniendo el orden FIFO en base de datos.

---

#### TC-16 — Matrícula Manual con Buscador de Alumno, Horario Visual y Excepción `[APROBADO]`
- **Objetivo:** Validar la pestaña **Matrícula Manual** en Portal Admin: buscador predictivo por código/nombre, horario semanal en vivo estilo rectificación y registro de excepciones con Resolución.
- **BD / Endpoints:** SP `sp_registrar_matricula_completa`, `sp_aplicar_excepcion_matricula`, `POST /api/v1/enrollment/excepcion`.
- **Pasos ejecutados:**
  1. Ir a **Matrículas y Colas → Matrícula Manual**.
  2. Escribir código o nombre del estudiante (ej. `2017-119049`) y seleccionarlo.
  3. Seleccionar cursos revisando los bloques del calendario semanal a la derecha; opcionalmente aplicar una excepción (`CRUCE_HORARIO` o `EXCESO_CREDITOS`) con número de RD.
- **Resultado esperado:** Se calcula el horario visual con detección de conflictos y se completa la matrícula o excepción administrativa.

![TC-16: Estación de Matrícula Manual en Portal Admin con horario visual](capturas/TC16_matricula_manual_admin.png)
> *Qué debe verse en `capturas/TC16_matricula_manual_admin.png`:* Pestaña Matrícula Manual con el buscador del alumno, cursos elegidos a la izquierda y calendario semanal a la derecha.

**Explicación / Observaciones del test:**  
Unifica la experiencia visual entre Matrícula Manual y Rectificaciones para reducir errores de cruce al atender alumnos por ventanilla.

---

### 3.6 Módulo 10: Rectificación Presencial de Matrícula

#### TC-17 — Estación de Rectificación Presencial con Borrador y Confirmación `[APROBADO]`
- **Objetivo:** Verificar el flujo presencial de rectificación realizado por el administrador: búsqueda de matrícula confirmada, movimientos en borrador (agregar, retirar, cambiar sección) con vista previa de horario/créditos y botón **Confirmar Rectificación**.
- **BD / Endpoints:** SP `sp_solicitar_rectificacion`, `sp_procesar_rectificacion`, `/rectification/solicitar`, `/rectification/aprobar`.
- **Pasos ejecutados:**
  1. Abrir **Rectificaciones** en Portal Admin y buscar a un estudiante matriculado en `2026-II`.
  2. Agregar o retirar un curso, o cambiar de sección, acumulando los cambios en el borrador con vista previa.
  3. Pulsar **Confirmar Rectificación** para ejecutar todos los movimientos.
- **Resultado esperado:** Los cambios se aplican transaccionalmente en `detalle_matricula` y `rectificaciones`, actualizando créditos y vacantes de las secciones.

![TC-17: Estación de Rectificación Presencial con borrador y confirmación](capturas/TC17_rectificacion_presencial.png)
> *Qué debe verse en `capturas/TC17_rectificacion_presencial.png`:* Vista `/rectificacion` mostrando un alumno seleccionado, el borrador de cambios (Agregar/Retirar/Cambio), el horario y el botón **Confirmar Rectificación**.

**Explicación / Observaciones del test:**  
El borrador previo evita ejecuciones parciales y el modelo presencial elimina colas virtuales innecesarias en rectificación.

---

### 3.7 Módulo 08: Tesorería, Cuotas y Comprobantes Electrónicos QR

#### TC-18 — Seguimiento de Deudas por Defecto, Filtros y Tarifario TUPA `[APROBADO]`
- **Objetivo:** Comprobar que al ingresar a **Pagos** aparezcan por defecto los estudiantes con deuda pendiente (`PENDIENTE`, `VENCIDO`, `FRACCIONADO`), filtros en cascada **Facultad → Escuela**, buscador completo (código, DNI, nombre o boleta) y catálogo TUPA.
- **BD / Endpoints:** Función `fn_calcular_saldo_deuda`, `GET /finance/seguimiento`, `/finance/resumen`, `/finance/conceptos`.
- **Pasos ejecutados:**
  1. Entrar a **Pagos** y revisar las 4 tarjetas KPI y el filtro inicial **Solo con deuda pendiente** (`30` cuotas con saldo distribuidas en las 7 facultades).
  2. Filtrar por Facultad/Escuela, cambiar al estado **Pagado** y buscar por N° de boleta (`B001-000108`) o nombre completo.
  3. Abrir la pestaña **Conceptos de Pago** y verificar los 4 conceptos TUPA vigentes.
- **Resultado esperado:** Los KPIs y la tabla responden de forma consistente separando `PENDIENTE` vs. `VENCIDO` e incluyendo `FRACCIONADO` en el saldo por cobrar.

![TC-18: Módulo Tesorería mostrando KPIs, filtros y listado con deuda](capturas/TC18_tesoreria_seguimiento.png)
> *Qué debe verse en `capturas/TC18_tesoreria_seguimiento.png`:* Vista `/pagos` con las 4 tarjetas KPI, el filtro "Solo con deuda pendiente" activo y la tabla paginada de deudas.

**Explicación / Observaciones del test:**  
La búsqueda en SQL soporta nombre en cualquier orden, número de comprobante y número de operación, con debounce de 300 ms y paginación de 50 filas.

---

#### TC-19 — Emisión Individual de Cobro y Emisión Masiva (Cursor #1) `[APROBADO]`
- **Objetivo:** Verificar la emisión de orden de pago puntual mediante **Cobro Individual / Alumno** y la emisión en lote con Cursor explícito (**Generar Cuotas Masivas**).
- **BD / Endpoints:** SP `sp_generar_cuotas_o_concepto` (`cur_estudiantes_cuotas` Cursor #1), `POST /api/v1/finance/deudas/emitir`, `/finance/cuotas/generar`.
- **Pasos ejecutados:**
  1. Pulsar **Cobro Individual / Alumno**, buscar un alumno sin deuda (ej. `2017-119049`), abrir su Estado de Cuenta o emitir el concepto `TUPA-CON-03`.
  2. Abrir el modal **Generar Cuotas Masivas** y verificar la selección de concepto TUPA y fecha de vencimiento.
- **Resultado esperado:** La emisión individual crea la deuda sin duplicar; la emisión masiva utiliza Cursor #1 recorriendo alumnos `REGULAR`/`OBSERVADO`.

![TC-19: Modal de Cobro Individual / Consulta de Alumno o Emisión Masiva](capturas/TC19_emision_cuotas_individual.png)
> *Qué debe verse en `capturas/TC19_emision_cuotas_individual.png`:* Modal de Cobro Individual con el estudiante encontrado, acceso a su Estado de Cuenta y botón Emitir Orden de Pago.

**Explicación / Observaciones del test:**  
Resuelve tanto cobros puntuales por trámite como la emisión masiva semestral para todo el padrón universitario.

---

#### TC-20 — Registro de Pago en Caja y Boleta Electrónica con Hash QR `[APROBADO]`
- **Objetivo:** Comprobar el registro de pago total o parcial en ventanilla, la actualización del saldo de la deuda y la generación de boleta electrónica con hash QR SHA-256.
- **BD / Endpoints:** SP `sp_registrar_pago`, trigger `trg_comprobantes_hash_qr`, `POST /api/v1/finance/pagos/ventanilla`.
- **Pasos ejecutados:**
  1. Seleccionar una deuda pendiente o fraccionada (ej. `2011-119056` por S/ 35.00 o `2015-119066` con saldo S/ 15.00) y pulsar **Cobrar**.
  2. Elegir canal de pago, confirmar monto y N° de operación.
  3. Abrir la **Boleta Electrónica** emitida (`B001-...`) para verificar el código QR y su hash SHA-256 de 64 caracteres.
- **Resultado esperado:** Se registra el pago, `trg_comprobantes_hash_qr` genera el hash criptográfico automáticamente y la deuda pasa a `PAGADO` (o `FRACCIONADO` en pago parcial).

![TC-20: Boleta Electrónica Institucional (B001) con Hash QR SHA-256](capturas/TC20_boleta_pago_qr.png)
> *Qué debe verse en `capturas/TC20_boleta_pago_qr.png`:* Modal de Boleta Electrónica Institucional mostrando escudo UNJBG, serie-correlativo `B001-...`, monto, código QR visual y hash SHA-256.

**Explicación / Observaciones del test:**  
El cálculo automático del `hash_qr` dentro del trigger garantiza autenticidad de cada comprobante emitido.

---

### 3.8 Reportes y Documentos Oficiales Implementados

#### TC-21 — Constancia Oficial de Matrícula con Código QR Verificable `[APROBADO]`
- **Objetivo:** Verificar la emisión de la Constancia Oficial de Matrícula con cursos inscritos, créditos totales y código QR de validación.
- **BD / Endpoints:** Vista `v_padron_y_kardex_estudiantes`, `GET /api/v1/reporting/constancia/{idMatricula}`.
- **Pasos ejecutados:**
  1. Desde Portal Estudiante (matrícula confirmada) o desde Portal Admin, abrir **Constancia de Matrícula**.
  2. Revisar el encabezado institucional, código `MAT-2026-...`, tabla de asignaturas y código QR imprimible.
- **Resultado esperado:** Se genera la constancia en área de impresión (`.print-area`) únicamente para matrículas en estado `CONFIRMADA`.

![TC-21: Constancia Oficial de Matrícula con Código QR](capturas/TC21_constancia_matricula_qr.png)
> *Qué debe verse en `capturas/TC21_constancia_matricula_qr.png`:* Documento de Constancia de Matrícula con datos del alumno, detalle de cursos inscritos, créditos y código QR.

**Explicación / Observaciones del test:**  
Sirve como comprobante oficial descargable/imprimible al culminar la matrícula.

---

#### TC-22 — Exportación CSV de Padrones/Finanzas y Cierre de Semestre (Cursor #2) `[APROBADO]`
- **Objetivo:** Verificar la exportación completa en CSV (Estudiantes y Tesorería) y el control de Cierre de Semestre mediante Cursor #2 en Periodos.
- **BD / Endpoints:** SP `sp_registrar_notas_y_cierre` (Cursor #2), `POST /api/v1/reporting/cierre-semestre`, `exportCsv.ts`.
- **Pasos ejecutados:**
  1. Pulsar **Exportar CSV** en Estudiantes y **CSV** en Tesorería y abrir los archivos verificando las columnas y acentos UTF-8.
  2. En **Académico → Periodos**, verificar la disponibilidad del botón de Cierre de Semestre sobre periodos `ACTIVO`.
- **Resultado esperado:** El CSV exporta el universo filtrado completo (no solo la página actual) y el Cursor #2 consolida promedios y créditos aprobados al cerrar periodo.

![TC-22: Exportación CSV / Estado de Cuenta / Kárdex](capturas/TC22_reportes_csv_cierre.png)
> *Qué debe verse en `capturas/TC22_reportes_csv_cierre.png`:* Archivo CSV descargado abierto en Excel o vista previa junto con los botones de exportación/cierre en pantalla.

**Explicación / Observaciones del test:**  
Completa los reportes tabulares administrativos junto a las boletas QR, constancias QR, kárdex y estado de cuenta.

---

## 4. Evidencia de Pruebas Automatizadas y Concurrencia

#### TC-23 — Suite Unitaria PHP, Clean Architecture y Auditoría 0 % ORM `[APROBADO]`
- **Objetivo:** Verificar automáticamente la regla de **0 % ORM**, aislamiento de capas, validación JWT/RBAC y casos de uso PHP.
- **Script:** `backend/tests/Unit/BackendUnitTest.php`
- **Comando:** `C:\xampp\php\php.exe backend\tests\Unit\BackendUnitTest.php`
- **Resultado obtenido:** **`17 PASS | 0 FAIL`** (`0` coincidencias ORM, `64` handlers válidos en `api.php`, RBAC 401/403 operativo).

![TC-23: Ejecución de BackendUnitTest.php en consola (17 PASS | 0 FAIL)](capturas/TC23_php_unit_tests.png)
> *Qué debe verse en `capturas/TC23_php_unit_tests.png`:* Terminal mostrando las 17 líneas `[PASS]` y el resumen final `RESUMEN UNITARIO: 17 PASS | 0 FAIL`.

**Explicación / Observaciones del test:**  
Demuestra de forma objetiva ante el docente el cumplimiento estricto de PHP PDO nativo sin ORM y la correcta arquitectura de capas.

---

#### TC-24 — Suite de Integración Real MySQL y Concurrencia (4 hilos vs. 2 vacantes) `[APROBADO]`
- **Objetivo:** Validar de principio a fin los 28 SPs, 2 Cursores, 4 Triggers, 8 Vistas y ejecutar la prueba de concurrencia real con 4 peticiones simultáneas compitiendo por 2 vacantes.
- **Script:** `backend/tests/Integration/BackendIntegrationTest.php`
- **Comando:** `C:\xampp\php\php.exe backend\tests\Integration\BackendIntegrationTest.php`
- **Resultado obtenido:** **`11 PASS | 0 FAIL`** (incluyendo `ISSUE-14 Concurrencia Real -> Exitos=2, SinVacantes=2, Ocupadas=2/2`).

![TC-24: Ejecución de BackendIntegrationTest.php (11 PASS | 0 FAIL + Concurrencia)](capturas/TC24_php_integration_concurrency.png)
> *Qué debe verse en `capturas/TC24_php_integration_concurrency.png`:* Terminal mostrando los 11 `[PASS]` contra MySQL real, la línea `ISSUE-14 Concurrencia Real` y `RESUMEN INTEGRACIÓN: 11 PASS | 0 FAIL`.

**Explicación / Observaciones del test:**  
Confirma que el bloqueo pesimista transaccional en MySQL impide sobrecupos bajo condiciones de carrera y limpia automáticamente los datos temporales al terminar.

---

#### TC-25 — Compilación TypeScript/Vite y Pruebas de Interfaz Vitest `[APROBADO]`
- **Objetivo:** Confirmar compilación limpia de ambos portales React (`tsc --noEmit && vite build`) y pruebas unitarias de UI con Vitest.
- **Comandos:** `npm run build` y `npm test -- --run` en `apps/portal-admin` y `apps/portal-estudiante`.
- **Resultado obtenido:** Builds exitosos (`exit code 0`) y Vitest **`6 passed`** en `src/__tests__/ui.test.tsx`.

![TC-25: Compilación TypeScript/Vite y Vitest en Frontend](capturas/TC25_frontend_build_vitest.png)
> *Qué debe verse en `capturas/TC25_frontend_build_vitest.png`:* Terminal mostrando `vite build` completado y `Tests 6 passed (6)` en Vitest.

**Explicación / Observaciones del test:**  
Valida que no existen errores de tipos ni regresiones visuales antes del empaquetado final.

---

## 5. Anexo: Credenciales de Prueba del Sistema

| Rol / Facultad | Código | Correo Institucional | Contraseña | Escenario de Prueba |
| :--- | :--- | :--- | :--- | :--- |
| **Administrador** | `ADM-001` | `admin.siga@unjbg.edu.pe` | `Admin123*` | Acceso completo a los 7 módulos del Portal Admin |
| **FAIN — ESIS** | `2017-119049` | `cchurap@unjbg.edu.pe` | `Est2026*` | Alumno regular ciclo 4 sin deuda ni cruces (matrícula y cobro individual) |
| **FAIN — ESIS** | `2011-119056` | `jacordovam@unjbg.edu.pe` | `Est2026*` | Deuda `PENDIENTE` S/ 35.00 (`TUPA-MAT-01`) |
| **FAIN — ESIS** | `2012-36146` | `jhonatanmc@unjbg.edu.pe` | `Est2026*` | Alumno con 2 deudas `PENDIENTE` (`S/ 35.00` + `S/ 16.00`) |
| **FAIN — ESIS** | `2012-36178` | `rjorgesm@unjbg.edu.pe` | `Est2026*` | Deuda `VENCIDO` (prueba filtro Vencido y bloqueo de matrícula) |
| **FAIN — ESIS** | `2015-119066` | `jcervantest@unjbg.edu.pe` | `Est2026*` | Deuda `FRACCIONADO` (pagó S/ 20.00, saldo S/ 15.00, boleta `B001-000107`) |
| **FAIN — ESIS** | `2016-119057` | `llimap@unjbg.edu.pe` | `Est2026*` | Deuda `PAGADO` con boleta `B001-000108` y hash QR SHA-256 |
| **FCAG — AGRON** | `2021-105001` | `sfcardenass@unjbg.edu.pe` | `Est2026*` | Prueba filtro Facultad FCAG (`PENDIENTE`) |
| **FCJE — DERECHO** | `2020-113001` | `spcalizayal@unjbg.edu.pe` | `Est2026*` | Prueba filtro Facultad FCJE (`PENDIENTE`) |
| **FECH — EDUMAT** | `2021-124001` | `bgcutipac@unjbg.edu.pe` | `Est2026*` | Prueba filtro Facultad FECH (`PENDIENTE`) |
| **FIAG — CIVIL** | `2021-134001` | `pipumas@unjbg.edu.pe` | `Est2026*` | Prueba filtro Facultad FIAG (`PENDIENTE`) |
| **FACS — MEDHUM** | `2020-121001` | `jscaceresc@unjbg.edu.pe` | `Est2026*` | Prueba filtro Facultad FACS (`PENDIENTE`) |
| **FACI — BIOMICRO** | `2021-115001` | `fdpaucars@unjbg.edu.pe` | `Est2026*` | Prueba filtro Facultad FACI (`PENDIENTE`) |
