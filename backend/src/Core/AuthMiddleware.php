<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Autenticación JWT nativa con HMAC-SHA256 (sin dependencias externas ni ORM).
 */
final class AuthMiddleware
{
    public static function generateToken(array $claims, int $ttlSeconds = 28800): string
    {
        $secret = $_ENV['JWT_SECRET'] ?? 'super_secret_jwt_key_unjbg_2026';
        $header = self::base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $payloadData = array_merge($claims, [
            'iat' => time(),
            'exp' => time() + $ttlSeconds,
        ]);
        $payload = self::base64UrlEncode(json_encode($payloadData, JSON_UNESCAPED_UNICODE));
        $signature = self::base64UrlEncode(hash_hmac('sha256', "{$header}.{$payload}", $secret, true));

        return "{$header}.{$payload}.{$signature}";
    }

    public static function verifyToken(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$header, $payload, $signature] = $parts;
        $secret = $_ENV['JWT_SECRET'] ?? 'super_secret_jwt_key_unjbg_2026';
        $expected = self::base64UrlEncode(hash_hmac('sha256', "{$header}.{$payload}", $secret, true));

        if (!hash_equals($expected, $signature)) {
            return null;
        }

        $decoded = json_decode(self::base64UrlDecode($payload), true);
        if (!is_array($decoded) || (isset($decoded['exp']) && time() > (int)$decoded['exp'])) {
            return null;
        }

        return $decoded;
    }

    public static function extractBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? null;

        if ($header === null && function_exists('getallheaders')) {
            foreach (getallheaders() as $key => $value) {
                if (strcasecmp((string)$key, 'Authorization') === 0) {
                    $header = (string)$value;
                    break;
                }
            }
        }

        if ($header === null || !preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches)) {
            return null;
        }

        return trim($matches[1]);
    }

    public static function getAuthenticatedUser(): ?array
    {
        $token = self::extractBearerToken();
        if ($token === null || $token === '') {
            return null;
        }

        return self::verifyToken($token);
    }

    public static function requireAuth(?array $allowedRoles = null): ?array
    {
        $claims = self::getAuthenticatedUser();
        if ($claims === null) {
            ApiResponse::error('No autenticado. Envíe un token Bearer válido.', 401, 'NO_AUTENTICADO');
            return null;
        }

        if ($allowedRoles !== null) {
            $allowed = array_map(static fn (string $r): string => strtoupper(trim($r)), $allowedRoles);
            $userRole = strtoupper(trim((string)($claims['rol'] ?? '')));
            if (!in_array($userRole, $allowed, true)) {
                ApiResponse::error('Acceso denegado para su rol.', 403, 'ACCESO_DENEGADO');
                return null;
            }
        }

        return $claims;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        return (string)base64_decode(strtr($data, '-_', '+/'));
    }
}
