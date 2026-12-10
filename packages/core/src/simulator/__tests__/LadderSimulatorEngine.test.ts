import { describe, it, expect } from 'vitest';
import { LadderSimulatorEngine } from '../LadderSimulatorEngine.js';
import { LadderIR } from '../../ir/LadderIR.js';

describe('LadderSimulatorEngine', () => {
  it('deve simular selo (latch), timer TON e Set/Reset corretamente', () => {
    const ir: LadderIR = {
      language: 'ladder',
      rungs: [
        {
          id: 1,
          expression: {
            kind: 'series',
            items: [
              {
                kind: 'parallel',
                branches: [
                  { kind: 'contact', id: 'c_i1', variant: 'NO', operand: 'I1' },
                  { kind: 'contact', id: 'c_q1', variant: 'NO', operand: 'Q1' },
                ],
              },
              { kind: 'contact', id: 'c_i2', variant: 'NC', operand: 'I2' },
            ],
          },
          outputs: [{ kind: 'coil', id: 'out_q1', coilType: 'NORMAL', resourceType: 'Q', channel: 1 }],
        },
        {
          id: 2,
          expression: { kind: 'contact', id: 'c_t_trg', variant: 'NO', operand: 'Q1' },
          outputs: [{ kind: 'timer', id: 'out_t1', timerId: 1, funct: 1, preset: 1 }],
        },
        {
          id: 3,
          expression: { kind: 'contact', id: 'c_t1', variant: 'NO', operand: 'T1' },
          outputs: [{ kind: 'coil', id: 'out_q2', coilType: 'SET', resourceType: 'Q', channel: 2 }],
        },
      ],
    };

    const sim = new LadderSimulatorEngine(ir);

    // Ciclo inicial sem entradas -> tudo desligado
    sim.step(50);
    expect(sim.getState().outputs[1]).toBe(false);
    expect(sim.getState().outputs[2]).toBe(false);

    // Pulsa I1 -> liga Q1 e sela
    sim.setDigitalInput(1, true);
    sim.step(50);
    expect(sim.getState().outputs[1]).toBe(true);
    expect(sim.getState().nodeStates['c_i1']).toBe(true);
    expect(sim.getState().rungStates[1]).toBe(true);

    // Solta I1 -> Q1 permanece selado
    sim.setDigitalInput(1, false);
    sim.step(50);
    expect(sim.getState().outputs[1]).toBe(true);

    // Avança 1000ms para completar TON T1 (1s) -> próximo scan seta Q2
    sim.step(1000);
    expect(sim.getState().timers[1].done).toBe(true);
    sim.step(50);
    expect(sim.getState().outputs[2]).toBe(true);

    // Pressiona I2 (contato NF abre) -> derruba selo Q1, mas Q2 permanece em Set
    sim.setDigitalInput(2, true);
    sim.step(50);
    expect(sim.getState().outputs[1]).toBe(false);
    expect(sim.getState().outputs[2]).toBe(true);
  });
});
