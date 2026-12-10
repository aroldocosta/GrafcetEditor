export function isLadderIR(ir) {
    if (!ir || typeof ir !== 'object')
        return false;
    const candidate = ir;
    return candidate.language === 'ladder' || Array.isArray(candidate.rungs);
}
/**
 * Converte um nó da árvore booleana Ladder em expressão BES (*, +, !).
 * Comparadores analógicos são emitidos como `A{n}` (ou `A{analogId}`).
 */
export function ladderNodeToBesExpression(node, compareAliasResolver) {
    if (!node)
        return '1';
    switch (node.kind) {
        case 'constant':
            return node.value ? '1' : '0';
        case 'contact': {
            const token = (node.operand || '').trim().toUpperCase();
            if (!token)
                return '1';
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
            if (items.length === 0)
                return '1';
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
            if (branches.length === 0)
                return '0';
            return branches
                .map((child) => ladderNodeToBesExpression(child, compareAliasResolver))
                .join('+');
        }
    }
}
/**
 * Converte um nó da árvore booleana Ladder em expressão C++ para Arduino/ESP.
 */
export function ladderNodeToCppExpression(node) {
    if (!node)
        return 'true';
    switch (node.kind) {
        case 'constant':
            return node.value ? 'true' : 'false';
        case 'contact': {
            const raw = (node.operand || '').trim().toUpperCase();
            const match = raw.match(/^([IEQMTCAR])(\d+)$/);
            if (!match)
                return 'false';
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
            if (items.length === 0)
                return 'true';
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
            if (branches.length === 0)
                return 'false';
            return branches.map((child) => ladderNodeToCppExpression(child)).join(' || ');
        }
    }
}
/**
 * Converte um nó da árvore Ladder em expressão compatível com o ExpressionEvaluator do simulador.
 */
export function ladderNodeToEvalExpression(node) {
    if (!node)
        return '1';
    switch (node.kind) {
        case 'constant':
            return node.value ? '1' : '0';
        case 'contact': {
            const token = (node.operand || '').trim().toUpperCase();
            if (!token)
                return '1';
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
            if (items.length === 0)
                return '1';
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
            if (branches.length === 0)
                return '0';
            return branches.map((child) => ladderNodeToEvalExpression(child)).join('+');
        }
    }
}
/**
 * Extrai todos os operandos de contatos presentes em um nó Ladder.
 */
export function collectOperandsFromLadderNode(node, acc = []) {
    if (!node)
        return acc;
    switch (node.kind) {
        case 'contact':
            if (node.operand)
                acc.push(node.operand.trim().toUpperCase());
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
