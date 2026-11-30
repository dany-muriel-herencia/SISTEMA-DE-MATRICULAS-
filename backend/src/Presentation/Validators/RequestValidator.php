<?php

declare(strict_types=1);

namespace App\Presentation\Validators;

/**
 * Validación y sanitización centralizada de entradas JSON en capa Presentation.
 */
final class RequestValidator
{
    public static function positiveInt(array $body, string $key): int
    {
        $val = (int)($body[$key] ?? 0);
        return $val > 0 ? $val : 0;
    }

    public static function optionalInt(array $body, string $key): ?int
    {
        if (!array_key_exists($key, $body) || $body[$key] === null || $body[$key] === '') {
            return null;
        }
        return (int)$body[$key];
    }

    public static function optionalString(array $body, string $key): ?string
    {
        if (!array_key_exists($key, $body) || $body[$key] === null) {
            return null;
        }
        $trimmed = trim((string)$body[$key]);
        return $trimmed === '' ? null : $trimmed;
    }

    public static function nonEmptyString(array $body, string $key): string
    {
        return trim((string)($body[$key] ?? ''));
    }
}
