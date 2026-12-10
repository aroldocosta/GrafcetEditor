import { ProjectHardwareConfig } from '../platforms/PlatformProfile.js';
import {
  ComparatConfig,
  ComparerConfig,
  CounterConfig,
  GrafcetIR,
  TimerConfig,
} from './GrafcetIR.js';

export type ProjectLanguage = 'grafcet' | 'ladder';

export type LadderContactVariant = 'NO' | 'NC';
export type LadderCompareOperator = '>' | '>=' | '<' | '<=' | '==' | '!=';
export type LadderCoilType = 'NORMAL' | 'SET' | 'RESET' | 'TOGGLE';
export type LadderCoilResource = 'Q' | 'M';

export interface LadderContactNode {
  kind: 'contact';
  id?: string;
  variant: LadderContactVariant;
  operand: string; // Ex: "I1", "Q1", "M1", "T1", "C1", "R1", "A1"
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

export type LadderNode =
  | LadderContactNode
  | LadderCompareNode
  | LadderConstantNode
  | LadderSeriesNode
  | LadderParallelNode;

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
  funct: number; // 1 = TON, 2 = TOFF, 3 = INTERMITENTE
  preset: number; // segundos
  offset?: number; // segundos (usado em INTERMITENTE)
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

export type LadderOutput =
  | LadderCoilOutput
  | LadderTimerOutput
  | LadderCounterOutput;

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

export function isLadderIR(ir: unknown): ir is LadderIR {
  if (!ir || typeof ir !== 'object') return false;
  const candidate = ir as Record<string, unknown>;
  return candidate.language === 'ladder' || Array.isArray(candidate.rungs);
}

/**
 * Converte um nó da árvore booleana Ladder em expressão BES (*, +, !).
 * Comparadores analógicos são emitidos como `A{n}` (ou `A{analogId}`).
 */
export function ladderNodeToBesExpression(
  node: LadderNode | undefined,
  compareAliasResolver?: (cmp: LadderCompareNode) => string
): string {
  if (!node) return '1';

  switch (node.kind) {
    case 'constant':
      return node.value ? '1' : '0';

    case 'contact': {
      const token = (node.operand || '').trim().toUpperCase();
      if (!token) return '1';
      return node.variant === 'NC' ? `!${token}` : token;
    }

    case 'compare': {
      if (compareAliasResolver) {
        return compareAliasResolver(node);
      }
      return `A${Number(node.analogId) || 1}`;
    }

    case 'series': {
      const items = (node.items || []).filter(Boolean);
      if (items.length === 0) return '1';
      const parts = items.map((child) => {
        const expr = ladderNodeToBesExpression(child, compareAliasResolver);
        return child.kind === 'parallel' && (child.branches?.length || 0) > 1
          ? `(${expr})`
          : expr;
      });
      return parts.join('*');
    }

    case 'parallel': {
      const branches = (node.branches || []).filter(Boolean);
      if (branches.length === 0) return '0';
      return branches
        .map((child) => ladderNodeToBesExpression(child, compareAliasResolver))
        .join('+');
    }
  }
}

/**
 * Converte um nó da árvore booleana Ladder em expressão C++ para Arduino/ESP.
 */
export function ladderNodeToCppExpression(node: LadderNode | undefined): string {
  if (!node) return 'true';

  switch (node.kind) {
    case 'constant':
      return node.value ? 'true' : 'false';

    case 'contact': {
      const raw = (node.operand || '').trim().toUpperCase();
      const match = raw.match(/^([IEQMTCAR])(\d+)$/);
      if (!match) return 'false';
      const prefix = match[1] === 'E' ? 'I' : match[1] === 'X' ? 'M' : match[1];
      const ch = parseInt(match[2], 10);
      const expr = `${prefix}[${ch}]`;
      return node.variant === 'NC' ? `!${expr}` : expr;
    }

    case 'compare': {
      const ch = Number(node.analogId) || 1;
      const op = node.operator || '>=';
      const val = Number(node.value ?? 0);
      return `(A_volts[${ch}] ${op} ${val}f)`;
    }

    case 'series': {
      const items = (node.items || []).filter(Boolean);
      if (items.length === 0) return 'true';
      const parts = items.map((child) => {
        const expr = ladderNodeToCppExpression(child);
        return child.kind === 'parallel' && (child.branches?.length || 0) > 1
          ? `(${expr})`
          : expr;
      });
      return parts.join(' && ');
    }

    case 'parallel': {
      const branches = (node.branches || []).filter(Boolean);
      if (branches.length === 0) return 'false';
      return branches.map((child) => ladderNodeToCppExpression(child)).join(' || ');
    }
  }
}

/**
 * Converte um nó da árvore Ladder em expressão compatível com o ExpressionEvaluator do simulador.
 */
export function ladderNodeToEvalExpression(node: LadderNode | undefined): string {
  if (!node) return '1';

  switch (node.kind) {
    case 'constant':
      return node.value ? '1' : '0';

    case 'contact': {
      const token = (node.operand || '').trim().toUpperCase();
      if (!token) return '1';
      return node.variant === 'NC' ? `!${token}` : token;
    }

    case 'compare': {
      const ch = Number(node.analogId) || 1;
      const op = node.operator || '>=';
      const val = Number(node.value ?? 0);
      return `A${ch} ${op} ${val}`;
    }

    case 'series': {
      const items = (node.items || []).filter(Boolean);
      if (items.length === 0) return '1';
      const parts = items.map((child) => {
        const expr = ladderNodeToEvalExpression(child);
        return child.kind === 'parallel' && (child.branches?.length || 0) > 1
          ? `(${expr})`
          : expr;
      });
      return parts.join('*');
    }

    case 'parallel': {
      const branches = (node.branches || []).filter(Boolean);
      if (branches.length === 0) return '0';
      return branches.map((child) => ladderNodeToEvalExpression(child)).join('+');
    }
  }
}

/**
 * Extrai todos os operandos de contatos presentes em um nó Ladder.
 */
export function collectOperandsFromLadderNode(node: LadderNode | undefined, acc: string[] = []): string[] {
  if (!node) return acc;

  switch (node.kind) {
    case 'contact':
      if (node.operand) acc.push(node.operand.trim().toUpperCase());
      break;
    case 'compare':
      acc.push(`A${Number(node.analogId) || 1}`);
      break;
    case 'series':
      (node.items || []).forEach((child) => collectOperandsFromLadderNode(child, acc));
      break;
    case 'parallel':
      (node.branches || []).forEach((child) => collectOperandsFromLadderNode(child, acc));
      break;
  }

  return acc;
}
