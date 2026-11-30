<?php

declare(strict_types=1);

define('BACKEND_BASE_PATH', dirname(__DIR__));
define('PROJECT_ROOT_PATH', dirname(__DIR__, 2));

// 1. Autoloader PSR-4 Nativo (Cero ORM)
$composerAutoload = BACKEND_BASE_PATH . '/vendor/autoload.php';
if (file_exists($composerAutoload)) {
    require_once $composerAutoload;
} else {
    spl_autoload_register(static function (string $class): void {
        $prefix = 'App\\';
        $baseDir = BACKEND_BASE_PATH . '/src/';
        $len = strlen($prefix);
        if (strncmp($prefix, $class, $len) !== 0) {
            return;
        }
        $relativeClass = substr($class, $len);
        $file = $baseDir . str_replace('\\', '/', $relativeClass) . '.php';
        if (file_exists($file)) {
            require_once $file;
        }
    });
}

// 2. Cargar Variables de Entorno desde .env
$envFiles = [PROJECT_ROOT_PATH . '/.env', BACKEND_BASE_PATH . '/.env'];
foreach ($envFiles as $envFile) {
    if (file_exists($envFile)) {
        $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
        foreach ($lines as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$key, $value] = explode('=', $line, 2);
            $key = trim($key);
            $value = trim($value, " \t\n\r\0\x0B\"'");
            if (!isset($_ENV[$key])) {
                $_ENV[$key] = $value;
                putenv("{$key}={$value}");
            }
        }
        break;
    }
}

date_default_timezone_set('America/Lima');

use App\Presentation\Http\Router;

$router = new Router();

// 3. Registrar todas las rutas centralizadas de Presentation/Routes/api.php
$registerRoutes = require BACKEND_BASE_PATH . '/src/Presentation/Routes/api.php';
$registerRoutes($router);

// 4. Despachar solicitud HTTP
$router->dispatch($_SERVER['REQUEST_METHOD'] ?? 'GET', $_SERVER['REQUEST_URI'] ?? '/');
