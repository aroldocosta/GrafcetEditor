import { LadderIR } from '../ir/LadderIR.js';
import { PlatformProfile, ProjectHardwareConfig } from '../platforms/PlatformProfile.js';
export interface LadderValidationResult {
    isValid: boolean;
    errors: string[];
    warnings: string[];
}
export declare class LadderValidator {
    /**
     * Valida estrutura, operandos por plataforma e conflitos semânticos de um diagrama Ladder.
     */
    static validate(ir: LadderIR, profile?: PlatformProfile, hardware?: ProjectHardwareConfig): LadderValidationResult;
    private static validateNodeStructure;
}
