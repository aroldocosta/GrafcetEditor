(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  function __accessProp(key) {
    return this[key];
  }
  var __toCommonJS = (from) => {
    var entry = (__moduleCache ??= new WeakMap).get(from), desc;
    if (entry)
      return entry;
    entry = __defProp({}, "__esModule", { value: true });
    if (from && typeof from === "object" || typeof from === "function") {
      for (var key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(entry, key))
          __defProp(entry, key, {
            get: __accessProp.bind(from, key),
            enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
          });
    }
    __moduleCache.set(from, entry);
    return entry;
  };
  var __moduleCache;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // packages/core/src/browser.ts
  var exports_browser = {};
  __export(exports_browser, {
    ArduinoGenerator: () => ArduinoGenerator,
    CodeGeneratorRegistry: () => CodeGeneratorRegistry,
    ExpressionEvaluator: () => ExpressionEvaluator,
    GrafcetSimulatorEngine: () => GrafcetSimulatorEngine,
    GrafcetStructureValidator: () => GrafcetStructureValidator,
    LadderSimulatorEngine: () => LadderSimulatorEngine,
    LadderValidator: () => LadderValidator,
    OFICINABR_URL: () => OFICINABR_URL,
    PLATFORM_PROFILES: () => PLATFORM_PROFILES,
    PlatformRegistry: () => PlatformRegistry,
    ReceptivityValidator: () => ReceptivityValidator,
    Userver03Generator: () => Userver03Generator,
    auditPlatformCompatibility: () => auditPlatformCompatibility,
    collectOperandsFromLadderNode: () => collectOperandsFromLadderNode,
    createDefaultHardwareConfig: () => createDefaultHardwareConfig,
    getEffectiveChannels: () => getEffectiveChannels,
    getSortedChannels: () => getSortedChannels,
    isLadderIR: () => isLadderIR,
    ladderNodeToBesExpression: () => ladderNodeToBesExpression,
    ladderNodeToCppExpression: () => ladderNodeToCppExpression,
    ladderNodeToEvalExpression: () => ladderNodeToEvalExpression
  });

  // packages/core/src/index.ts
  var exports_src = {};
  __export(exports_src, {
    ArduinoGenerator: () => ArduinoGenerator,
    CodeGeneratorRegistry: () => CodeGeneratorRegistry,
    ExpressionEvaluator: () => ExpressionEvaluator,
    GrafcetSimulatorEngine: () => GrafcetSimulatorEngine,
    GrafcetStructureValidator: () => GrafcetStructureValidator,
    LadderSimulatorEngine: () => LadderSimulatorEngine,
    LadderValidator: () => LadderValidator,
    OFICINABR_URL: () => OFICINABR_URL,
    PLATFORM_PROFILES: () => PLATFORM_PROFILES,
    PlatformRegistry: () => PlatformRegistry,
    ReceptivityValidator: () => ReceptivityValidator,
    Userver03Generator: () => Userver03Generator,
    auditPlatformCompatibility: () => auditPlatformCompatibility,
    collectOperandsFromLadderNode: () => collectOperandsFromLadderNode,
    createDefaultHardwareConfig: () => createDefaultHardwareConfig,
    getEffectiveChannels: () => getEffectiveChannels,
    getSortedChannels: () => getSortedChannels,
    isLadderIR: () => isLadderIR,
    ladderNodeToBesExpression: () => ladderNodeToBesExpression,
    ladderNodeToCppExpression: () => ladderNodeToCppExpression,
    ladderNodeToEvalExpression: () => ladderNodeToEvalExpression
  });
  // packages/core/src/ir/LadderIR.ts
  function isLadderIR(ir) {
    if (!ir || typeof ir !== "object")
      return false;
    const candidate = ir;
    return candidate.language === "ladder" || Array.isArray(candidate.rungs);
  }
  function ladderNodeToBesExpression(node, compareAliasResolver) {
    if (!node)
      return "1";
    switch (node.kind) {
      case "constant":
        return node.value ? "1" : "0";
      case "contact": {
        const token = (node.operand || "").trim().toUpperCase();
        if (!token)
          return "1";
        return node.variant === "NC" ? `!${token}` : token;
      }
      case "compare": {
        if (compareAliasResolver) {
          return compareAliasResolver(node);
        }
        return `A${Number(node.analogId) || 1}`;
      }
      case "series": {
        const items = (node.items || []).filter(Boolean);
        if (items.length === 0)
          return "1";
        const parts = items.map((child) => {
          const expr = ladderNodeToBesExpression(child, compareAliasResolver);
          return child.kind === "parallel" && (child.branches?.length || 0) > 1 ? `(${expr})` : expr;
        });
        return parts.join("*");
      }
      case "parallel": {
        const branches = (node.branches || []).filter(Boolean);
        if (branches.length === 0)
          return "0";
        return branches.map((child) => ladderNodeToBesExpression(child, compareAliasResolver)).join("+");
      }
    }
  }
  function ladderNodeToCppExpression(node) {
    if (!node)
      return "true";
    switch (node.kind) {
      case "constant":
        return node.value ? "true" : "false";
      case "contact": {
        const raw = (node.operand || "").trim().toUpperCase();
        const match = raw.match(/^([IEQMTCAR])(\d+)$/);
        if (!match)
          return "false";
        const prefix = match[1] === "E" ? "I" : match[1] === "X" ? "M" : match[1];
        const ch = parseInt(match[2], 10);
        const expr = `${prefix}[${ch}]`;
        return node.variant === "NC" ? `!${expr}` : expr;
      }
      case "compare": {
        const ch = Number(node.analogId) || 1;
        const op = node.operator || ">=";
        const val = Number(node.value ?? 0);
        return `(A_volts[${ch}] ${op} ${val}f)`;
      }
      case "series": {
        const items = (node.items || []).filter(Boolean);
        if (items.length === 0)
          return "true";
        const parts = items.map((child) => {
          const expr = ladderNodeToCppExpression(child);
          return child.kind === "parallel" && (child.branches?.length || 0) > 1 ? `(${expr})` : expr;
        });
        return parts.join(" && ");
      }
      case "parallel": {
        const branches = (node.branches || []).filter(Boolean);
        if (branches.length === 0)
          return "false";
        return branches.map((child) => ladderNodeToCppExpression(child)).join(" || ");
      }
    }
  }
  function ladderNodeToEvalExpression(node) {
    if (!node)
      return "1";
    switch (node.kind) {
      case "constant":
        return node.value ? "1" : "0";
      case "contact": {
        const token = (node.operand || "").trim().toUpperCase();
        if (!token)
          return "1";
        return node.variant === "NC" ? `!${token}` : token;
      }
      case "compare": {
        const ch = Number(node.analogId) || 1;
        const op = node.operator || ">=";
        const val = Number(node.value ?? 0);
        return `A${ch} ${op} ${val}`;
      }
      case "series": {
        const items = (node.items || []).filter(Boolean);
        if (items.length === 0)
          return "1";
        const parts = items.map((child) => {
          const expr = ladderNodeToEvalExpression(child);
          return child.kind === "parallel" && (child.branches?.length || 0) > 1 ? `(${expr})` : expr;
        });
        return parts.join("*");
      }
      case "parallel": {
        const branches = (node.branches || []).filter(Boolean);
        if (branches.length === 0)
          return "0";
        return branches.map((child) => ladderNodeToEvalExpression(child)).join("+");
      }
    }
  }
  function collectOperandsFromLadderNode(node, acc = []) {
    if (!node)
      return acc;
    switch (node.kind) {
      case "contact":
        if (node.operand)
          acc.push(node.operand.trim().toUpperCase());
        break;
      case "compare":
        acc.push(`A${Number(node.analogId) || 1}`);
        break;
      case "series":
        (node.items || []).forEach((child) => collectOperandsFromLadderNode(child, acc));
        break;
      case "parallel":
        (node.branches || []).forEach((child) => collectOperandsFromLadderNode(child, acc));
        break;
    }
    return acc;
  }
  // packages/core/src/platforms/PlatformProfile.ts
  var OFICINABR_URL = "https://www.oficinabr.com.br";
  function createSerialBankPins(prefix, count, caps) {
    const list = [];
    for (let i = 1;i <= count; i++) {
      list.push({
        id: `${prefix}${i}`,
        label: `${prefix}${i}`,
        capabilities: [...caps],
        pullupSupported: true
      });
    }
    return list;
  }
  var PLATFORM_PROFILES = {
    userver03: {
      id: "userver03",
      name: "uServer03 (Firmware OficinaBR)",
      shortName: "uServer03 (BES)",
      architecture: "managed",
      category: "managed",
      description: "Hardware/Firmware industrial com interpretador BES embutido, E/S fixas, Remotas MQTT (R1-R8) e atualização OTA sem recompilar.",
      supportsBES: true,
      supportsARD: false,
      requiresPinConfig: false,
      defaultInputMode: "INPUT_PULLUP",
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
        adcVref: 3.3
      },
      pins: [
        ...createSerialBankPins("I", 8, ["DIGITAL_IN"]),
        ...createSerialBankPins("Q", 8, ["DIGITAL_OUT"]),
        ...createSerialBankPins("A", 8, ["ANALOG_IN"])
      ],
      defaultPins: {
        I: { 1: "I1", 2: "I2", 3: "I3", 4: "I4", 5: "I5", 6: "I6", 7: "I7", 8: "I8" },
        Q: { 1: "Q1", 2: "Q2", 3: "Q3", 4: "Q4", 5: "Q5", 6: "Q6", 7: "Q7", 8: "Q8" },
        A: { 1: "A1", 2: "A2", 3: "A3", 4: "A4", 5: "A5", 6: "A6", 7: "A7", 8: "A8" }
      }
    },
    arduino_nano: {
      id: "arduino_nano",
      name: "Arduino Nano / Uno (ATmega328P)",
      shortName: "Arduino Nano/Uno",
      architecture: "avr",
      category: "open",
      description: "Placa didática AVR 5V (12 GPIOs digitais seguras D2-D13 + A0-A7, 2 KB SRAM). Ideal para ensino e prototipagem standalone.",
      supportsBES: false,
      supportsARD: true,
      requiresPinConfig: true,
      defaultInputMode: "INPUT_PULLUP",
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
        adcVref: 5
      },
      pins: [
        ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((p) => ({
          id: String(p),
          label: `D${p}`,
          capabilities: ["DIGITAL_IN", "DIGITAL_OUT"],
          pullupSupported: true
        })),
        ...[0, 1, 2, 3, 4, 5].map((a) => ({
          id: `A${a}`,
          label: `A${a} (Analog / D${14 + a})`,
          capabilities: ["DIGITAL_IN", "DIGITAL_OUT", "ANALOG_IN"],
          pullupSupported: true
        })),
        { id: "A6", label: "A6 (Somente Analógica - Nano)", capabilities: ["ANALOG_IN"], pullupSupported: false },
        { id: "A7", label: "A7 (Somente Analógica - Nano)", capabilities: ["ANALOG_IN"], pullupSupported: false }
      ],
      defaultPins: {
        I: { 1: "2", 2: "3", 3: "4", 4: "5" },
        Q: { 1: "6", 2: "7", 3: "8", 4: "9" },
        A: { 1: "A0" }
      }
    },
    arduino_mega: {
      id: "arduino_mega",
      name: "Arduino Mega 2560 (ATmega2560)",
      shortName: "Arduino Mega",
      architecture: "avr",
      category: "open",
      description: "Placa AVR 5V expandida com ampla disponibilidade de E/S digitais, 16 entradas analógicas e 8 KB de SRAM.",
      supportsBES: false,
      supportsARD: true,
      requiresPinConfig: true,
      defaultInputMode: "INPUT_PULLUP",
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
        adcVref: 5
      },
      pins: [
        ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37].map((p) => ({
          id: String(p),
          label: `D${p}`,
          capabilities: ["DIGITAL_IN", "DIGITAL_OUT"],
          pullupSupported: true
        })),
        ...Array.from({ length: 12 }, (_, a) => ({
          id: `A${a}`,
          label: `A${a} (Analog / D${54 + a})`,
          capabilities: ["DIGITAL_IN", "DIGITAL_OUT", "ANALOG_IN"],
          pullupSupported: true
        }))
      ],
      defaultPins: {
        I: { 1: "22", 2: "23", 3: "24", 4: "25", 5: "26", 6: "27" },
        Q: { 1: "30", 2: "31", 3: "32", 4: "33", 5: "34", 6: "35" },
        A: { 1: "A0", 2: "A1" }
      }
    },
    esp8266_esp12: {
      id: "esp8266_esp12",
      name: "ESP-12 / NodeMCU (ESP8266)",
      shortName: "ESP-12 (ESP8266)",
      architecture: "esp8266",
      category: "open",
      description: "Módulo 3.3V compacto com GPIOs seguros reduzidos (~8 pinos úteis) e 1 único canal analógico (A0).",
      supportsBES: false,
      supportsARD: true,
      requiresPinConfig: true,
      defaultInputMode: "INPUT_PULLUP",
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
        adcVref: 3.3
      },
      pins: [
        { id: "4", label: "GPIO4 (D2)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true },
        { id: "5", label: "GPIO5 (D1)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true },
        { id: "12", label: "GPIO12 (D6)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true },
        { id: "13", label: "GPIO13 (D7)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true },
        { id: "14", label: "GPIO14 (D5)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true },
        { id: "16", label: "GPIO16 (D0 - Sem pull-up)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: false, warning: "Sem resistor pull-up interno" },
        { id: "2", label: "GPIO2 (D4 - Boot / LED)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true, warning: "Pino de boot (evite puxar para LOW)" },
        { id: "0", label: "GPIO0 (D3 - Boot Flash)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true, warning: "Pino de boot (LOW entra em modo flash)" },
        { id: "15", label: "GPIO15 (D8 - Boot Pull-down)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: false, warning: "Deve iniciar em LOW no boot" },
        { id: "A0", label: "A0 (ADC único)", capabilities: ["ANALOG_IN"], pullupSupported: false }
      ],
      defaultPins: {
        I: { 1: "4", 2: "5", 3: "12" },
        Q: { 1: "13", 2: "14", 3: "16" },
        A: { 1: "A0" }
      }
    },
    esp32_devkit: {
      id: "esp32_devkit",
      name: "ESP32 DevKit (Dual Core 3.3V)",
      shortName: "ESP32 DevKit",
      architecture: "esp32",
      category: "open",
      description: "Placa 3.3V de alto desempenho com ADC de 12 bits, ampla memória para etapas e GPIOs dedicados (34-39 input-only).",
      supportsBES: false,
      supportsARD: true,
      requiresPinConfig: true,
      defaultInputMode: "INPUT_PULLUP",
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
        adcVref: 3.3
      },
      pins: [
        ...[4, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27].map((p) => ({
          id: String(p),
          label: `GPIO${p}`,
          capabilities: ["DIGITAL_IN", "DIGITAL_OUT"],
          pullupSupported: true
        })),
        { id: "32", label: "GPIO32 (ADC1_CH4)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT", "ANALOG_IN"], pullupSupported: true },
        { id: "33", label: "GPIO33 (ADC1_CH5)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT", "ANALOG_IN"], pullupSupported: true },
        { id: "34", label: "GPIO34 (Input-Only / ADC1)", capabilities: ["DIGITAL_IN", "ANALOG_IN"], pullupSupported: false, warning: "Somente entrada (sem pull-up interno)" },
        { id: "35", label: "GPIO35 (Input-Only / ADC1)", capabilities: ["DIGITAL_IN", "ANALOG_IN"], pullupSupported: false, warning: "Somente entrada (sem pull-up interno)" },
        { id: "36", label: "GPIO36 / VP (Input-Only / ADC1)", capabilities: ["DIGITAL_IN", "ANALOG_IN"], pullupSupported: false, warning: "Somente entrada (sem pull-up interno)" },
        { id: "39", label: "GPIO39 / VN (Input-Only / ADC1)", capabilities: ["DIGITAL_IN", "ANALOG_IN"], pullupSupported: false, warning: "Somente entrada (sem pull-up interno)" },
        { id: "2", label: "GPIO2 (Boot / LED interno)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true, warning: "Pino de boot" },
        { id: "15", label: "GPIO15 (Boot Strap)", capabilities: ["DIGITAL_IN", "DIGITAL_OUT"], pullupSupported: true, warning: "Pino de boot" }
      ],
      defaultPins: {
        I: { 1: "32", 2: "33", 3: "34", 4: "35" },
        Q: { 1: "16", 2: "17", 3: "18", 4: "19" },
        A: { 1: "36", 2: "39" }
      }
    }
  };

  class PlatformRegistry {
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
  function createDefaultHardwareConfig(platformId = "userver03") {
    const profile = PlatformRegistry.get(platformId);
    return {
      platformId: profile.id,
      inputMode: profile.defaultInputMode,
      relayActiveLow: profile.defaultRelayActiveLow,
      pins: {
        I: { ...profile.defaultPins.I },
        Q: { ...profile.defaultPins.Q },
        A: { ...profile.defaultPins.A }
      }
    };
  }
  function getSortedChannels(pinMap) {
    if (!pinMap)
      return [];
    return Object.keys(pinMap).map((k) => parseInt(k, 10)).filter((n) => !isNaN(n) && n > 0 && Boolean(pinMap[n])).sort((a, b) => a - b);
  }
  function getEffectiveChannels(profile, hardware) {
    const activePins = hardware?.pins || profile.defaultPins;
    if (!profile.requiresPinConfig) {
      return {
        I: Array.from({ length: profile.limits.maxDigitalInputs }, (_, i) => i + 1),
        Q: Array.from({ length: profile.limits.maxDigitalOutputs }, (_, i) => i + 1),
        A: Array.from({ length: profile.limits.maxComparators }, (_, i) => i + 1),
        R: Array.from({ length: profile.limits.maxRemoteInputs }, (_, i) => i + 1),
        T: Array.from({ length: profile.limits.maxTimers }, (_, i) => i + 1),
        C: Array.from({ length: profile.limits.maxCounters }, (_, i) => i + 1),
        M: Array.from({ length: profile.limits.maxMemories }, (_, i) => i + 1)
      };
    }
    const mappedAnalog = getSortedChannels(activePins.A);
    const compCount = mappedAnalog.length > 0 ? Math.max(profile.limits.maxComparators, ...mappedAnalog) : profile.limits.maxComparators;
    return {
      I: getSortedChannels(activePins.I),
      Q: getSortedChannels(activePins.Q),
      A: mappedAnalog,
      R: Array.from({ length: profile.limits.maxRemoteInputs }, (_, i) => i + 1),
      T: Array.from({ length: profile.limits.maxTimers }, (_, i) => i + 1),
      C: Array.from({ length: profile.limits.maxCounters }, (_, i) => i + 1),
      M: Array.from({ length: profile.limits.maxMemories }, (_, i) => i + 1),
      maxComparatorsCount: compCount
    };
  }
  function auditPlatformCompatibility(ir, targetProfile, targetHardware) {
    const issues = [];
    const effectiveHardware = targetHardware || ir.hardware || createDefaultHardwareConfig(targetProfile.id);
    const channels = getEffectiveChannels(targetProfile, effectiveHardware);
    const ladderMode = isLadderIR(ir);
    const grafcetIr = ladderMode ? null : ir;
    const ladderIr = ladderMode ? ir : null;
    const steps = grafcetIr?.steps || [];
    const transitions = grafcetIr?.transitions || [];
    if (!ladderMode) {
      if (steps.length > targetProfile.limits.maxSteps) {
        issues.push({
          severity: "error",
          code: "MAX_STEPS_EXCEEDED",
          location: "Diagrama",
          message: `O diagrama possui ${steps.length} etapas, excedendo o limite de ${targetProfile.limits.maxSteps} da plataforma ${targetProfile.shortName}.`
        });
      }
      for (const step of steps) {
        if (step.id > targetProfile.limits.maxSteps) {
          issues.push({
            severity: "error",
            code: "STEP_ID_EXCEEDED",
            location: `Etapa ${step.id}`,
            message: `Número da Etapa ${step.id} ultrapassa o máximo (${targetProfile.limits.maxSteps}) da plataforma ${targetProfile.shortName}.`
          });
        }
      }
    }
    if (targetProfile.requiresPinConfig) {
      const usedNonAnalogPins = new Map;
      const checkUnique = (pinId, owner) => {
        if (!pinId)
          return;
        if (usedNonAnalogPins.has(pinId)) {
          issues.push({
            severity: "error",
            code: "DUPLICATE_PIN",
            location: "Pinagem",
            message: `Pino físico ${pinId} atribuído simultaneamente para ${usedNonAnalogPins.get(pinId)} e ${owner}.`
          });
        } else {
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
      if (!tok || tok === "0" || tok === "1")
        return;
      const match = tok.match(/^([A-Z]+)(\d+)$/);
      if (!match)
        return;
      const prefix = match[1];
      const ch = parseInt(match[2], 10);
      if (prefix === "I" || prefix === "E") {
        if (targetProfile.requiresPinConfig) {
          if (!channels.I.includes(ch)) {
            issues.push({
              severity: "error",
              code: "UNMAPPED_INPUT",
              location,
              message: `Entrada ${tok} não possui pino mapeado em ${targetProfile.shortName}.`
            });
          }
        } else if (ch < 1 || ch > targetProfile.limits.maxDigitalInputs) {
          issues.push({
            severity: "error",
            code: "INPUT_OUT_OF_RANGE",
            location,
            message: `Entrada ${tok} fora do limite (I1-I${targetProfile.limits.maxDigitalInputs}).`
          });
        }
      } else if (prefix === "Q") {
        if (targetProfile.requiresPinConfig) {
          if (!channels.Q.includes(ch)) {
            issues.push({
              severity: "error",
              code: "UNMAPPED_OUTPUT",
              location,
              message: `Saída ${tok} não possui pino mapeado em ${targetProfile.shortName}.`
            });
          }
        } else if (ch < 1 || ch > targetProfile.limits.maxDigitalOutputs) {
          issues.push({
            severity: "error",
            code: "OUTPUT_OUT_OF_RANGE",
            location,
            message: `Saída ${tok} fora do limite (Q1-Q${targetProfile.limits.maxDigitalOutputs}).`
          });
        }
      } else if (prefix === "R") {
        if (targetProfile.limits.maxRemoteInputs === 0) {
          issues.push({
            severity: "error",
            code: "REMOTE_UNSUPPORTED",
            location,
            message: `Entrada Remota ${tok} (MQTT) é exclusiva da plataforma uServer03 e não está disponível em ${targetProfile.shortName}.`
          });
        } else if (ch < 1 || ch > targetProfile.limits.maxRemoteInputs) {
          issues.push({
            severity: "error",
            code: "REMOTE_OUT_OF_RANGE",
            location,
            message: `Remota ${tok} fora do limite (R1-R${targetProfile.limits.maxRemoteInputs}).`
          });
        }
      } else if (prefix === "M" || prefix === "X") {
        if (ch < 1 || ch > targetProfile.limits.maxMemories) {
          issues.push({
            severity: "error",
            code: "MEMORY_OUT_OF_RANGE",
            location,
            message: `Memória/Etapa ${tok} fora do limite (M1-M${targetProfile.limits.maxMemories}).`
          });
        }
      } else if (prefix === "T") {
        if (ch < 1 || ch > targetProfile.limits.maxTimers) {
          issues.push({
            severity: "error",
            code: "TIMER_OUT_OF_RANGE",
            location,
            message: `Temporizador ${tok} fora do limite (T1-T${targetProfile.limits.maxTimers}).`
          });
        }
      } else if (prefix === "C") {
        if (ch < 1 || ch > targetProfile.limits.maxCounters) {
          issues.push({
            severity: "error",
            code: "COUNTER_OUT_OF_RANGE",
            location,
            message: `Contador ${tok} fora do limite (C1-C${targetProfile.limits.maxCounters}).`
          });
        }
      } else if (prefix === "A") {
        if (targetProfile.requiresPinConfig) {
          const hasAnalogPins = channels.A.length > 0;
          const maxComp = Math.max(targetProfile.limits.maxComparators, ...channels.A.length ? channels.A : [0]);
          if (!hasAnalogPins || ch < 1 || ch > maxComp) {
            issues.push({
              severity: "error",
              code: "ANALOG_UNMAPPED",
              location,
              message: `Comparador analógico ${tok} exige ao menos uma porta analógica mapeada em ${targetProfile.shortName}.`
            });
          }
        } else if (ch < 1 || ch > targetProfile.limits.maxComparators) {
          issues.push({
            severity: "error",
            code: "ANALOG_OUT_OF_RANGE",
            location,
            message: `Comparador ${tok} fora do limite (A1-A${targetProfile.limits.maxComparators}).`
          });
        }
      }
    };
    if (ladderIr) {
      for (const rung of ladderIr.rungs || []) {
        const rungLoc = `Rung ${rung.id}`;
        const inputTokens = collectOperandsFromLadderNode(rung.expression);
        for (const tok of inputTokens) {
          checkToken(tok, rungLoc);
        }
        for (const out of rung.outputs || []) {
          if (out.kind === "coil") {
            checkToken(`${out.resourceType}${out.channel}`, `${rungLoc} (${out.resourceType}${out.channel})`);
          } else if (out.kind === "timer") {
            checkToken(`T${out.timerId}`, `${rungLoc} (T${out.timerId})`);
          } else if (out.kind === "counter") {
            checkToken(`C${out.counterId}`, `${rungLoc} (C${out.counterId})`);
          }
        }
      }
    } else {
      for (const step of steps) {
        for (const action of step.actions || []) {
          const qual = (action.qualifier || action.type || "X").toUpperCase();
          let res = (action.resourceType || "Q").toUpperCase();
          let ch = Number(action.channel) || 1;
          if (action.target && !action.resourceType) {
            const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
            if (m) {
              res = m[1].toUpperCase();
              ch = parseInt(m[2], 10);
            }
          }
          if (qual === "T")
            res = "T";
          const loc = `Etapa ${step.id} (${qual}${res}${ch})`;
          checkToken(`${res}${ch}`, loc);
          if (res === "A") {
            const port = Number(action.port) || ch;
            if (targetProfile.requiresPinConfig && !channels.A.includes(port)) {
              issues.push({
                severity: "error",
                code: "ANALOG_PORT_UNMAPPED",
                location: loc,
                message: `Comparador A${ch} aponta para porta analógica A${port} não mapeada em ${targetProfile.shortName}.`
              });
            }
            if (action.preset !== undefined && Number(action.preset) > targetProfile.limits.adcVref) {
              issues.push({
                severity: "warning",
                code: "ADC_VREF_EXCEEDED",
                location: loc,
                message: `Preset do comparador A${ch} (${action.preset}V) excede a referência ADC de ${targetProfile.limits.adcVref}V da placa ${targetProfile.shortName}.`
              });
            }
          }
        }
      }
      for (const trans of transitions) {
        const raw = (trans.receptivity || "").trim();
        if (!raw)
          continue;
        const normalized = raw.replace(/\s+/g, "").replace(/AND/gi, "*").replace(/&&/g, "*").replace(/OR/gi, "+").replace(/\|\|/g, "+").replace(/NOT/gi, "!").replace(/~/g, "!");
        const tokens = normalized.match(/([a-zA-Z]+\d+)/g) || [];
        const loc = `Transição ${trans.fromSteps.join(",")} → ${trans.toSteps.join(",")}`;
        for (const tok of tokens) {
          checkToken(tok, loc);
        }
      }
    }
    const uniqueMap = new Map;
    for (const issue of issues) {
      const k = `${issue.severity}|${issue.code}|${issue.location}|${issue.message}`;
      if (!uniqueMap.has(k))
        uniqueMap.set(k, issue);
    }
    const deduped = Array.from(uniqueMap.values());
    const errors = deduped.filter((i) => i.severity === "error");
    const warnings = deduped.filter((i) => i.severity === "warning");
    return {
      compatible: errors.length === 0,
      errors,
      warnings,
      issues: deduped
    };
  }
  // packages/core/src/generator/CodeGeneratorRegistry.ts
  class CodeGeneratorRegistry {
    static generators = new Map;
    static register(generator) {
      this.generators.set(generator.targetId, generator);
    }
    static get(targetId) {
      return this.generators.get(targetId);
    }
    static list() {
      return Array.from(this.generators.values()).map((g) => ({
        targetId: g.targetId,
        name: g.name,
        fileExtension: g.fileExtension
      }));
    }
    static generate(targetId, ir) {
      const generator = this.get(targetId);
      if (!generator) {
        throw new Error(`Code generator target '${targetId}' is not registered.`);
      }
      return generator.generate(ir);
    }
  }
  // packages/core/src/validator/ReceptivityValidator.ts
  class ReceptivityValidator {
    static HARDWARE_PATTERN = /^(I[1-8]|E[1-8]|Q[1-8]|R[1-8]|M([1-9]|[1-9][0-9]|1[0-1][0-9]|12[0-8])|X([1-9]|[1-9][0-9]|1[0-1][0-9]|12[0-8])|T([1-9]|1[0-6])|C[1-8]|A[1-8]|1|0)$/i;
    static normalize(expression) {
      if (!expression)
        return "";
      return expression.replace(/\s+/g, "").replace(/AND/gi, "*").replace(/&&/g, "*").replace(/OR/gi, "+").replace(/\|\|/g, "+").replace(/NOT/gi, "!").replace(/~/g, "!");
    }
    static validateTokenForPlatform(token, profile, hardware) {
      const upper = token.toUpperCase();
      if (upper === "0" || upper === "1")
        return null;
      const m = upper.match(/^([A-Z]+)(\d+)$/);
      if (!m) {
        return `Identificador '${token}' inválido.`;
      }
      const prefix = m[1];
      const ch = parseInt(m[2], 10);
      const channels = getEffectiveChannels(profile, hardware);
      switch (prefix) {
        case "I":
        case "E":
          if (profile.requiresPinConfig) {
            return channels.I.includes(ch) ? null : `Entrada '${upper}' não está mapeada na pinagem atual (${profile.shortName}).`;
          }
          return ch >= 1 && ch <= profile.limits.maxDigitalInputs ? null : `Identificador '${token}' fora do limite de entradas (I1-I${profile.limits.maxDigitalInputs}).`;
        case "Q":
          if (profile.requiresPinConfig) {
            return channels.Q.includes(ch) ? null : `Saída '${upper}' não está mapeada na pinagem atual (${profile.shortName}).`;
          }
          return ch >= 1 && ch <= profile.limits.maxDigitalOutputs ? null : `Identificador '${token}' fora do limite de saídas (Q1-Q${profile.limits.maxDigitalOutputs}).`;
        case "R":
          if (profile.limits.maxRemoteInputs === 0) {
            return `Remota '${upper}' (MQTT) é exclusiva da plataforma uServer03 e não está disponível em ${profile.shortName}.`;
          }
          return ch >= 1 && ch <= profile.limits.maxRemoteInputs ? null : `Identificador '${token}' fora do limite de remotas (R1-R${profile.limits.maxRemoteInputs}).`;
        case "M":
        case "X":
          return ch >= 1 && ch <= profile.limits.maxMemories ? null : `Identificador '${token}' fora do limite de memórias (M1-M${profile.limits.maxMemories}).`;
        case "T":
          return ch >= 1 && ch <= profile.limits.maxTimers ? null : `Identificador '${token}' fora do limite de temporizadores (T1-T${profile.limits.maxTimers}).`;
        case "C":
          return ch >= 1 && ch <= profile.limits.maxCounters ? null : `Identificador '${token}' fora do limite de contadores (C1-C${profile.limits.maxCounters}).`;
        case "A":
          if (profile.requiresPinConfig) {
            if (channels.A.length === 0) {
              return `Comparador '${upper}' indisponível: nenhuma entrada analógica mapeada em ${profile.shortName}.`;
            }
            const maxA = Math.max(profile.limits.maxComparators, ...channels.A);
            return ch >= 1 && ch <= maxA ? null : `Identificador '${token}' fora do limite de comparadores analógicos (A1-A${maxA}).`;
          }
          return ch >= 1 && ch <= profile.limits.maxComparators ? null : `Identificador '${token}' fora do limite de comparadores (A1-A${profile.limits.maxComparators}).`;
        default:
          return `Identificador '${token}' desconhecido ou não suportado em ${profile.shortName}.`;
      }
    }
    static validate(expression, profile, hardware) {
      const errors = [];
      if (!expression || expression.trim() === "") {
        return {
          isValid: true,
          normalizedExpression: "1",
          tokens: ["1"],
          errors: []
        };
      }
      const activeProfile = profile || PlatformRegistry.get(hardware?.platformId || "userver03");
      const normalized = this.normalize(expression);
      const rawTokens = normalized.match(/([a-zA-Z]+\d+|\d+|[+*!()])/g) || [];
      const fullReconstructed = rawTokens.join("");
      if (fullReconstructed !== normalized) {
        errors.push(`Expressão contém caracteres ou símbolos inválidos.`);
      }
      const validatedTokens = [];
      for (const token of rawTokens) {
        if (/^[+*!()]$/.test(token)) {
          validatedTokens.push(token);
        } else {
          const tokenErr = this.validateTokenForPlatform(token, activeProfile, hardware);
          if (tokenErr) {
            errors.push(tokenErr);
          } else {
            validatedTokens.push(token.toUpperCase());
          }
        }
      }
      let parenDepth = 0;
      for (const token of rawTokens) {
        if (token === "(")
          parenDepth++;
        if (token === ")")
          parenDepth--;
        if (parenDepth < 0) {
          errors.push(`Parêntese de fechamento ')' sem parêntese de abertura '(' prévio.`);
          break;
        }
      }
      if (parenDepth > 0) {
        errors.push(`Há ${parenDepth} parêntese(s) '(' não fechado(s).`);
      }
      for (let i = 0;i < rawTokens.length - 1; i++) {
        const current = rawTokens[i];
        const next = rawTokens[i + 1];
        if (/^[+*]$/.test(current) && /^[+*]$/.test(next)) {
          errors.push(`Operadores consecutivos inválidos: '${current}${next}'.`);
        }
      }
      const isValid = errors.length === 0;
      return {
        isValid,
        normalizedExpression: normalized,
        tokens: validatedTokens,
        errors
      };
    }
  }

  // packages/core/src/validator/LadderValidator.ts
  class LadderValidator {
    static validate(ir, profile, hardware) {
      const errors = [];
      const warnings = [];
      const activeProfile = profile || PlatformRegistry.get(hardware?.platformId || ir.hardware?.platformId || "userver03");
      const activeHardware = hardware || ir.hardware;
      if (!ir.rungs || ir.rungs.length === 0) {
        errors.push("O diagrama Ladder deve possuir ao menos 1 rung (degrau).");
        return { isValid: false, errors, warnings };
      }
      const normalCoilUsage = new Map;
      const timerUsage = new Map;
      for (const rung of ir.rungs) {
        const rungLabel = `Rung ${rung.id}`;
        if (!rung.outputs || rung.outputs.length === 0) {
          errors.push(`${rungLabel}: nenhuma bobina ou bloco de saída conectado ao barramento direito.`);
        }
        this.validateNodeStructure(rung.expression, rungLabel, errors);
        const inputTokens = collectOperandsFromLadderNode(rung.expression);
        for (const tok of inputTokens) {
          const tokenErr = ReceptivityValidator.validateTokenForPlatform(tok, activeProfile, activeHardware);
          if (tokenErr) {
            errors.push(`${rungLabel}: ${tokenErr}`);
          }
        }
        for (const output of rung.outputs || []) {
          if (output.kind === "coil") {
            const res = (output.resourceType || "Q").toUpperCase();
            const ch = Number(output.channel);
            if (!["Q", "M"].includes(res) || isNaN(ch) || ch < 1) {
              errors.push(`${rungLabel}: bobina inválida (${res}${output.channel}).`);
              continue;
            }
            const targetKey = `${res}${ch}`;
            const tokErr = ReceptivityValidator.validateTokenForPlatform(targetKey, activeProfile, activeHardware);
            if (tokErr) {
              errors.push(`${rungLabel}: ${tokErr}`);
            }
            if (output.coilType === "NORMAL") {
              if (!normalCoilUsage.has(targetKey))
                normalCoilUsage.set(targetKey, []);
              normalCoilUsage.get(targetKey).push(rung.id);
            }
          } else if (output.kind === "timer") {
            const tid = Number(output.timerId);
            if (isNaN(tid) || tid < 1) {
              errors.push(`${rungLabel}: temporizador com ID inválido (${output.timerId}).`);
              continue;
            }
            const tokErr = ReceptivityValidator.validateTokenForPlatform(`T${tid}`, activeProfile, activeHardware);
            if (tokErr) {
              errors.push(`${rungLabel}: ${tokErr}`);
            }
            if (!timerUsage.has(tid))
              timerUsage.set(tid, []);
            timerUsage.get(tid).push(rung.id);
          } else if (output.kind === "counter") {
            const cid = Number(output.counterId);
            if (isNaN(cid) || cid < 1) {
              errors.push(`${rungLabel}: contador com ID inválido (${output.counterId}).`);
              continue;
            }
            const tokErr = ReceptivityValidator.validateTokenForPlatform(`C${cid}`, activeProfile, activeHardware);
            if (tokErr) {
              errors.push(`${rungLabel}: ${tokErr}`);
            }
          }
        }
      }
      for (const [targetKey, rungIds] of normalCoilUsage.entries()) {
        if (rungIds.length > 1) {
          warnings.push(`Bobina dupla (Double Coil) em ${targetKey} nos Rungs [${rungIds.join(", ")}]: em Ladder, recomenda-se acionar cada bobina normal em apenas um rung (ou usar Set/Reset).`);
        }
      }
      for (const [tid, rungIds] of timerUsage.entries()) {
        if (rungIds.length > 1) {
          errors.push(`Temporizador T${tid} acionado em múltiplos rungs [${rungIds.join(", ")}]: cada temporizador deve ter apenas uma instrução de acionamento.`);
        }
      }
      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };
    }
    static validateNodeStructure(node, rungLabel, errors) {
      if (!node) {
        errors.push(`${rungLabel}: expressão de entrada ausente.`);
        return;
      }
      switch (node.kind) {
        case "contact":
          if (!node.operand || !node.operand.trim()) {
            errors.push(`${rungLabel}: contato sem endereço/operando definido.`);
          }
          break;
        case "compare":
          if (!node.analogId || node.analogId < 1) {
            errors.push(`${rungLabel}: comparador analógico com canal inválido.`);
          }
          break;
        case "constant":
          break;
        case "series":
          if (!node.items || node.items.length === 0) {
            errors.push(`${rungLabel}: ramo em série vazio.`);
          } else {
            node.items.forEach((child) => this.validateNodeStructure(child, rungLabel, errors));
          }
          break;
        case "parallel":
          if (!node.branches || node.branches.length === 0) {
            errors.push(`${rungLabel}: ramo paralelo vazio.`);
          } else {
            node.branches.forEach((branch) => this.validateNodeStructure(branch, rungLabel, errors));
          }
          break;
      }
    }
  }

  // packages/core/src/targets/Userver03Generator.ts
  class Userver03Generator {
    targetId = "userver03";
    name = "userver03 (Boolean Expressions JSON)";
    fileExtension = "cfg";
    mimeType = "application/json";
    generate(ir) {
      if (isLadderIR(ir)) {
        return this.generateLadder(ir);
      }
      return this.generateGrafcet(ir);
    }
    generateLadder(ir) {
      const profile = PlatformRegistry.get(ir.hardware?.platformId || "userver03");
      const validation = LadderValidator.validate(ir, profile, ir.hardware);
      if (!validation.isValid) {
        throw new Error(`Diagrama Ladder inválido:
${validation.errors.join(`
`)}`);
      }
      const lines = [];
      const actionsMap = new Map;
      const timersMap = new Map;
      const countersMap = new Map;
      const comparatsMap = new Map;
      (ir.timers || []).forEach((t) => timersMap.set(t.id, {
        id: t.id,
        funct: t.funct ?? t.functionType ?? 1,
        preset: t.preset ?? 5,
        offset: t.offset ?? 0
      }));
      (ir.counters || []).forEach((c) => countersMap.set(c.id, {
        id: c.id,
        funct: c.funct ?? c.functionType ?? 1,
        preset: c.preset ?? 5,
        offset: c.offset ?? 0
      }));
      (ir.comparats || ir.comparers || []).forEach((cmp) => comparatsMap.set(cmp.id, {
        id: cmp.id,
        offset: cmp.offset ?? 0,
        funct: cmp.funct ?? cmp.functionType ?? 2,
        preset: cmp.preset ?? 2.15,
        analogId: cmp.analogId ?? cmp.port ?? 1
      }));
      const resolveCompare = (cmp) => {
        const functMap = {
          "<=": 1,
          ">=": 2,
          "==": 2,
          "<": 3,
          ">": 4,
          "!=": 4
        };
        const funct = functMap[cmp.operator] ?? 2;
        const analogId = Number(cmp.analogId) || 1;
        for (const existing of comparatsMap.values()) {
          if (existing.analogId === analogId && existing.funct === funct && existing.preset === cmp.value) {
            return `A${existing.id}`;
          }
        }
        let nextId = analogId;
        while (comparatsMap.has(nextId))
          nextId++;
        comparatsMap.set(nextId, {
          id: nextId,
          offset: 0,
          funct,
          preset: Number(cmp.value ?? 2.5),
          analogId
        });
        return `A${nextId}`;
      };
      const pushCoilExpr = (coilKey, expr) => {
        if (!actionsMap.has(coilKey))
          actionsMap.set(coilKey, []);
        const list = actionsMap.get(coilKey);
        if (!list.includes(expr))
          list.push(expr);
      };
      for (const rung of ir.rungs) {
        const expr = this.normalizeReceptivity(ladderNodeToBesExpression(rung.expression, resolveCompare)) || "1";
        for (const tok of collectOperandsFromLadderNode(rung.expression)) {
          const m = tok.match(/^([A-Z]+)(\d+)$/);
          if (!m)
            continue;
          const prefix = m[1];
          const ch = parseInt(m[2], 10);
          if (prefix === "T" && !timersMap.has(ch)) {
            timersMap.set(ch, { id: ch, funct: 1, preset: 5, offset: 0 });
          } else if (prefix === "C" && !countersMap.has(ch)) {
            countersMap.set(ch, { id: ch, funct: 1, preset: 5, offset: 0 });
          } else if (prefix === "A" && !comparatsMap.has(ch)) {
            comparatsMap.set(ch, { id: ch, offset: 0, funct: 2, preset: 2.15, analogId: ch });
          }
        }
        for (const output of rung.outputs) {
          if (output.kind === "coil") {
            const prefix = output.coilType === "SET" ? "S" : output.coilType === "RESET" ? "R" : output.coilType === "TOGGLE" ? "Z" : "X";
            const res = (output.resourceType || "Q").toUpperCase();
            const ch = Number(output.channel) || 1;
            pushCoilExpr(`${prefix}${res}${ch}`, expr);
          } else if (output.kind === "timer") {
            const tid = Number(output.timerId) || 1;
            timersMap.set(tid, {
              id: tid,
              funct: output.funct ?? 1,
              preset: output.preset ?? 5,
              offset: output.offset ?? 0
            });
            pushCoilExpr(`XT${tid}`, expr);
          } else if (output.kind === "counter") {
            const cid = Number(output.counterId) || 1;
            if (!countersMap.has(cid) || output.preset !== undefined) {
              countersMap.set(cid, {
                id: cid,
                funct: output.funct ?? (countersMap.get(cid)?.funct ?? 1),
                preset: output.preset ?? (countersMap.get(cid)?.preset ?? 5),
                offset: output.offset ?? (countersMap.get(cid)?.offset ?? 0)
              });
            }
            const prefix = output.mode === "RESET" ? "RC" : "XC";
            pushCoilExpr(`${prefix}${cid}`, expr);
          }
        }
      }
      for (const [coilKey, exprList] of actionsMap.entries()) {
        lines.push(`${coilKey}=${exprList.join("+")}`);
      }
      lines.push("SM128=1;");
      const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
      const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
      const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);
      const formattedContent = this.formatInterpreterConfig({
        lines,
        timers,
        counters,
        comparats
      });
      return {
        targetId: this.targetId,
        filename: "code_param.cfg",
        mimeType: this.mimeType,
        content: formattedContent,
        metadata: {
          language: "ladder",
          totalLines: lines.length,
          rungsCount: ir.rungs.length,
          warnings: validation.warnings,
          config: {
            lines,
            timers,
            counters,
            comparats
          }
        }
      };
    }
    generateGrafcet(ir) {
      const lines = [];
      for (const step of ir.steps) {
        if (step.id > 127) {
          throw new Error(`Limite de memória excedido: Etapa ${step.id} ultrapassa o limite máximo de 127 memórias (M128 é reservada para inicialização direta).`);
        }
      }
      if (ir.steps.length > 127) {
        throw new Error(`Limite de memória excedido: O Grafcet possui ${ir.steps.length} etapas, ultrapassando o limite máximo de 127 memórias.`);
      }
      const setMap = new Map;
      const resetMap = new Map;
      for (const step of ir.steps) {
        if (step.isInitial) {
          setMap.set(step.id, ["!M128"]);
        }
      }
      for (const transition of ir.transitions) {
        const normalizedReceptivity = this.normalizeReceptivity(transition.receptivity);
        const fromCond = transition.fromSteps.map((stepId) => `M${stepId}`).join("*");
        const fullCondition = normalizedReceptivity ? `${fromCond}*${normalizedReceptivity}` : fromCond;
        for (const toStepId of transition.toSteps) {
          if (!setMap.has(toStepId))
            setMap.set(toStepId, []);
          setMap.get(toStepId).push(fullCondition);
        }
        for (const fromStepId of transition.fromSteps) {
          if (!resetMap.has(fromStepId))
            resetMap.set(fromStepId, []);
          resetMap.get(fromStepId).push(fullCondition);
        }
      }
      for (const [stepId, conditions] of setMap.entries()) {
        lines.push(`SM${stepId}=${conditions.join("+")}`);
      }
      for (const [stepId, conditions] of resetMap.entries()) {
        lines.push(`RM${stepId}=${conditions.join("+")}`);
      }
      const actionsMap = new Map;
      for (const step of ir.steps) {
        const stepMarker = `M${step.id}`;
        for (const action of step.actions) {
          const qualifier = (action.qualifier || action.type || "X").toUpperCase();
          let resourceType = (action.resourceType || "Q").toUpperCase();
          let channel = action.channel || 1;
          if (action.target && !action.resourceType) {
            const match = action.target.match(/^([a-zA-Z]+)(\d+)$/);
            if (match) {
              resourceType = match[1].toUpperCase();
              channel = parseInt(match[2], 10);
            }
          }
          let effectiveQualifier = qualifier;
          if (qualifier === "T") {
            resourceType = "T";
            effectiveQualifier = "X";
          }
          const coilTarget = `${resourceType}${channel}`;
          let coilPrefix = "X";
          switch (effectiveQualifier) {
            case "X":
            case "P":
            case "N":
              coilPrefix = "X";
              break;
            case "S":
              coilPrefix = "S";
              break;
            case "R":
              coilPrefix = "R";
              break;
            case "Z":
              coilPrefix = "Z";
              break;
            default:
              coilPrefix = effectiveQualifier;
              break;
          }
          const coilKey = `${coilPrefix}${coilTarget}`;
          if (!actionsMap.has(coilKey)) {
            actionsMap.set(coilKey, []);
          }
          const stepList = actionsMap.get(coilKey);
          if (!stepList.includes(stepMarker)) {
            stepList.push(stepMarker);
          }
        }
      }
      for (const [coilKey, stepMarkers] of actionsMap.entries()) {
        lines.push(`${coilKey}=${stepMarkers.join("+")}`);
      }
      lines.push("SM128=1");
      const timersMap = new Map;
      const countersMap = new Map;
      const comparatsMap = new Map;
      (ir.timers || []).forEach((t) => timersMap.set(t.id, {
        id: t.id,
        funct: t.funct ?? t.functionType ?? 1,
        preset: t.preset ?? 5,
        offset: t.offset ?? 0
      }));
      (ir.counters || []).forEach((c) => countersMap.set(c.id, {
        id: c.id,
        funct: c.funct ?? c.functionType ?? 1,
        preset: c.preset ?? 5,
        offset: c.offset ?? 0
      }));
      (ir.comparats || ir.comparers || []).forEach((cmp) => comparatsMap.set(cmp.id, {
        id: cmp.id,
        offset: cmp.offset ?? 0,
        funct: cmp.funct ?? cmp.functionType ?? 2,
        preset: cmp.preset ?? 2.15,
        analogId: cmp.analogId ?? cmp.port ?? 1
      }));
      for (const step of ir.steps) {
        for (const action of step.actions) {
          let resourceType = (action.resourceType || "").toUpperCase();
          let channel = Number(action.channel);
          if ((!resourceType || isNaN(channel)) && action.target) {
            const match = action.target.match(/^([a-zA-Z]+)(\d+)$/);
            if (match) {
              resourceType = match[1].toUpperCase();
              channel = parseInt(match[2], 10);
            }
          }
          if (resourceType === "T" && !isNaN(channel)) {
            if (!timersMap.has(channel) || action.preset !== undefined) {
              timersMap.set(channel, {
                id: channel,
                funct: action.functionType ?? (timersMap.get(channel)?.funct ?? 1),
                preset: action.preset ?? (timersMap.get(channel)?.preset ?? 5),
                offset: action.offset ?? (timersMap.get(channel)?.offset ?? 0)
              });
            }
          } else if (resourceType === "C" && !isNaN(channel)) {
            if (!countersMap.has(channel) || action.preset !== undefined) {
              countersMap.set(channel, {
                id: channel,
                funct: action.functionType ?? (countersMap.get(channel)?.funct ?? 1),
                preset: action.preset ?? (countersMap.get(channel)?.preset ?? 5),
                offset: action.offset ?? (countersMap.get(channel)?.offset ?? 0)
              });
            }
          } else if (resourceType === "A" && !isNaN(channel)) {
            if (!comparatsMap.has(channel) || action.preset !== undefined) {
              comparatsMap.set(channel, {
                id: channel,
                offset: action.offset ?? (comparatsMap.get(channel)?.offset ?? 0),
                funct: action.functionType ?? (comparatsMap.get(channel)?.funct ?? 2),
                preset: action.preset ?? (comparatsMap.get(channel)?.preset ?? 2.15),
                analogId: action.port ?? (comparatsMap.get(channel)?.analogId ?? 1)
              });
            }
          }
        }
      }
      for (const transition of ir.transitions) {
        if (transition.receptivity) {
          const timerMatches = transition.receptivity.match(/\bT(\d+)\b/gi);
          if (timerMatches) {
            timerMatches.forEach((m) => {
              const id = parseInt(m.substring(1), 10);
              if (!isNaN(id) && !timersMap.has(id)) {
                timersMap.set(id, { id, funct: 1, preset: 5, offset: 0 });
              }
            });
          }
          const counterMatches = transition.receptivity.match(/\bC(\d+)\b/gi);
          if (counterMatches) {
            counterMatches.forEach((m) => {
              const id = parseInt(m.substring(1), 10);
              if (!isNaN(id) && !countersMap.has(id)) {
                countersMap.set(id, { id, funct: 1, preset: 5, offset: 0 });
              }
            });
          }
          const comparerMatches = transition.receptivity.match(/\bA(\d+)\b/gi);
          if (comparerMatches) {
            comparerMatches.forEach((m) => {
              const id = parseInt(m.substring(1), 10);
              if (!isNaN(id) && !comparatsMap.has(id)) {
                comparatsMap.set(id, { id, offset: 0, funct: 2, preset: 2.15, analogId: 1 });
              }
            });
          }
        }
      }
      if (lines.length > 0 && !lines[lines.length - 1].endsWith(";")) {
        lines[lines.length - 1] += ";";
      }
      const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
      const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
      const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);
      const formattedContent = this.formatInterpreterConfig({
        lines,
        timers,
        counters,
        comparats
      });
      return {
        targetId: this.targetId,
        filename: "code_param.cfg",
        mimeType: this.mimeType,
        content: formattedContent,
        metadata: {
          totalLines: lines.length,
          stepsCount: ir.steps.length,
          transitionsCount: ir.transitions.length,
          config: {
            lines,
            timers,
            counters,
            comparats
          }
        }
      };
    }
    formatInterpreterConfig(data) {
      const linesSection = data.lines.length > 0 ? `lines:
` + data.lines.map((line, idx) => {
        const isLast = idx === data.lines.length - 1;
        let cleanLine = line.trim();
        if (cleanLine.endsWith(";") || cleanLine.endsWith(",")) {
          cleanLine = cleanLine.slice(0, -1);
        }
        return `  ${cleanLine}${isLast ? ";" : ","}`;
      }).join(`
`) : "lines:";
      const timersSection = data.timers && data.timers.length > 0 ? `timers:
` + data.timers.map((item, idx) => {
        const isLast = idx === data.timers.length - 1;
        return `  {id: ${item.id}, funct: ${item.funct}, preset: ${item.preset}, offset: ${item.offset}}${isLast ? "" : ","}`;
      }).join(`
`) : "timers:";
      const countersSection = data.counters && data.counters.length > 0 ? `counters:
` + data.counters.map((item, idx) => {
        const isLast = idx === data.counters.length - 1;
        return `  {id: ${item.id}, funct: ${item.funct}, preset: ${item.preset}, offset: ${item.offset}}${isLast ? "" : ","}`;
      }).join(`
`) : "counters:";
      const comparatsSection = data.comparats && data.comparats.length > 0 ? `comparats:
` + data.comparats.map((item, idx) => {
        const isLast = idx === data.comparats.length - 1;
        return `  {id: ${item.id}, funct: ${item.funct}, preset: ${item.preset}, offset: ${item.offset}, analogId: ${item.analogId}}${isLast ? "" : ","}`;
      }).join(`
`) : "comparats:";
      return [linesSection, timersSection, countersSection, comparatsSection].join(`
`);
    }
    normalizeReceptivity(receptivity) {
      if (!receptivity)
        return "";
      return receptivity.replace(/\s+/g, "").replace(/AND/gi, "*").replace(/&&/g, "*").replace(/OR/gi, "+").replace(/\|\|/g, "+").replace(/NOT/gi, "!").replace(/~/g, "!");
    }
  }
  // packages/core/src/targets/ArduinoGenerator.ts
  class ArduinoGenerator {
    targetId = "arduino";
    name = "Arduino / ESP12 / ESP32 (Wiring/C++)";
    fileExtension = "ino";
    mimeType = "text/x-c++src";
    generate(ir) {
      const requestedPlatform = ir.hardware?.platformId || "arduino_nano";
      const profile = requestedPlatform === "userver03" ? PlatformRegistry.get("arduino_nano") : PlatformRegistry.get(requestedPlatform);
      const hardware = ir.hardware && ir.hardware.platformId !== "userver03" ? ir.hardware : createDefaultHardwareConfig(profile.id);
      const audit = auditPlatformCompatibility(ir, profile, hardware);
      if (!audit.compatible) {
        const firstErr = audit.errors.map((e) => `[${e.location}] ${e.message}`).join(`
`);
        throw new Error(`Projeto incompatível com ${profile.name}:
${firstErr}`);
      }
      if (isLadderIR(ir)) {
        return this.generateLadder(ir, profile, hardware);
      }
      return this.generateGrafcet(ir, profile, hardware);
    }
    resolveChannelLists(hardware) {
      const inputChannels = Object.keys(hardware.pins.I || {}).map(Number).filter((n) => Boolean(hardware.pins.I[n])).sort((a, b) => a - b);
      const outputChannels = Object.keys(hardware.pins.Q || {}).map(Number).filter((n) => Boolean(hardware.pins.Q[n])).sort((a, b) => a - b);
      const analogChannels = Object.keys(hardware.pins.A || {}).map(Number).filter((n) => Boolean(hardware.pins.A[n])).sort((a, b) => a - b);
      return { inputChannels, outputChannels, analogChannels };
    }
    emitHardwarePreamble(out, profile, hardware, standardLabel, inputChannels, outputChannels, analogChannels) {
      const inputMode = hardware.inputMode || profile.defaultInputMode;
      const relayActiveLow = hardware.relayActiveLow ?? profile.defaultRelayActiveLow;
      const adcMax = (1 << profile.limits.adcBits) - 1;
      const adcVref = profile.limits.adcVref.toFixed(2);
      out.push("/* ============================================================================");
      out.push(` * Código Wiring/C++ gerado automaticamente pelo GrafcetEditor (OficinaBR)`);
      out.push(` * Plataforma Alvo : ${profile.name}`);
      out.push(` * Arquitetura     : ${profile.architecture.toUpperCase()} (${profile.limits.adcBits}-bit ADC @ ${profile.limits.adcVref}V)`);
      out.push(` * Padrão          : ${standardLabel}`);
      out.push(" * ============================================================================ */");
      out.push("");
      out.push("#include <Arduino.h>");
      out.push("");
      out.push("// Configurações Gerais de Hardware");
      out.push(`#define SCAN_INTERVAL_MS   20UL`);
      out.push(`#define INPUT_ACTIVE_LOW   ${inputMode === "INPUT_PULLUP" ? "true" : "false"}`);
      out.push(`#define RELAY_ACTIVE_LOW   ${relayActiveLow ? "true" : "false"}`);
      out.push(`#define ADC_MAX_COUNTS     ${adcMax}.0f`);
      out.push(`#define ADC_VREF_VOLTS     ${adcVref}f`);
      out.push("");
      out.push("// Mapeamento de Entradas Digitais (I)");
      for (const ch of inputChannels) {
        out.push(`const uint8_t PIN_I${ch} = ${hardware.pins.I[ch]};`);
      }
      out.push("");
      out.push("// Mapeamento de Saídas Digitais / Relés (Q)");
      for (const ch of outputChannels) {
        out.push(`const uint8_t PIN_Q${ch} = ${hardware.pins.Q[ch]};`);
      }
      if (analogChannels.length > 0) {
        out.push("");
        out.push("// Mapeamento de Entradas Analógicas (A)");
        for (const ch of analogChannels) {
          out.push(`const uint8_t PIN_A${ch} = ${hardware.pins.A[ch]};`);
        }
      }
      out.push("");
      return { inputMode, relayActiveLow };
    }
    emitTimerStructAndUpdater(out, timers) {
      if (timers.length === 0)
        return;
      const maxT = Math.max(...timers.map((t) => t.id));
      out.push("");
      out.push("// Temporizadores (1=TON, 2=TOFF, 3=INTERMITENTE)");
      out.push("struct GrafcetTimer {");
      out.push("  uint8_t funct;");
      out.push("  unsigned long presetMs;");
      out.push("  unsigned long offsetMs;");
      out.push("  unsigned long elapsedMs;");
      out.push("  bool trigger;");
      out.push("  bool done;");
      out.push("};");
      out.push(`bool T[${maxT + 1}] = {false};`);
      out.push(`GrafcetTimer timerCfg[${maxT + 1}];`);
    }
    emitReadInputsAndUpdateTimers(out, inputChannels, analogChannels, timers) {
      out.push("void readInputs() {");
      for (const ch of inputChannels) {
        out.push(`  I[${ch}] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I${ch}) == LOW) : (digitalRead(PIN_I${ch}) == HIGH);`);
      }
      for (const ch of analogChannels) {
        out.push(`  A_volts[${ch}] = (analogRead(PIN_A${ch}) * ADC_VREF_VOLTS) / ADC_MAX_COUNTS;`);
      }
      out.push("}");
      out.push("");
      if (timers.length > 0) {
        out.push("void updateTimers(unsigned long dtMs) {");
        for (const t of timers) {
          out.push(`  // T${t.id}`);
          out.push(`  {`);
          out.push(`    GrafcetTimer &tm = timerCfg[${t.id}];`);
          out.push("    if (tm.funct == 2) { // TOFF");
          out.push("      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }");
          out.push("      else if (tm.done) {");
          out.push("        tm.elapsedMs += dtMs;");
          out.push("        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }");
          out.push("      }");
          out.push("    } else if (tm.funct == 3) { // INTERMITENTE");
          out.push("      if (tm.trigger) {");
          out.push("        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;");
          out.push("        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;");
          out.push("        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);");
          out.push("        tm.done = (tm.elapsedMs < tOn);");
          out.push("      } else { tm.elapsedMs = 0; tm.done = false; }");
          out.push("    } else { // TON");
          out.push("      if (tm.trigger) {");
          out.push("        if (!tm.done) {");
          out.push("          tm.elapsedMs += dtMs;");
          out.push("          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }");
          out.push("        }");
          out.push("      } else { tm.elapsedMs = 0; tm.done = false; }");
          out.push("    }");
          out.push(`    T[${t.id}] = tm.done;`);
          out.push("  }");
        }
        out.push("}");
        out.push("");
      }
    }
    generateLadder(ir, profile, hardware) {
      const validation = LadderValidator.validate(ir, profile, hardware);
      if (!validation.isValid) {
        throw new Error(`Diagrama Ladder inválido para ${profile.name}:
${validation.errors.join(`
`)}`);
      }
      const timersMap = new Map;
      const countersMap = new Map;
      const usedMemoryIds = new Set;
      const usedAnalogs = new Set;
      (ir.timers || []).forEach((t) => timersMap.set(t.id, {
        id: t.id,
        funct: t.funct ?? t.functionType ?? 1,
        presetMs: Math.max(10, Math.round((t.preset ?? 5) * 1000)),
        offsetMs: Math.max(0, Math.round((t.offset ?? 0) * 1000))
      }));
      (ir.counters || []).forEach((c) => countersMap.set(c.id, {
        id: c.id,
        funct: c.funct ?? c.functionType ?? 1,
        preset: c.preset ?? 5,
        offset: c.offset ?? 0
      }));
      let toggleCount = 0;
      for (const rung of ir.rungs) {
        for (const tok of collectOperandsFromLadderNode(rung.expression)) {
          const m = tok.match(/^([A-Z]+)(\d+)$/);
          if (!m)
            continue;
          const p = m[1];
          const ch = parseInt(m[2], 10);
          if (p === "M" || p === "X")
            usedMemoryIds.add(ch);
          if (p === "T" && !timersMap.has(ch)) {
            timersMap.set(ch, { id: ch, funct: 1, presetMs: 5000, offsetMs: 0 });
          }
          if (p === "C" && !countersMap.has(ch)) {
            countersMap.set(ch, { id: ch, funct: 1, preset: 5, offset: 0 });
          }
          if (p === "A")
            usedAnalogs.add(ch);
        }
        for (const output of rung.outputs) {
          if (output.kind === "coil") {
            if (output.resourceType === "M")
              usedMemoryIds.add(output.channel);
            if (output.coilType === "TOGGLE")
              toggleCount++;
          } else if (output.kind === "timer") {
            timersMap.set(output.timerId, {
              id: output.timerId,
              funct: output.funct ?? 1,
              presetMs: Math.max(10, Math.round((output.preset ?? 5) * 1000)),
              offsetMs: Math.max(0, Math.round((output.offset ?? 0) * 1000))
            });
          } else if (output.kind === "counter") {
            if (!countersMap.has(output.counterId) || output.preset !== undefined) {
              countersMap.set(output.counterId, {
                id: output.counterId,
                funct: output.funct ?? (countersMap.get(output.counterId)?.funct ?? 1),
                preset: output.preset ?? (countersMap.get(output.counterId)?.preset ?? 5),
                offset: output.offset ?? (countersMap.get(output.counterId)?.offset ?? 0)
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
      const { inputMode } = this.emitHardwarePreamble(out, profile, hardware, "IEC 61131-3 Ladder (Ciclo de varredura não-bloqueante via millis())", inputChannels, outputChannels, analogChannels);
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
        out.push("");
        out.push("// Contadores (detecção por borda de subida)");
        out.push("struct GrafcetCounter {");
        out.push("  uint8_t funct;");
        out.push("  long preset;");
        out.push("  long offset;");
        out.push("  long count;");
        out.push("  bool prevTrigger;");
        out.push("  bool done;");
        out.push("};");
        out.push(`bool C[${maxC + 1}] = {false};`);
        out.push(`GrafcetCounter counterCfg[${maxC + 1}];`);
      }
      out.push("");
      out.push("unsigned long lastScanMs = 0;");
      out.push("");
      this.emitReadInputsAndUpdateTimers(out, inputChannels, analogChannels, timers);
      out.push("void executeLadderRungs() {");
      let toggleIdx = 0;
      for (const rung of ir.rungs) {
        const condCpp = ladderNodeToCppExpression(rung.expression);
        const commentSuffix = rung.comment ? ` - ${rung.comment}` : "";
        out.push(`  // Rung ${rung.id}${commentSuffix}`);
        out.push(`  bool rung_${rung.id} = (${condCpp});`);
        for (const output of rung.outputs) {
          if (output.kind === "coil") {
            const arr = `${output.resourceType}[${output.channel}]`;
            if (output.coilType === "SET") {
              out.push(`  if (rung_${rung.id}) ${arr} = true;`);
            } else if (output.coilType === "RESET") {
              out.push(`  if (rung_${rung.id}) ${arr} = false;`);
            } else if (output.coilType === "TOGGLE") {
              out.push(`  if (rung_${rung.id} && !prevToggleOut[${toggleIdx}]) ${arr} = !${arr};`);
              out.push(`  prevToggleOut[${toggleIdx}] = rung_${rung.id};`);
              toggleIdx++;
            } else {
              out.push(`  ${arr} = rung_${rung.id};`);
            }
          } else if (output.kind === "timer") {
            out.push(`  timerCfg[${output.timerId}].trigger = rung_${rung.id};`);
          } else if (output.kind === "counter") {
            if (output.mode === "RESET") {
              out.push(`  if (rung_${rung.id}) { counterCfg[${output.counterId}].count = 0; counterCfg[${output.counterId}].done = false; C[${output.counterId}] = false; }`);
            } else {
              out.push(`  if (rung_${rung.id} && !counterCfg[${output.counterId}].prevTrigger) {`);
              out.push(`    counterCfg[${output.counterId}].count++;`);
              out.push(`    counterCfg[${output.counterId}].done = (counterCfg[${output.counterId}].count >= counterCfg[${output.counterId}].preset);`);
              out.push(`  }`);
              out.push(`  counterCfg[${output.counterId}].prevTrigger = rung_${rung.id};`);
              out.push(`  C[${output.counterId}] = counterCfg[${output.counterId}].done;`);
            }
          }
        }
        out.push("");
      }
      out.push("}");
      out.push("");
      out.push("void writeOutputs() {");
      for (const ch of outputChannels) {
        out.push(`  digitalWrite(PIN_Q${ch}, (RELAY_ACTIVE_LOW ? !Q[${ch}] : Q[${ch}]) ? HIGH : LOW);`);
      }
      out.push("}");
      out.push("");
      out.push("void setup() {");
      for (const ch of inputChannels) {
        const pinId = hardware.pins.I[ch];
        const pinDesc = profile.pins.find((p) => p.id === pinId);
        const canPullup = pinDesc ? pinDesc.pullupSupported !== false : true;
        out.push(`  pinMode(PIN_I${ch}, ${inputMode === "INPUT_PULLUP" && canPullup ? "INPUT_PULLUP" : "INPUT"});`);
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
      out.push("  lastScanMs = millis();");
      out.push("}");
      out.push("");
      out.push("void loop() {");
      out.push("  unsigned long now = millis();");
      out.push("  unsigned long dtMs = now - lastScanMs;");
      out.push("  if (dtMs >= SCAN_INTERVAL_MS) {");
      out.push("    lastScanMs = now;");
      out.push("    readInputs();");
      if (timers.length > 0)
        out.push("    updateTimers(dtMs);");
      out.push("    executeLadderRungs();");
      out.push("    writeOutputs();");
      out.push("  }");
      out.push("#if defined(ESP8266) || defined(ESP32)");
      out.push("  yield();");
      out.push("#endif");
      out.push("}");
      return {
        targetId: this.targetId,
        filename: `ladder_${profile.id}.ino`,
        mimeType: this.mimeType,
        content: out.join(`
`),
        metadata: {
          language: "ladder",
          platformId: profile.id,
          platformName: profile.name,
          rungsCount: ir.rungs.length,
          warnings: validation.warnings
        }
      };
    }
    generateGrafcet(ir, profile, hardware) {
      const timersMap = new Map;
      const countersMap = new Map;
      const comparatsMap = new Map;
      const usedMemoryIds = new Set;
      for (const s of ir.steps) {
        usedMemoryIds.add(s.id);
      }
      (ir.timers || []).forEach((t) => {
        timersMap.set(t.id, {
          id: t.id,
          funct: t.funct ?? t.functionType ?? 1,
          presetMs: Math.max(10, Math.round((t.preset ?? 5) * 1000)),
          offsetMs: Math.max(0, Math.round((t.offset ?? 0) * 1000))
        });
      });
      (ir.counters || []).forEach((c) => {
        countersMap.set(c.id, {
          id: c.id,
          funct: c.funct ?? c.functionType ?? 1,
          preset: c.preset ?? 5,
          offset: c.offset ?? 0
        });
      });
      (ir.comparats || ir.comparers || []).forEach((cmp) => {
        comparatsMap.set(cmp.id, {
          id: cmp.id,
          funct: cmp.funct ?? cmp.functionType ?? 2,
          preset: cmp.preset ?? 2.15,
          offset: cmp.offset ?? 0,
          analogId: cmp.analogId ?? cmp.port ?? 1
        });
      });
      for (const step of ir.steps) {
        for (const action of step.actions || []) {
          const qual = (action.qualifier || action.type || "X").toUpperCase();
          let res = (action.resourceType || "Q").toUpperCase();
          let ch = Number(action.channel) || 1;
          if (action.target && !action.resourceType) {
            const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
            if (m) {
              res = m[1].toUpperCase();
              ch = parseInt(m[2], 10);
            }
          }
          if (qual === "T")
            res = "T";
          if (res === "M")
            usedMemoryIds.add(ch);
          if (res === "T" && (!timersMap.has(ch) || action.preset !== undefined)) {
            timersMap.set(ch, {
              id: ch,
              funct: action.functionType ?? (timersMap.get(ch)?.funct ?? 1),
              presetMs: Math.max(10, Math.round((action.preset ?? 5) * 1000)),
              offsetMs: Math.max(0, Math.round((action.offset ?? 0) * 1000))
            });
          } else if (res === "C" && (!countersMap.has(ch) || action.preset !== undefined)) {
            countersMap.set(ch, {
              id: ch,
              funct: action.functionType ?? (countersMap.get(ch)?.funct ?? 1),
              preset: action.preset ?? (countersMap.get(ch)?.preset ?? 5),
              offset: action.offset ?? (countersMap.get(ch)?.offset ?? 0)
            });
          } else if (res === "A" && (!comparatsMap.has(ch) || action.preset !== undefined)) {
            comparatsMap.set(ch, {
              id: ch,
              funct: action.functionType ?? (comparatsMap.get(ch)?.funct ?? 2),
              preset: action.preset ?? (comparatsMap.get(ch)?.preset ?? 2.15),
              offset: action.offset ?? (comparatsMap.get(ch)?.offset ?? 0),
              analogId: action.port ?? (comparatsMap.get(ch)?.analogId ?? ch)
            });
          }
        }
      }
      for (const trans of ir.transitions || []) {
        const expr = trans.receptivity || "";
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
      const inputChannels = Object.keys(hardware.pins.I || {}).map(Number).filter((n) => Boolean(hardware.pins.I[n])).sort((a, b) => a - b);
      const outputChannels = Object.keys(hardware.pins.Q || {}).map(Number).filter((n) => Boolean(hardware.pins.Q[n])).sort((a, b) => a - b);
      const analogChannels = Object.keys(hardware.pins.A || {}).map(Number).filter((n) => Boolean(hardware.pins.A[n])).sort((a, b) => a - b);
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
      out.push("/* ============================================================================");
      out.push(` * Código Wiring/C++ gerado automaticamente pelo GrafcetEditor (OficinaBR)`);
      out.push(` * Plataforma Alvo : ${profile.name}`);
      out.push(` * Arquitetura     : ${profile.architecture.toUpperCase()} (${profile.limits.adcBits}-bit ADC @ ${profile.limits.adcVref}V)`);
      out.push(` * Padrão          : IEC 60848 (Ciclo de varredura não-bloqueante via millis())`);
      out.push(" * ============================================================================ */");
      out.push("");
      out.push("#include <Arduino.h>");
      out.push("");
      out.push("// Configurações Gerais de Hardware");
      out.push(`#define SCAN_INTERVAL_MS   20UL`);
      out.push(`#define INPUT_ACTIVE_LOW   ${inputMode === "INPUT_PULLUP" ? "true" : "false"}`);
      out.push(`#define RELAY_ACTIVE_LOW   ${relayActiveLow ? "true" : "false"}`);
      out.push(`#define ADC_MAX_COUNTS     ${adcMax}.0f`);
      out.push(`#define ADC_VREF_VOLTS     ${adcVref}f`);
      out.push("");
      out.push("// Mapeamento de Entradas Digitais (I)");
      for (const ch of inputChannels) {
        out.push(`const uint8_t PIN_I${ch} = ${hardware.pins.I[ch]};`);
      }
      out.push("");
      out.push("// Mapeamento de Saídas Digitais / Relés (Q)");
      for (const ch of outputChannels) {
        out.push(`const uint8_t PIN_Q${ch} = ${hardware.pins.Q[ch]};`);
      }
      if (analogChannels.length > 0) {
        out.push("");
        out.push("// Mapeamento de Entradas Analógicas (A)");
        for (const ch of analogChannels) {
          out.push(`const uint8_t PIN_A${ch} = ${hardware.pins.A[ch]};`);
        }
      }
      out.push("");
      out.push(`// Estados do GRAFCET (1-indexado até M${maxMem})`);
      out.push(`bool M[${maxMem + 1}] = {false};`);
      out.push(`bool M_next[${maxMem + 1}] = {false};`);
      out.push(`bool I[${maxI + 1}] = {false};`);
      out.push(`bool Q[${maxQ + 1}] = {false};`);
      if (analogChannels.length > 0) {
        out.push(`float A_volts[${maxA + 1}] = {0.0f};`);
      }
      const hasToggleQ = ir.steps.some((s) => (s.actions || []).some((a) => (a.qualifier || a.type || "").toUpperCase() === "Z"));
      if (hasToggleQ) {
        out.push(`bool prevToggleStep[${maxMem + 1}] = {false};`);
      }
      if (timers.length > 0) {
        const maxT = Math.max(...timers.map((t) => t.id));
        out.push("");
        out.push("// Temporizadores (1=TON, 2=TOFF, 3=INTERMITENTE)");
        out.push("struct GrafcetTimer {");
        out.push("  uint8_t funct;");
        out.push("  unsigned long presetMs;");
        out.push("  unsigned long offsetMs;");
        out.push("  unsigned long elapsedMs;");
        out.push("  bool trigger;");
        out.push("  bool done;");
        out.push("};");
        out.push(`bool T[${maxT + 1}] = {false};`);
        out.push(`GrafcetTimer timerCfg[${maxT + 1}];`);
      }
      if (counters.length > 0) {
        const maxC = Math.max(...counters.map((c) => c.id));
        out.push("");
        out.push("// Contadores (detecção por borda de subida)");
        out.push("struct GrafcetCounter {");
        out.push("  uint8_t funct;");
        out.push("  long preset;");
        out.push("  long offset;");
        out.push("  long count;");
        out.push("  bool prevTrigger;");
        out.push("  bool done;");
        out.push("};");
        out.push(`bool C[${maxC + 1}] = {false};`);
        out.push(`GrafcetCounter counterCfg[${maxC + 1}];`);
      }
      if (comparats.length > 0) {
        const maxCmp = Math.max(...comparats.map((cmp) => cmp.id));
        out.push("");
        out.push("// Comparadores Analógicos (1: <=, 2: >=, 3: <, 4: >)");
        out.push("struct GrafcetComparator {");
        out.push("  uint8_t funct;");
        out.push("  uint8_t analogId;");
        out.push("  float preset;");
        out.push("  float offset;");
        out.push("  bool done;");
        out.push("};");
        out.push(`bool A[${maxCmp + 1}] = {false};`);
        out.push(`GrafcetComparator compCfg[${maxCmp + 1}];`);
      }
      out.push("");
      out.push("unsigned long lastScanMs = 0;");
      out.push("");
      out.push("void readInputs() {");
      for (const ch of inputChannels) {
        out.push(`  I[${ch}] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I${ch}) == LOW) : (digitalRead(PIN_I${ch}) == HIGH);`);
      }
      for (const ch of analogChannels) {
        out.push(`  A_volts[${ch}] = (analogRead(PIN_A${ch}) * ADC_VREF_VOLTS) / ADC_MAX_COUNTS;`);
      }
      out.push("}");
      out.push("");
      if (timers.length > 0) {
        out.push("void updateTimers(unsigned long dtMs) {");
        for (const t of timers) {
          out.push(`  // T${t.id}`);
          out.push(`  {`);
          out.push(`    GrafcetTimer &tm = timerCfg[${t.id}];`);
          out.push("    if (tm.funct == 2) { // TOFF");
          out.push("      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }");
          out.push("      else if (tm.done) {");
          out.push("        tm.elapsedMs += dtMs;");
          out.push("        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }");
          out.push("      }");
          out.push("    } else if (tm.funct == 3) { // INTERMITENTE");
          out.push("      if (tm.trigger) {");
          out.push("        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;");
          out.push("        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;");
          out.push("        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);");
          out.push("        tm.done = (tm.elapsedMs < tOn);");
          out.push("      } else { tm.elapsedMs = 0; tm.done = false; }");
          out.push("    } else { // TON");
          out.push("      if (tm.trigger) {");
          out.push("        if (!tm.done) {");
          out.push("          tm.elapsedMs += dtMs;");
          out.push("          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }");
          out.push("        }");
          out.push("      } else { tm.elapsedMs = 0; tm.done = false; }");
          out.push("    }");
          out.push(`    T[${t.id}] = tm.done;`);
          out.push("  }");
        }
        out.push("}");
        out.push("");
      }
      if (comparats.length > 0) {
        out.push("void updateComparators() {");
        for (const cmp of comparats) {
          out.push(`  {`);
          out.push(`    GrafcetComparator &cp = compCfg[${cmp.id}];`);
          out.push("    float val = A_volts[cp.analogId];");
          out.push("    float target = cp.preset + cp.offset;");
          out.push("    if (cp.funct == 1) cp.done = (val <= target);");
          out.push("    else if (cp.funct == 3) cp.done = (val < target);");
          out.push("    else if (cp.funct == 4) cp.done = (val > target);");
          out.push("    else cp.done = (val >= target);");
          out.push(`    A[${cmp.id}] = cp.done;`);
          out.push("  }");
        }
        out.push("}");
        out.push("");
      }
      out.push("void evaluateTransitions() {");
      out.push(`  for (int i = 1; i <= ${maxMem}; i++) M_next[i] = M[i];`);
      out.push("");
      for (const trans of ir.transitions || []) {
        const fromCond = trans.fromSteps.map((id) => `M[${id}]`).join(" && ");
        const recExpr = this.translateReceptivityToCpp(trans.receptivity || "1");
        const fullCond = fromCond ? `(${fromCond}) && (${recExpr})` : recExpr;
        out.push(`  // Transição ${trans.id}: Etapas [${trans.fromSteps.join(",")}] -> [${trans.toSteps.join(",")}]`);
        out.push(`  if (${fullCond}) {`);
        for (const fId of trans.fromSteps) {
          if (!trans.toSteps.includes(fId)) {
            out.push(`    M_next[${fId}] = false;`);
          }
        }
        for (const tId of trans.toSteps) {
          out.push(`    M_next[${tId}] = true;`);
        }
        out.push("  }");
      }
      out.push("");
      out.push(`  for (int i = 1; i <= ${maxMem}; i++) M[i] = M_next[i];`);
      out.push("}");
      out.push("");
      out.push("void executeActions() {");
      const continuousOutputs = new Map;
      const setOutputs = new Map;
      const resetOutputs = new Map;
      const toggleOutputs = new Map;
      const timerTriggers = new Map;
      const counterTriggers = new Map;
      for (const step of ir.steps) {
        for (const action of step.actions || []) {
          let qual = (action.qualifier || action.type || "X").toUpperCase();
          let res = (action.resourceType || "Q").toUpperCase();
          let ch = Number(action.channel) || 1;
          if (action.target && !action.resourceType) {
            const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
            if (m) {
              res = m[1].toUpperCase();
              ch = parseInt(m[2], 10);
            }
          }
          if (qual === "T") {
            res = "T";
            qual = "X";
          }
          if (res === "Q") {
            if (qual === "S") {
              if (!setOutputs.has(ch))
                setOutputs.set(ch, []);
              setOutputs.get(ch).push(step.id);
            } else if (qual === "R") {
              if (!resetOutputs.has(ch))
                resetOutputs.set(ch, []);
              resetOutputs.get(ch).push(step.id);
            } else if (qual === "Z") {
              if (!toggleOutputs.has(ch))
                toggleOutputs.set(ch, []);
              toggleOutputs.get(ch).push(step.id);
            } else {
              if (!continuousOutputs.has(ch))
                continuousOutputs.set(ch, []);
              continuousOutputs.get(ch).push(step.id);
            }
          } else if (res === "T") {
            if (!timerTriggers.has(ch))
              timerTriggers.set(ch, []);
            timerTriggers.get(ch).push(step.id);
          } else if (res === "C") {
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
          out.push(`  Q[${ch}] = ${contSteps.map((id) => `M[${id}]`).join(" || ")};`);
        }
        if (setSteps.length > 0) {
          out.push(`  if (${setSteps.map((id) => `M[${id}]`).join(" || ")}) Q[${ch}] = true;`);
        }
        if (rstSteps.length > 0) {
          out.push(`  if (${rstSteps.map((id) => `M[${id}]`).join(" || ")}) Q[${ch}] = false;`);
        }
        for (const sId of tglSteps) {
          out.push(`  if (M[${sId}] && !prevToggleStep[${sId}]) Q[${ch}] = !Q[${ch}];`);
        }
      }
      if (hasToggleQ) {
        const toggledStepIds = new Set;
        toggleOutputs.forEach((list) => list.forEach((id) => toggledStepIds.add(id)));
        for (const sId of toggledStepIds) {
          out.push(`  prevToggleStep[${sId}] = M[${sId}];`);
        }
      }
      for (const t of timers) {
        const stepsForT = timerTriggers.get(t.id) || [];
        out.push(`  timerCfg[${t.id}].trigger = ${stepsForT.length > 0 ? stepsForT.map((id) => `M[${id}]`).join(" || ") : "false"};`);
      }
      for (const c of counters) {
        const actionsForC = counterTriggers.get(c.id) || [];
        const rstC = actionsForC.filter((a) => a.qualifier === "R").map((a) => `M[${a.stepId}]`);
        const incC = actionsForC.filter((a) => a.qualifier !== "R").map((a) => `M[${a.stepId}]`);
        if (rstC.length > 0) {
          out.push(`  if (${rstC.join(" || ")}) { counterCfg[${c.id}].count = 0; counterCfg[${c.id}].done = false; }`);
        }
        const trgExpr = incC.length > 0 ? incC.join(" || ") : "false";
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
      out.push("}");
      out.push("");
      out.push("void writeOutputs() {");
      for (const ch of outputChannels) {
        out.push(`  digitalWrite(PIN_Q${ch}, (RELAY_ACTIVE_LOW ? !Q[${ch}] : Q[${ch}]) ? HIGH : LOW);`);
      }
      out.push("}");
      out.push("");
      out.push("void setup() {");
      for (const ch of inputChannels) {
        const pinId = hardware.pins.I[ch];
        const pinDesc = profile.pins.find((p) => p.id === pinId);
        const canPullup = pinDesc ? pinDesc.pullupSupported !== false : true;
        if (inputMode === "INPUT_PULLUP" && canPullup) {
          out.push(`  pinMode(PIN_I${ch}, INPUT_PULLUP);`);
        } else {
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
      out.push("  lastScanMs = millis();");
      out.push("}");
      out.push("");
      out.push("void loop() {");
      out.push("  unsigned long now = millis();");
      out.push("  unsigned long dtMs = now - lastScanMs;");
      out.push("  if (dtMs >= SCAN_INTERVAL_MS) {");
      out.push("    lastScanMs = now;");
      out.push("    readInputs();");
      if (timers.length > 0)
        out.push("    updateTimers(dtMs);");
      if (comparats.length > 0)
        out.push("    updateComparators();");
      out.push("    evaluateTransitions();");
      out.push("    executeActions();");
      out.push("    writeOutputs();");
      out.push("  }");
      out.push("#if defined(ESP8266) || defined(ESP32)");
      out.push("  yield();");
      out.push("#endif");
      out.push("}");
      const code = out.join(`
`);
      return {
        targetId: this.targetId,
        filename: `grafcet_${profile.id}.ino`,
        mimeType: this.mimeType,
        content: code,
        metadata: {
          platformId: profile.id,
          platformName: profile.name,
          stepsCount: ir.steps.length,
          transitionsCount: (ir.transitions || []).length
        }
      };
    }
    translateReceptivityToCpp(raw) {
      const trimmed = (raw || "").trim();
      if (!trimmed || trimmed === "1" || trimmed.toUpperCase() === "TRUE")
        return "true";
      if (trimmed === "0" || trimmed.toUpperCase() === "FALSE")
        return "false";
      let expr = trimmed.replace(/\bAND\b/gi, " && ").replace(/\bOR\b/gi, " || ").replace(/\bNOT\b/gi, "!").replace(/\*/g, " && ").replace(/\+/g, " || ").replace(/~/g, "!").replace(/\s+/g, " ").trim();
      expr = expr.replace(/(?<![.\d])\b1\b(?![.\d])/g, "true").replace(/(?<![.\d])\b0\b(?![.\d])/g, "false");
      expr = expr.replace(/\b([IEQMTCAR])(\d+)\b/gi, (_match, rawPrefix, numStr) => {
        const p = rawPrefix.toUpperCase();
        const ch = parseInt(numStr, 10);
        if (p === "E")
          return `I[${ch}]`;
        if (p === "X")
          return `M[${ch}]`;
        return `${p}[${ch}]`;
      });
      return expr;
    }
  }
  // packages/core/src/validator/GrafcetStructureValidator.ts
  class GrafcetStructureValidator {
    static validate(ir) {
      const errors = [];
      const warnings = [];
      const stepsMap = new Map(ir.steps.map((s) => [s.id, s]));
      const transitionsFromStep = new Map;
      const transitionsToStep = new Map;
      for (const step of ir.steps) {
        transitionsFromStep.set(step.id, []);
        transitionsToStep.set(step.id, []);
      }
      for (const t of ir.transitions) {
        for (const fromId of t.fromSteps) {
          if (transitionsFromStep.has(fromId)) {
            transitionsFromStep.get(fromId).push(t);
          }
        }
        for (const toId of t.toSteps) {
          if (transitionsToStep.has(toId)) {
            transitionsToStep.get(toId).push(t);
          }
        }
      }
      const divergences = ir.transitions.filter((t) => t.toSteps.length > 1);
      for (const div of divergences) {
        const branchSteps = new Map;
        const branchTerminalSteps = new Map;
        for (let branchIdx = 0;branchIdx < div.toSteps.length; branchIdx++) {
          const rootStepId = div.toSteps[branchIdx];
          const visited = new Set;
          const queue = [rootStepId];
          const terminals = new Set;
          while (queue.length > 0) {
            const currId = queue.shift();
            if (visited.has(currId))
              continue;
            visited.add(currId);
            const outgoingTransitions = transitionsFromStep.get(currId) || [];
            if (outgoingTransitions.length === 0) {
              terminals.add(currId);
              continue;
            }
            for (const outT of outgoingTransitions) {
              if (outT.fromSteps.length > 1) {
                terminals.add(currId);
              } else {
                for (const nextStepId of outT.toSteps) {
                  if (!visited.has(nextStepId)) {
                    queue.push(nextStepId);
                  }
                }
              }
            }
          }
          branchSteps.set(branchIdx, visited);
          branchTerminalSteps.set(branchIdx, terminals);
        }
        for (let i = 0;i < div.toSteps.length; i++) {
          for (let j = i + 1;j < div.toSteps.length; j++) {
            const stepsI = branchSteps.get(i);
            const stepsJ = branchSteps.get(j);
            for (const sId of stepsI) {
              if (stepsJ.has(sId)) {
                errors.push(`Cruzamento parcial detectado (IEC 60848 item 3.1): A Etapa ${sId} pertence simultaneamente aos ramais ${i + 1} e ${j + 1} da Divergência ${div.id} sem passar por uma convergência em "E".`);
              }
            }
            for (const sId of stepsI) {
              const outgoing = transitionsFromStep.get(sId) || [];
              for (const t of outgoing) {
                if (t.fromSteps.length === 1) {
                  for (const targetId of t.toSteps) {
                    if (stepsJ.has(targetId) && !stepsI.has(targetId)) {
                      errors.push(`Cruzamento parcial proibido (IEC 60848 item 3.1): Transição ${t.id} salta do Ramal ${i + 1} (Etapa ${sId}) para o Ramal ${j + 1} (Etapa ${targetId}) no meio do paralelismo.`);
                    }
                  }
                }
              }
            }
            for (const sId of stepsJ) {
              const outgoing = transitionsFromStep.get(sId) || [];
              for (const t of outgoing) {
                if (t.fromSteps.length === 1) {
                  for (const targetId of t.toSteps) {
                    if (stepsI.has(targetId) && !stepsJ.has(targetId)) {
                      errors.push(`Cruzamento parcial proibido (IEC 60848 item 3.1): Transição ${t.id} salta do Ramal ${j + 1} (Etapa ${sId}) para o Ramal ${i + 1} (Etapa ${targetId}) no meio do paralelismo.`);
                    }
                  }
                }
              }
            }
          }
        }
        for (let branchIdx = 0;branchIdx < div.toSteps.length; branchIdx++) {
          const terminals = branchTerminalSteps.get(branchIdx);
          let branchConverged = false;
          for (const termId of terminals) {
            const outgoing = transitionsFromStep.get(termId) || [];
            const conv = outgoing.find((t) => t.fromSteps.length > 1);
            if (conv) {
              branchConverged = true;
              for (let otherIdx = 0;otherIdx < div.toSteps.length; otherIdx++) {
                if (otherIdx === branchIdx)
                  continue;
                const otherSteps = branchSteps.get(otherIdx);
                const hasFromOther = conv.fromSteps.some((fs) => otherSteps.has(fs));
                if (!hasFromOther) {
                  errors.push(`Convergência incompleta (IEC 60848): A Convergência ${conv.id} sincroniza o Ramal ${branchIdx + 1}, mas não inclui etapas do Ramal ${otherIdx + 1} da Divergência ${div.id}.`);
                }
              }
            }
          }
          if (!branchConverged && terminals.size > 0) {
            const terminalList = Array.from(terminals).join(", ");
            errors.push(`Ramal sem fechamento (IEC 60848): O Ramal ${branchIdx + 1} da Divergência ${div.id} (terminando em Etapa(s) [${terminalList}]) não fecha em uma convergência em "E".`);
          }
        }
        const candidateConvergences = ir.transitions.filter((t) => t.fromSteps.length > 1);
        for (const conv of candidateConvergences) {
          if (div.receptivity && conv.receptivity) {
            const normDiv = div.receptivity.trim().toUpperCase();
            const normConv = conv.receptivity.trim().toUpperCase();
            if (normDiv === normConv && normDiv !== "1" && normDiv !== "TRUE") {
              warnings.push(`Aviso de Projeto GRAFCET: A transição de abertura (Divergência ${div.id}) e a transição de fechamento (Convergência ${conv.id}) compartilham a mesma receptividade "${div.receptivity}". Isso pode causar disparo prematuro da convergência por corrida de sinal.`);
            }
          }
        }
      }
      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };
    }
  }
  // packages/core/src/simulator/ExpressionEvaluator.ts
  class ExpressionEvaluator {
    static evaluate(expression, context) {
      if (!expression)
        return false;
      let expr = expression.trim();
      if (expr === "1" || expr.toUpperCase() === "TRUE")
        return true;
      if (expr === "0" || expr.toUpperCase() === "FALSE")
        return false;
      expr = expr.replace(/\bAND\b/gi, "*").replace(/\bOR\b/gi, "+").replace(/\bNOT\b/gi, "!").replace(/&&/g, "*").replace(/\|\|/g, "+");
      expr = this.evaluateAnalogComparisons(expr, context.analogs);
      return this.evaluateBooleanExpression(expr, context);
    }
    static evaluateAnalogComparisons(expr, analogs) {
      const compRegex = /\bA(\d+)\s*(>=|<=|>|<|==|!=|=)\s*(\d+(?:\.\d+)?)\b/gi;
      return expr.replace(compRegex, (match, channelStr, op, thresholdStr) => {
        const channel = parseInt(channelStr, 10);
        const threshold = parseFloat(thresholdStr);
        const val = analogs.get(channel) ?? 0;
        let result = false;
        switch (op) {
          case ">":
            result = val > threshold;
            break;
          case ">=":
            result = val >= threshold;
            break;
          case "<":
            result = val < threshold;
            break;
          case "<=":
            result = val <= threshold;
            break;
          case "==":
          case "=":
            result = val === threshold;
            break;
          case "!=":
            result = val !== threshold;
            break;
        }
        return result ? "1" : "0";
      });
    }
    static evaluateBooleanExpression(expr, context) {
      const tokens = expr.match(/([()!*+]|[A-Za-z]\w*|\d+)/g);
      if (!tokens || tokens.length === 0)
        return false;
      const outputQueue = [];
      const operatorStack = [];
      const precedence = {
        "!": 3,
        "*": 2,
        "+": 1
      };
      for (let i = 0;i < tokens.length; i++) {
        const token = tokens[i];
        if (token === "(") {
          operatorStack.push(token);
        } else if (token === ")") {
          while (operatorStack.length > 0 && operatorStack[operatorStack.length - 1] !== "(") {
            outputQueue.push(operatorStack.pop());
          }
          operatorStack.pop();
        } else if (token in precedence) {
          while (operatorStack.length > 0 && operatorStack[operatorStack.length - 1] !== "(" && precedence[operatorStack[operatorStack.length - 1]] >= precedence[token]) {
            outputQueue.push(operatorStack.pop());
          }
          operatorStack.push(token);
        } else {
          outputQueue.push(token);
        }
      }
      while (operatorStack.length > 0) {
        outputQueue.push(operatorStack.pop());
      }
      const evalStack = [];
      for (const token of outputQueue) {
        if (token === "!") {
          const a = evalStack.pop() ?? false;
          evalStack.push(!a);
        } else if (token === "*") {
          const b = evalStack.pop() ?? false;
          const a = evalStack.pop() ?? false;
          evalStack.push(a && b);
        } else if (token === "+") {
          const b = evalStack.pop() ?? false;
          const a = evalStack.pop() ?? false;
          evalStack.push(a || b);
        } else {
          evalStack.push(this.resolveOperand(token, context));
        }
      }
      return evalStack.pop() ?? false;
    }
    static resolveOperand(token, context) {
      if (token === "1")
        return true;
      if (token === "0")
        return false;
      const prefix = token.charAt(0).toUpperCase();
      const num = parseInt(token.substring(1), 10);
      if (isNaN(num))
        return false;
      switch (prefix) {
        case "I":
          return context.inputs.get(num) ?? false;
        case "Q":
          return context.outputs?.get(num) ?? false;
        case "R":
          return context.remotes?.get(num) ?? false;
        case "M":
          return context.memories.get(num) ?? false;
        case "X":
          return context.steps.get(num) ?? false;
        case "T":
          return context.timers.get(num) ?? false;
        case "C":
          return context.counters.get(num) ?? false;
        default:
          return false;
      }
    }
  }
  // packages/core/src/simulator/GrafcetSimulatorEngine.ts
  class GrafcetSimulatorEngine {
    ir = null;
    activeSteps = new Set;
    previousActiveSteps = new Set;
    inputs = new Map;
    remotes = new Map;
    analogs = new Map;
    outputs = new Map;
    memories = new Map;
    timers = new Map;
    cycleCount = 0;
    isRunning = false;
    intervalId = null;
    scanRateMs = 50;
    onStateChangeCallbacks = [];
    constructor(ir) {
      if (ir) {
        this.loadIR(ir);
      }
    }
    loadIR(ir) {
      this.stop();
      this.ir = ir;
      this.reset();
    }
    reset() {
      this.activeSteps.clear();
      this.previousActiveSteps.clear();
      this.inputs.clear();
      this.remotes.clear();
      this.outputs.clear();
      this.memories.clear();
      this.timers.clear();
      this.cycleCount = 0;
      if (!this.ir)
        return;
      if (this.ir.timers) {
        for (const t of this.ir.timers) {
          this.timers.set(t.id, {
            id: t.id,
            funct: t.funct ?? t.functionType ?? 1,
            presetMs: (t.preset ?? 5) * 1000,
            offsetMs: (t.offset ?? 0) * 1000,
            elapsedMs: 0,
            done: false,
            active: false
          });
        }
      }
      for (const step of this.ir.steps) {
        if (step.actions) {
          for (const a of step.actions) {
            if ((a.resourceType === "T" || a.qualifier === "T") && a.channel) {
              const ch = Number(a.channel);
              if (!isNaN(ch) && (!this.timers.has(ch) || a.preset !== undefined)) {
                this.timers.set(ch, {
                  id: ch,
                  funct: a.functionType ?? (this.timers.get(ch)?.funct ?? 1),
                  presetMs: (a.preset !== undefined ? a.preset : this.timers.get(ch)?.presetMs ? this.timers.get(ch).presetMs / 1000 : 5) * 1000,
                  offsetMs: (a.offset !== undefined ? a.offset : this.timers.get(ch)?.offsetMs ? this.timers.get(ch).offsetMs / 1000 : 0) * 1000,
                  elapsedMs: 0,
                  done: false,
                  active: false
                });
              }
            }
          }
        }
      }
      for (const trans of this.ir.transitions) {
        if (trans.receptivity) {
          const matches = trans.receptivity.match(/\bT(\d+)\b/gi);
          if (matches) {
            for (const m of matches) {
              const ch = parseInt(m.substring(1), 10);
              if (!isNaN(ch) && !this.timers.has(ch)) {
                this.timers.set(ch, {
                  id: ch,
                  funct: 1,
                  presetMs: 5000,
                  offsetMs: 0,
                  elapsedMs: 0,
                  done: false,
                  active: false
                });
              }
            }
          }
        }
      }
      for (const step of this.ir.steps) {
        if (step.isInitial) {
          this.activeSteps.add(step.id);
        }
      }
      this.updateTimers(0);
      this.executeActions(0);
      this.notifyState();
    }
    setDigitalInput(channel, value) {
      this.inputs.set(channel, value);
      this.notifyState();
    }
    setRemoteInput(channel, value) {
      this.remotes.set(channel, value);
      this.notifyState();
    }
    setAnalogInput(channel, value) {
      this.analogs.set(channel, value);
      this.notifyState();
    }
    forceStep(stepId, state) {
      if (state) {
        this.activeSteps.add(stepId);
      } else {
        this.activeSteps.delete(stepId);
      }
      this.executeActions(0);
      this.notifyState();
    }
    step(dtMs = this.scanRateMs) {
      if (!this.ir)
        return;
      this.cycleCount++;
      this.updateTimers(dtMs);
      const context = this.buildContext();
      const transitionsToClear = [];
      for (const transition of this.ir.transitions) {
        const isValidated = transition.fromSteps.every((stepId) => this.activeSteps.has(stepId));
        if (isValidated) {
          const isReceptive = ExpressionEvaluator.evaluate(transition.receptivity, context);
          if (isReceptive) {
            transitionsToClear.push(transition);
          }
        }
      }
      if (transitionsToClear.length > 0) {
        const stepsToDeactivate = new Set;
        const stepsToActivate = new Set;
        for (const trans of transitionsToClear) {
          for (const fromId of trans.fromSteps) {
            stepsToDeactivate.add(fromId);
          }
          for (const toId of trans.toSteps) {
            stepsToActivate.add(toId);
          }
        }
        this.previousActiveSteps = new Set(this.activeSteps);
        for (const stepId of stepsToDeactivate) {
          if (!stepsToActivate.has(stepId)) {
            this.activeSteps.delete(stepId);
          }
        }
        for (const stepId of stepsToActivate) {
          this.activeSteps.add(stepId);
        }
      }
      this.executeActions(dtMs);
      this.notifyState();
    }
    start(scanRateMs = 50) {
      if (this.isRunning)
        return;
      this.scanRateMs = scanRateMs;
      this.isRunning = true;
      this.intervalId = setInterval(() => {
        this.step(this.scanRateMs);
      }, this.scanRateMs);
      this.notifyState();
    }
    pause() {
      if (!this.isRunning)
        return;
      this.isRunning = false;
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
      this.notifyState();
    }
    stop() {
      this.pause();
      this.reset();
    }
    subscribe(callback) {
      this.onStateChangeCallbacks.push(callback);
      callback(this.getState());
      return () => {
        const idx = this.onStateChangeCallbacks.indexOf(callback);
        if (idx !== -1)
          this.onStateChangeCallbacks.splice(idx, 1);
      };
    }
    getState() {
      const validTransitions = [];
      if (this.ir) {
        const context = this.buildContext();
        for (const trans of this.ir.transitions) {
          const isValidated = trans.fromSteps.every((id) => this.activeSteps.has(id));
          if (isValidated && ExpressionEvaluator.evaluate(trans.receptivity, context)) {
            validTransitions.push(trans.id);
          }
        }
      }
      const timersObj = {};
      this.timers.forEach((t, k) => {
        timersObj[k] = { ...t };
      });
      const inputsObj = {};
      this.inputs.forEach((v, k) => {
        inputsObj[k] = v;
      });
      const remotesObj = {};
      this.remotes.forEach((v, k) => {
        remotesObj[k] = v;
      });
      const analogsObj = {};
      this.analogs.forEach((v, k) => {
        analogsObj[k] = v;
      });
      const outputsObj = {};
      this.outputs.forEach((v, k) => {
        outputsObj[k] = v;
      });
      const memoriesObj = {};
      this.memories.forEach((v, k) => {
        memoriesObj[k] = v;
      });
      return {
        activeSteps: Array.from(this.activeSteps),
        validTransitions,
        inputs: inputsObj,
        remotes: remotesObj,
        analogs: analogsObj,
        outputs: outputsObj,
        memories: memoriesObj,
        timers: timersObj,
        cycleCount: this.cycleCount,
        isRunning: this.isRunning
      };
    }
    updateTimers(dtMs) {
      if (!this.ir)
        return;
      const activeTimerChannels = new Set;
      for (const stepId of this.activeSteps) {
        const stepNode = this.ir.steps.find((s) => s.id === stepId);
        if (stepNode && stepNode.actions) {
          for (const action of stepNode.actions) {
            if (action.qualifier === "T" || action.resourceType === "T") {
              activeTimerChannels.add(Number(action.channel));
            }
          }
        }
      }
      this.timers.forEach((timer, channel) => {
        const isInputActive = activeTimerChannels.has(channel);
        timer.active = isInputActive;
        switch (timer.funct) {
          case 1:
          default:
            if (isInputActive) {
              if (!timer.done) {
                timer.elapsedMs += dtMs;
                if (timer.elapsedMs >= timer.presetMs) {
                  timer.elapsedMs = timer.presetMs;
                  timer.done = true;
                }
              }
            } else {
              timer.elapsedMs = 0;
              timer.done = false;
            }
            break;
          case 2:
            if (isInputActive) {
              timer.done = true;
              timer.elapsedMs = 0;
            } else {
              if (timer.done) {
                timer.elapsedMs += dtMs;
                if (timer.elapsedMs >= timer.presetMs) {
                  timer.elapsedMs = timer.presetMs;
                  timer.done = false;
                }
              } else {
                timer.elapsedMs = 0;
              }
            }
            break;
          case 3:
            if (isInputActive) {
              const tOn = timer.presetMs > 0 ? timer.presetMs : 1000;
              const tOff = timer.offsetMs > 0 ? timer.offsetMs : tOn;
              const totalCycle = tOn + tOff;
              timer.elapsedMs = (timer.elapsedMs + dtMs) % totalCycle;
              timer.done = timer.elapsedMs < tOn;
            } else {
              timer.elapsedMs = 0;
              timer.done = false;
            }
            break;
        }
      });
    }
    executeActions(dtMs) {
      if (!this.ir)
        return;
      const continuousOutputs = new Set;
      const continuousMemories = new Set;
      for (const stepId of this.activeSteps) {
        const stepNode = this.ir.steps.find((s) => s.id === stepId);
        if (!stepNode || !stepNode.actions)
          continue;
        const isFirstCycleOfStep = !this.previousActiveSteps.has(stepId);
        for (const action of stepNode.actions) {
          const qualifier = action.qualifier || "X";
          const resource = action.resourceType || "Q";
          const channel = action.channel || 1;
          if (resource === "Q") {
            switch (qualifier) {
              case "X":
                continuousOutputs.add(channel);
                this.outputs.set(channel, true);
                break;
              case "S":
                if (isFirstCycleOfStep || !this.outputs.get(channel)) {
                  this.outputs.set(channel, true);
                }
                break;
              case "R":
                if (isFirstCycleOfStep || this.outputs.get(channel)) {
                  this.outputs.set(channel, false);
                }
                break;
              case "Z":
                if (isFirstCycleOfStep) {
                  const cur = this.outputs.get(channel) ?? false;
                  this.outputs.set(channel, !cur);
                }
                break;
              case "P":
                if (isFirstCycleOfStep) {
                  this.outputs.set(channel, true);
                  continuousOutputs.add(channel);
                }
                break;
            }
          } else if (resource === "M") {
            switch (qualifier) {
              case "X":
                continuousMemories.add(channel);
                this.memories.set(channel, true);
                break;
              case "S":
                this.memories.set(channel, true);
                break;
              case "R":
                this.memories.set(channel, false);
                break;
              case "Z":
                if (isFirstCycleOfStep) {
                  const cur = this.memories.get(channel) ?? false;
                  this.memories.set(channel, !cur);
                }
                break;
            }
          }
        }
      }
      this.outputs.forEach((val, channel) => {
        const hasStoredAction = this.hasStoredActionFor("Q", channel);
        if (!hasStoredAction && !continuousOutputs.has(channel)) {
          this.outputs.set(channel, false);
        }
      });
      this.memories.forEach((val, channel) => {
        const hasStoredAction = this.hasStoredActionFor("M", channel);
        if (!hasStoredAction && !continuousMemories.has(channel)) {
          this.memories.set(channel, false);
        }
      });
    }
    hasStoredActionFor(resourceType, channel) {
      if (!this.ir)
        return false;
      for (const s of this.ir.steps) {
        if (s.actions) {
          for (const a of s.actions) {
            if (a.resourceType === resourceType && a.channel === channel && (a.qualifier === "S" || a.qualifier === "R" || a.qualifier === "Z")) {
              return true;
            }
          }
        }
      }
      return false;
    }
    buildContext() {
      const timerBools = new Map;
      this.timers.forEach((t, k) => timerBools.set(k, t.done));
      const stepBools = new Map;
      if (this.ir) {
        for (const s of this.ir.steps) {
          stepBools.set(s.id, this.activeSteps.has(s.id));
        }
      }
      return {
        inputs: this.inputs,
        remotes: this.remotes,
        analogs: this.analogs,
        memories: this.memories,
        steps: stepBools,
        timers: timerBools,
        counters: new Map
      };
    }
    notifyState() {
      if (this.onStateChangeCallbacks.length === 0)
        return;
      const state = this.getState();
      for (const cb of this.onStateChangeCallbacks) {
        cb(state);
      }
    }
  }
  // packages/core/src/simulator/LadderSimulatorEngine.ts
  class LadderSimulatorEngine {
    ir = null;
    timers = new Map;
    inputs = new Map;
    remotes = new Map;
    analogs = new Map;
    outputs = new Map;
    memories = new Map;
    counters = new Map;
    prevToggleStates = new Map;
    rungStates = new Map;
    nodeStates = new Map;
    cycleCount = 0;
    isRunning = false;
    intervalId = null;
    scanRateMs = 50;
    onStateChangeCallbacks = [];
    constructor(ir) {
      if (ir) {
        this.loadIR(ir);
      }
    }
    loadIR(ir) {
      this.stop();
      this.ir = ir;
      this.reset();
    }
    reset() {
      this.inputs.clear();
      this.remotes.clear();
      this.analogs.clear();
      this.outputs.clear();
      this.memories.clear();
      this.timers.clear();
      this.counters.clear();
      this.prevToggleStates.clear();
      this.rungStates.clear();
      this.nodeStates.clear();
      this.cycleCount = 0;
      if (!this.ir)
        return;
      if (this.ir.timers) {
        for (const t of this.ir.timers) {
          this.timers.set(t.id, {
            id: t.id,
            funct: t.funct ?? t.functionType ?? 1,
            presetMs: (t.preset ?? 5) * 1000,
            offsetMs: (t.offset ?? 0) * 1000,
            elapsedMs: 0,
            done: false,
            active: false
          });
        }
      }
      if (this.ir.counters) {
        for (const c of this.ir.counters) {
          this.counters.set(c.id, {
            id: c.id,
            funct: c.funct ?? c.functionType ?? 1,
            preset: c.preset ?? 5,
            count: 0,
            prevTrigger: false,
            done: false
          });
        }
      }
      for (const rung of this.ir.rungs || []) {
        this.rungStates.set(rung.id, false);
        for (const tok of collectOperandsFromLadderNode(rung.expression)) {
          const m = tok.match(/^([A-Z]+)(\d+)$/);
          if (!m)
            continue;
          const p = m[1];
          const ch = parseInt(m[2], 10);
          if (p === "T" && !this.timers.has(ch)) {
            this.timers.set(ch, {
              id: ch,
              funct: 1,
              presetMs: 5000,
              offsetMs: 0,
              elapsedMs: 0,
              done: false,
              active: false
            });
          } else if (p === "C" && !this.counters.has(ch)) {
            this.counters.set(ch, {
              id: ch,
              funct: 1,
              preset: 5,
              count: 0,
              prevTrigger: false,
              done: false
            });
          }
        }
        for (const output of rung.outputs || []) {
          if (output.kind === "coil") {
            if (output.resourceType === "Q" && !this.outputs.has(output.channel)) {
              this.outputs.set(output.channel, false);
            } else if (output.resourceType === "M" && !this.memories.has(output.channel)) {
              this.memories.set(output.channel, false);
            }
          } else if (output.kind === "timer") {
            this.timers.set(output.timerId, {
              id: output.timerId,
              funct: output.funct ?? 1,
              presetMs: (output.preset ?? 5) * 1000,
              offsetMs: (output.offset ?? 0) * 1000,
              elapsedMs: 0,
              done: false,
              active: false
            });
          } else if (output.kind === "counter") {
            const existing = this.counters.get(output.counterId);
            if (!existing || output.preset !== undefined) {
              this.counters.set(output.counterId, {
                id: output.counterId,
                funct: output.funct ?? existing?.funct ?? 1,
                preset: output.preset ?? existing?.preset ?? 5,
                count: 0,
                prevTrigger: false,
                done: false
              });
            }
          }
        }
      }
      this.notifySubscribers();
    }
    start(scanRateMs = 50) {
      if (this.isRunning)
        return;
      this.scanRateMs = scanRateMs;
      this.isRunning = true;
      this.step(this.scanRateMs);
      this.intervalId = setInterval(() => {
        this.step(this.scanRateMs);
      }, this.scanRateMs);
      this.notifySubscribers();
    }
    pause() {
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
      this.isRunning = false;
      this.notifySubscribers();
    }
    stop() {
      if (this.intervalId) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
      this.isRunning = false;
      this.reset();
    }
    step(dtMs = 50) {
      if (!this.ir)
        return;
      this.cycleCount++;
      this.nodeStates.clear();
      const timerTriggers = new Map;
      for (const rung of this.ir.rungs || []) {
        const ctx = this.buildEvalContext();
        const energized = this.evaluateNodeWithTracking(rung.expression, ctx);
        this.rungStates.set(rung.id, energized);
        (rung.outputs || []).forEach((output, idx) => {
          const outKey = output.id || `rung_${rung.id}_out_${idx}`;
          if (output.kind === "coil") {
            const targetMap = output.resourceType === "M" ? this.memories : this.outputs;
            if (output.coilType === "SET") {
              if (energized)
                targetMap.set(output.channel, true);
            } else if (output.coilType === "RESET") {
              if (energized)
                targetMap.set(output.channel, false);
            } else if (output.coilType === "TOGGLE") {
              const prev = this.prevToggleStates.get(outKey) ?? false;
              if (energized && !prev) {
                targetMap.set(output.channel, !(targetMap.get(output.channel) ?? false));
              }
              this.prevToggleStates.set(outKey, energized);
            } else {
              targetMap.set(output.channel, energized);
            }
            this.nodeStates.set(outKey, targetMap.get(output.channel) ?? false);
          } else if (output.kind === "timer") {
            timerTriggers.set(output.timerId, energized);
            const tm = this.timers.get(output.timerId);
            this.nodeStates.set(outKey, Boolean(tm?.done || energized));
          } else if (output.kind === "counter") {
            const cnt = this.counters.get(output.counterId);
            if (cnt) {
              if (output.mode === "RESET") {
                if (energized) {
                  cnt.count = 0;
                  cnt.done = false;
                }
              } else {
                if (energized && !cnt.prevTrigger) {
                  cnt.count++;
                  cnt.done = cnt.count >= cnt.preset;
                }
                cnt.prevTrigger = energized;
              }
              this.nodeStates.set(outKey, cnt.done);
            }
          }
        });
      }
      this.updateTimers(dtMs, timerTriggers);
      this.notifySubscribers();
    }
    evaluateNodeWithTracking(node, ctx) {
      if (!node)
        return true;
      let res = false;
      switch (node.kind) {
        case "constant":
          res = node.value;
          break;
        case "contact":
        case "compare":
          res = ExpressionEvaluator.evaluate(ladderNodeToEvalExpression(node), ctx);
          break;
        case "series":
          res = (node.items || []).every((item) => this.evaluateNodeWithTracking(item, ctx));
          break;
        case "parallel": {
          const results = (node.branches || []).map((branch) => this.evaluateNodeWithTracking(branch, ctx));
          res = results.some(Boolean);
          break;
        }
      }
      if (node.id) {
        this.nodeStates.set(node.id, res);
      }
      return res;
    }
    updateTimers(dtMs, triggers) {
      for (const [id, timer] of this.timers.entries()) {
        const triggered = triggers.get(id) ?? false;
        timer.active = triggered;
        if (timer.funct === 2) {
          if (triggered) {
            timer.done = true;
            timer.elapsedMs = 0;
          } else if (timer.done) {
            timer.elapsedMs += dtMs;
            if (timer.elapsedMs >= timer.presetMs) {
              timer.elapsedMs = timer.presetMs;
              timer.done = false;
            }
          }
        } else if (timer.funct === 3) {
          if (triggered) {
            const tOn = timer.presetMs > 0 ? timer.presetMs : 1000;
            const tOff = timer.offsetMs > 0 ? timer.offsetMs : tOn;
            timer.elapsedMs = (timer.elapsedMs + dtMs) % (tOn + tOff);
            timer.done = timer.elapsedMs < tOn;
          } else {
            timer.elapsedMs = 0;
            timer.done = false;
          }
        } else {
          if (triggered) {
            if (!timer.done) {
              timer.elapsedMs += dtMs;
              if (timer.elapsedMs >= timer.presetMs) {
                timer.elapsedMs = timer.presetMs;
                timer.done = true;
              }
            }
          } else {
            timer.elapsedMs = 0;
            timer.done = false;
          }
        }
      }
    }
    buildEvalContext() {
      const timersDone = new Map;
      for (const [id, t] of this.timers.entries()) {
        timersDone.set(id, t.done);
      }
      const countersDone = new Map;
      for (const [id, c] of this.counters.entries()) {
        countersDone.set(id, c.done);
      }
      return {
        inputs: this.inputs,
        outputs: this.outputs,
        remotes: this.remotes,
        analogs: this.analogs,
        memories: this.memories,
        steps: this.memories,
        timers: timersDone,
        counters: countersDone
      };
    }
    setDigitalInput(channel, state) {
      this.inputs.set(channel, state);
      if (!this.isRunning) {
        this.notifySubscribers();
      }
    }
    setRemoteInput(channel, state) {
      this.remotes.set(channel, state);
      if (!this.isRunning) {
        this.notifySubscribers();
      }
    }
    setAnalogInput(channel, value) {
      this.analogs.set(channel, value);
      if (!this.isRunning) {
        this.notifySubscribers();
      }
    }
    setMemory(channel, state) {
      this.memories.set(channel, state);
      this.notifySubscribers();
    }
    getState() {
      const timersRecord = {};
      for (const [id, t] of this.timers.entries()) {
        timersRecord[id] = { ...t };
      }
      const countersRecord = {};
      for (const [id, c] of this.counters.entries()) {
        countersRecord[id] = { id: c.id, count: c.count, preset: c.preset, done: c.done };
      }
      return {
        activeSteps: [],
        validTransitions: [],
        rungStates: Object.fromEntries(this.rungStates.entries()),
        nodeStates: Object.fromEntries(this.nodeStates.entries()),
        inputs: Object.fromEntries(this.inputs.entries()),
        remotes: Object.fromEntries(this.remotes.entries()),
        analogs: Object.fromEntries(this.analogs.entries()),
        outputs: Object.fromEntries(this.outputs.entries()),
        memories: Object.fromEntries(this.memories.entries()),
        timers: timersRecord,
        counters: countersRecord,
        cycleCount: this.cycleCount,
        isRunning: this.isRunning
      };
    }
    subscribe(callback) {
      this.onStateChangeCallbacks.push(callback);
      callback(this.getState());
      return () => {
        this.onStateChangeCallbacks = this.onStateChangeCallbacks.filter((cb) => cb !== callback);
      };
    }
    notifySubscribers() {
      const state = this.getState();
      for (const cb of this.onStateChangeCallbacks) {
        cb(state);
      }
    }
  }
  // packages/core/src/index.ts
  CodeGeneratorRegistry.register(new Userver03Generator);
  CodeGeneratorRegistry.register(new ArduinoGenerator);

  // packages/core/src/browser.ts
  globalThis.GrafcetCore = exports_src;
})();
