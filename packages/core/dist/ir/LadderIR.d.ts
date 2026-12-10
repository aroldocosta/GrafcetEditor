import { ProjectHardwareConfig } from '../platforms/PlatformProfile.js';
import { ComparatConfig, ComparerConfig, CounterConfig, GrafcetIR, TimerConfig } from './GrafcetIR.js';
export type ProjectLanguage = 'grafcet' | 'ladder';
export type LadderContactVariant = 'NO' | 'NC';
export type LadderCompareOperator = '>' | '>=' | '<' | '<=' | '==' | '!=';
export type LadderCoilType = 'NORMAL' | 'SET' | 'RESET' | 'TOGGLE';
export type LadderCoilResource = 'Q' | 'M';
export interface LadderContactNode {
    kind: 'contact';
    id?: string;
    variant: LadderContactVariant;
    operand: string;
    label?: string;
}
export interface LadderCompareNode {
    kind: 'compare';
    id?: string;
    analogId: number;
    operator: LadderCompareOperator;
    value: number;
}
export interface LadderConstantNode {
    kind: 'constant';
    id?: string;
    value: boolean;
}
export interface LadderSeriesNode {
    kind: 'series';
    id?: string;
    items: LadderNode[];
}
export interface LadderParallelNode {
    kind: 'parallel';
    id?: string;
    branches: LadderNode[];
}
export type LadderNode = LadderContactNode | LadderCompareNode | LadderConstantNode | LadderSeriesNode | LadderParallelNode;
export interface LadderCoilOutput {
    kind: 'coil';
    id?: string;
    coilType: LadderCoilType;
    resourceType: LadderCoilResource;
    channel: number;
    description?: string;
}
export interface LadderTimerOutput {
    kind: 'timer';
    id?: string;
    timerId: number;
    funct: number;
    preset: number;
    offset?: number;
    description?: string;
}
export interface LadderCounterOutput {
    kind: 'counter';
    id?: string;
    counterId: number;
    mode: 'COUNT' | 'RESET';
    funct?: number;
    preset?: number;
    offset?: number;
    description?: string;
}
export type LadderOutput = LadderCoilOutput | LadderTimerOutput | LadderCounterOutput;
export interface LadderRung {
    id: number;
    comment?: string;
    expression: LadderNode;
    outputs: LadderOutput[];
}
export interface LadderIR {
    language: 'ladder';
    name?: string;
    hardware?: ProjectHardwareConfig;
    rungs: LadderRung[];
    timers?: TimerConfig[];
    counters?: CounterConfig[];
    comparats?: ComparatConfig[];
    comparers?: ComparerConfig[];
}
export type ProjectIR = GrafcetIR | LadderIR;
export declare function isLadderIR(ir: unknown): ir is LadderIR;
/**
 * Converte um nó da árvore booleana Ladder em expressão BES (*, +, !).
 * Comparadores analógicos são emitidos como `A{n}` (ou `A{analogId}`).
 */
export declare function ladderNodeToBesExpression(node: LadderNode | undefined, compareAliasResolver?: (cmp: LadderCompareNode) => string): string;
/**
 * Converte um nó da árvore booleana Ladder em expressão C++ para Arduino/ESP.
 */
export declare function ladderNodeToCppExpression(node: LadderNode | undefined): string;
/**
 * Converte um nó da árvore Ladder em expressão compatível com o ExpressionEvaluator do simulador.
 */
export declare function ladderNodeToEvalExpression(node: LadderNode | undefined): string;
/**
 * Extrai todos os operandos de contatos presentes em um nó Ladder.
 */
export declare function collectOperandsFromLadderNode(node: LadderNode | undefined, acc?: string[]): string[];
