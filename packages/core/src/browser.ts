import * as GrafcetCoreModule from './index.js';

// Expor API unificada de @grafcet/core no navegador sem duplicação
(globalThis as Record<string, unknown>).GrafcetCore = GrafcetCoreModule;

export * from './index.js';
