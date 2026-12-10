import { collectOperandsFromLadderNode, isLadderIR, } from '../ir/LadderIR.js';
export const OFICINABR_URL = 'https://www.oficinabr.com.br';
function createSerialBankPins(prefix, count, caps) {
    const list = [];
    for (let i = 1; i <= count; i++) {
        list.push({
            id: `${prefix}${i}`,
            label: `${prefix}${i}`,
            capabilities: [...caps],
            pullupSupported: true,
        });
    }
    return list;
}
export const PLATFORM_PROFILES = {
    userver03: {
        id: 'userver03',
        name: 'uServer03 (Firmware OficinaBR)',
        shortName: 'uServer03 (BES)',
        architecture: 'managed',
        category: 'managed',
        description: 'Hardware/Firmware industrial com interpretador BES embutido, E/S fixas, Remotas MQTT (R1-R8) e atualização OTA sem recompilar.',
        supportsBES: true,
        supportsARD: false,
        requiresPinConfig: false,
        defaultInputMode: 'INPUT_PULLUP',
        defaultRelayActiveLow: false,
        limits: {
            maxSteps: 127,
            maxMemories: 128,
            maxDigitalInputs: 8,
            maxDigitalOutputs: 8,
            maxRemoteInputs: 8,
            maxTimers: 16,
            maxCounters: 8,
            maxComparators: 8,
            adcBits: 12,
            adcVref: 3.3,
        },
        pins: [
            ...createSerialBankPins('I', 8, ['DIGITAL_IN']),
            ...createSerialBankPins('Q', 8, ['DIGITAL_OUT']),
            ...createSerialBankPins('A', 8, ['ANALOG_IN']),
        ],
        defaultPins: {
            I: { 1: 'I1', 2: 'I2', 3: 'I3', 4: 'I4', 5: 'I5', 6: 'I6', 7: 'I7', 8: 'I8' },
            Q: { 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4', 5: 'Q5', 6: 'Q6', 7: 'Q7', 8: 'Q8' },
            A: { 1: 'A1', 2: 'A2', 3: 'A3', 4: 'A4', 5: 'A5', 6: 'A6', 7: 'A7', 8: 'A8' },
        },
    },
    arduino_nano: {
        id: 'arduino_nano',
        name: 'Arduino Nano / Uno (ATmega328P)',
        shortName: 'Arduino Nano/Uno',
        architecture: 'avr',
        category: 'open',
        description: 'Placa didática AVR 5V (12 GPIOs digitais seguras D2-D13 + A0-A7, 2 KB SRAM). Ideal para ensino e prototipagem standalone.',
        supportsBES: false,
        supportsARD: true,
        requiresPinConfig: true,
        defaultInputMode: 'INPUT_PULLUP',
        defaultRelayActiveLow: false,
        limits: {
            maxSteps: 32,
            maxMemories: 32,
            maxDigitalInputs: 8,
            maxDigitalOutputs: 8,
            maxRemoteInputs: 0,
            maxTimers: 8,
            maxCounters: 4,
            maxComparators: 6,
            adcBits: 10,
            adcVref: 5.0,
        },
        pins: [
            ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((p) => ({
                id: String(p),
                label: `D${p}`,
                capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'],
                pullupSupported: true,
            })),
            ...[0, 1, 2, 3, 4, 5].map((a) => ({
                id: `A${a}`,
                label: `A${a} (Analog / D${14 + a})`,
                capabilities: ['DIGITAL_IN', 'DIGITAL_OUT', 'ANALOG_IN'],
                pullupSupported: true,
            })),
            { id: 'A6', label: 'A6 (Somente Analógica - Nano)', capabilities: ['ANALOG_IN'], pullupSupported: false },
            { id: 'A7', label: 'A7 (Somente Analógica - Nano)', capabilities: ['ANALOG_IN'], pullupSupported: false },
        ],
        defaultPins: {
            I: { 1: '2', 2: '3', 3: '4', 4: '5' },
            Q: { 1: '6', 2: '7', 3: '8', 4: '9' },
            A: { 1: 'A0' },
        },
    },
    arduino_mega: {
        id: 'arduino_mega',
        name: 'Arduino Mega 2560 (ATmega2560)',
        shortName: 'Arduino Mega',
        architecture: 'avr',
        category: 'open',
        description: 'Placa AVR 5V expandida com ampla disponibilidade de E/S digitais, 16 entradas analógicas e 8 KB de SRAM.',
        supportsBES: false,
        supportsARD: true,
        requiresPinConfig: true,
        defaultInputMode: 'INPUT_PULLUP',
        defaultRelayActiveLow: false,
        limits: {
            maxSteps: 127,
            maxMemories: 128,
            maxDigitalInputs: 16,
            maxDigitalOutputs: 16,
            maxRemoteInputs: 0,
            maxTimers: 16,
            maxCounters: 8,
            maxComparators: 8,
            adcBits: 10,
            adcVref: 5.0,
        },
        pins: [
            ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37].map((p) => ({
                id: String(p),
                label: `D${p}`,
                capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'],
                pullupSupported: true,
            })),
            ...Array.from({ length: 12 }, (_, a) => ({
                id: `A${a}`,
                label: `A${a} (Analog / D${54 + a})`,
                capabilities: ['DIGITAL_IN', 'DIGITAL_OUT', 'ANALOG_IN'],
                pullupSupported: true,
            })),
        ],
        defaultPins: {
            I: { 1: '22', 2: '23', 3: '24', 4: '25', 5: '26', 6: '27' },
            Q: { 1: '30', 2: '31', 3: '32', 4: '33', 5: '34', 6: '35' },
            A: { 1: 'A0', 2: 'A1' },
        },
    },
    esp8266_esp12: {
        id: 'esp8266_esp12',
        name: 'ESP-12 / NodeMCU (ESP8266)',
        shortName: 'ESP-12 (ESP8266)',
        architecture: 'esp8266',
        category: 'open',
        description: 'Módulo 3.3V compacto com GPIOs seguros reduzidos (~8 pinos úteis) e 1 único canal analógico (A0).',
        supportsBES: false,
        supportsARD: true,
        requiresPinConfig: true,
        defaultInputMode: 'INPUT_PULLUP',
        defaultRelayActiveLow: true,
        limits: {
            maxSteps: 64,
            maxMemories: 64,
            maxDigitalInputs: 5,
            maxDigitalOutputs: 5,
            maxRemoteInputs: 0,
            maxTimers: 8,
            maxCounters: 4,
            maxComparators: 4,
            adcBits: 10,
            adcVref: 3.3,
        },
        pins: [
            { id: '4', label: 'GPIO4 (D2)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true },
            { id: '5', label: 'GPIO5 (D1)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true },
            { id: '12', label: 'GPIO12 (D6)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true },
            { id: '13', label: 'GPIO13 (D7)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true },
            { id: '14', label: 'GPIO14 (D5)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true },
            { id: '16', label: 'GPIO16 (D0 - Sem pull-up)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: false, warning: 'Sem resistor pull-up interno' },
            { id: '2', label: 'GPIO2 (D4 - Boot / LED)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true, warning: 'Pino de boot (evite puxar para LOW)' },
            { id: '0', label: 'GPIO0 (D3 - Boot Flash)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true, warning: 'Pino de boot (LOW entra em modo flash)' },
            { id: '15', label: 'GPIO15 (D8 - Boot Pull-down)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: false, warning: 'Deve iniciar em LOW no boot' },
            { id: 'A0', label: 'A0 (ADC único)', capabilities: ['ANALOG_IN'], pullupSupported: false },
        ],
        defaultPins: {
            I: { 1: '4', 2: '5', 3: '12' },
            Q: { 1: '13', 2: '14', 3: '16' },
            A: { 1: 'A0' },
        },
    },
    esp32_devkit: {
        id: 'esp32_devkit',
        name: 'ESP32 DevKit (Dual Core 3.3V)',
        shortName: 'ESP32 DevKit',
        architecture: 'esp32',
        category: 'open',
        description: 'Placa 3.3V de alto desempenho com ADC de 12 bits, ampla memória para etapas e GPIOs dedicados (34-39 input-only).',
        supportsBES: false,
        supportsARD: true,
        requiresPinConfig: true,
        defaultInputMode: 'INPUT_PULLUP',
        defaultRelayActiveLow: true,
        limits: {
            maxSteps: 127,
            maxMemories: 128,
            maxDigitalInputs: 12,
            maxDigitalOutputs: 12,
            maxRemoteInputs: 0,
            maxTimers: 16,
            maxCounters: 8,
            maxComparators: 8,
            adcBits: 12,
            adcVref: 3.3,
        },
        pins: [
            ...[4, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27].map((p) => ({
                id: String(p),
                label: `GPIO${p}`,
                capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'],
                pullupSupported: true,
            })),
            { id: '32', label: 'GPIO32 (ADC1_CH4)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT', 'ANALOG_IN'], pullupSupported: true },
            { id: '33', label: 'GPIO33 (ADC1_CH5)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT', 'ANALOG_IN'], pullupSupported: true },
            { id: '34', label: 'GPIO34 (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada (sem pull-up interno)' },
            { id: '35', label: 'GPIO35 (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada (sem pull-up interno)' },
            { id: '36', label: 'GPIO36 / VP (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada (sem pull-up interno)' },
            { id: '39', label: 'GPIO39 / VN (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada (sem pull-up interno)' },
            { id: '2', label: 'GPIO2 (Boot / LED interno)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true, warning: 'Pino de boot' },
            { id: '15', label: 'GPIO15 (Boot Strap)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true, warning: 'Pino de boot' },
        ],
        defaultPins: {
            I: { 1: '32', 2: '33', 3: '34', 4: '35' },
            Q: { 1: '16', 2: '17', 3: '18', 4: '19' },
            A: { 1: '36', 2: '39' },
        },
    },
};
export class PlatformRegistry {
    static get(platformId) {
        if (platformId && PLATFORM_PROFILES[platformId]) {
            return PLATFORM_PROFILES[platformId];
        }
        return PLATFORM_PROFILES.userver03;
    }
    static list() {
        return Object.values(PLATFORM_PROFILES);
    }
    static has(platformId) {
        return Boolean(platformId && PLATFORM_PROFILES[platformId]);
    }
}
export function createDefaultHardwareConfig(platformId = 'userver03') {
    const profile = PlatformRegistry.get(platformId);
    return {
        platformId: profile.id,
        inputMode: profile.defaultInputMode,
        relayActiveLow: profile.defaultRelayActiveLow,
        pins: {
            I: { ...profile.defaultPins.I },
            Q: { ...profile.defaultPins.Q },
            A: { ...profile.defaultPins.A },
        },
    };
}
export function getSortedChannels(pinMap) {
    if (!pinMap)
        return [];
    return Object.keys(pinMap)
        .map((k) => parseInt(k, 10))
        .filter((n) => !isNaN(n) && n > 0 && Boolean(pinMap[n]))
        .sort((a, b) => a - b);
}
export function getEffectiveChannels(profile, hardware) {
    const activePins = hardware?.pins || profile.defaultPins;
    if (!profile.requiresPinConfig) {
        return {
            I: Array.from({ length: profile.limits.maxDigitalInputs }, (_, i) => i + 1),
            Q: Array.from({ length: profile.limits.maxDigitalOutputs }, (_, i) => i + 1),
            A: Array.from({ length: profile.limits.maxComparators }, (_, i) => i + 1),
            R: Array.from({ length: profile.limits.maxRemoteInputs }, (_, i) => i + 1),
            T: Array.from({ length: profile.limits.maxTimers }, (_, i) => i + 1),
            C: Array.from({ length: profile.limits.maxCounters }, (_, i) => i + 1),
            M: Array.from({ length: profile.limits.maxMemories }, (_, i) => i + 1),
        };
    }
    const mappedAnalog = getSortedChannels(activePins.A);
    const compCount = mappedAnalog.length > 0
        ? Math.max(profile.limits.maxComparators, ...mappedAnalog)
        : profile.limits.maxComparators;
    return {
        I: getSortedChannels(activePins.I),
        Q: getSortedChannels(activePins.Q),
        A: mappedAnalog,
        R: Array.from({ length: profile.limits.maxRemoteInputs }, (_, i) => i + 1),
        T: Array.from({ length: profile.limits.maxTimers }, (_, i) => i + 1),
        C: Array.from({ length: profile.limits.maxCounters }, (_, i) => i + 1),
        M: Array.from({ length: profile.limits.maxMemories }, (_, i) => i + 1),
        maxComparatorsCount: compCount,
    };
}
export function auditPlatformCompatibility(ir, targetProfile, targetHardware) {
    const issues = [];
    const effectiveHardware = targetHardware || ir.hardware || createDefaultHardwareConfig(targetProfile.id);
    const channels = getEffectiveChannels(targetProfile, effectiveHardware);
    const ladderMode = isLadderIR(ir);
    const grafcetIr = ladderMode ? null : ir;
    const ladderIr = ladderMode ? ir : null;
    const steps = grafcetIr?.steps || [];
    const transitions = grafcetIr?.transitions || [];
    // 1. Limite de etapas / memórias (GRAFCET)
    if (!ladderMode) {
        if (steps.length > targetProfile.limits.maxSteps) {
            issues.push({
                severity: 'error',
                code: 'MAX_STEPS_EXCEEDED',
                location: 'Diagrama',
                message: `O diagrama possui ${steps.length} etapas, excedendo o limite de ${targetProfile.limits.maxSteps} da plataforma ${targetProfile.shortName}.`,
            });
        }
        for (const step of steps) {
            if (step.id > targetProfile.limits.maxSteps) {
                issues.push({
                    severity: 'error',
                    code: 'STEP_ID_EXCEEDED',
                    location: `Etapa ${step.id}`,
                    message: `Número da Etapa ${step.id} ultrapassa o máximo (${targetProfile.limits.maxSteps}) da plataforma ${targetProfile.shortName}.`,
                });
            }
        }
    }
    // 2. Auditoria de pinagem em placas abertas
    if (targetProfile.requiresPinConfig) {
        const usedNonAnalogPins = new Map();
        const checkUnique = (pinId, owner) => {
            if (!pinId)
                return;
            if (usedNonAnalogPins.has(pinId)) {
                issues.push({
                    severity: 'error',
                    code: 'DUPLICATE_PIN',
                    location: 'Pinagem',
                    message: `Pino físico ${pinId} atribuído simultaneamente para ${usedNonAnalogPins.get(pinId)} e ${owner}.`,
                });
            }
            else {
                usedNonAnalogPins.set(pinId, owner);
            }
        };
        Object.entries(effectiveHardware.pins?.I || {}).forEach(([ch, pinId]) => {
            if (pinId)
                checkUnique(pinId, `I${ch}`);
        });
        Object.entries(effectiveHardware.pins?.Q || {}).forEach(([ch, pinId]) => {
            if (pinId)
                checkUnique(pinId, `Q${ch}`);
        });
        Object.entries(effectiveHardware.pins?.A || {}).forEach(([ch, pinId]) => {
            if (pinId)
                checkUnique(pinId, `A${ch}`);
        });
    }
    const checkToken = (rawToken, location) => {
        const tok = rawToken.trim().toUpperCase();
        if (!tok || tok === '0' || tok === '1')
            return;
        const match = tok.match(/^([A-Z]+)(\d+)$/);
        if (!match)
            return;
        const prefix = match[1];
        const ch = parseInt(match[2], 10);
        if (prefix === 'I' || prefix === 'E') {
            if (targetProfile.requiresPinConfig) {
                if (!channels.I.includes(ch)) {
                    issues.push({
                        severity: 'error',
                        code: 'UNMAPPED_INPUT',
                        location,
                        message: `Entrada ${tok} não possui pino mapeado em ${targetProfile.shortName}.`,
                    });
                }
            }
            else if (ch < 1 || ch > targetProfile.limits.maxDigitalInputs) {
                issues.push({
                    severity: 'error',
                    code: 'INPUT_OUT_OF_RANGE',
                    location,
                    message: `Entrada ${tok} fora do limite (I1-I${targetProfile.limits.maxDigitalInputs}).`,
                });
            }
        }
        else if (prefix === 'Q') {
            if (targetProfile.requiresPinConfig) {
                if (!channels.Q.includes(ch)) {
                    issues.push({
                        severity: 'error',
                        code: 'UNMAPPED_OUTPUT',
                        location,
                        message: `Saída ${tok} não possui pino mapeado em ${targetProfile.shortName}.`,
                    });
                }
            }
            else if (ch < 1 || ch > targetProfile.limits.maxDigitalOutputs) {
                issues.push({
                    severity: 'error',
                    code: 'OUTPUT_OUT_OF_RANGE',
                    location,
                    message: `Saída ${tok} fora do limite (Q1-Q${targetProfile.limits.maxDigitalOutputs}).`,
                });
            }
        }
        else if (prefix === 'R') {
            if (targetProfile.limits.maxRemoteInputs === 0) {
                issues.push({
                    severity: 'error',
                    code: 'REMOTE_UNSUPPORTED',
                    location,
                    message: `Entrada Remota ${tok} (MQTT) é exclusiva da plataforma uServer03 e não está disponível em ${targetProfile.shortName}.`,
                });
            }
            else if (ch < 1 || ch > targetProfile.limits.maxRemoteInputs) {
                issues.push({
                    severity: 'error',
                    code: 'REMOTE_OUT_OF_RANGE',
                    location,
                    message: `Remota ${tok} fora do limite (R1-R${targetProfile.limits.maxRemoteInputs}).`,
                });
            }
        }
        else if (prefix === 'M' || prefix === 'X') {
            if (ch < 1 || ch > targetProfile.limits.maxMemories) {
                issues.push({
                    severity: 'error',
                    code: 'MEMORY_OUT_OF_RANGE',
                    location,
                    message: `Memória/Etapa ${tok} fora do limite (M1-M${targetProfile.limits.maxMemories}).`,
                });
            }
        }
        else if (prefix === 'T') {
            if (ch < 1 || ch > targetProfile.limits.maxTimers) {
                issues.push({
                    severity: 'error',
                    code: 'TIMER_OUT_OF_RANGE',
                    location,
                    message: `Temporizador ${tok} fora do limite (T1-T${targetProfile.limits.maxTimers}).`,
                });
            }
        }
        else if (prefix === 'C') {
            if (ch < 1 || ch > targetProfile.limits.maxCounters) {
                issues.push({
                    severity: 'error',
                    code: 'COUNTER_OUT_OF_RANGE',
                    location,
                    message: `Contador ${tok} fora do limite (C1-C${targetProfile.limits.maxCounters}).`,
                });
            }
        }
        else if (prefix === 'A') {
            if (targetProfile.requiresPinConfig) {
                const hasAnalogPins = channels.A.length > 0;
                const maxComp = Math.max(targetProfile.limits.maxComparators, ...(channels.A.length ? channels.A : [0]));
                if (!hasAnalogPins || ch < 1 || ch > maxComp) {
                    issues.push({
                        severity: 'error',
                        code: 'ANALOG_UNMAPPED',
                        location,
                        message: `Comparador analógico ${tok} exige ao menos uma porta analógica mapeada em ${targetProfile.shortName}.`,
                    });
                }
            }
            else if (ch < 1 || ch > targetProfile.limits.maxComparators) {
                issues.push({
                    severity: 'error',
                    code: 'ANALOG_OUT_OF_RANGE',
                    location,
                    message: `Comparador ${tok} fora do limite (A1-A${targetProfile.limits.maxComparators}).`,
                });
            }
        }
    };
    // 3 e 4. Auditar recursos do diagrama (GRAFCET ou Ladder)
    if (ladderIr) {
        for (const rung of ladderIr.rungs || []) {
            const rungLoc = `Rung ${rung.id}`;
            const inputTokens = collectOperandsFromLadderNode(rung.expression);
            for (const tok of inputTokens) {
                checkToken(tok, rungLoc);
            }
            for (const out of rung.outputs || []) {
                if (out.kind === 'coil') {
                    checkToken(`${out.resourceType}${out.channel}`, `${rungLoc} (${out.resourceType}${out.channel})`);
                }
                else if (out.kind === 'timer') {
                    checkToken(`T${out.timerId}`, `${rungLoc} (T${out.timerId})`);
                }
                else if (out.kind === 'counter') {
                    checkToken(`C${out.counterId}`, `${rungLoc} (C${out.counterId})`);
                }
            }
        }
    }
    else {
        // 3. Auditar ações das etapas
        for (const step of steps) {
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
                const loc = `Etapa ${step.id} (${qual}${res}${ch})`;
                checkToken(`${res}${ch}`, loc);
                if (res === 'A') {
                    const port = Number(action.port) || ch;
                    if (targetProfile.requiresPinConfig && !channels.A.includes(port)) {
                        issues.push({
                            severity: 'error',
                            code: 'ANALOG_PORT_UNMAPPED',
                            location: loc,
                            message: `Comparador A${ch} aponta para porta analógica A${port} não mapeada em ${targetProfile.shortName}.`,
                        });
                    }
                    if (action.preset !== undefined && Number(action.preset) > targetProfile.limits.adcVref) {
                        issues.push({
                            severity: 'warning',
                            code: 'ADC_VREF_EXCEEDED',
                            location: loc,
                            message: `Preset do comparador A${ch} (${action.preset}V) excede a referência ADC de ${targetProfile.limits.adcVref}V da placa ${targetProfile.shortName}.`,
                        });
                    }
                }
            }
        }
        // 4. Auditar receptividades das transições
        for (const trans of transitions) {
            const raw = (trans.receptivity || '').trim();
            if (!raw)
                continue;
            const normalized = raw
                .replace(/\s+/g, '')
                .replace(/AND/gi, '*')
                .replace(/&&/g, '*')
                .replace(/OR/gi, '+')
                .replace(/\|\|/g, '+')
                .replace(/NOT/gi, '!')
                .replace(/~/g, '!');
            const tokens = normalized.match(/([a-zA-Z]+\d+)/g) || [];
            const loc = `Transição ${trans.fromSteps.join(',')} → ${trans.toSteps.join(',')}`;
            for (const tok of tokens) {
                checkToken(tok, loc);
            }
        }
    }
    // Dedup de issues idênticos
    const uniqueMap = new Map();
    for (const issue of issues) {
        const k = `${issue.severity}|${issue.code}|${issue.location}|${issue.message}`;
        if (!uniqueMap.has(k))
            uniqueMap.set(k, issue);
    }
    const deduped = Array.from(uniqueMap.values());
    const errors = deduped.filter((i) => i.severity === 'error');
    const warnings = deduped.filter((i) => i.severity === 'warning');
    return {
        compatible: errors.length === 0,
        errors,
        warnings,
        issues: deduped,
    };
}
