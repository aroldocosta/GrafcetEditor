import { PlatformProfile, ProjectHardwareConfig } from '../platforms/PlatformProfile.js';
export interface ValidationResult {
    isValid: boolean;
    normalizedExpression: string;
    tokens: string[];
    errors: string[];
}
export declare class ReceptivityValidator {
    /**
     * Limites padrão (perfil uServer03):
     * DIGITAL_QTY = 8 (I1-I8 ou E1-E8)
     * RELAY_QTY = 8 (Q1-Q8)
     * REMOTE_QTY = 8 (R1-R8)
     * MEMORY_QTY = 128 (M1-M128 ou X1-X128)
     * TIMER_QTY = 16 (T1-T16)
     * COUNTER_QTY = 8 (C1-C8)
     * COMPARATOR_QTY = 8 (A1-A8)
     * CONSTANTES = 1 (True) ou 0 (False)
     */
    static readonly HARDWARE_PATTERN: RegExp;
    static normalize(expression: string): string;
    static validateTokenForPlatform(token: string, profile: PlatformProfile, hardware?: ProjectHardwareConfig): string | null;
    static validate(expression: string, profile?: PlatformProfile, hardware?: ProjectHardwareConfig): ValidationResult;
}
