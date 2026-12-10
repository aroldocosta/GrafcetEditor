import { ProjectIR } from '../ir/LadderIR.js';
export type PinCapability = 'DIGITAL_IN' | 'DIGITAL_OUT' | 'ANALOG_IN';
export interface PinDescriptor {
    id: string;
    label: string;
    capabilities: PinCapability[];
    pullupSupported?: boolean;
    warning?: string;
}
export interface HardwarePinMap {
    I: Record<number, string>;
    Q: Record<number, string>;
    A: Record<number, string>;
}
export interface ProjectHardwareConfig {
    platformId: string;
    inputMode?: 'INPUT_PULLUP' | 'INPUT';
    relayActiveLow?: boolean;
    pins: HardwarePinMap;
}
export interface PlatformLimits {
    maxSteps: number;
    maxMemories: number;
    maxDigitalInputs: number;
    maxDigitalOutputs: number;
    maxRemoteInputs: number;
    maxTimers: number;
    maxCounters: number;
    maxComparators: number;
    adcBits: number;
    adcVref: number;
}
export interface PlatformProfile {
    id: string;
    name: string;
    shortName: string;
    architecture: 'managed' | 'avr' | 'esp8266' | 'esp32';
    category: 'managed' | 'open';
    description: string;
    supportsBES: boolean;
    supportsARD: boolean;
    requiresPinConfig: boolean;
    defaultInputMode: 'INPUT_PULLUP' | 'INPUT';
    defaultRelayActiveLow: boolean;
    limits: PlatformLimits;
    pins: PinDescriptor[];
    defaultPins: HardwarePinMap;
}
export interface PlatformAuditIssue {
    severity: 'error' | 'warning';
    code: string;
    location: string;
    message: string;
}
export interface PlatformAuditResult {
    compatible: boolean;
    errors: PlatformAuditIssue[];
    warnings: PlatformAuditIssue[];
    issues: PlatformAuditIssue[];
}
export declare const OFICINABR_URL = "https://www.oficinabr.com.br";
export declare const PLATFORM_PROFILES: Record<string, PlatformProfile>;
export declare class PlatformRegistry {
    static get(platformId?: string): PlatformProfile;
    static list(): PlatformProfile[];
    static has(platformId?: string): boolean;
}
export declare function createDefaultHardwareConfig(platformId?: string): ProjectHardwareConfig;
export declare function getSortedChannels(pinMap?: Record<number, string>): number[];
export declare function getEffectiveChannels(profile: PlatformProfile, hardware?: ProjectHardwareConfig): {
    I: number[];
    Q: number[];
    A: number[];
    R: number[];
    T: number[];
    C: number[];
    M: number[];
    maxComparatorsCount?: undefined;
} | {
    I: number[];
    Q: number[];
    A: number[];
    R: number[];
    T: number[];
    C: number[];
    M: number[];
    maxComparatorsCount: number;
};
export declare function auditPlatformCompatibility(ir: ProjectIR, targetProfile: PlatformProfile, targetHardware?: ProjectHardwareConfig): PlatformAuditResult;
