/**
 * Catálogo de Plataformas de Hardware, Configurador de Pinagem e Auditoria B2
 * Alinhado a @grafcet/core (PlatformProfile.ts)
 */

(function (root) {
  const OFICINABR_URL = 'https://www.oficinabr.com.br';

  function createSerialBankPins(prefix, count, capabilities) {
    const list = [];
    for (let i = 1; i <= count; i++) {
      list.push({
        id: `${prefix}${i}`,
        label: `${prefix}${i}`,
        capabilities: [...capabilities],
        pullupSupported: true,
      });
    }
    return list;
  }

  const PLATFORM_PROFILES = {
    userver03: {
      id: 'userver03',
      name: 'uServer03 (Firmware OficinaBR)',
      shortName: 'uServer03 (BES)',
      architecture: 'managed',
      category: 'managed',
      badgeColor: '#0284c7',
      description: 'Hardware e Firmware industrial da OficinaBR com interpretador BES embutido, I/O fixas, Remotas MQTT (R1-R8) e atualização sem recompilar.',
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
      badgeColor: '#0f766e',
      description: 'Placa AVR 5V didática (D2-D13 + A0-A7, 2 KB SRAM). Ideal para aprendizado e automação standalone.',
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
      badgeColor: '#0369a1',
      description: 'Placa AVR 5V expandida com muitas portas digitais (D2-D13, D22-D37) e 12 analógicas.',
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
      badgeColor: '#7c3aed',
      description: 'Módulo 3.3V compacto com GPIOs seguros restritos (~8 úteis) e apenas 1 canal ADC (A0).',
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
        { id: '2', label: 'GPIO2 (D4 - Boot / LED)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true, warning: 'Pino de boot' },
        { id: '0', label: 'GPIO0 (D3 - Boot Flash)', capabilities: ['DIGITAL_IN', 'DIGITAL_OUT'], pullupSupported: true, warning: 'Pino de boot' },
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
      badgeColor: '#2563eb',
      description: 'Placa 3.3V com ADC de 12 bits, GPIOs dedicados e suporte completo a GRAFCETs maiores.',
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
        { id: '34', label: 'GPIO34 (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada' },
        { id: '35', label: 'GPIO35 (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada' },
        { id: '36', label: 'GPIO36 / VP (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada' },
        { id: '39', label: 'GPIO39 / VN (Input-Only / ADC1)', capabilities: ['DIGITAL_IN', 'ANALOG_IN'], pullupSupported: false, warning: 'Somente entrada' },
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

  function getPlatformProfile(platformId) {
    return PLATFORM_PROFILES[platformId] || PLATFORM_PROFILES.userver03;
  }

  function createDefaultHardwareConfig(platformId = 'userver03') {
    const profile = getPlatformProfile(platformId);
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

  function cloneHardwareConfig(cfg) {
    const base = createDefaultHardwareConfig(cfg && cfg.platformId ? cfg.platformId : 'userver03');
    if (!cfg) return base;
    return {
      platformId: base.platformId,
      inputMode: cfg.inputMode || base.inputMode,
      relayActiveLow: cfg.relayActiveLow !== undefined ? Boolean(cfg.relayActiveLow) : base.relayActiveLow,
      pins: {
        I: { ...((cfg.pins && cfg.pins.I) || base.pins.I) },
        Q: { ...((cfg.pins && cfg.pins.Q) || base.pins.Q) },
        A: { ...((cfg.pins && cfg.pins.A) || base.pins.A) },
      },
    };
  }

  let activeHardwareConfig = createDefaultHardwareConfig('userver03');
  let activeProjectLanguage = 'grafcet';

  function normalizeLanguage(lang) {
    return lang === 'ladder' ? 'ladder' : 'grafcet';
  }

  function getActiveProjectLanguage() {
    return activeProjectLanguage;
  }

  function setActiveProjectLanguage(lang) {
    activeProjectLanguage = normalizeLanguage(lang);
    if (typeof root.onProjectLanguageChanged === 'function') {
      root.onProjectLanguageChanged(activeProjectLanguage);
    }
    if (typeof root.updatePlatformToolbarUI === 'function') {
      root.updatePlatformToolbarUI();
    }
    return activeProjectLanguage;
  }

  function getActiveHardwareConfig() {
    return cloneHardwareConfig(activeHardwareConfig);
  }

  function setActiveHardwareConfig(cfg) {
    activeHardwareConfig = cloneHardwareConfig(cfg);
    if (typeof root.updatePlatformToolbarUI === 'function') {
      root.updatePlatformToolbarUI();
    }
    return getActiveHardwareConfig();
  }

  function getActivePlatformProfile() {
    return getPlatformProfile(activeHardwareConfig.platformId);
  }

  function getSortedChannels(pinMap) {
    if (!pinMap) return [];
    return Object.keys(pinMap)
      .map((k) => parseInt(k, 10))
      .filter((n) => !isNaN(n) && n > 0 && Boolean(pinMap[n]))
      .sort((a, b) => a - b);
  }

  function getEffectiveChannels(profile, hardware) {
    const p = profile || getActivePlatformProfile();
    const hw = hardware || activeHardwareConfig;
    if (!p.requiresPinConfig) {
      return {
        I: Array.from({ length: p.limits.maxDigitalInputs }, (_, i) => i + 1),
        Q: Array.from({ length: p.limits.maxDigitalOutputs }, (_, i) => i + 1),
        A: Array.from({ length: p.limits.maxComparators }, (_, i) => i + 1),
        R: Array.from({ length: p.limits.maxRemoteInputs }, (_, i) => i + 1),
        T: Array.from({ length: p.limits.maxTimers }, (_, i) => i + 1),
        C: Array.from({ length: p.limits.maxCounters }, (_, i) => i + 1),
        M: Array.from({ length: p.limits.maxMemories }, (_, i) => i + 1),
      };
    }

    const pins = (hw && hw.pins) || p.defaultPins;
    return {
      I: getSortedChannels(pins.I),
      Q: getSortedChannels(pins.Q),
      A: getSortedChannels(pins.A),
      R: Array.from({ length: p.limits.maxRemoteInputs }, (_, i) => i + 1),
      T: Array.from({ length: p.limits.maxTimers }, (_, i) => i + 1),
      C: Array.from({ length: p.limits.maxCounters }, (_, i) => i + 1),
      M: Array.from({ length: p.limits.maxMemories }, (_, i) => i + 1),
    };
  }

  function validateTokenForPlatform(token, profile, hardware) {
    const upper = String(token || '').trim().toUpperCase();
    if (!upper || upper === '0' || upper === '1') return null;

    const m = upper.match(/^([A-Z]+)(\d+)$/);
    if (!m) return `Identificador '${token}' inválido.`;

    const prefix = m[1];
    const ch = parseInt(m[2], 10);
    const p = profile || getActivePlatformProfile();
    const hw = hardware || activeHardwareConfig;
    const channels = getEffectiveChannels(p, hw);

    switch (prefix) {
      case 'I':
      case 'E':
        if (p.requiresPinConfig) {
          return channels.I.includes(ch)
            ? null
            : `Entrada '${upper}' não está mapeada na pinagem (${p.shortName}).`;
        }
        return ch >= 1 && ch <= p.limits.maxDigitalInputs
          ? null
          : `Identificador '${upper}' fora do limite (I1-I${p.limits.maxDigitalInputs}).`;

      case 'Q':
        if (p.requiresPinConfig) {
          return channels.Q.includes(ch)
            ? null
            : `Saída '${upper}' não está mapeada na pinagem (${p.shortName}).`;
        }
        return ch >= 1 && ch <= p.limits.maxDigitalOutputs
          ? null
          : `Identificador '${upper}' fora do limite (Q1-Q${p.limits.maxDigitalOutputs}).`;

      case 'R':
        if (p.limits.maxRemoteInputs === 0) {
          return `Remota '${upper}' (MQTT) é exclusiva da plataforma uServer03 e não existe em ${p.shortName}.`;
        }
        return ch >= 1 && ch <= p.limits.maxRemoteInputs
          ? null
          : `Identificador '${upper}' fora do limite (R1-R${p.limits.maxRemoteInputs}).`;

      case 'M':
      case 'X':
        return ch >= 1 && ch <= p.limits.maxMemories
          ? null
          : `Identificador '${upper}' fora do limite de memórias (M1-M${p.limits.maxMemories}).`;

      case 'T':
        return ch >= 1 && ch <= p.limits.maxTimers
          ? null
          : `Identificador '${upper}' fora do limite de timers (T1-T${p.limits.maxTimers}).`;

      case 'C':
        return ch >= 1 && ch <= p.limits.maxCounters
          ? null
          : `Identificador '${upper}' fora do limite de contadores (C1-C${p.limits.maxCounters}).`;

      case 'A':
        if (p.requiresPinConfig) {
          if (channels.A.length === 0) {
            return `Comparador '${upper}' indisponível: nenhuma entrada analógica mapeada em ${p.shortName}.`;
          }
          const maxA = Math.max(p.limits.maxComparators, ...channels.A);
          return ch >= 1 && ch <= maxA
            ? null
            : `Identificador '${upper}' fora do limite (A1-A${maxA}).`;
        }
        return ch >= 1 && ch <= p.limits.maxComparators
          ? null
          : `Identificador '${upper}' fora do limite de comparadores (A1-A${p.limits.maxComparators}).`;

      default:
        return `Identificador '${upper}' desconhecido em ${p.shortName}.`;
    }
  }

  function auditPlatformCompatibility(ir, targetProfile, targetHardware) {
    if (
      ir &&
      (ir.language === 'ladder' || Array.isArray(ir.rungs)) &&
      root.GrafcetCore &&
      typeof root.GrafcetCore.auditPlatformCompatibility === 'function'
    ) {
      return root.GrafcetCore.auditPlatformCompatibility(ir, targetProfile, targetHardware);
    }
    const issues = [];
    const p = targetProfile || getActivePlatformProfile();
    const hw = targetHardware || (ir && ir.hardware) || getActiveHardwareConfig();
    const channels = getEffectiveChannels(p, hw);
    const steps = (ir && ir.steps) || [];
    const transitions = (ir && ir.transitions) || [];

    if (steps.length > p.limits.maxSteps) {
      issues.push({
        severity: 'error',
        code: 'MAX_STEPS_EXCEEDED',
        location: 'Diagrama',
        message: `O diagrama tem ${steps.length} etapas, excedendo o limite de ${p.limits.maxSteps} da plataforma ${p.shortName}.`,
      });
    }

    for (const s of steps) {
      if (s.id > p.limits.maxSteps) {
        issues.push({
          severity: 'error',
          code: 'STEP_ID_EXCEEDED',
          location: `Etapa ${s.id}`,
          message: `Etapa ${s.id} ultrapassa o limite (${p.limits.maxSteps}) da plataforma ${p.shortName}.`,
        });
      }
    }

    if (p.requiresPinConfig) {
      const usedPins = new Map();
      const checkUnique = (pinId, owner) => {
        if (!pinId) return;
        if (usedPins.has(pinId)) {
          issues.push({
            severity: 'error',
            code: 'DUPLICATE_PIN',
            location: 'Pinagem',
            message: `Pino físico ${pinId} atribuído simultaneamente para ${usedPins.get(pinId)} e ${owner}.`,
          });
        } else {
          usedPins.set(pinId, owner);
        }
      };
      Object.entries((hw.pins && hw.pins.I) || {}).forEach(([ch, pin]) => checkUnique(pin, `I${ch}`));
      Object.entries((hw.pins && hw.pins.Q) || {}).forEach(([ch, pin]) => checkUnique(pin, `Q${ch}`));
      Object.entries((hw.pins && hw.pins.A) || {}).forEach(([ch, pin]) => checkUnique(pin, `A${ch}`));
    }

    const pushTokenIssue = (tok, location) => {
      const err = validateTokenForPlatform(tok, p, hw);
      if (err) {
        issues.push({
          severity: 'error',
          code: /^R\d+$/i.test(tok) && p.limits.maxRemoteInputs === 0 ? 'REMOTE_UNSUPPORTED' : 'TOKEN_UNSUPPORTED',
          location,
          message: err,
        });
      }
    };

    for (const s of steps) {
      for (const a of s.actions || []) {
        const qual = (a.qualifier || a.type || 'X').toUpperCase();
        let res = (a.resourceType || 'Q').toUpperCase();
        let ch = Number(a.channel) || 1;
        if (a.target && !a.resourceType) {
          const m = a.target.match(/^([a-zA-Z]+)(\d+)$/);
          if (m) {
            res = m[1].toUpperCase();
            ch = parseInt(m[2], 10);
          }
        }
        if (qual === 'T') res = 'T';

        const loc = `Etapa ${s.id} (${qual}${res}${ch})`;
        pushTokenIssue(`${res}${ch}`, loc);

        if (res === 'A') {
          const port = Number(a.port) || ch;
          if (p.requiresPinConfig && !channels.A.includes(port)) {
            issues.push({
              severity: 'error',
              code: 'ANALOG_PORT_UNMAPPED',
              location: loc,
              message: `Comparador A${ch} aponta para porta analógica A${port} não mapeada em ${p.shortName}.`,
            });
          }
          if (a.preset !== undefined && Number(a.preset) > p.limits.adcVref) {
            issues.push({
              severity: 'warning',
              code: 'ADC_VREF_EXCEEDED',
              location: loc,
              message: `Preset de A${ch} (${a.preset}V) excede a referência ADC (${p.limits.adcVref}V) de ${p.shortName}.`,
            });
          }
        }
      }
    }

    for (const t of transitions) {
      const raw = (t.receptivity || '').trim();
      if (!raw) continue;
      const normalized = raw
        .replace(/\s+/g, '')
        .replace(/AND/gi, '*')
        .replace(/&&/g, '*')
        .replace(/OR/gi, '+')
        .replace(/\|\|/g, '+')
        .replace(/NOT/gi, '!')
        .replace(/~/g, '!');
      const tokens = normalized.match(/([a-zA-Z]+\d+)/g) || [];
      const loc = `Transição ${t.fromSteps.join(',')} → ${t.toSteps.join(',')}`;
      for (const tok of tokens) {
        pushTokenIssue(tok, loc);
      }
    }

    const seen = new Map();
    for (const item of issues) {
      const key = `${item.severity}|${item.code}|${item.location}|${item.message}`;
      if (!seen.has(key)) seen.set(key, item);
    }
    const deduped = Array.from(seen.values());
    const errors = deduped.filter((i) => i.severity === 'error');
    const warnings = deduped.filter((i) => i.severity === 'warning');

    return {
      compatible: errors.length === 0,
      errors,
      warnings,
      issues: deduped,
    };
  }

  function getCurrentPlatformAudit() {
    try {
      if (activeProjectLanguage === 'ladder') {
        if (typeof root.buildLadderIR !== 'function') {
          return { compatible: true, errors: [], warnings: [], issues: [] };
        }
        const ir = root.buildLadderIR();
        return auditPlatformCompatibility(ir, getActivePlatformProfile(), getActiveHardwareConfig());
      }
      if (typeof root.buildGrafcetIR !== 'function' || typeof root.stepsList === 'undefined') {
        return { compatible: true, errors: [], warnings: [], issues: [] };
      }
      const ir = root.buildGrafcetIR(root.stepsList, { skipStructureValidation: true });
      return auditPlatformCompatibility(ir, getActivePlatformProfile(), getActiveHardwareConfig());
    } catch {
      return { compatible: true, errors: [], warnings: [], issues: [] };
    }
  }

  function updatePlatformToolbarUI() {
    if (typeof document === 'undefined') return;
    const p = getActivePlatformProfile();
    const hw = getActiveHardwareConfig();
    const ch = getEffectiveChannels(p, hw);

    const langBadge = document.getElementById('language-badge-display');
    if (langBadge) {
      const isLadder = activeProjectLanguage === 'ladder';
      langBadge.textContent = isLadder ? 'Ladder (LD)' : 'GRAFCET (SFC)';
      langBadge.classList.toggle('lang-ladder', isLadder);
      langBadge.classList.toggle('lang-grafcet', !isLadder);
      langBadge.title = isLadder
        ? 'Linguagem do projeto: Ladder (IEC 61131-3)'
        : 'Linguagem do projeto: GRAFCET (IEC 60848)';
    }

    const badgeBtn = document.getElementById('platform-badge-btn');
    if (badgeBtn) {
      const summary = p.requiresPinConfig
        ? `${p.shortName} · ${ch.I.length}I/${ch.Q.length}Q/${ch.A.length}A`
        : `${p.shortName} · MQTT R1-R${p.limits.maxRemoteInputs}`;
      badgeBtn.innerHTML = `
        <span class="platform-dot" style="background:${p.badgeColor};"></span>
        <span>Plataforma: ${summary}</span>
        <span aria-hidden="true">▾</span>
      `;
      badgeBtn.title = `Plataforma ativa: ${p.name} (Clique para trocar ou configurar pinos)`;
    }

    const banner = document.getElementById('platform-issues-banner');
    if (banner) {
      const audit = getCurrentPlatformAudit();
      if (audit.errors.length === 0) {
        banner.style.display = 'none';
        banner.innerHTML = '';
      } else {
        banner.style.display = 'flex';
        const previewText = audit.errors
          .slice(0, 2)
          .map((e) => `<b>[${e.location}]</b> ${e.message}`)
          .join(' &nbsp;|&nbsp; ');
        const extra = audit.errors.length > 2 ? ` (+${audit.errors.length - 2} mais)` : '';
        banner.innerHTML = `
          <div class="platform-issues-text">
            <span>⚠️ <strong>Pendências de compatibilidade (${audit.errors.length}):</strong></span>
            <span>${previewText}${extra}</span>
          </div>
          <div class="platform-issues-actions">
            <button type="button" id="banner-adjust-pins-btn">Configurar Pinos / Plataforma</button>
          </div>
        `;
        const btn = banner.querySelector('#banner-adjust-pins-btn');
        if (btn) {
          btn.addEventListener('click', () => {
            showPlatformModal({ mode: 'switch' });
          });
        }
      }
    }
  }

  function showOficinaBrModal() {
    if (typeof document === 'undefined') return;
    const existing = document.querySelector('.modal-overlay.oficinabr-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay oficinabr-overlay';
    overlay.style.zIndex = '10050';

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.maxWidth = '520px';
    modal.innerHTML = `
      <h2 style="margin-bottom:8px;">Ecossistema uServer03 · OficinaBR</h2>
      <p style="font-size:0.9rem; color:#334155; line-height:1.5; margin-bottom:12px;">
        As entradas <b>Remotas (R1–R8 via MQTT)</b> e a execução declarativa <b>BES (code_param.cfg)</b> são recursos nativos do firmware e hardware <b>uServer03</b>, mantendo comunicação de rede e atualização instantânea sem precisar recompilar ou regravar via cabo.
      </p>
      <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:6px; padding:10px 12px; font-size:0.84rem; color:#0c4a6e; margin-bottom:14px;">
        Quer usar Remotas MQTT (R1–R8) neste diagrama? Você pode migrar o projeto para <b>uServer03</b> agora ou conhecer a linha de hardware e firmware no portal da OficinaBR.
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;">
        <a href="${OFICINABR_URL}" target="_blank" rel="noopener noreferrer" class="modal-btn" style="background:#0284c7; color:#fff; text-decoration:none; display:inline-flex; align-items:center;">Conhecer OficinaBR ↗</a>
        <button type="button" id="oficinabr-switch-u3" class="modal-btn" style="background:#0f766e; color:#fff;">Migrar para uServer03</button>
        <button type="button" id="oficinabr-close" class="modal-btn" style="background:#64748b; color:#fff;">Fechar</button>
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    modal.querySelector('#oficinabr-close').addEventListener('click', () => overlay.remove());
    modal.querySelector('#oficinabr-switch-u3').addEventListener('click', () => {
      overlay.remove();
      showPlatformModal({ mode: 'switch', preselectPlatformId: 'userver03' });
    });
  }

  function showPlatformModal(options = {}) {
    if (typeof document === 'undefined') return;
    const mode = options.mode || 'initial'; // 'initial' | 'new' | 'switch' | 'pins'
    const onConfirm = typeof options.onConfirm === 'function' ? options.onConfirm : null;

    const existing = document.querySelector('.modal-overlay.platform-overlay');
    if (existing) existing.remove();

    const currentHw = getActiveHardwareConfig();
    let draftLanguage = normalizeLanguage(options.preselectLanguage || activeProjectLanguage);
    let draftPlatformId = options.preselectPlatformId || currentHw.platformId || 'userver03';
    let draftHw = draftPlatformId === currentHw.platformId
      ? cloneHardwareConfig(currentHw)
      : createDefaultHardwareConfig(draftPlatformId);
    let pendingMigrationAudit = null;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay platform-overlay';
    overlay.style.zIndex = '10020';

    const modal = document.createElement('div');
    modal.className = 'modal platform-modal';

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const openBoards = Object.values(PLATFORM_PROFILES).filter((p) => p.category === 'open');

    function getAvailablePinsForRole(profile, role, currentCh) {
      const cap = role === 'I' ? 'DIGITAL_IN' : role === 'Q' ? 'DIGITAL_OUT' : 'ANALOG_IN';
      const usedByOthers = new Set();
      ['I', 'Q', 'A'].forEach((grp) => {
        Object.entries(draftHw.pins[grp] || {}).forEach(([chKey, pinId]) => {
          if (grp === role && Number(chKey) === Number(currentCh)) return;
          if (pinId) usedByOthers.add(pinId);
        });
      });

      return profile.pins
        .filter((pin) => pin.capabilities.includes(cap))
        .map((pin) => ({
          ...pin,
          taken: usedByOthers.has(pin.id),
        }));
    }

    function addPinChannel(role) {
      const p = getPlatformProfile(draftPlatformId);
      const maxForRole = role === 'I'
        ? p.limits.maxDigitalInputs
        : role === 'Q'
          ? p.limits.maxDigitalOutputs
          : p.limits.maxComparators;

      const existingKeys = getSortedChannels(draftHw.pins[role]);
      if (existingKeys.length >= maxForRole) return;
      let nextCh = 1;
      while (existingKeys.includes(nextCh)) nextCh++;

      const candidates = getAvailablePinsForRole(p, role, nextCh).filter((pin) => !pin.taken);
      if (candidates.length === 0) {
        alert(`Não há mais pinos físicos compatíveis disponíveis para adicionar ${role}${nextCh} em ${p.shortName}.`);
        return;
      }
      draftHw.pins[role][nextCh] = candidates[0].id;
      pendingMigrationAudit = null;
      render();
    }

    function removePinChannel(role, ch) {
      const existingKeys = getSortedChannels(draftHw.pins[role]);
      if ((role === 'I' || role === 'Q') && existingKeys.length <= 1) {
        alert(`Mantenha ao menos 1 canal ${role} mapeado.`);
        return;
      }
      delete draftHw.pins[role][ch];
      pendingMigrationAudit = null;
      render();
    }

    function splitPinLabel(label) {
      const match = /^(.+?)\s*\(([^)]+)\)\s*$/.exec(String(label || ''));
      if (!match) return { shortLabel: String(label || ''), detail: '' };
      return { shortLabel: match[1].trim(), detail: match[2].trim() };
    }

    function renderPinGroup(profile, role, title, limit) {
      const channels = getSortedChannels(draftHw.pins[role]);
      const rows = channels.map((ch) => {
        const currentPin = draftHw.pins[role][ch];
        const opts = getAvailablePinsForRole(profile, role, ch);
        const selectedPinMeta = opts.find((o) => o.id === currentPin);
        const selectedParsed = selectedPinMeta ? splitPinLabel(selectedPinMeta.label) : { shortLabel: '', detail: '' };
        const optionsHtml = opts.map((pin) => {
          const disabledAttr = pin.taken ? 'disabled' : '';
          const takenText = pin.taken ? ' (em uso)' : '';
          const { shortLabel } = splitPinLabel(pin.label);
          return `<option value="${pin.id}" ${pin.id === currentPin ? 'selected' : ''} ${disabledAttr}>${shortLabel}${takenText}</option>`;
        }).join('');

        const infoParts = [];
        if (selectedParsed.detail) infoParts.push(selectedParsed.detail);
        if (selectedPinMeta && selectedPinMeta.warning) infoParts.push(`Alerta: ${selectedPinMeta.warning}`);
        const infoTooltip = infoParts.join(' — ');
        const infoBadgeHtml = selectedPinMeta && selectedPinMeta.warning
          ? `<span class="pin-warn-badge" title="${infoTooltip}" aria-label="${infoTooltip}">⚠️</span>`
          : selectedParsed.detail
            ? `<span class="pin-info-badge" title="${infoTooltip}" aria-label="${infoTooltip}">i</span>`
            : '';

        return `
          <div class="pin-row">
            <span class="pin-channel-tag">${role}${ch}</span>
            <select class="pin-select" data-role="${role}" data-ch="${ch}" title="${selectedPinMeta ? selectedPinMeta.label : ''}">
              ${optionsHtml}
            </select>
            ${infoBadgeHtml}
            <button type="button" class="pin-del-btn" data-role="${role}" data-ch="${ch}" title="Remover ${role}${ch}">×</button>
          </div>
        `;
      }).join('');

      const canAdd = channels.length < limit && getAvailablePinsForRole(profile, role, 999).some((o) => !o.taken);

      return `
        <div class="pin-group-card">
          <div class="pin-group-header">
            <span>${title} (${channels.length}/${limit})</span>
            <button type="button" class="pin-add-btn" data-add-role="${role}" ${canAdd ? '' : 'disabled'}>+ ${role}</button>
          </div>
          <div class="pin-group-list">
            ${rows || `<div class="pin-empty">Nenhum canal ${role} mapeado.</div>`}
          </div>
        </div>
      `;
    }

    function render() {
      const profile = getPlatformProfile(draftPlatformId);
      const isManaged = profile.id === 'userver03';

      const modalTitle = mode === 'initial' || mode === 'new'
        ? 'Novo Projeto — Linguagem e Plataforma de Destino'
        : 'Plataforma e Mapeamento de Pinos';

      const cancelLabel = mode === 'initial' ? 'Usar Padrão (GRAFCET · uServer03)' : 'Cancelar';
      const langShortLabel = draftLanguage === 'ladder' ? 'Ladder' : 'GRAFCET';
      const confirmLabel = mode === 'initial' || mode === 'new'
        ? `Iniciar Projeto (${langShortLabel} · ${profile.shortName})`
        : pendingMigrationAudit
          ? `Confirmar Troca e Ajustar Manualmente (${profile.shortName})`
          : `Aplicar ${profile.shortName}`;

      const grafcetLangActive = draftLanguage === 'grafcet' ? 'active' : '';
      const ladderLangActive = draftLanguage === 'ladder' ? 'active' : '';
      const languageSectionHtml = (mode === 'initial' || mode === 'new')
        ? `
          <div class="language-selector-section">
            <div class="section-step-title">1. Escolha a Linguagem de Programação</div>
            <div class="language-category-grid">
              <button type="button" class="platform-cat-card language-card ${grafcetLangActive}" id="card-lang-grafcet">
                <div class="cat-card-top">
                  <span class="cat-badge lang-sfc">IEC 60848 · SFC</span>
                  <span class="cat-tag">Sequencial / Paralelo</span>
                </div>
                <h3>GRAFCET</h3>
                <p>Diagrama de etapas, transições, ações qualificadoras (X/S/R/Z/T) e divergência/convergência AND/OR.</p>
              </button>

              <button type="button" class="platform-cat-card language-card ${ladderLangActive}" id="card-lang-ladder">
                <div class="cat-card-top">
                  <span class="cat-badge lang-ld">IEC 61131-3 · LD</span>
                  <span class="cat-tag">Lógica de Contatos</span>
                </div>
                <h3>Ladder</h3>
                <p>Rungs com contatos NA/NF, ramos em paralelo (OR), bobinas (Normal/Set/Reset/Toggle) e timers.</p>
              </button>
            </div>
          </div>
          <div class="section-step-title">2. Escolha a Plataforma de Destino</div>
        `
        : `
          <div class="project-language-pill">
            Linguagem do projeto atual: <strong>${activeProjectLanguage === 'ladder' ? 'Ladder (IEC 61131-3)' : 'GRAFCET (IEC 60848)'}</strong>
            <span>(definida na criação do projeto)</span>
          </div>
        `;

      const managedCardActive = isManaged ? 'active' : '';
      const openCardActive = !isManaged ? 'active' : '';

      const boardOptionsHtml = openBoards.map((b) =>
        `<option value="${b.id}" ${draftPlatformId === b.id ? 'selected' : ''}>${b.name}</option>`
      ).join('');

      let openBoardDetailHtml = '';
      if (!isManaged) {
        openBoardDetailHtml = `
          <div class="open-board-config">
            <div class="open-board-row">
              <div style="flex:1;">
                <label class="field-lbl">Placa / Microcontrolador (Arquitetura Aberta)</label>
                <select id="open-board-select" class="board-select">${boardOptionsHtml}</select>
              </div>
              <div class="board-specs-pills">
                <span>Máx. Etapas: <b>${profile.limits.maxSteps}</b></span>
                <span>Timers: <b>${profile.limits.maxTimers}</b></span>
                <span>Contadores: <b>${profile.limits.maxCounters}</b></span>
                <span>ADC: <b>${profile.limits.adcBits}b / ${profile.limits.adcVref}V</b></span>
              </div>
            </div>

            <div class="hw-flags-row">
              <label><input type="checkbox" id="hw-input-pullup" ${draftHw.inputMode === 'INPUT_PULLUP' ? 'checked' : ''}> Entradas com <code>INPUT_PULLUP</code> (ativo em LOW)</label>
              <label><input type="checkbox" id="hw-relay-active-low" ${draftHw.relayActiveLow ? 'checked' : ''}> Módulo Relé ativo em nível baixo (<code>LOW</code>)</label>
            </div>

            <div class="pins-grid">
              ${renderPinGroup(profile, 'I', 'Entradas Digitais (I)', profile.limits.maxDigitalInputs)}
              ${renderPinGroup(profile, 'Q', 'Saídas / Relés (Q)', profile.limits.maxDigitalOutputs)}
              ${renderPinGroup(profile, 'A', 'Entradas Analógicas (A)', profile.limits.maxComparators)}
            </div>

            <div class="open-board-note">
              ℹ️ Na versão 1 de código aberto (Wiring/C++), funções de rede Wi-Fi/MQTT (<b>R1–R8</b>) não estão habilitadas — código puro <code>Arduino.h</code> com <code>millis()</code>.
            </div>
          </div>
        `;
      } else {
        openBoardDetailHtml = `
          <div class="userver03-summary-box">
            <div>
              <strong>Recursos fixos da plataforma uServer03 (OficinaBR):</strong>
              <ul>
                <li>Entradas Digitais: <b>I1–I8</b> &nbsp;|&nbsp; Relés/Saídas: <b>Q1–Q8</b> &nbsp;|&nbsp; Analógicas/Comparadores: <b>A1–A8</b> (3.3V)</li>
                <li>Entradas Remotas MQTT integradas: <b>R1–R8</b> &nbsp;|&nbsp; Timers: <b>T1–T16</b> &nbsp;|&nbsp; Contadores: <b>C1–C8</b> &nbsp;|&nbsp; Etapas: até <b>127</b></li>
                <li>Saída <b>BES (code_param.cfg)</b> pronta para interpretador embarcado, sem precisar compilar na Arduino IDE.</li>
              </ul>
            </div>
            <div style="margin-top:8px;">
              <a href="${OFICINABR_URL}" target="_blank" rel="noopener noreferrer" class="oficinabr-link">Conhecer Hardware e Firmware uServer03 na OficinaBR ↗</a>
            </div>
          </div>
        `;
      }

      let migrationPanelHtml = '';
      if (pendingMigrationAudit) {
        const listItems = pendingMigrationAudit.errors.map((err) =>
          `<li><b>[${err.location}]</b> ${err.message}</li>`
        ).join('');
        migrationPanelHtml = `
          <div class="migration-audit-box">
            <div class="migration-audit-title">⚠️ Conflitos detectados para migrar para ${profile.shortName} (${pendingMigrationAudit.errors.length})</div>
            <p class="migration-audit-desc">
              O diagrama atual utiliza recursos fora dos limites ou não mapeados na plataforma de destino. Você pode cancelar ou aplicar a troca e ajustar os itens abaixo manualmente no editor (o botão Compilar ficará bloqueado até resolver):
            </p>
            <ul class="migration-audit-list">${listItems}</ul>
          </div>
        `;
      }

      modal.innerHTML = `
        <div class="platform-modal-header">
          <div>
            <h2>${modalTitle}</h2>
            <p class="platform-modal-sub">${mode === 'initial' || mode === 'new'
              ? 'Selecione a linguagem (GRAFCET ou Ladder) e o hardware alvo para habilitar validadores, simulador e geradores.'
              : 'A plataforma selecionada define as portas I/O, limites de memória, simulador e formatos de geração disponíveis no projeto.'}</p>
          </div>
        </div>

        ${languageSectionHtml}

        <div class="platform-category-grid">
          <button type="button" class="platform-cat-card ${openCardActive}" id="card-cat-open">
            <div class="cat-card-top">
              <span class="cat-badge open">WIRING / C++ · ARD (.ino)</span>
              <span class="cat-tag">Educacional / Standalone</span>
            </div>
            <h3>Arquitetura Aberta (Arduino / ESP12 / ESP32)</h3>
            <p>Gere código C++ didático sem <code>delay()</code> com pinagem definida por você para aprendizado e uso standalone.</p>
          </button>

          <button type="button" class="platform-cat-card ${managedCardActive}" id="card-cat-managed">
            <div class="cat-card-top">
              <span class="cat-badge managed">BES (.cfg) · MQTT NATIVO</span>
              <span class="cat-tag">OficinaBR</span>
            </div>
            <h3>Ecossistema uServer03 (OficinaBR)</h3>
            <p>Firmware e hardware prontos com interpretador BES, Remotas MQTT (R1–R8), 16 Timers e atualização sem recompilar.</p>
          </button>
        </div>

        ${openBoardDetailHtml}
        ${migrationPanelHtml}

        <div class="platform-modal-footer">
          <button type="button" id="platform-cancel-btn" class="modal-btn" style="background:#64748b; color:#fff;">${cancelLabel}</button>
          <button type="button" id="platform-confirm-btn" class="modal-btn" style="background:${pendingMigrationAudit ? '#d97706' : '#2563eb'}; color:#fff; font-weight:600;">${confirmLabel}</button>
        </div>
      `;

      const langGrafcetCard = modal.querySelector('#card-lang-grafcet');
      if (langGrafcetCard) {
        langGrafcetCard.addEventListener('click', () => {
          draftLanguage = 'grafcet';
          render();
        });
      }

      const langLadderCard = modal.querySelector('#card-lang-ladder');
      if (langLadderCard) {
        langLadderCard.addEventListener('click', () => {
          draftLanguage = 'ladder';
          render();
        });
      }

      modal.querySelector('#card-cat-managed').addEventListener('click', () => {
        draftPlatformId = 'userver03';
        draftHw = createDefaultHardwareConfig('userver03');
        pendingMigrationAudit = null;
        render();
      });

      modal.querySelector('#card-cat-open').addEventListener('click', () => {
        if (draftPlatformId === 'userver03') {
          draftPlatformId = currentHw.platformId !== 'userver03' ? currentHw.platformId : 'arduino_nano';
          draftHw = draftPlatformId === currentHw.platformId
            ? cloneHardwareConfig(currentHw)
            : createDefaultHardwareConfig(draftPlatformId);
        }
        pendingMigrationAudit = null;
        render();
      });

      const boardSelect = modal.querySelector('#open-board-select');
      if (boardSelect) {
        boardSelect.addEventListener('change', (e) => {
          draftPlatformId = e.target.value;
          draftHw = draftPlatformId === currentHw.platformId
            ? cloneHardwareConfig(currentHw)
            : createDefaultHardwareConfig(draftPlatformId);
          pendingMigrationAudit = null;
          render();
        });
      }

      const pullupCheck = modal.querySelector('#hw-input-pullup');
      if (pullupCheck) {
        pullupCheck.addEventListener('change', (e) => {
          draftHw.inputMode = e.target.checked ? 'INPUT_PULLUP' : 'INPUT';
        });
      }

      const relayLowCheck = modal.querySelector('#hw-relay-active-low');
      if (relayLowCheck) {
        relayLowCheck.addEventListener('change', (e) => {
          draftHw.relayActiveLow = e.target.checked;
        });
      }

      modal.querySelectorAll('.pin-select').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          const role = e.target.dataset.role;
          const ch = parseInt(e.target.dataset.ch, 10);
          draftHw.pins[role][ch] = e.target.value;
          pendingMigrationAudit = null;
          render();
        });
      });

      modal.querySelectorAll('.pin-add-btn').forEach((btn) => {
        btn.addEventListener('click', () => addPinChannel(btn.dataset.addRole));
      });

      modal.querySelectorAll('.pin-del-btn').forEach((btn) => {
        btn.addEventListener('click', () => removePinChannel(btn.dataset.role, parseInt(btn.dataset.ch, 10)));
      });

      modal.querySelector('#platform-cancel-btn').addEventListener('click', () => {
        overlay.remove();
        if (mode === 'initial') {
          setActiveProjectLanguage('grafcet');
          setActiveHardwareConfig(createDefaultHardwareConfig('userver03'));
          if (typeof root.debouncedSaveDiagram === 'function') root.debouncedSaveDiagram();
        }
      });

      modal.querySelector('#platform-confirm-btn').addEventListener('click', () => {
        const targetProfile = getPlatformProfile(draftPlatformId);

        // Na troca com diagrama preenchido, audita compatibilidade (Fluxo B2)
        if ((mode === 'switch' || mode === 'pins') && !pendingMigrationAudit) {
          try {
            let irToAudit = null;
            if (activeProjectLanguage === 'ladder' && typeof root.buildLadderIR === 'function') {
              const ladderIr = root.buildLadderIR();
              if (ladderIr && Array.isArray(ladderIr.rungs) && ladderIr.rungs.length > 0) {
                irToAudit = ladderIr;
              }
            } else if (
              typeof root.buildGrafcetIR === 'function' &&
              Array.isArray(root.stepsList) &&
              root.stepsList.some((s) => s.type === 'start_step' || s.type === 'active_step')
            ) {
              irToAudit = root.buildGrafcetIR(root.stepsList, { skipStructureValidation: true });
            }

            if (irToAudit) {
              const audit = auditPlatformCompatibility(irToAudit, targetProfile, draftHw);
              if (!audit.compatible) {
                pendingMigrationAudit = audit;
                render();
                return;
              }
            }
          } catch (err) {
            console.warn('Erro durante auditoria de plataforma:', err);
          }
        }

        if (mode === 'initial' || mode === 'new') {
          setActiveProjectLanguage(draftLanguage);
        }
        const saved = setActiveHardwareConfig(draftHw);
        overlay.remove();
        if (typeof root.debouncedSaveDiagram === 'function') root.debouncedSaveDiagram();
        if (typeof root.showToast === 'function') {
          const langPrefix = (mode === 'initial' || mode === 'new')
            ? `${draftLanguage === 'ladder' ? 'Ladder' : 'GRAFCET'} · `
            : '';
          const msg = pendingMigrationAudit
            ? `Plataforma alterada para ${targetProfile.shortName}. Ajuste os itens sinalizados no editor.`
            : `Projeto configurado: ${langPrefix}${targetProfile.shortName}`;
          root.showToast(msg, 3200);
        }
        if (onConfirm) onConfirm(saved);
      });
    }

    render();
  }

  // Expor para navegador e testes Node/CommonJS
  root.OFICINABR_URL = OFICINABR_URL;
  root.PLATFORM_PROFILES = PLATFORM_PROFILES;
  root.getPlatformProfile = getPlatformProfile;
  root.createDefaultHardwareConfig = createDefaultHardwareConfig;
  root.getActiveProjectLanguage = getActiveProjectLanguage;
  root.setActiveProjectLanguage = setActiveProjectLanguage;
  root.getActiveHardwareConfig = getActiveHardwareConfig;
  root.setActiveHardwareConfig = setActiveHardwareConfig;
  root.getActivePlatformProfile = getActivePlatformProfile;
  root.getEffectiveChannels = getEffectiveChannels;
  root.validateTokenForPlatform = validateTokenForPlatform;
  root.auditPlatformCompatibility = auditPlatformCompatibility;
  root.getCurrentPlatformAudit = getCurrentPlatformAudit;
  root.updatePlatformToolbarUI = updatePlatformToolbarUI;
  root.showOficinaBrModal = showOficinaBrModal;
  root.showPlatformModal = showPlatformModal;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      OFICINABR_URL,
      PLATFORM_PROFILES,
      getPlatformProfile,
      createDefaultHardwareConfig,
      getActiveProjectLanguage,
      setActiveProjectLanguage,
      getActiveHardwareConfig,
      setActiveHardwareConfig,
      getActivePlatformProfile,
      getEffectiveChannels,
      validateTokenForPlatform,
      auditPlatformCompatibility,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
