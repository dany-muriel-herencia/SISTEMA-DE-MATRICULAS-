<?php
declare(strict_types=1);

/**
 * Smoke E2E por HTTP real: levanta php -S, hace login y consume los endpoints
 * que usan portal-admin y portal-estudiante. Requiere MySQL con la BD cargada.
 * Uso: php backend/tests/E2E/ApiSmokeTest.php
 */
$root = dirname(__DIR__, 2);
$port = 8099;
$base = "http://127.0.0.1:{$port}/api/v1";
$php = PHP_BINARY;

$proc = proc_open(
    [$php, '-S', "127.0.0.1:{$port}", '-t', $root . '/public'],
    [0 => ['pipe', 'r'], 1 => ['file', sys_get_temp_dir() . '/sgau_e2e.log', 'w'], 2 => ['file', sys_get_temp_dir() . '/sgau_e2e.err', 'w']],
    $pipes
);
if (!is_resource($proc)) {
    fwrite(STDERR, "No se pudo iniciar el servidor PHP\n");
    exit(2);
}
register_shutdown_function(static function () use ($proc): void {
    proc_terminate($proc);
});

for ($i = 0; $i < 30; $i++) {
    $fp = @fsockopen('127.0.0.1', $port, $errno, $errstr, 0.2);
    if ($fp) { fclose($fp); break; }
    usleep(200000);
}

function call(string $method, string $url, ?array $body = null, ?string $token = null): array
{
    $headers = "Content-Type: application/json\r\nAccept: application/json\r\n";
    if ($token) { $headers .= "Authorization: Bearer {$token}\r\n"; }
    $ctx = stream_context_create(['http' => [
        'method' => $method,
        'header' => $headers,
        'content' => $body !== null ? json_encode($body) : '',
        'ignore_errors' => true,
        'timeout' => 20,
    ]]);
    $raw = @file_get_contents($url, false, $ctx);
    $status = 0;
    foreach (($http_response_header ?? []) as $h) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) { $status = (int)$m[1]; }
    }
    return [$status, json_decode((string)$raw, true) ?? []];
}

$pass = 0; $fail = 0;
function check(string $name, bool $ok, string $extra = ''): void
{
    global $pass, $fail;
    $ok ? $pass++ : $fail++;
    echo ($ok ? '[PASS] ' : '[FAIL] ') . $name . ($extra !== '' ? " -> {$extra}" : '') . PHP_EOL;
}

echo str_repeat('=', 70) . PHP_EOL . " SMOKE E2E HTTP (API + contratos del Frontend)" . PHP_EOL . str_repeat('=', 70) . PHP_EOL;

[$s] = call('GET', "$base/health");
check('Health 200', $s === 200, (string)$s);

[$s] = call('GET', "$base/finance/resumen");
check('Sin token -> 401', $s === 401, (string)$s);

[$s, $r] = call('POST', "$base/auth/login", ['identificador' => 'admin.siga@unjbg.edu.pe', 'password' => 'Admin123*']);
$token = (string)($r['data']['token'] ?? '');
check('Login admin con "identificador" (portal-admin)', $s === 200 && $token !== '', (string)$s);

$periodoId = 0;
[$s, $r] = call('GET', "$base/academic/periodos/activo", null, $token);
$periodoId = (int)($r['data']['id_periodo'] ?? 0);
check('Periodo activo (id_periodo, codigo_periodo)', $s === 200 && $periodoId > 0 && isset($r['data']['codigo_periodo']), "id={$periodoId}");

$gets = [
    'Finance resumen (kpis + por_metodo)' => ["finance/resumen?idPeriodo={$periodoId}", fn($d) => isset($d['kpis'], $d['por_metodo'])],
    'Finance seguimiento' => ['finance/seguimiento', fn($d) => is_array($d)],
    'Finance conceptos' => ['finance/conceptos?todos=1', fn($d) => is_array($d)],
    'Finance morosos' => ["finance/morosos?idPeriodo={$periodoId}", fn($d) => is_array($d)],
    'Schedules bloques' => ["schedules/bloques/{$periodoId}", fn($d) => is_array($d)],
    'Schedules docentes' => ['schedules/docentes', fn($d) => is_array($d)],
    'Schedules vacantes' => ["schedules/vacantes/{$periodoId}", fn($d) => is_array($d)],
    'Rectification pendientes' => ["rectification/pendientes?idPeriodo={$periodoId}", fn($d) => is_array($d)],
    'Reporting padron' => ['reporting/padron', fn($d) => is_array($d)],
    'Reporting demanda' => ["reporting/demanda/{$periodoId}", fn($d) => is_array($d)],
    'Reporting rendimiento' => ["reporting/rendimiento/{$periodoId}", fn($d) => is_array($d)],
    'Reporting morosos' => ["reporting/morosos/{$periodoId}", fn($d) => is_array($d)],
    'Academic facultades' => ['academic/facultades', fn($d) => is_array($d)],
    'Students listado' => ['students', fn($d) => is_array($d)],
    'Enrollment cola' => ["enrollment/cola/{$periodoId}", fn($d) => is_array($d)],
];
$firstSeccion = 0;
foreach ($gets as $label => [$path, $validator]) {
    [$s, $r] = call('GET', "$base/$path", null, $token);
    check($label, $s === 200 && $validator($r['data'] ?? []), (string)$s);
    if ($label === 'Schedules vacantes' && !empty($r['data'][0]['id_seccion'])) {
        $firstSeccion = (int)$r['data'][0]['id_seccion'];
    }
}
if ($firstSeccion > 0) {
    [$s, $r] = call('GET', "$base/reporting/actas/{$firstSeccion}", null, $token);
    check('Acta SHA-256 (hashCriptograficoSha256)', $s === 200 && strlen((string)($r['data']['hashCriptograficoSha256'] ?? '')) === 64, (string)$s);
    [$s, $r] = call('GET', "$base/reporting/nomina/{$firstSeccion}", null, $token);
    check('Nómina (estudiantes[])', $s === 200 && isset($r['data']['estudiantes']), (string)$s);
}

[$s, $r] = call('POST', "$base/auth/login", ['identificador' => 'admin.siga@unjbg.edu.pe', 'password' => 'incorrecta']);
check('Login inválido rechazado (401)', $s === 401, (string)$s);

echo str_repeat('-', 70) . PHP_EOL . "RESUMEN E2E: {$pass} PASS | {$fail} FAIL" . PHP_EOL;
exit($fail === 0 ? 0 : 1);
