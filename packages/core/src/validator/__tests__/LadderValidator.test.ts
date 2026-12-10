import { describe, it, expect } from 'vitest';
import { LadderValidator } from '../LadderValidator.js';
import { LadderIR } from '../../ir/LadderIR.js';
import {
  PlatformRegistry,
  auditPlatformCompatibility,
  createDefaultHardwareConfig,
} from '../../platforms/PlatformProfile.js';

describe('LadderValidator & Platform Audit', () => {
  it('deve aprovar um diagrama Ladder válido com selo (latch) e timer', () => {
    const ir: LadderIR = {
      language: 'ladder',
      rungs: [
        {
          id: 1,
          comment: 'Partida direta com selo',
          expression: {
            kind: 'series',
            items: [
              {
                kind: 'parallel',
                branches: [
                  { kind: 'contact', variant: 'NO', operand: 'I1' },
                  { kind: 'contact', variant: 'NO', operand: 'Q1' },
                ],
              },
              { kind: 'contact', variant: 'NC', operand: 'I2' },
            ],
          },
          outputs: [{ kind: 'coil', coilType: 'NORMAL', resourceType: 'Q', channel: 1 }],
        },
        {
          id: 2,
          expression: { kind: 'contact', variant: 'NO', operand: 'Q1' },
          outputs: [{ kind: 'timer', timerId: 1, funct: 1, preset: 3 }],
        },
      ],
    };

    const res = LadderValidator.validate(ir, PlatformRegistry.get('userver03'));
    expect(res.isValid).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
  });

  it('deve emitir warning de bobina dupla (double coil) em dois rungs com bobina NORMAL no mesmo Q', () => {
    const ir: LadderIR = {
      language: 'ladder',
      rungs: [
        {
          id: 1,
          expression: { kind: 'contact', variant: 'NO', operand: 'I1' },
          outputs: [{ kind: 'coil', coilType: 'NORMAL', resourceType: 'Q', channel: 1 }],
        },
        {
          id: 2,
          expression: { kind: 'contact', variant: 'NO', operand: 'I2' },
          outputs: [{ kind: 'coil', coilType: 'NORMAL', resourceType: 'Q', channel: 1 }],
        },
      ],
    };

    const res = LadderValidator.validate(ir, PlatformRegistry.get('userver03'));
    expect(res.isValid).toBe(true);
    expect(res.warnings.length).toBeGreaterThan(0);
    expect(res.warnings[0]).toContain('Double Coil');
  });

  it('deve rejeitar rung sem saída e entradas remotas R1 em Arduino Nano', () => {
    const nano = PlatformRegistry.get('arduino_nano');
    const nanoHw = createDefaultHardwareConfig('arduino_nano');

    const ir: LadderIR = {
      language: 'ladder',
      hardware: nanoHw,
      rungs: [
        {
          id: 1,
          expression: { kind: 'contact', variant: 'NO', operand: 'R1' },
          outputs: [],
        },
      ],
    };

    const val = LadderValidator.validate(ir, nano, nanoHw);
    expect(val.isValid).toBe(false);
    expect(val.errors.some((e) => e.includes('nenhuma bobina'))).toBe(true);
    expect(val.errors.some((e) => e.includes('uServer03'))).toBe(true);

    const audit = auditPlatformCompatibility(ir, nano, nanoHw);
    expect(audit.compatible).toBe(false);
    expect(audit.errors.some((e) => e.code === 'REMOTE_UNSUPPORTED')).toBe(true);
  });
});
