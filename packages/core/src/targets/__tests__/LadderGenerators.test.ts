import { describe, it, expect } from 'vitest';
import { Userver03Generator } from '../Userver03Generator.js';
import { ArduinoGenerator } from '../ArduinoGenerator.js';
import { LadderIR } from '../../ir/LadderIR.js';
import { createDefaultHardwareConfig } from '../../platforms/PlatformProfile.js';

describe('Ladder Code Generators (BES & Arduino)', () => {
  const besGen = new Userver03Generator();
  const ardGen = new ArduinoGenerator();

  const sampleLadder: LadderIR = {
    language: 'ladder',
    rungs: [
      {
        id: 1,
        comment: 'Selo motor Q1',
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
        comment: 'Timer TON 3s quando Q1 ligado',
        expression: { kind: 'contact', variant: 'NO', operand: 'Q1' },
        outputs: [{ kind: 'timer', timerId: 1, funct: 1, preset: 3 }],
      },
      {
        id: 3,
        comment: 'Set Q2 apos T1',
        expression: { kind: 'contact', variant: 'NO', operand: 'T1' },
        outputs: [{ kind: 'coil', coilType: 'SET', resourceType: 'Q', channel: 2 }],
      },
      {
        id: 4,
        comment: 'Reset Q2 em I3',
        expression: { kind: 'contact', variant: 'NO', operand: 'I3' },
        outputs: [{ kind: 'coil', coilType: 'RESET', resourceType: 'Q', channel: 2 }],
      },
    ],
  };

  it('deve compilar Ladder para equações booleanas uServer03 (.cfg)', () => {
    const out = besGen.generate(sampleLadder);
    const lines = out.metadata?.config?.lines;
    expect(out.filename).toBe('code_param.cfg');
    expect(lines).toEqual([
      'XQ1=(I1+Q1)*!I2',
      'XT1=Q1',
      'SQ2=T1',
      'RQ2=I3',
      'SM128=1;',
    ]);
    expect(out.metadata?.config?.timers).toEqual([
      { id: 1, funct: 1, preset: 3, offset: 0 },
    ]);
  });

  it('deve compilar Ladder para Wiring/C++ não-bloqueante (Arduino Nano)', () => {
    const nanoIr: LadderIR = {
      ...sampleLadder,
      hardware: createDefaultHardwareConfig('arduino_nano'),
    };
    const out = ardGen.generate(nanoIr);
    expect(out.filename).toBe('ladder_arduino_nano.ino');
    expect(out.content).toContain('void executeLadderRungs()');
    expect(out.content).toContain('bool rung_1 = ((I[1] || Q[1]) && !I[2]);');
    expect(out.content).toContain('Q[1] = rung_1;');
    expect(out.content).toContain('timerCfg[1].trigger = rung_2;');
    expect(out.content).toContain('if (rung_3) Q[2] = true;');
    expect(out.content).toContain('if (rung_4) Q[2] = false;');
    expect(out.content).toContain('updateTimers(dtMs);');
  });
});
