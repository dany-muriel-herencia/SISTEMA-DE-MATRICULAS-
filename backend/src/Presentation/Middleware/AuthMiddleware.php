<?php

declare(strict_types=1);

namespace App\Presentation\Middleware;

use App\Infrastructure\Security\JwtService;
use App\Presentation\Http\ApiResponse;

/**
 * Middleware de autenticación JWT y control de acceso por rol (RBAC).
 */
final class AuthMiddleware
{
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

        return JwtService::verifyToken($token);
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
}
