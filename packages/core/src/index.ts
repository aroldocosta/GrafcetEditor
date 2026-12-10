export * from './ir/GrafcetIR.js';
export * from './ir/LadderIR.js';
export * from './platforms/PlatformProfile.js';
export * from './generator/ICodeGenerator.js';
export * from './generator/CodeGeneratorRegistry.js';
export * from './targets/Userver03Generator.js';
export * from './targets/ArduinoGenerator.js';
export * from './validator/ReceptivityValidator.js';
export * from './validator/GrafcetStructureValidator.js';
export * from './validator/LadderValidator.js';
export * from './simulator/ExpressionEvaluator.js';
export * from './simulator/GrafcetSimulatorEngine.js';
export * from './simulator/LadderSimulatorEngine.js';

import { CodeGeneratorRegistry } from './generator/CodeGeneratorRegistry.js';
import { Userver03Generator } from './targets/Userver03Generator.js';
import { ArduinoGenerator } from './targets/ArduinoGenerator.js';

// Registrar geradores disponíveis no carregamento do módulo
CodeGeneratorRegistry.register(new Userver03Generator());
CodeGeneratorRegistry.register(new ArduinoGenerator());
