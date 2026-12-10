import { describe, it, expect } from 'vitest';
import { ArduinoGenerator } from '../ArduinoGenerator.js';
import {
  PlatformRegistry,
  auditPlatformCompatibility,
  createDefaultHardwareConfig,
} from '../../platforms/PlatformProfile.js';
import { ReceptivityValidator } from '../../validator/ReceptivityValidator.js';
import { GrafcetIR } from '../../ir/GrafcetIR.js';

describe('PlatformProfile & ArduinoGenerator', () => {
  const generator = new ArduinoGenerator();

  it('deve validar receptividade de acordo com os pinos da plataforma ativa', () => {
    const nano = PlatformRegistry.get('arduino_nano');
    const nanoHw = createDefaultHardwareConfig('arduino_nano'); // I1..I4, Q1..Q4, A1

    expect(ReceptivityValidator.validate('I1 * !T1', nano, nanoHw).isValid).toBe(true);
    // Entrada I8 não foi mapeada no default do Nano (apenas I1..I4)
    expect(ReceptivityValidator.validate('I8', nano, nanoHw).isValid).toBe(false);
    // Remota R1 é exclusiva do uServer03
    const resRemote = ReceptivityValidator.validate('R1', nano, nanoHw);
    expect(resRemote.isValid).toBe(false);
    expect(resRemote.errors[0]).toContain('uServer03');
  });

  it('deve aprovar upgrade limpo Arduino Nano -> uServer03 e apontar conflitos no downgrade com R1', () => {
    const simpleNanoIr: GrafcetIR = {
      hardware: createDefaultHardwareConfig('arduino_nano'),
      steps: [
        { id: 1, isInitial: true, actions: [] },
        { id: 2, isInitial: false, actions: [{ qualifier: 'X', resourceType: 'Q', channel: 1 }] },
      ],
      transitions: [{ id: 1, fromSteps: [1], toSteps: [2], receptivity: 'I1' }],
    };

    const upgradeAudit = auditPlatformCompatibility(simpleNanoIr, PlatformRegistry.get('userver03'));
    expect(upgradeAudit.compatible).toBe(true);
    expect(upgradeAudit.errors).toHaveLength(0);

    const remoteIr: GrafcetIR = {
      hardware: createDefaultHardwareConfig('userver03'),
      steps: [{ id: 1, isInitial: true, actions: [] }],
      transitions: [{ id: 1, fromSteps: [1], toSteps: [1], receptivity: 'I1 * R1' }],
    };

    const nanoHw = createDefaultHardwareConfig('arduino_nano');
    const downgradeAudit = auditPlatformCompatibility(remoteIr, PlatformRegistry.get('arduino_nano'), nanoHw);
    expect(downgradeAudit.compatible).toBe(false);
    expect(downgradeAudit.errors.some((e) => e.code === 'REMOTE_UNSUPPORTED')).toBe(true);
  });

  it('deve gerar código Wiring/C++ não-bloqueante com pinos configurados, timers e toggle Z', () => {
    const hw = createDefaultHardwareConfig('arduino_nano');
    hw.pins.I = { 1: '2', 2: '3' };
    hw.pins.Q = { 1: '6', 2: '7' };
    hw.pins.A = { 1: 'A0' };

    const ir: GrafcetIR = {
      hardware: hw,
      steps: [
        { id: 1, isInitial: true, actions: [] },
        {
          id: 2,
          isInitial: false,
          actions: [
            { qualifier: 'X', resourceType: 'Q', channel: 1 },
            { qualifier: 'Z', resourceType: 'Q', channel: 2 },
            { qualifier: 'T', resourceType: 'T', channel: 1, functionType: 1, preset: 3, offset: 0 },
          ],
        },
      ],
      transitions: [
        { id: 1, fromSteps: [1], toSteps: [2], receptivity: 'I1 * A1' },
        { id: 2, fromSteps: [2], toSteps: [1], receptivity: 'T1 + !I2' },
      ],
    };

    const out = generator.generate(ir);
    expect(out.targetId).toBe('arduino');
    expect(out.filename).toBe('grafcet_arduino_nano.ino');
    expect(out.content).toContain('#include <Arduino.h>');
    expect(out.content).toContain('const uint8_t PIN_I1 = 2;');
    expect(out.content).toContain('const uint8_t PIN_Q1 = 6;');
    expect(out.content).toContain('const uint8_t PIN_A1 = A0;');
    expect(out.content).toContain('millis()');
    expect(out.content).toContain('M_next');
    expect(out.content).toContain('prevToggleStep[2]');
    expect(out.content).toContain('(M[1]) && (I[1] && A[1])');
    expect(out.content).not.toContain('delay(');
  });

  it('deve recusar geração Wiring/C++ quando houver entrada remota R*', () => {
    const ir: GrafcetIR = {
      hardware: createDefaultHardwareConfig('arduino_nano'),
      steps: [{ id: 1, isInitial: true, actions: [] }],
      transitions: [{ id: 1, fromSteps: [1], toSteps: [1], receptivity: 'R1' }],
    };

    expect(() => generator.generate(ir)).toThrow(/uServer03/);
  });
});
