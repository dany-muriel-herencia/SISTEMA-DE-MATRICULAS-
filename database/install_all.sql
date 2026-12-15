-- =============================================================================
-- INSTALADOR MAESTRO MODULAR — SGAU / UNJBG (bd_matricula_universitaria v4.0)
-- =============================================================================
-- Ejecutar desde la carpeta `database/`:
--   C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 < install_all.sql
-- =============================================================================

-- 1. Estructura y Vistas
SOURCE 01_schema/01_tablas_ddl.sql;
SOURCE 01_schema/02_vistas.sql;
SOURCE 01_schema/v_usuarios_seguridad_dany.sql;
SOURCE 01_schema/v_malla_curricular_detalle_dany.sql;
SOURCE 01_schema/v_padron_y_kardex_estudiantes.sql;
SOURCE 01_schema/v_horarios_y_demanda_secciones.sql;
SOURCE 01_schema/v_nomina_actas_y_finanzas.sql;

-- 2. Funciones Almacenadas de Negocio (fn_*)
SOURCE 02_functions/01_funciones_negocio.sql;
SOURCE 02_functions/fn_validar_prerrequisitos_dany.sql;
SOURCE 02_functions/fn_detectar_cruce_horario_dany.sql;
SOURCE 02_functions/fn_creditos_permitidos_dany.sql;
SOURCE 02_functions/fn_calcular_creditos_matricula_dany.sql;
SOURCE 02_functions/fn_generar_codigo_univ.sql;
SOURCE 02_functions/fn_detectar_cruce_aula_docente.sql;

-- 3. Procedimientos Almacenados (sp_i_* y sp_*)
SOURCE 03_procedures/01_internos_y_base_matricula.sql;
SOURCE 03_procedures/03_matricula_y_cursos.sql;
SOURCE 03_procedures/04_lista_espera_seccion.sql;
SOURCE 03_procedures/07_consultas_lectura.sql;

-- Procedimientos reducidos — Bloque A (Dany: ISSUE-02, ISSUE-04, ISSUE-05)
SOURCE 03_procedures/sp_guardar_usuario_seguridad_dany.sql;
SOURCE 03_procedures/sp_guardar_estructura_academica_dany.sql;
SOURCE 03_procedures/sp_registrar_matricula_completa_dany.sql;
SOURCE 03_procedures/sp_retirar_curso_o_anular_dany.sql;
SOURCE 03_procedures/sp_aplicar_excepcion_matricula_dany.sql;
SOURCE 03_procedures/sp_espera_gestionar_dany.sql;

-- Procedimientos reducidos — Bloque B (ISSUE-01, 03, 07, 08, 09, 11)
SOURCE 03_procedures/sp_validar_login.sql;
SOURCE 03_procedures/sp_guardar_estudiante_ficha.sql;
SOURCE 03_procedures/sp_aplicar_resolucion_estudiante.sql;
SOURCE 03_procedures/sp_cola_ingresar_o_priorizar.sql;
SOURCE 03_procedures/sp_cola_atender_o_finalizar.sql;
SOURCE 03_procedures/sp_guardar_aula.sql;
SOURCE 03_procedures/sp_guardar_seccion_horario.sql;
SOURCE 03_procedures/sp_generar_cuotas_o_concepto.sql;
SOURCE 03_procedures/sp_registrar_pago.sql;
SOURCE 03_procedures/sp_solicitar_rectificacion.sql;
SOURCE 03_procedures/sp_procesar_rectificacion.sql;

-- Procedimientos reducidos — Bloque C (ISSUE-06, 10, 12)
SOURCE 03_procedures/sp_listar_oferta_estudiante.sql;
SOURCE 03_procedures/sp_registrar_notas_y_cierre.sql;

-- 4. Triggers (trg_*)
SOURCE 02_triggers/trg_usuarios_auditoria_upd_dany.sql;
SOURCE 02_triggers/trg_estudiantes_audit_upd.sql;
SOURCE 02_triggers/trg_comprobantes_hash_qr.sql;
SOURCE 02_triggers/trg_detalle_mat_audit_notas.sql;

-- 5. Datos Semilla (Seed Coherente + Padrón, Docentes, Horarios y Récords ESIS)
SOURCE 04_seeds/01_datos_prueba.sql;
SOURCE 04_seeds/02_mallas_unjbg_esis_2023_2026.sql;
SOURCE 04_seeds/03_estudiantes_docentes_esis_2025_2026.sql;
SOURCE 04_seeds/04_docentes_esis_completo.sql;
SOURCE 04_seeds/05_ambientes_horarios_esis_2026_II.sql;
SOURCE 04_seeds/06_records_academicos_esis_realistas.sql;
SOURCE 04_seeds/07_egresados_esis_completo.sql;
SOURCE 04_seeds/08_padron_7_facultades_unjbg.sql;
SOURCE 04_seeds/09_mallas_fiag_horarios_historial_2026.sql;
SOURCE 04_seeds/10_mallas_fain_horarios_historial_2026.sql;
SOURCE 04_seeds/11_mallas_fcje_horarios_historial_2026.sql;
SOURCE 04_seeds/12_mallas_fcag_horarios_historial_2026.sql;
SOURCE 04_seeds/13_mallas_facs_horarios_historial_2026.sql;
SOURCE 04_seeds/14_mallas_faci_horarios_historial_2026.sql;
SOURCE 04_seeds/15_mallas_fech_horarios_historial_2026.sql;
SOURCE 04_seeds/16_tesoreria_y_ajustes_2026.sql;

-- 6. Verificación Automática de Consistencia
SOURCE 05_verificacion/01_consistencia.sql;
