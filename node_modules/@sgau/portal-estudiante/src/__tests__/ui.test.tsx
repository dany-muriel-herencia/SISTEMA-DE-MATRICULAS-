import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { QrVisual } from '../components/ui/QrVisual';
import { Badge } from '../components/ui/Badge';

describe('Portal Estudiante · UI', () => {
  it('QrVisual es determinista y sensible al hash', () => {
    const a = render(<QrVisual value="SHA-1" />).container.innerHTML;
    const b = render(<QrVisual value="SHA-1" />).container.innerHTML;
    const c = render(<QrVisual value="SHA-2" />).container.innerHTML;
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('Badge renderiza el estado', () => {
    const { getByText } = render(<Badge color="amber">EN_ESPERA</Badge>);
    expect(getByText('EN_ESPERA')).toBeTruthy();
  });
});
