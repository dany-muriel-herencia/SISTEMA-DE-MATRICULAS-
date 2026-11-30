<?php

declare(strict_types=1);

namespace App\Application\DTOs;

/**
 * DTO estándar para respuestas OUT de Stored Procedures MySQL (0% ORM).
 */
final class SpResult
{
    public function __construct(
        public readonly bool $ok,
        public readonly string $codigo,
        public readonly string $mensaje,
        public readonly array $data = []
    ) {
    }

    public static function fromOut(array $out, string $defaultError = 'No se pudo completar la operación.'): self
    {
        $codigo = (string)($out['codigo'] ?? 'ERROR');
        $ok = $codigo === 'EXITO';
        $mensaje = (string)($out['mensaje'] ?? ($ok ? 'Operación exitosa.' : $defaultError));

        return new self($ok, $codigo, $mensaje, $out);
    }

    public function toArray(): array
    {
        return [
            'ok' => $this->ok,
            'codigo' => $this->codigo,
            'mensaje' => $this->mensaje,
            'data' => $this->data,
        ];
    }
}
