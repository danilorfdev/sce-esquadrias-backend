import { hojeNoBrasil } from '../obras/situacao';
import { diasEntre, mesesAte } from './dashboard.service';

describe('datas do dashboard', () => {
  it('lista os meses do período, inclusive na virada do ano', () => {
    expect(mesesAte('2026-12-30', 12)[0]).toBe('2026-01');
    expect(mesesAte('2026-12-30', 12)).toHaveLength(12);
    expect(mesesAte('2027-01-31', 3)).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
  });

  it('conta os dias de espera', () => {
    expect(diasEntre('2026-12-02', '2026-12-30')).toBe(28);
    expect(diasEntre('2026-12-30', '2026-12-30')).toBe(0);
  });

  it('usa o dia do Brasil, não o do servidor', () => {
    expect(hojeNoBrasil(new Date('2026-12-31T01:00:00Z'))).toBe('2026-12-30');
  });
});
