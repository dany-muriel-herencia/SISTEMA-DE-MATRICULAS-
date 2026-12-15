<?php

declare(strict_types=1);

namespace App\Infrastructure\Config;

/**
 * Persiste y lee la configuración operativa de Cola 1 (Automático / Manual,
 * duración del turno y cupos simultáneos) sin alterar el Modelo Relacional.
 */
final class ColaConfigStore
{
    private const DEFAULT_CONFIG = [
        'modo' => 'AUTOMATICO',
        'minutosTurno' => 2,
        'maxSimultaneos' => 1,
    ];

    private static function storagePath(): string
    {
        return dirname(__DIR__, 3) . '/storage/cola_config.json';
    }

    /**
     * @return array{modo:string, minutosTurno:int, maxSimultaneos:int}
     */
    public static function get(): array
    {
        $path = self::storagePath();
        if (!is_file($path)) {
            return self::DEFAULT_CONFIG;
        }

        $raw = @file_get_contents($path);
        if (!is_string($raw) || trim($raw) === '') {
            return self::DEFAULT_CONFIG;
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            return self::DEFAULT_CONFIG;
        }

        return self::normalize($decoded);
    }

    /**
     * @param array<string, mixed> $input
     * @return array{modo:string, minutosTurno:int, maxSimultaneos:int}
     */
    public static function save(array $input): array
    {
        $current = self::get();
        $merged = array_merge($current, $input);
        $normalized = self::normalize($merged);

        $path = self::storagePath();
        $dir = dirname($path);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        @file_put_contents(
            $path,
            json_encode($normalized, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . PHP_EOL,
            LOCK_EX
        );

        return $normalized;
    }

    /**
     * @param array<string, mixed> $data
     * @return array{modo:string, minutosTurno:int, maxSimultaneos:int}
     */
    private static function normalize(array $data): array
    {
        $modo = strtoupper(trim((string)($data['modo'] ?? self::DEFAULT_CONFIG['modo'])));
        if (!in_array($modo, ['AUTOMATICO', 'MANUAL'], true)) {
            $modo = self::DEFAULT_CONFIG['modo'];
        }

        $minutos = (int)($data['minutosTurno'] ?? self::DEFAULT_CONFIG['minutosTurno']);
        $minutos = max(1, min(30, $minutos));

        $maxSim = (int)($data['maxSimultaneos'] ?? self::DEFAULT_CONFIG['maxSimultaneos']);
        $maxSim = max(1, min(10, $maxSim));

        return [
            'modo' => $modo,
            'minutosTurno' => $minutos,
            'maxSimultaneos' => $maxSim,
        ];
    }
}
