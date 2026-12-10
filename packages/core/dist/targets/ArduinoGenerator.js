import { collectOperandsFromLadderNode, isLadderIR, ladderNodeToCppExpression, } from '../ir/LadderIR.js';
import { PlatformRegistry, auditPlatformCompatibility, createDefaultHardwareConfig, } from '../platforms/PlatformProfile.js';
import { LadderValidator } from '../validator/LadderValidator.js';
export class ArduinoGenerator {
    targetId = 'arduino';
    name = 'Arduino / ESP12 / ESP32 (Wiring/C++)';
    fileExtension = 'ino';
    mimeType = 'text/x-c++src';
    generate(ir) {
        const requestedPlatform = ir.hardware?.platformId || 'arduino_nano';
        const profile = requestedPlatform === 'userver03'
            ? PlatformRegistry.get('arduino_nano')
            : PlatformRegistry.get(requestedPlatform);
        const hardware = ir.hardware && ir.hardware.platformId !== 'userver03'
            ? ir.hardware
            : createDefaultHardwareConfig(profile.id);
        const audit = auditPlatformCompatibility(ir, profile, hardware);
        if (!audit.compatible) {
            const firstErr = audit.errors.map((e) => `[${e.location}] ${e.message}`).join('\n');
            throw new Error(`Projeto incompatível com ${profile.name}:\n${firstErr}`);
        }
        if (isLadderIR(ir)) {
            return this.generateLadder(ir, profile, hardware);
        }
        return this.generateGrafcet(ir, profile, hardware);
    }
    resolveChannelLists(hardware) {
        const inputChannels = Object.keys(hardware.pins.I || {})
            .map(Number)
            .filter((n) => Boolean(hardware.pins.I[n]))
            .sort((a, b) => a - b);
        const outputChannels = Object.keys(hardware.pins.Q || {})
            .map(Number)
            .filter((n) => Boolean(hardware.pins.Q[n]))
            .sort((a, b) => a - b);
        const analogChannels = Object.keys(hardware.pins.A || {})
            .map(Number)
            .filter((n) => Boolean(hardware.pins.A[n]))
            .sort((a, b) => a - b);
        return { inputChannels, outputChannels, analogChannels };
    }
    emitHardwarePreamble(out, profile, hardware, standardLabel, inputChannels, outputChannels, analogChannels) {
        const inputMode = hardware.inputMode || profile.defaultInputMode;
        const relayActiveLow = hardware.relayActiveLow ?? profile.defaultRelayActiveLow;
        const adcMax = (1 << profile.limits.adcBits) - 1;
        const adcVref = profile.limits.adcVref.toFixed(2);
        out.push('/* ============================================================================');
        out.push(` * Código Wiring/C++ gerado automaticamente pelo GrafcetEditor (OficinaBR)`);
        out.push(` * Plataforma Alvo : ${profile.name}`);
        out.push(` * Arquitetura     : ${profile.architecture.toUpperCase()} (${profile.limits.adcBits}-bit ADC @ ${profile.limits.adcVref}V)`);
        out.push(` * Padrão          : ${standardLabel}`);
        out.push(' * ============================================================================ */');
        out.push('');
        out.push('#include <Arduino.h>');
        out.push('');
        out.push('// Configurações Gerais de Hardware');
        out.push(`#define SCAN_INTERVAL_MS   20UL`);
        out.push(`#define INPUT_ACTIVE_LOW   ${inputMode === 'INPUT_PULLUP' ? 'true' : 'false'}`);
        out.push(`#define RELAY_ACTIVE_LOW   ${relayActiveLow ? 'true' : 'false'}`);
        out.push(`#define ADC_MAX_COUNTS     ${adcMax}.0f`);
        out.push(`#define ADC_VREF_VOLTS     ${adcVref}f`);
        out.push('');
        out.push('// Mapeamento de Entradas Digitais (I)');
        for (const ch of inputChannels) {
            out.push(`const uint8_t PIN_I${ch} = ${hardware.pins.I[ch]};`);
        }
        out.push('');
        out.push('// Mapeamento de Saídas Digitais / Relés (Q)');
        for (const ch of outputChannels) {
            out.push(`const uint8_t PIN_Q${ch} = ${hardware.pins.Q[ch]};`);
        }
        if (analogChannels.length > 0) {
            out.push('');
            out.push('// Mapeamento de Entradas Analógicas (A)');
            for (const ch of analogChannels) {
                out.push(`const uint8_t PIN_A${ch} = ${hardware.pins.A[ch]};`);
            }
        }
        out.push('');
        return { inputMode, relayActiveLow };
    }
    emitTimerStructAndUpdater(out, timers) {
        if (timers.length === 0)
            return;
        const maxT = Math.max(...timers.map((t) => t.id));
        out.push('');
        out.push('// Temporizadores (1=TON, 2=TOFF, 3=INTERMITENTE)');
        out.push('struct GrafcetTimer {');
        out.push('  uint8_t funct;');
        out.push('  unsigned long presetMs;');
        out.push('  unsigned long offsetMs;');
        out.push('  unsigned long elapsedMs;');
        out.push('  bool trigger;');
        out.push('  bool done;');
        out.push('};');
        out.push(`bool T[${maxT + 1}] = {false};`);
        out.push(`GrafcetTimer timerCfg[${maxT + 1}];`);
    }
    emitReadInputsAndUpdateTimers(out, inputChannels, analogChannels, timers) {
        out.push('void readInputs() {');
        for (const ch of inputChannels) {
            out.push(`  I[${ch}] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I${ch}) == LOW) : (digitalRead(PIN_I${ch}) == HIGH);`);
        }
        for (const ch of analogChannels) {
            out.push(`  A_volts[${ch}] = (analogRead(PIN_A${ch}) * ADC_VREF_VOLTS) / ADC_MAX_COUNTS;`);
        }
        out.push('}');
        out.push('');
        if (timers.length > 0) {
            out.push('void updateTimers(unsigned long dtMs) {');
            for (const t of timers) {
                out.push(`  // T${t.id}`);
                out.push(`  {`);
                out.push(`    GrafcetTimer &tm = timerCfg[${t.id}];`);
                out.push('    if (tm.funct == 2) { // TOFF');
                out.push('      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }');
                out.push('      else if (tm.done) {');
                out.push('        tm.elapsedMs += dtMs;');
                out.push('        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }');
                out.push('      }');
                out.push('    } else if (tm.funct == 3) { // INTERMITENTE');
                out.push('      if (tm.trigger) {');
                out.push('        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;');
                out.push('        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;');
                out.push('        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);');
                out.push('        tm.done = (tm.elapsedMs < tOn);');
                out.push('      } else { tm.elapsedMs = 0; tm.done = false; }');
                out.push('    } else { // TON');
                out.push('      if (tm.trigger) {');
                out.push('        if (!tm.done) {');
                out.push('          tm.elapsedMs += dtMs;');
                out.push('          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }');
                out.push('        }');
                out.push('      } else { tm.elapsedMs = 0; tm.done = false; }');
                out.push('    }');
                out.push(`    T[${t.id}] = tm.done;`);
                out.push('  }');
            }
            out.push('}');
            out.push('');
        }
    }
    generateLadder(ir, profile, hardware) {
        const validation = LadderValidator.validate(ir, profile, hardware);
        if (!validation.isValid) {
            throw new Error(`Diagrama Ladder inválido para ${profile.name}:\n${validation.errors.join('\n')}`);
        }
        const timersMap = new Map();
        const countersMap = new Map();
        const usedMemoryIds = new Set();
        const usedAnalogs = new Set();
        (ir.timers || []).forEach((t) => timersMap.set(t.id, {
            id: t.id,
            funct: t.funct ?? t.functionType ?? 1,
            presetMs: Math.max(10, Math.round((t.preset ?? 5) * 1000)),
            offsetMs: Math.max(0, Math.round((t.offset ?? 0) * 1000)),
        }));
        (ir.counters || []).forEach((c) => countersMap.set(c.id, {
            id: c.id,
            funct: c.funct ?? c.functionType ?? 1,
            preset: c.preset ?? 5,
            offset: c.offset ?? 0,
        }));
        let toggleCount = 0;
        for (const rung of ir.rungs) {
            for (const tok of collectOperandsFromLadderNode(rung.expression)) {
                const m = tok.match(/^([A-Z]+)(\d+)$/);
                if (!m)
                    continue;
                const p = m[1];
                const ch = parseInt(m[2], 10);
                if (p === 'M' || p === 'X')
                    usedMemoryIds.add(ch);
                if (p === 'T' && !timersMap.has(ch)) {
                    timersMap.set(ch, { id: ch, funct: 1, presetMs: 5000, offsetMs: 0 });
                }
                if (p === 'C' && !countersMap.has(ch)) {
                    countersMap.set(ch, { id: ch, funct: 1, preset: 5, offset: 0 });
                }
                if (p === 'A')
                    usedAnalogs.add(ch);
            }
            for (const output of rung.outputs) {
                if (output.kind === 'coil') {
                    if (output.resourceType === 'M')
                        usedMemoryIds.add(output.channel);
                    if (output.coilType === 'TOGGLE')
                        toggleCount++;
                }
                else if (output.kind === 'timer') {
                    timersMap.set(output.timerId, {
                        id: output.timerId,
                        funct: output.funct ?? 1,
                        presetMs: Math.max(10, Math.round((output.preset ?? 5) * 1000)),
                        offsetMs: Math.max(0, Math.round((output.offset ?? 0) * 1000)),
                    });
                }
                else if (output.kind === 'counter') {
                    if (!countersMap.has(output.counterId) || output.preset !== undefined) {
                        countersMap.set(output.counterId, {
                            id: output.counterId,
                            funct: output.funct ?? (countersMap.get(output.counterId)?.funct ?? 1),
                            preset: output.preset ?? (countersMap.get(output.counterId)?.preset ?? 5),
                            offset: output.offset ?? (countersMap.get(output.counterId)?.offset ?? 0),
                        });
                    }
                }
            }
        }
        const { inputChannels, outputChannels, analogChannels } = this.resolveChannelLists(hardware);
        const maxMem = Math.max(1, ...Array.from(usedMemoryIds));
        const maxI = Math.max(1, ...inputChannels, 1);
        const maxQ = Math.max(1, ...outputChannels, 1);
        const maxA = Math.max(1, ...analogChannels, ...Array.from(usedAnalogs), 1);
        const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
        const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
        const out = [];
        const { inputMode } = this.emitHardwarePreamble(out, profile, hardware, 'IEC 61131-3 Ladder (Ciclo de varredura não-bloqueante via millis())', inputChannels, outputChannels, analogChannels);
        out.push(`// Variáveis Ladder (1-indexado)`);
        out.push(`bool M[${maxMem + 1}] = {false};`);
        out.push(`bool I[${maxI + 1}] = {false};`);
        out.push(`bool Q[${maxQ + 1}] = {false};`);
        if (analogChannels.length > 0 || usedAnalogs.size > 0) {
            out.push(`float A_volts[${maxA + 1}] = {0.0f};`);
        }
        if (toggleCount > 0) {
            out.push(`bool prevToggleOut[${toggleCount}] = {false};`);
        }
        this.emitTimerStructAndUpdater(out, timers);
        if (counters.length > 0) {
            const maxC = Math.max(...counters.map((c) => c.id));
            out.push('');
            out.push('// Contadores (detecção por borda de subida)');
            out.push('struct GrafcetCounter {');
            out.push('  uint8_t funct;');
            out.push('  long preset;');
            out.push('  long offset;');
            out.push('  long count;');
            out.push('  bool prevTrigger;');
            out.push('  bool done;');
            out.push('};');
            out.push(`bool C[${maxC + 1}] = {false};`);
            out.push(`GrafcetCounter counterCfg[${maxC + 1}];`);
        }
        out.push('');
        out.push('unsigned long lastScanMs = 0;');
        out.push('');
        this.emitReadInputsAndUpdateTimers(out, inputChannels, analogChannels, timers);
        out.push('void executeLadderRungs() {');
        let toggleIdx = 0;
        for (const rung of ir.rungs) {
            const condCpp = ladderNodeToCppExpression(rung.expression);
            const commentSuffix = rung.comment ? ` - ${rung.comment}` : '';
            out.push(`  // Rung ${rung.id}${commentSuffix}`);
            out.push(`  bool rung_${rung.id} = (${condCpp});`);
            for (const output of rung.outputs) {
                if (output.kind === 'coil') {
                    const arr = `${output.resourceType}[${output.channel}]`;
                    if (output.coilType === 'SET') {
                        out.push(`  if (rung_${rung.id}) ${arr} = true;`);
                    }
                    else if (output.coilType === 'RESET') {
                        out.push(`  if (rung_${rung.id}) ${arr} = false;`);
                    }
                    else if (output.coilType === 'TOGGLE') {
                        out.push(`  if (rung_${rung.id} && !prevToggleOut[${toggleIdx}]) ${arr} = !${arr};`);
                        out.push(`  prevToggleOut[${toggleIdx}] = rung_${rung.id};`);
                        toggleIdx++;
                    }
                    else {
                        out.push(`  ${arr} = rung_${rung.id};`);
                    }
                }
                else if (output.kind === 'timer') {
                    out.push(`  timerCfg[${output.timerId}].trigger = rung_${rung.id};`);
                }
                else if (output.kind === 'counter') {
                    if (output.mode === 'RESET') {
                        out.push(`  if (rung_${rung.id}) { counterCfg[${output.counterId}].count = 0; counterCfg[${output.counterId}].done = false; C[${output.counterId}] = false; }`);
                    }
                    else {
                        out.push(`  if (rung_${rung.id} && !counterCfg[${output.counterId}].prevTrigger) {`);
                        out.push(`    counterCfg[${output.counterId}].count++;`);
                        out.push(`    counterCfg[${output.counterId}].done = (counterCfg[${output.counterId}].count >= counterCfg[${output.counterId}].preset);`);
                        out.push(`  }`);
                        out.push(`  counterCfg[${output.counterId}].prevTrigger = rung_${rung.id};`);
                        out.push(`  C[${output.counterId}] = counterCfg[${output.counterId}].done;`);
                    }
                }
            }
            out.push('');
        }
        out.push('}');
        out.push('');
        out.push('void writeOutputs() {');
        for (const ch of outputChannels) {
            out.push(`  digitalWrite(PIN_Q${ch}, (RELAY_ACTIVE_LOW ? !Q[${ch}] : Q[${ch}]) ? HIGH : LOW);`);
        }
        out.push('}');
        out.push('');
        out.push('void setup() {');
        for (const ch of inputChannels) {
            const pinId = hardware.pins.I[ch];
            const pinDesc = profile.pins.find((p) => p.id === pinId);
            const canPullup = pinDesc ? pinDesc.pullupSupported !== false : true;
            out.push(`  pinMode(PIN_I${ch}, ${inputMode === 'INPUT_PULLUP' && canPullup ? 'INPUT_PULLUP' : 'INPUT'});`);
        }
        for (const ch of outputChannels) {
            out.push(`  pinMode(PIN_Q${ch}, OUTPUT);`);
            out.push(`  digitalWrite(PIN_Q${ch}, RELAY_ACTIVE_LOW ? HIGH : LOW);`);
        }
        for (const t of timers) {
            out.push(`  timerCfg[${t.id}] = {${t.funct}, ${t.presetMs}UL, ${t.offsetMs}UL, 0UL, false, false};`);
        }
        for (const c of counters) {
            out.push(`  counterCfg[${c.id}] = {${c.funct}, ${c.preset}L, ${c.offset}L, 0L, false, false};`);
        }
        out.push('  lastScanMs = millis();');
        out.push('}');
        out.push('');
        out.push('void loop() {');
        out.push('  unsigned long now = millis();');
        out.push('  unsigned long dtMs = now - lastScanMs;');
        out.push('  if (dtMs >= SCAN_INTERVAL_MS) {');
        out.push('    lastScanMs = now;');
        out.push('    readInputs();');
        if (timers.length > 0)
            out.push('    updateTimers(dtMs);');
        out.push('    executeLadderRungs();');
        out.push('    writeOutputs();');
        out.push('  }');
        out.push('#if defined(ESP8266) || defined(ESP32)');
        out.push('  yield();');
        out.push('#endif');
        out.push('}');
        return {
            targetId: this.targetId,
            filename: `ladder_${profile.id}.ino`,
            mimeType: this.mimeType,
            content: out.join('\n'),
            metadata: {
                language: 'ladder',
                platformId: profile.id,
                platformName: profile.name,
                rungsCount: ir.rungs.length,
                warnings: validation.warnings,
            },
        };
    }
    generateGrafcet(ir, profile, hardware) {
        // 1. Coletar recursos utilizados no diagrama
        const timersMap = new Map();
        const countersMap = new Map();
        const comparatsMap = new Map();
        const usedMemoryIds = new Set();
        for (const s of ir.steps) {
            usedMemoryIds.add(s.id);
        }
        (ir.timers || []).forEach((t) => {
            timersMap.set(t.id, {
                id: t.id,
                funct: t.funct ?? t.functionType ?? 1,
                presetMs: Math.max(10, Math.round((t.preset ?? 5) * 1000)),
                offsetMs: Math.max(0, Math.round((t.offset ?? 0) * 1000)),
            });
        });
        (ir.counters || []).forEach((c) => {
            countersMap.set(c.id, {
                id: c.id,
                funct: c.funct ?? c.functionType ?? 1,
                preset: c.preset ?? 5,
                offset: c.offset ?? 0,
            });
        });
        (ir.comparats || ir.comparers || []).forEach((cmp) => {
            comparatsMap.set(cmp.id, {
                id: cmp.id,
                funct: cmp.funct ?? cmp.functionType ?? 2,
                preset: cmp.preset ?? 2.15,
                offset: cmp.offset ?? 0,
                analogId: cmp.analogId ?? cmp.port ?? 1,
            });
        });
        for (const step of ir.steps) {
            for (const action of step.actions || []) {
                const qual = (action.qualifier || action.type || 'X').toUpperCase();
                let res = (action.resourceType || 'Q').toUpperCase();
                let ch = Number(action.channel) || 1;
                if (action.target && !action.resourceType) {
                    const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
                    if (m) {
                        res = m[1].toUpperCase();
                        ch = parseInt(m[2], 10);
                    }
                }
                if (qual === 'T')
                    res = 'T';
                if (res === 'M')
                    usedMemoryIds.add(ch);
                if (res === 'T' && (!timersMap.has(ch) || action.preset !== undefined)) {
                    timersMap.set(ch, {
                        id: ch,
                        funct: action.functionType ?? (timersMap.get(ch)?.funct ?? 1),
                        presetMs: Math.max(10, Math.round((action.preset ?? 5) * 1000)),
                        offsetMs: Math.max(0, Math.round((action.offset ?? 0) * 1000)),
                    });
                }
                else if (res === 'C' && (!countersMap.has(ch) || action.preset !== undefined)) {
                    countersMap.set(ch, {
                        id: ch,
                        funct: action.functionType ?? (countersMap.get(ch)?.funct ?? 1),
                        preset: action.preset ?? (countersMap.get(ch)?.preset ?? 5),
                        offset: action.offset ?? (countersMap.get(ch)?.offset ?? 0),
                    });
                }
                else if (res === 'A' && (!comparatsMap.has(ch) || action.preset !== undefined)) {
                    comparatsMap.set(ch, {
                        id: ch,
                        funct: action.functionType ?? (comparatsMap.get(ch)?.funct ?? 2),
                        preset: action.preset ?? (comparatsMap.get(ch)?.preset ?? 2.15),
                        offset: action.offset ?? (comparatsMap.get(ch)?.offset ?? 0),
                        analogId: action.port ?? (comparatsMap.get(ch)?.analogId ?? ch),
                    });
                }
            }
        }
        for (const trans of ir.transitions || []) {
            const expr = trans.receptivity || '';
            for (const m of expr.match(/\b[MX](\d+)\b/gi) || []) {
                usedMemoryIds.add(parseInt(m.substring(1), 10));
            }
            for (const m of expr.match(/\bT(\d+)\b/gi) || []) {
                const id = parseInt(m.substring(1), 10);
                if (!timersMap.has(id))
                    timersMap.set(id, { id, funct: 1, presetMs: 5000, offsetMs: 0 });
            }
            for (const m of expr.match(/\bC(\d+)\b/gi) || []) {
                const id = parseInt(m.substring(1), 10);
                if (!countersMap.has(id))
                    countersMap.set(id, { id, funct: 1, preset: 5, offset: 0 });
            }
            for (const m of expr.match(/\bA(\d+)\b/gi) || []) {
                const id = parseInt(m.substring(1), 10);
                if (!comparatsMap.has(id)) {
                    comparatsMap.set(id, { id, funct: 2, preset: 2.15, offset: 0, analogId: 1 });
                }
            }
        }
        const inputChannels = Object.keys(hardware.pins.I || {})
            .map(Number)
            .filter((n) => Boolean(hardware.pins.I[n]))
            .sort((a, b) => a - b);
        const outputChannels = Object.keys(hardware.pins.Q || {})
            .map(Number)
            .filter((n) => Boolean(hardware.pins.Q[n]))
            .sort((a, b) => a - b);
        const analogChannels = Object.keys(hardware.pins.A || {})
            .map(Number)
            .filter((n) => Boolean(hardware.pins.A[n]))
            .sort((a, b) => a - b);
        const maxMem = Math.max(1, ...Array.from(usedMemoryIds));
        const maxI = Math.max(1, ...inputChannels, 1);
        const maxQ = Math.max(1, ...outputChannels, 1);
        const maxA = Math.max(1, ...analogChannels, ...Array.from(comparatsMap.values()).map((c) => c.analogId), 1);
        const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
        const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
        const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);
        const inputMode = hardware.inputMode || profile.defaultInputMode;
        const relayActiveLow = hardware.relayActiveLow ?? profile.defaultRelayActiveLow;
        const adcMax = (1 << profile.limits.adcBits) - 1;
        const adcVref = profile.limits.adcVref.toFixed(2);
        const out = [];
        // Cabeçalho
        out.push('/* ============================================================================');
        out.push(` * Código Wiring/C++ gerado automaticamente pelo GrafcetEditor (OficinaBR)`);
        out.push(` * Plataforma Alvo : ${profile.name}`);
        out.push(` * Arquitetura     : ${profile.architecture.toUpperCase()} (${profile.limits.adcBits}-bit ADC @ ${profile.limits.adcVref}V)`);
        out.push(` * Padrão          : IEC 60848 (Ciclo de varredura não-bloqueante via millis())`);
        out.push(' * ============================================================================ */');
        out.push('');
        out.push('#include <Arduino.h>');
        out.push('');
        out.push('// Configurações Gerais de Hardware');
        out.push(`#define SCAN_INTERVAL_MS   20UL`);
        out.push(`#define INPUT_ACTIVE_LOW   ${inputMode === 'INPUT_PULLUP' ? 'true' : 'false'}`);
        out.push(`#define RELAY_ACTIVE_LOW   ${relayActiveLow ? 'true' : 'false'}`);
        out.push(`#define ADC_MAX_COUNTS     ${adcMax}.0f`);
        out.push(`#define ADC_VREF_VOLTS     ${adcVref}f`);
        out.push('');
        // Mapeamento de pinos
        out.push('// Mapeamento de Entradas Digitais (I)');
        for (const ch of inputChannels) {
            out.push(`const uint8_t PIN_I${ch} = ${hardware.pins.I[ch]};`);
        }
        out.push('');
        out.push('// Mapeamento de Saídas Digitais / Relés (Q)');
        for (const ch of outputChannels) {
            out.push(`const uint8_t PIN_Q${ch} = ${hardware.pins.Q[ch]};`);
        }
        if (analogChannels.length > 0) {
            out.push('');
            out.push('// Mapeamento de Entradas Analógicas (A)');
            for (const ch of analogChannels) {
                out.push(`const uint8_t PIN_A${ch} = ${hardware.pins.A[ch]};`);
            }
        }
        out.push('');
        // Memórias / Etapas
        out.push(`// Estados do GRAFCET (1-indexado até M${maxMem})`);
        out.push(`bool M[${maxMem + 1}] = {false};`);
        out.push(`bool M_next[${maxMem + 1}] = {false};`);
        out.push(`bool I[${maxI + 1}] = {false};`);
        out.push(`bool Q[${maxQ + 1}] = {false};`);
        if (analogChannels.length > 0) {
            out.push(`float A_volts[${maxA + 1}] = {0.0f};`);
        }
        // Estruturas auxiliares (somente se utilizadas)
        const hasToggleQ = ir.steps.some((s) => (s.actions || []).some((a) => (a.qualifier || a.type || '').toUpperCase() === 'Z'));
        if (hasToggleQ) {
            out.push(`bool prevToggleStep[${maxMem + 1}] = {false};`);
        }
        if (timers.length > 0) {
            const maxT = Math.max(...timers.map((t) => t.id));
            out.push('');
            out.push('// Temporizadores (1=TON, 2=TOFF, 3=INTERMITENTE)');
            out.push('struct GrafcetTimer {');
            out.push('  uint8_t funct;');
            out.push('  unsigned long presetMs;');
            out.push('  unsigned long offsetMs;');
            out.push('  unsigned long elapsedMs;');
            out.push('  bool trigger;');
            out.push('  bool done;');
            out.push('};');
            out.push(`bool T[${maxT + 1}] = {false};`);
            out.push(`GrafcetTimer timerCfg[${maxT + 1}];`);
        }
        if (counters.length > 0) {
            const maxC = Math.max(...counters.map((c) => c.id));
            out.push('');
            out.push('// Contadores (detecção por borda de subida)');
            out.push('struct GrafcetCounter {');
            out.push('  uint8_t funct;');
            out.push('  long preset;');
            out.push('  long offset;');
            out.push('  long count;');
            out.push('  bool prevTrigger;');
            out.push('  bool done;');
            out.push('};');
            out.push(`bool C[${maxC + 1}] = {false};`);
            out.push(`GrafcetCounter counterCfg[${maxC + 1}];`);
        }
        if (comparats.length > 0) {
            const maxCmp = Math.max(...comparats.map((cmp) => cmp.id));
            out.push('');
            out.push('// Comparadores Analógicos (1: <=, 2: >=, 3: <, 4: >)');
            out.push('struct GrafcetComparator {');
            out.push('  uint8_t funct;');
            out.push('  uint8_t analogId;');
            out.push('  float preset;');
            out.push('  float offset;');
            out.push('  bool done;');
            out.push('};');
            out.push(`bool A[${maxCmp + 1}] = {false};`);
            out.push(`GrafcetComparator compCfg[${maxCmp + 1}];`);
        }
        out.push('');
        out.push('unsigned long lastScanMs = 0;');
        out.push('');
        // Leitura de Entradas
        out.push('void readInputs() {');
        for (const ch of inputChannels) {
            out.push(`  I[${ch}] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I${ch}) == LOW) : (digitalRead(PIN_I${ch}) == HIGH);`);
        }
        for (const ch of analogChannels) {
            out.push(`  A_volts[${ch}] = (analogRead(PIN_A${ch}) * ADC_VREF_VOLTS) / ADC_MAX_COUNTS;`);
        }
        out.push('}');
        out.push('');
        // Atualização de Timers / Contadores / Comparadores
        if (timers.length > 0) {
            out.push('void updateTimers(unsigned long dtMs) {');
            for (const t of timers) {
                out.push(`  // T${t.id}`);
                out.push(`  {`);
                out.push(`    GrafcetTimer &tm = timerCfg[${t.id}];`);
                out.push('    if (tm.funct == 2) { // TOFF');
                out.push('      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }');
                out.push('      else if (tm.done) {');
                out.push('        tm.elapsedMs += dtMs;');
                out.push('        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }');
                out.push('      }');
                out.push('    } else if (tm.funct == 3) { // INTERMITENTE');
                out.push('      if (tm.trigger) {');
                out.push('        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;');
                out.push('        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;');
                out.push('        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);');
                out.push('        tm.done = (tm.elapsedMs < tOn);');
                out.push('      } else { tm.elapsedMs = 0; tm.done = false; }');
                out.push('    } else { // TON');
                out.push('      if (tm.trigger) {');
                out.push('        if (!tm.done) {');
                out.push('          tm.elapsedMs += dtMs;');
                out.push('          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }');
                out.push('        }');
                out.push('      } else { tm.elapsedMs = 0; tm.done = false; }');
                out.push('    }');
                out.push(`    T[${t.id}] = tm.done;`);
                out.push('  }');
            }
            out.push('}');
            out.push('');
        }
        if (comparats.length > 0) {
            out.push('void updateComparators() {');
            for (const cmp of comparats) {
                out.push(`  {`);
                out.push(`    GrafcetComparator &cp = compCfg[${cmp.id}];`);
                out.push('    float val = A_volts[cp.analogId];');
                out.push('    float target = cp.preset + cp.offset;');
                out.push('    if (cp.funct == 1) cp.done = (val <= target);');
                out.push('    else if (cp.funct == 3) cp.done = (val < target);');
                out.push('    else if (cp.funct == 4) cp.done = (val > target);');
                out.push('    else cp.done = (val >= target);');
                out.push(`    A[${cmp.id}] = cp.done;`);
                out.push('  }');
            }
            out.push('}');
            out.push('');
        }
        // Evolução das Transições (Duplo Buffer)
        out.push('void evaluateTransitions() {');
        out.push(`  for (int i = 1; i <= ${maxMem}; i++) M_next[i] = M[i];`);
        out.push('');
        for (const trans of ir.transitions || []) {
            const fromCond = trans.fromSteps.map((id) => `M[${id}]`).join(' && ');
            const recExpr = this.translateReceptivityToCpp(trans.receptivity || '1');
            const fullCond = fromCond ? `(${fromCond}) && (${recExpr})` : recExpr;
            out.push(`  // Transição ${trans.id}: Etapas [${trans.fromSteps.join(',')}] -> [${trans.toSteps.join(',')}]`);
            out.push(`  if (${fullCond}) {`);
            for (const fId of trans.fromSteps) {
                if (!trans.toSteps.includes(fId)) {
                    out.push(`    M_next[${fId}] = false;`);
                }
            }
            for (const tId of trans.toSteps) {
                out.push(`    M_next[${tId}] = true;`);
            }
            out.push('  }');
        }
        out.push('');
        out.push(`  for (int i = 1; i <= ${maxMem}; i++) M[i] = M_next[i];`);
        out.push('}');
        out.push('');
        // Execução de Ações
        out.push('void executeActions() {');
        // 1. Coletar bobinas contínuas (X/N/P e timers T)
        const continuousOutputs = new Map();
        const setOutputs = new Map();
        const resetOutputs = new Map();
        const toggleOutputs = new Map();
        const timerTriggers = new Map();
        const counterTriggers = new Map();
        for (const step of ir.steps) {
            for (const action of step.actions || []) {
                let qual = (action.qualifier || action.type || 'X').toUpperCase();
                let res = (action.resourceType || 'Q').toUpperCase();
                let ch = Number(action.channel) || 1;
                if (action.target && !action.resourceType) {
                    const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
                    if (m) {
                        res = m[1].toUpperCase();
                        ch = parseInt(m[2], 10);
                    }
                }
                if (qual === 'T') {
                    res = 'T';
                    qual = 'X';
                }
                if (res === 'Q') {
                    if (qual === 'S') {
                        if (!setOutputs.has(ch))
                            setOutputs.set(ch, []);
                        setOutputs.get(ch).push(step.id);
                    }
                    else if (qual === 'R') {
                        if (!resetOutputs.has(ch))
                            resetOutputs.set(ch, []);
                        resetOutputs.get(ch).push(step.id);
                    }
                    else if (qual === 'Z') {
                        if (!toggleOutputs.has(ch))
                            toggleOutputs.set(ch, []);
                        toggleOutputs.get(ch).push(step.id);
                    }
                    else {
                        if (!continuousOutputs.has(ch))
                            continuousOutputs.set(ch, []);
                        continuousOutputs.get(ch).push(step.id);
                    }
                }
                else if (res === 'T') {
                    if (!timerTriggers.has(ch))
                        timerTriggers.set(ch, []);
                    timerTriggers.get(ch).push(step.id);
                }
                else if (res === 'C') {
                    if (!counterTriggers.has(ch))
                        counterTriggers.set(ch, []);
                    counterTriggers.get(ch).push({ stepId: step.id, qualifier: qual });
                }
            }
        }
        for (const ch of outputChannels) {
            const contSteps = continuousOutputs.get(ch) || [];
            const setSteps = setOutputs.get(ch) || [];
            const rstSteps = resetOutputs.get(ch) || [];
            const tglSteps = toggleOutputs.get(ch) || [];
            if (contSteps.length > 0) {
                out.push(`  Q[${ch}] = ${contSteps.map((id) => `M[${id}]`).join(' || ')};`);
            }
            if (setSteps.length > 0) {
                out.push(`  if (${setSteps.map((id) => `M[${id}]`).join(' || ')}) Q[${ch}] = true;`);
            }
            if (rstSteps.length > 0) {
                out.push(`  if (${rstSteps.map((id) => `M[${id}]`).join(' || ')}) Q[${ch}] = false;`);
            }
            for (const sId of tglSteps) {
                out.push(`  if (M[${sId}] && !prevToggleStep[${sId}]) Q[${ch}] = !Q[${ch}];`);
            }
        }
        // Atualizar estados de borda para Toggle Z
        if (hasToggleQ) {
            const toggledStepIds = new Set();
            toggleOutputs.forEach((list) => list.forEach((id) => toggledStepIds.add(id)));
            for (const sId of toggledStepIds) {
                out.push(`  prevToggleStep[${sId}] = M[${sId}];`);
            }
        }
        for (const t of timers) {
            const stepsForT = timerTriggers.get(t.id) || [];
            out.push(`  timerCfg[${t.id}].trigger = ${stepsForT.length > 0 ? stepsForT.map((id) => `M[${id}]`).join(' || ') : 'false'};`);
        }
        for (const c of counters) {
            const actionsForC = counterTriggers.get(c.id) || [];
            const rstC = actionsForC.filter((a) => a.qualifier === 'R').map((a) => `M[${a.stepId}]`);
            const incC = actionsForC.filter((a) => a.qualifier !== 'R').map((a) => `M[${a.stepId}]`);
            if (rstC.length > 0) {
                out.push(`  if (${rstC.join(' || ')}) { counterCfg[${c.id}].count = 0; counterCfg[${c.id}].done = false; }`);
            }
            const trgExpr = incC.length > 0 ? incC.join(' || ') : 'false';
            out.push(`  {`);
            out.push(`    bool trg = (${trgExpr});`);
            out.push(`    if (trg && !counterCfg[${c.id}].prevTrigger) {`);
            out.push(`      counterCfg[${c.id}].count++;`);
            out.push(`      counterCfg[${c.id}].done = (counterCfg[${c.id}].count >= counterCfg[${c.id}].preset);`);
            out.push(`    }`);
            out.push(`    counterCfg[${c.id}].prevTrigger = trg;`);
            out.push(`    C[${c.id}] = counterCfg[${c.id}].done;`);
            out.push(`  }`);
        }
        out.push('}');
        out.push('');
        // Escrita nas saídas físicas
        out.push('void writeOutputs() {');
        for (const ch of outputChannels) {
            out.push(`  digitalWrite(PIN_Q${ch}, (RELAY_ACTIVE_LOW ? !Q[${ch}] : Q[${ch}]) ? HIGH : LOW);`);
        }
        out.push('}');
        out.push('');
        // setup()
        out.push('void setup() {');
        for (const ch of inputChannels) {
            const pinId = hardware.pins.I[ch];
            const pinDesc = profile.pins.find((p) => p.id === pinId);
            const canPullup = pinDesc ? pinDesc.pullupSupported !== false : true;
            if (inputMode === 'INPUT_PULLUP' && canPullup) {
                out.push(`  pinMode(PIN_I${ch}, INPUT_PULLUP);`);
            }
            else {
                out.push(`  pinMode(PIN_I${ch}, INPUT);`);
            }
        }
        for (const ch of outputChannels) {
            out.push(`  pinMode(PIN_Q${ch}, OUTPUT);`);
            out.push(`  digitalWrite(PIN_Q${ch}, RELAY_ACTIVE_LOW ? HIGH : LOW);`);
        }
        for (const step of ir.steps) {
            if (step.isInitial) {
                out.push(`  M[${step.id}] = true; // Etapa inicial`);
            }
        }
        for (const t of timers) {
            out.push(`  timerCfg[${t.id}] = {${t.funct}, ${t.presetMs}UL, ${t.offsetMs}UL, 0UL, false, false};`);
        }
        for (const c of counters) {
            out.push(`  counterCfg[${c.id}] = {${c.funct}, ${c.preset}L, ${c.offset}L, 0L, false, false};`);
        }
        for (const cmp of comparats) {
            out.push(`  compCfg[${cmp.id}] = {${cmp.funct}, ${cmp.analogId}, ${cmp.preset}f, ${cmp.offset}f, false};`);
        }
        out.push('  lastScanMs = millis();');
        out.push('}');
        out.push('');
        // loop() não-bloqueante
        out.push('void loop() {');
        out.push('  unsigned long now = millis();');
        out.push('  unsigned long dtMs = now - lastScanMs;');
        out.push('  if (dtMs >= SCAN_INTERVAL_MS) {');
        out.push('    lastScanMs = now;');
        out.push('    readInputs();');
        if (timers.length > 0)
            out.push('    updateTimers(dtMs);');
        if (comparats.length > 0)
            out.push('    updateComparators();');
        out.push('    evaluateTransitions();');
        out.push('    executeActions();');
        out.push('    writeOutputs();');
        out.push('  }');
        out.push('#if defined(ESP8266) || defined(ESP32)');
        out.push('  yield();');
        out.push('#endif');
        out.push('}');
        const code = out.join('\n');
        return {
            targetId: this.targetId,
            filename: `grafcet_${profile.id}.ino`,
            mimeType: this.mimeType,
            content: code,
            metadata: {
                platformId: profile.id,
                platformName: profile.name,
                stepsCount: ir.steps.length,
                transitionsCount: (ir.transitions || []).length,
            },
        };
    }
    translateReceptivityToCpp(raw) {
        const trimmed = (raw || '').trim();
        if (!trimmed || trimmed === '1' || trimmed.toUpperCase() === 'TRUE')
            return 'true';
        if (trimmed === '0' || trimmed.toUpperCase() === 'FALSE')
            return 'false';
        let expr = trimmed
            .replace(/\bAND\b/gi, ' && ')
            .replace(/\bOR\b/gi, ' || ')
            .replace(/\bNOT\b/gi, '!')
            .replace(/\*/g, ' && ')
            .replace(/\+/g, ' || ')
            .replace(/~/g, '!')
            .replace(/\s+/g, ' ')
            .trim();
        // Converter literais booleanos standalone (1/0) antes de indexar arrays (I[1], etc.)
        expr = expr
            .replace(/(?<![.\d])\b1\b(?![.\d])/g, 'true')
            .replace(/(?<![.\d])\b0\b(?![.\d])/g, 'false');
        // Substituir identificadores respeitando limites completos (ex: I1 -> I[1], sem quebrar I10)
        expr = expr.replace(/\b([IEQMTCAR])(\d+)\b/gi, (_match, rawPrefix, numStr) => {
            const p = rawPrefix.toUpperCase();
            const ch = parseInt(numStr, 10);
            if (p === 'E')
                return `I[${ch}]`;
            if (p === 'X')
                return `M[${ch}]`;
            return `${p}[${ch}]`;
        });
        return expr;
    }
}
