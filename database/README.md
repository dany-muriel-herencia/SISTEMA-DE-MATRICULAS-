# 🗄️ Estructura Modular de Base de Datos (`bd_matricula_universitaria` v4.0)

Para facilitar el mantenimiento, la revisión por módulos y el estudio del código, el script monolítico [releases/bd_matricula_universitaria_v4.sql](releases/bd_matricula_universitaria_v4.sql) (**3,288 líneas**) se mantiene intacto como respaldo oficial de entrega y para `docker-compose.yml`, y se ha dividido en **12 scripts modulares autoejecutables** ordenados por responsabilidad.

---

## 📂 Árbol de Archivos y Contenido

```plaintext
database/
├── install_all.sql                                 # Instalador maestro (ejecuta los 12 scripts en orden)
├── README.md                                       # Esta guía
├── 01_schema/
│   ├── 01_tablas_ddl.sql                           # Creación de BD + 27 tablas InnoDB, FKs y CHECKs
│   ├── 02_vistas.sql                               # 3 vistas: v_cola_matricula, v_lista_espera, v_rectificaciones_pendientes
│   ├── v_usuarios_seguridad_dany.sql               # Vista 01 — Dany (ISSUE-02): M02 (usuarios, roles, última auditoría y KPIs)
│   ├── v_malla_curricular_detalle_dany.sql         # Vista 02 — Dany (ISSUE-04): M04 (malla por ciclos y prerrequisitos)
│   ├── v_padron_y_kardex_estudiantes.sql           # Vista 06 — ISSUE-03/10: Padrón General, Kárdex y avance porcentual
│   ├── v_horarios_y_demanda_secciones.sql          # Vista 07 — ISSUE-08/10: Grilla horaria, semáforo y ranking de sobredemanda
│   └── v_nomina_actas_y_finanzas.sql               # Vista 08 — ISSUE-09/10: Nómina, Actas QR SHA-256 y estado financiero
├── 02_functions/
│   ├── 01_funciones_negocio.sql                    # Funciones base heredadas de v4.0
│   ├── fn_validar_prerrequisitos_dany.sql          # Dany (ISSUE-04, ISSUE-05): plan + prerrequisitos
│   ├── fn_detectar_cruce_horario_dany.sql          # Dany (ISSUE-05): solapamiento horario
│   ├── fn_creditos_permitidos_dany.sql             # Dany (ISSUE-05): límite base 22 o 26 por mérito/RD
│   ├── fn_calcular_creditos_matricula_dany.sql     # Dany (ISSUE-05): suma de créditos inscritos
│   ├── fn_generar_codigo_univ.sql                  # ISSUE-03: correlativo YYYY-NNNNNN
│   └── fn_detectar_cruce_aula_docente.sql          # ISSUE-08: colisión de aula física o docente
├── 02_triggers/
│   ├── trg_usuarios_auditoria_upd_dany.sql         # Trigger 01 — Dany (ISSUE-02): AFTER UPDATE en usuarios (OLD -> NEW)
│   ├── trg_estudiantes_audit_upd.sql               # Trigger 02 — ISSUE-03: AFTER UPDATE en estudiantes (estado/plan/PPA/créditos)
│   ├── trg_comprobantes_hash_qr.sql                # Trigger 03 — ISSUE-06/09: BEFORE INSERT en comprobantes (SHA-256 QR)
│   └── trg_detalle_mat_audit_notas.sql             # Trigger 04 — ISSUE-10: AFTER UPDATE en detalle_matricula (auditoría notas)
├── 03_procedures/
│   ├── 01_internos_y_base_matricula.sql            # Nota sin triggers + sp_i_* + sp_crear_matricula_pendiente + sp_confirmar_matricula
│   ├── 02_cola_turnos_matricula.sql                # TX-04: Cola de turnos de matrícula (6 SPs base)
│   ├── 03_matricula_y_cursos.sql                   # TX-01: Matrícula y cursos base
│   ├── 04_lista_espera_seccion.sql                 # TX-06: Lista de espera base
│   ├── 05_rectificaciones.sql                      # TX-02: Rectificaciones base
│   ├── 06_pagos_y_cierre_semestre.sql              # TX-03 y TX-05 base
│   ├── 07_consultas_lectura.sql                    # Solo lectura: sp_consultar_matricula y sp_consultar_vacantes
│   ├── sp_guardar_usuario_seguridad_dany.sql       # SP 01 — Dany (ISSUE-02): CRUD usuarios, rol, switch estado y clave
│   ├── sp_guardar_estructura_academica_dany.sql    # SP 02 — Dany (ISSUE-04): CRUD facultades, escuelas, planes, periodos y curso+malla
│   ├── sp_registrar_matricula_completa_dany.sql    # SP 03 — Dany (ISSUE-05): TX-01 Maestra (alumno + manual admin)
│   ├── sp_retirar_curso_o_anular_dany.sql          # SP 04 — Dany (ISSUE-05): TX-06 retiro/anulación + promoción lista espera
│   ├── sp_aplicar_excepcion_matricula_dany.sql     # SP 05 — Dany (ISSUE-05/07): excepciones con resolución
│   ├── sp_espera_gestionar_dany.sql                # SP 06 — Dany (ISSUE-05): Cola 2 lista de espera (inscribir/cancelar)
│   ├── sp_validar_login.sql                        # SP 07 — ISSUE-01: login seguro + bloqueo al 3er intento
│   ├── sp_guardar_estudiante_ficha.sql             # SP 08 — ISSUE-03: alta/edición de estudiante + ficha médica
│   ├── sp_aplicar_resolucion_estudiante.sql        # SP 09 — ISSUE-03: traslado, retiro/suspensión o egresado con RD
│   ├── sp_cola_ingresar_o_priorizar.sql            # SP 10 — ISSUE-07: TX-04 ingreso a cola y priorización
│   ├── sp_cola_atender_o_finalizar.sql             # SP 11 — ISSUE-07: TX-04 atender, finalizar, abandonar o expirar
│   ├── sp_guardar_aula.sql                         # SP 12 — ISSUE-08: mantenimiento de aulas/laboratorios
│   ├── sp_guardar_seccion_horario.sql              # SP 13 — ISSUE-07/08: secciones, horarios sin cruce y ampliación de vacantes
│   ├── sp_generar_cuotas_o_concepto.sql            # SP 14 — ISSUE-09: TUPA + emisión masiva con CURSOR #1
│   ├── sp_registrar_pago.sql                       # SP 15 — ISSUE-09: TX-03 cobranza y boleta B001
│   ├── sp_solicitar_rectificacion.sql              # SP 16 — ISSUE-11: Cola 3 solicitud con límite de 4 por semestre
│   ├── sp_procesar_rectificacion.sql               # SP 17 — ISSUE-11: TX-02 aprobar o rechazar rectificación
│   ├── sp_listar_oferta_estudiante.sql             # SP 18 — ISSUE-06/12: consulta maestra Portal Estudiante y QR
│   └── sp_registrar_notas_y_cierre.sql             # SP 19 — ISSUE-10: notas de actas + cierre semestre con CURSOR #2
├── 04_seeds/
│   └── 01_datos_prueba.sql                         # Carga inicial coherente (roles, usuarios, cursos, secciones, matrículas, deudas)
├── 05_verificacion/
│   └── 01_consistencia.sql                         # Consultas de verificación de créditos y vacantes
└── releases/
    └── bd_matricula_universitaria_v4.sql           # Script monolítico completo intacto (respaldo y Docker)
```

---

## 🔗 Mapeo entre los Scripts SQL y el Backend PHP (`backend/src/Modules/`)

| Script Modular SQL | Módulo Backend PHP Asociado | Objetos Principales que Define |
|---|---|---|
| `01_schema/01_tablas_ddl.sql` | Todos (`Database.php`) | 27 tablas (`usuarios`, `estudiantes`, `matriculas`, `secciones`, `deudas_estudiante`, `rectificaciones`, etc.) |
| `01_schema/02_vistas.sql` | `Matricula`, `Rectificacion` | `v_cola_matricula`, `v_lista_espera`, `v_rectificaciones_pendientes` |
| `01_schema/v_*_dany.sql` (2 archivos) | `Auth`, `Academico` (**Dany**) | `v_usuarios_seguridad`, `v_malla_curricular_detalle` |
| `01_schema/v_padron_*.sql`, `v_horarios_*.sql`, `v_nomina_*.sql` | `Estudiantes`, `Horarios`, `Finanzas`, `Reportes` | `v_padron_y_kardex_estudiantes`, `v_horarios_y_demanda_secciones`, `v_nomina_actas_y_finanzas` (completan **8/8 vistas**) |
| `02_functions/01_funciones_negocio.sql` | `Academico`, `Horarios`, `Finanzas`, `Estudiantes` | `fn_detectar_cruce_horario`, `fn_validar_prerrequisitos`, `fn_vacantes_disponibles`, `fn_calcular_saldo_deuda`, `fn_validar_limite_creditos`, etc. (11 funciones) |
| `02_functions/fn_*_dany.sql` (4 archivos) | `Academico`, `Matricula` (**Dany**) | `fn_validar_prerrequisitos`, `fn_detectar_cruce_horario`, `fn_creditos_permitidos`, `fn_calcular_creditos_matricula` (1 archivo por función) |
| `02_functions/fn_generar_codigo_univ.sql`, `fn_detectar_cruce_aula_docente.sql` | `Estudiantes`, `Horarios` | `fn_generar_codigo_univ`, `fn_detectar_cruce_aula_docente` (completan **8/8 funciones** reducidas) |
| `02_triggers/trg_*.sql` (4 archivos) | `Auth`, `Estudiantes`, `Finanzas`, `Reportes` | `trg_usuarios_auditoria_upd`, `trg_estudiantes_audit_upd`, `trg_comprobantes_hash_qr`, `trg_detalle_mat_audit_notas` (**4/4 triggers**) |
| `03_procedures/01_internos_y_base_matricula.sql` | `Matricula` | `sp_i_inscribir_curso`, `sp_i_espera_promover`, `sp_i_retirar_curso`, `sp_crear_matricula_pendiente`, `sp_confirmar_matricula` |
| `03_procedures/02_cola_turnos_matricula.sql` | `Matricula` (`M06`) | `sp_ingresar_cola_matricula`, `sp_atender_siguiente_cola`, `sp_finalizar_turno_cola`, `sp_abandonar_cola`, `sp_expirar_turnos_cola`, `sp_consultar_posicion_cola` |
| `03_procedures/03_matricula_y_cursos.sql` | `Matricula` (`M05`, `M06`) | `sp_registrar_matricula_completa`, `sp_inscribir_curso_matricula`, `sp_retirar_curso`, `sp_anular_matricula`, `sp_aplicar_excepcion` |
| `03_procedures/04_lista_espera_seccion.sql` | `Matricula` (`M05`) | `sp_espera_inscribir`, `sp_espera_cancelar`, `sp_espera_consultar`, `sp_espera_promover` |
| `03_procedures/05_rectificaciones.sql` | `Rectificacion` (`M10`) | `sp_solicitar_rectificacion`, `sp_aprobar_rectificacion`, `sp_rechazar_rectificacion` |
| `03_procedures/06_pagos_y_cierre_semestre.sql` | `Finanzas` (`M08`), `Reportes` (`M09`) | `sp_registrar_pago`, `sp_cerrar_semestre_academico` |
| `03_procedures/07_consultas_lectura.sql` | `Matricula`, `Horarios` | `sp_consultar_matricula`, `sp_consultar_vacantes` |
| `03_procedures/sp_*_dany.sql` (6 archivos) | `Auth`, `Academico`, `Matricula` (**Dany**) | `sp_guardar_usuario_seguridad`, `sp_guardar_estructura_academica`, `sp_registrar_matricula_completa`, `sp_retirar_curso_o_anular`, `sp_aplicar_excepcion_matricula`, `sp_espera_gestionar` |
| `03_procedures/sp_*.sql` (13 archivos Bloques B y C) | `Auth`, `Estudiantes`, `Matricula`, `Horarios`, `Finanzas`, `Rectificacion`, `Reportes` | `sp_validar_login`, `sp_guardar_estudiante_ficha`, `sp_aplicar_resolucion_estudiante`, `sp_cola_ingresar_o_priorizar`, `sp_cola_atender_o_finalizar`, `sp_guardar_aula`, `sp_guardar_seccion_horario`, `sp_generar_cuotas_o_concepto` (**Cursor #1**), `sp_registrar_pago`, `sp_solicitar_rectificacion`, `sp_procesar_rectificacion`, `sp_listar_oferta_estudiante`, `sp_registrar_notas_y_cierre` (**Cursor #2**) — completan **19/19 procedures** |
| `04_seeds/01_datos_prueba.sql` | Todos | Datos de prueba de administradores, docentes, 10 estudiantes, cursos ESIS y matrículas históricas |
| `05_verificacion/01_consistencia.sql` | QA / Auditoría | Validación de consistencia de `total_creditos` y `vacantes_ocupadas` |

---

## ▶️ Cómo Ejecutarlo en XAMPP (Windows)

### Opción 1: Instalación completa automática desde consola (Recomendada)
Con **MySQL iniciado en XAMPP**, ejecuta desde PowerShell ubicándote en `database/`:

```powershell
cd "c:\xampp\htdocs\BASE DE DATOS SOFTWARE\SISTEMA-DE-MATRICULAS-\database"
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 -e " SOURCE install_all.sql;"
```

### Opción 2: Importación manual ordenada en phpMyAdmin
Si deseas cargar o probar archivos por separado en phpMyAdmin, impórtalos **estrictamente en el orden numérico**:
1. `01_schema/01_tablas_ddl.sql` ➔ `01_schema/02_vistas.sql`
2. `02_functions/01_funciones_negocio.sql`
3. `03_procedures/01_...` hasta `03_procedures/07_...`
4. `04_seeds/01_datos_prueba.sql`
5. `05_verificacion/01_consistencia.sql`

> Cada archivo desde `01_schema/02_vistas.sql` en adelante incluye `USE bd_matricula_universitaria;` y sus bloques `DELIMITER $$` / `DELIMITER ;` listos para ejecutarse de forma independiente una vez creada la estructura base.
