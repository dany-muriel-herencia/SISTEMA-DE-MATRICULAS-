USE bd_matricula_universitaria;
SET NAMES utf8mb4;

START TRANSACTION;

INSERT INTO usuarios (
    codigo_usuario,
    email_institucional,
    password_hash,
    nombres,
    apellidos,
    dni,
    id_rol,
    estado
) VALUES
    -- DOCENTES ORDINARIOS A TIEMPO COMPLETO / DEDICACIÓN EXCLUSIVA (11)
    ('DOC-301', 'etayaa@unjbg.edu.pe',      SHA2('Doc2026*', 256), 'Edgar Aurelio',        'Taya Acosta',          '47000001', 2, 'ACTIVO'),
    ('DOC-302', 'ehinojosar@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Edwin Antonio',        'Hinojosa Ramos',       '47000002', 2, 'ACTIVO'),
    ('DOC-303', 'eosco@unjbg.edu.pe',       SHA2('Doc2026*', 256), 'Erbert Francisco',     'Osco Mamani',          '47000003', 2, 'ACTIVO'),
    ('DOC-304', 'hmbarrazav@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Hugo Manuel',          'Barraza Vizcarra',     '47000004', 2, 'ACTIVO'),
    ('DOC-305', 'acorim@unjbg.edu.pe',      SHA2('Doc2026*', 256), 'Ana Silvia',           'Cori Morón',           '47000005', 2, 'ACTIVO'),
    ('DOC-306', 'ksupog@unjbg.edu.pe',      SHA2('Doc2026*', 256), 'Karin Yanet',          'Supo Gavancho',        '47000006', 2, 'ACTIVO'),
    ('DOC-307', 'mcohailag@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Milagros Gleny',       'Cohaila Gonzales',     '47000007', 2, 'ACTIVO'),
    ('DOC-308', 'gmalagat@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Gianfranco Alexey',    'Málaga Tejada',        '47000008', 2, 'ACTIVO'),
    ('DOC-309', 'osantanac@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Oliver Israel',        'Santana Carbajal',     '47000009', 2, 'ACTIVO'),
    ('DOC-310', 'aloaizaf@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Arnold Christian',     'Loaiza Fabian',        '47000010', 2, 'ACTIVO'),
    ('DOC-311', 'lmoris@unjbg.edu.pe',      SHA2('Doc2026*', 256), 'Luis Johnson Paúl',    'Mori Sosa',            '47000011', 2, 'ACTIVO'),

    -- DOCENTES ORDINARIOS A TIEMPO PARCIAL (2)
    ('DOC-312', 'echavezg@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Elena Miriam',         'Chavez Garcés',        '47000012', 2, 'ACTIVO'),
    ('DOC-313', 'nmolloc@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Nelson Abrahan Pablo', 'Mollo Condori',        '47000013', 2, 'ACTIVO'),

    -- DOCENTES CONTRATADOS (8)
    ('DOC-314', 'ichaparroc@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Israel Nazareth',      'Chaparro Cruz',        '47000014', 2, 'ACTIVO'),
    ('DOC-315', 'fllamozase@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Freeman Hugo',         'Llamozas Escalante',   '47000015', 2, 'ACTIVO'),
    ('DOC-316', 'mapazav@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Manuel Yuri',          'Apaza Valencia',       '47000016', 2, 'ACTIVO'),
    ('DOC-317', 'jevargast@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Julio Eyckol',         'Vargas Tudela',        '47000017', 2, 'ACTIVO'),
    ('DOC-318', 'galdanas@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Genyfer Margaret',     'Aldana Salgado',       '47000018', 2, 'ACTIVO'),
    ('DOC-319', 'jrchambillaa@unjbg.edu.pe',SHA2('Doc2026*', 256), 'Jorge Ricardo',        'Chambilla Araca',      '47000019', 2, 'ACTIVO'),
    ('DOC-320', 'ralfontez@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Reynaldo',             'Alfonte Zapana',       '47000020', 2, 'ACTIVO'),
    ('DOC-321', 'dvallec@unjbg.edu.pe',     SHA2('Doc2026*', 256), 'Deissy Elizabeth',     'Valle Castro',         '47000021', 2, 'ACTIVO'),

    -- JEFE DE PRÁCTICAS (6)
    ('DOC-322', 'scabanay@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Silvana Beatriz',      'Cabana Yupanqui',      '47000022', 2, 'ACTIVO'),
    ('DOC-323', 'fecohailav@unjbg.edu.pe',  SHA2('Doc2026*', 256), 'Fernando Eduardo',     'Cohaila Villagra',     '47000023', 2, 'ACTIVO'),
    ('DOC-324', 'eaquispeh@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Eddy Antoni',          'Quispe Huacani',       '47000024', 2, 'ACTIVO'),
    ('DOC-325', 'jcmunozm@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Jimmy Cristian',       'Muñoz Miranda',        '47000025', 2, 'ACTIVO'),
    ('DOC-326', 'econdoris@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Enrique Waldo',        'Condori Siles',        '47000026', 2, 'ACTIVO'),
    ('DOC-327', 'rramirezr@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Ruth de Jesús',        'Ramirez Rejas',        '47000027', 2, 'ACTIVO'),

    -- DOCENTES INTERFACULTATIVOS (13)
    ('DOC-328', 'wzavaleta@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Walter',               'Zavaleta Fernández',   '47000028', 2, 'ACTIVO'),
    ('DOC-329', 'etiradop@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Eleocadio Dionisio',   'Tirado Paz',           '47000029', 2, 'ACTIVO'),
    ('DOC-330', 'iperaltar@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Isabel Lilyan',        'Peralta Rodríguez',    '47000030', 2, 'ACTIVO'),
    ('DOC-331', 'jvalderramag@unjbg.edu.pe',SHA2('Doc2026*', 256), 'Julio',                'Valderrama Gamboa',    '47000031', 2, 'ACTIVO'),
    ('DOC-332', 'jgutierrezp@unjbg.edu.pe', SHA2('Doc2026*', 256), 'Julia',                'Gutierrez Perez',      '47000032', 2, 'ACTIVO'),
    ('DOC-333', 'camusquivarc@unjbg.edu.pe',SHA2('Doc2026*', 256), 'Cristian',             'Amusquivar Coaquira',  '47000033', 2, 'ACTIVO'),
    ('DOC-334', 'troblesm@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Teresa',               'Robles Musaja',        '47000034', 2, 'ACTIVO'),
    ('DOC-335', 'kmunantec@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Keila Abigail',        'Muñante Carrillo',     '47000035', 2, 'ACTIVO'),
    ('DOC-336', 'eriveram@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Elmer Benito',         'Rivera Mansilla',      '47000036', 2, 'ACTIVO'),
    ('DOC-337', 'agamboaz@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Albert Stony',         'Gamboa Zavala',        '47000037', 2, 'ACTIVO'),
    ('DOC-338', 'jcohailam@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Josimar Klever',       'Cohaila Mayta',        '47000038', 2, 'ACTIVO'),
    ('DOC-339', 'kfajardoe@unjbg.edu.pe',   SHA2('Doc2026*', 256), 'Katherine Clorinda',   'Fajardo Espinoza',     '47000039', 2, 'ACTIVO'),
    ('DOC-340', 'equispep@unjbg.edu.pe',    SHA2('Doc2026*', 256), 'Edwin',                'Quispe Poma',          '47000040', 2, 'ACTIVO')
ON DUPLICATE KEY UPDATE
    nombres   = VALUES(nombres),
    apellidos = VALUES(apellidos),
    estado    = 'ACTIVO';

COMMIT;
