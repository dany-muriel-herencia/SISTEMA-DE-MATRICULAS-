import { describe, expect, it, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { QrVisual } from '../components/ui/QrVisual';
import { Badge } from '../components/ui/Badge';
import { KpiCard } from '../components/ui/KpiCard';
import { downloadCsv } from '../utils/exportCsv';

const rectCount = (html: string) => (html.match(/<rect/g) ?? []).length;

describe('QrVisual', () => {
  it('es determinista para el mismo valor', () => {
    const a = render(<QrVisual value="HASH-ABC" />).container.innerHTML;
    const b = render(<QrVisual value="HASH-ABC" />).container.innerHTML;
    expect(a).toBe(b);
  });

  it('cambia la matriz cuando cambia el hash', () => {
    const a = render(<QrVisual value="HASH-ABC" />).container.innerHTML;
    const b = render(<QrVisual value="HASH-XYZ" />).container.innerHTML;
    expect(a).not.toBe(b);
  });

  it('dibuja los 3 patrones de posición (al menos 3 x 33 celdas)', () => {
    const { container } = render(<QrVisual value="x" />);
    expect(rectCount(container.innerHTML)).toBeGreaterThanOrEqual(99);
  });
});

describe('UI básica', () => {
  it('Badge muestra su contenido', () => {
    const { getByText } = render(<Badge color="emerald">PAGADO</Badge>);
    expect(getByText('PAGADO')).toBeTruthy();
  });

  it('KpiCard muestra etiqueta y valor', () => {
    const { getByText } = render(<KpiCard label="Recaudación" value="S/ 10.00" icon={<span>i</span>} />);
    expect(getByText('Recaudación')).toBeTruthy();
    expect(getByText('S/ 10.00')).toBeTruthy();
  });
});

describe('downloadCsv', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('genera CSV con BOM UTF-8, escapa comas/comillas y usa CRLF', async () => {
    let captured: Blob | null = null;
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = (b: Blob) => {
      captured = b;
      return 'blob:test';
    };
    (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    downloadCsv('prueba', ['Código', 'Nombre'], [['A1', 'Pérez, "Juan"'], [2, null]]);

    expect(captured).not.toBeNull();
    const buf = await new Promise<ArrayBuffer>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.readAsArrayBuffer(captured as unknown as Blob);
    });
    const bytes = new Uint8Array(buf);
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('"Pérez, ""Juan"""');
    expect(text.split('\r\n')).toHaveLength(3);
  });
});
