import { LadderIR } from '../ir/LadderIR.js';
import { TimerState } from './GrafcetSimulatorEngine.js';
export interface LadderCounterState {
    id: number;
    funct: number;
    preset: number;
    count: number;
    prevTrigger: boolean;
    done: boolean;
}
export interface LadderSimulationState {
    activeSteps: number[];
    validTransitions: number[];
    rungStates: Record<number, boolean>;
    nodeStates: Record<string, boolean>;
    inputs: Record<number, boolean>;
    remotes: Record<number, boolean>;
    analogs: Record<number, number>;
    outputs: Record<number, boolean>;
    memories: Record<number, boolean>;
    timers: Record<number, {
        id: number;
        funct: number;
        elapsedMs: number;
        presetMs: number;
        offsetMs: number;
        done: boolean;
        active: boolean;
    }>;
    counters: Record<number, {
        id: number;
        count: number;
        preset: number;
        done: boolean;
    }>;
    cycleCount: number;
    isRunning: boolean;
}
export type LadderStateChangeCallback = (state: LadderSimulationState) => void;
export declare class LadderSimulatorEngine {
    ir: LadderIR | null;
    timers: Map<number, TimerState>;
    private inputs;
    private remotes;
    private analogs;
    private outputs;
    private memories;
    private counters;
    private prevToggleStates;
    private rungStates;
    private nodeStates;
    private cycleCount;
    private isRunning;
    private intervalId;
    private scanRateMs;
    private onStateChangeCallbacks;
    constructor(ir?: LadderIR);
    loadIR(ir: LadderIR): void;
    reset(): void;
    start(scanRateMs?: number): void;
    pause(): void;
    stop(): void;
    step(dtMs?: number): void;
    private evaluateNodeWithTracking;
    private updateTimers;
    private buildEvalContext;
    setDigitalInput(channel: number, state: boolean): void;
    setRemoteInput(channel: number, state: boolean): void;
    setAnalogInput(channel: number, value: number): void;
    setMemory(channel: number, state: boolean): void;
    getState(): LadderSimulationState;
    subscribe(callback: LadderStateChangeCallback): () => void;
    private notifySubscribers;
}
