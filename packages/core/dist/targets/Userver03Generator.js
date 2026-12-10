import { collectOperandsFromLadderNode, isLadderIR, ladderNodeToBesExpression, } from '../ir/LadderIR.js';
import { LadderValidator } from '../validator/LadderValidator.js';
import { PlatformRegistry } from '../platforms/PlatformProfile.js';
export class Userver03Generator {
    targetId = 'userver03';
    name = 'userver03 (Boolean Expressions JSON)';
    fileExtension = 'cfg';
    mimeType = 'application/json';
    generate(ir) {
        if (isLadderIR(ir)) {
            return this.generateLadder(ir);
        }
        return this.generateGrafcet(ir);
    }
    generateLadder(ir) {
        const profile = PlatformRegistry.get(ir.hardware?.platformId || 'userver03');
        const validation = LadderValidator.validate(ir, profile, ir.hardware);
        if (!validation.isValid) {
            throw new Error(`Diagrama Ladder inválido:\n${validation.errors.join('\n')}`);
        }
        const lines = [];
        const actionsMap = new Map();
        const timersMap = new Map();
        const countersMap = new Map();
        const comparatsMap = new Map();
        (ir.timers || []).forEach((t) => timersMap.set(t.id, {
            id: t.id,
            funct: t.funct ?? t.functionType ?? 1,
            preset: t.preset ?? 5,
            offset: t.offset ?? 0,
        }));
        (ir.counters || []).forEach((c) => countersMap.set(c.id, {
            id: c.id,
            funct: c.funct ?? c.functionType ?? 1,
            preset: c.preset ?? 5,
            offset: c.offset ?? 0,
        }));
        (ir.comparats || ir.comparers || []).forEach((cmp) => comparatsMap.set(cmp.id, {
            id: cmp.id,
            offset: cmp.offset ?? 0,
            funct: cmp.funct ?? cmp.functionType ?? 2,
            preset: cmp.preset ?? 2.15,
            analogId: cmp.analogId ?? cmp.port ?? 1,
        }));
        const resolveCompare = (cmp) => {
            const functMap = {
                '<=': 1,
                '>=': 2,
                '==': 2,
                '<': 3,
                '>': 4,
                '!=': 4,
            };
            const funct = functMap[cmp.operator] ?? 2;
            const analogId = Number(cmp.analogId) || 1;
            // Reaproveitar comparador existente idêntico ou alocar novo canal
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
                analogId,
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
            const expr = this.normalizeReceptivity(ladderNodeToBesExpression(rung.expression, resolveCompare)) || '1';
            // Garantir que operandos referenciados em contatos existam nos mapas de configuração
            for (const tok of collectOperandsFromLadderNode(rung.expression)) {
                const m = tok.match(/^([A-Z]+)(\d+)$/);
                if (!m)
                    continue;
                const prefix = m[1];
                const ch = parseInt(m[2], 10);
                if (prefix === 'T' && !timersMap.has(ch)) {
                    timersMap.set(ch, { id: ch, funct: 1, preset: 5, offset: 0 });
                }
                else if (prefix === 'C' && !countersMap.has(ch)) {
                    countersMap.set(ch, { id: ch, funct: 1, preset: 5, offset: 0 });
                }
                else if (prefix === 'A' && !comparatsMap.has(ch)) {
                    comparatsMap.set(ch, { id: ch, offset: 0, funct: 2, preset: 2.15, analogId: ch });
                }
            }
            for (const output of rung.outputs) {
                if (output.kind === 'coil') {
                    const prefix = output.coilType === 'SET'
                        ? 'S'
                        : output.coilType === 'RESET'
                            ? 'R'
                            : output.coilType === 'TOGGLE'
                                ? 'Z'
                                : 'X';
                    const res = (output.resourceType || 'Q').toUpperCase();
                    const ch = Number(output.channel) || 1;
                    pushCoilExpr(`${prefix}${res}${ch}`, expr);
                }
                else if (output.kind === 'timer') {
                    const tid = Number(output.timerId) || 1;
                    timersMap.set(tid, {
                        id: tid,
                        funct: output.funct ?? 1,
                        preset: output.preset ?? 5,
                        offset: output.offset ?? 0,
                    });
                    pushCoilExpr(`XT${tid}`, expr);
                }
                else if (output.kind === 'counter') {
                    const cid = Number(output.counterId) || 1;
                    if (!countersMap.has(cid) || output.preset !== undefined) {
                        countersMap.set(cid, {
                            id: cid,
                            funct: output.funct ?? (countersMap.get(cid)?.funct ?? 1),
                            preset: output.preset ?? (countersMap.get(cid)?.preset ?? 5),
                            offset: output.offset ?? (countersMap.get(cid)?.offset ?? 0),
                        });
                    }
                    const prefix = output.mode === 'RESET' ? 'RC' : 'XC';
                    pushCoilExpr(`${prefix}${cid}`, expr);
                }
            }
        }
        for (const [coilKey, exprList] of actionsMap.entries()) {
            lines.push(`${coilKey}=${exprList.join('+')}`);
        }
        lines.push('SM128=1;');
        const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
        const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
        const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);
        const formattedContent = this.formatInterpreterConfig({
            lines,
            timers,
            counters,
            comparats,
        });
        return {
            targetId: this.targetId,
            filename: 'code_param.cfg',
            mimeType: this.mimeType,
            content: formattedContent,
            metadata: {
                language: 'ladder',
                totalLines: lines.length,
                rungsCount: ir.rungs.length,
                warnings: validation.warnings,
                config: {
                    lines,
                    timers,
                    counters,
                    comparats,
                },
            },
        };
    }
    generateGrafcet(ir) {
        const lines = [];
        // 0. Validar limite de 127 memórias para etapas (M128 é reservada para inicialização de boot)
        for (const step of ir.steps) {
            if (step.id > 127) {
                throw new Error(`Limite de memória excedido: Etapa ${step.id} ultrapassa o limite máximo de 127 memórias (M128 é reservada para inicialização direta).`);
            }
        }
        if (ir.steps.length > 127) {
            throw new Error(`Limite de memória excedido: O Grafcet possui ${ir.steps.length} etapas, ultrapassando o limite máximo de 127 memórias.`);
        }
        // 1. Processar Transições e Evolução de Etapas (Set e Reset das memórias Mn)
        const setMap = new Map();
        const resetMap = new Map();
        // Inicializar etapas do tipo Start com o termo de boot '!M128'
        for (const step of ir.steps) {
            if (step.isInitial) {
                setMap.set(step.id, ['!M128']);
            }
        }
        for (const transition of ir.transitions) {
            const normalizedReceptivity = this.normalizeReceptivity(transition.receptivity);
            // Condição de origem: M1 ou (M1*M2) para convergência E
            const fromCond = transition.fromSteps
                .map(stepId => `M${stepId}`)
                .join('*');
            const fullCondition = normalizedReceptivity
                ? `${fromCond}*${normalizedReceptivity}`
                : fromCond;
            // Ativação das etapas de destino (Set M_to)
            for (const toStepId of transition.toSteps) {
                if (!setMap.has(toStepId))
                    setMap.set(toStepId, []);
                setMap.get(toStepId).push(fullCondition);
            }
            // Desativação das etapas de origem (Reset M_from)
            for (const fromStepId of transition.fromSteps) {
                if (!resetMap.has(fromStepId))
                    resetMap.set(fromStepId, []);
                resetMap.get(fromStepId).push(fullCondition);
            }
        }
        // Adicionar equações de ativação de etapas (SMn)
        for (const [stepId, conditions] of setMap.entries()) {
            lines.push(`SM${stepId}=${conditions.join('+')}`);
        }
        // Adicionar equações de desativação de etapas (RMn)
        for (const [stepId, conditions] of resetMap.entries()) {
            lines.push(`RM${stepId}=${conditions.join('+')}`);
        }
        // 2. Processar Ações associadas a cada Etapa (agrupadas por chave de bobina)
        const actionsMap = new Map();
        for (const step of ir.steps) {
            const stepMarker = `M${step.id}`;
            for (const action of step.actions) {
                // Extrair Qualificador (X, S, R, Z, T), Tipo (Q, M, T, C, A) e Canal (1..N)
                const qualifier = (action.qualifier || action.type || 'X').toUpperCase();
                let resourceType = (action.resourceType || 'Q').toUpperCase();
                let channel = action.channel || 1;
                // Suporte para campos herdados caso 'target' estivesse preenchido (ex: "Q3")
                if (action.target && !action.resourceType) {
                    const match = action.target.match(/^([a-zA-Z]+)(\d+)$/);
                    if (match) {
                        resourceType = match[1].toUpperCase();
                        channel = parseInt(match[2], 10);
                    }
                }
                let effectiveQualifier = qualifier;
                if (qualifier === 'T') {
                    resourceType = 'T';
                    effectiveQualifier = 'X';
                }
                const coilTarget = `${resourceType}${channel}`;
                let coilPrefix = 'X';
                switch (effectiveQualifier) {
                    case 'X':
                    case 'P':
                    case 'N': // Sem Retenção (Normal)
                        coilPrefix = 'X';
                        break;
                    case 'S': // Set (Ativa Retenção / Latch)
                        coilPrefix = 'S';
                        break;
                    case 'R': // Reset (Desativa Retenção / Unlatch)
                        coilPrefix = 'R';
                        break;
                    case 'Z': // Toggle (Inverte Estado)
                        coilPrefix = 'Z';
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
        // Adicionar equações de bobinas unificadas
        for (const [coilKey, stepMarkers] of actionsMap.entries()) {
            lines.push(`${coilKey}=${stepMarkers.join('+')}`);
        }
        // Adicionar retenção da memória auxiliar de inicialização direta (M128) sempre na última linha
        lines.push('SM128=1');
        // 3. Coletar e agrupar parâmetros de recursos T (Timer), C (Contador), A (Comparador Analógico)
        const timersMap = new Map();
        const countersMap = new Map();
        const comparatsMap = new Map();
        // Inicializar com entradas explícitas do ir.timers, ir.counters, ir.comparats
        (ir.timers || []).forEach(t => timersMap.set(t.id, {
            id: t.id,
            funct: t.funct ?? t.functionType ?? 1,
            preset: t.preset ?? 5,
            offset: t.offset ?? 0
        }));
        (ir.counters || []).forEach(c => countersMap.set(c.id, {
            id: c.id,
            funct: c.funct ?? c.functionType ?? 1,
            preset: c.preset ?? 5,
            offset: c.offset ?? 0
        }));
        (ir.comparats || ir.comparers || []).forEach(cmp => comparatsMap.set(cmp.id, {
            id: cmp.id,
            offset: cmp.offset ?? 0,
            funct: cmp.funct ?? cmp.functionType ?? 2,
            preset: cmp.preset ?? 2.15,
            analogId: cmp.analogId ?? cmp.port ?? 1
        }));
        // Varrer ações das etapas para incluir configurações de T, C, A definidos nas ações
        for (const step of ir.steps) {
            for (const action of step.actions) {
                let resourceType = (action.resourceType || '').toUpperCase();
                let channel = Number(action.channel);
                // Fallback de extração se o alvo veio de string como "T1", "C2" ou "A1"
                if ((!resourceType || isNaN(channel)) && action.target) {
                    const match = action.target.match(/^([a-zA-Z]+)(\d+)$/);
                    if (match) {
                        resourceType = match[1].toUpperCase();
                        channel = parseInt(match[2], 10);
                    }
                }
                if (resourceType === 'T' && !isNaN(channel)) {
                    if (!timersMap.has(channel) || action.preset !== undefined) {
                        timersMap.set(channel, {
                            id: channel,
                            funct: action.functionType ?? (timersMap.get(channel)?.funct ?? 1),
                            preset: action.preset ?? (timersMap.get(channel)?.preset ?? 5),
                            offset: action.offset ?? (timersMap.get(channel)?.offset ?? 0)
                        });
                    }
                }
                else if (resourceType === 'C' && !isNaN(channel)) {
                    if (!countersMap.has(channel) || action.preset !== undefined) {
                        countersMap.set(channel, {
                            id: channel,
                            funct: action.functionType ?? (countersMap.get(channel)?.funct ?? 1),
                            preset: action.preset ?? (countersMap.get(channel)?.preset ?? 5),
                            offset: action.offset ?? (countersMap.get(channel)?.offset ?? 0)
                        });
                    }
                }
                else if (resourceType === 'A' && !isNaN(channel)) {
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
        // Varrer receptividades das transições para auto-detectar T, C, A referenciados no fluxo (ex: T1, T2)
        for (const transition of ir.transitions) {
            if (transition.receptivity) {
                const timerMatches = transition.receptivity.match(/\bT(\d+)\b/gi);
                if (timerMatches) {
                    timerMatches.forEach(m => {
                        const id = parseInt(m.substring(1), 10);
                        if (!isNaN(id) && !timersMap.has(id)) {
                            timersMap.set(id, { id: id, funct: 1, preset: 5, offset: 0 });
                        }
                    });
                }
                const counterMatches = transition.receptivity.match(/\bC(\d+)\b/gi);
                if (counterMatches) {
                    counterMatches.forEach(m => {
                        const id = parseInt(m.substring(1), 10);
                        if (!isNaN(id) && !countersMap.has(id)) {
                            countersMap.set(id, { id: id, funct: 1, preset: 5, offset: 0 });
                        }
                    });
                }
                const comparerMatches = transition.receptivity.match(/\bA(\d+)\b/gi);
                if (comparerMatches) {
                    comparerMatches.forEach(m => {
                        const id = parseInt(m.substring(1), 10);
                        if (!isNaN(id) && !comparatsMap.has(id)) {
                            comparatsMap.set(id, { id: id, offset: 0, funct: 2, preset: 2.15, analogId: 1 });
                        }
                    });
                }
            }
        }
        // Adicionar ponto e vírgula na última linha do script para marcar o fim do loop do interpretador
        if (lines.length > 0 && !lines[lines.length - 1].endsWith(';')) {
            lines[lines.length - 1] += ';';
        }
        const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
        const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
        const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);
        // 4. Montar a estrutura formatada do userver03 (/code_param.cfg)
        const formattedContent = this.formatInterpreterConfig({
            lines,
            timers,
            counters,
            comparats
        });
        return {
            targetId: this.targetId,
            filename: 'code_param.cfg',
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
    /**
     * Formata a saída no padrão do interpretador userver03
     */
    formatInterpreterConfig(data) {
        const linesSection = data.lines.length > 0
            ? 'lines:\n' + data.lines.map((line, idx) => {
                const isLast = idx === data.lines.length - 1;
                let cleanLine = line.trim();
                if (cleanLine.endsWith(';') || cleanLine.endsWith(',')) {
                    cleanLine = cleanLine.slice(0, -1);
                }
                return `  ${cleanLine}${isLast ? ';' : ','}`;
            }).join('\n')
            : 'lines:';
        const timersSection = data.timers && data.timers.length > 0
            ? 'timers:\n' + data.timers.map((item, idx) => {
                const isLast = idx === data.timers.length - 1;
                return `  {id: ${item.id}, funct: ${item.funct}, preset: ${item.preset}, offset: ${item.offset}}${isLast ? '' : ','}`;
            }).join('\n')
            : 'timers:';
        const countersSection = data.counters && data.counters.length > 0
            ? 'counters:\n' + data.counters.map((item, idx) => {
                const isLast = idx === data.counters.length - 1;
                return `  {id: ${item.id}, funct: ${item.funct}, preset: ${item.preset}, offset: ${item.offset}}${isLast ? '' : ','}`;
            }).join('\n')
            : 'counters:';
        const comparatsSection = data.comparats && data.comparats.length > 0
            ? 'comparats:\n' + data.comparats.map((item, idx) => {
                const isLast = idx === data.comparats.length - 1;
                return `  {id: ${item.id}, funct: ${item.funct}, preset: ${item.preset}, offset: ${item.offset}, analogId: ${item.analogId}}${isLast ? '' : ','}`;
            }).join('\n')
            : 'comparats:';
        return [linesSection, timersSection, countersSection, comparatsSection].join('\n');
    }
    /**
     * Normaliza operadores lógicos para a sintaxe do userver03 (*, +, !)
     */
    normalizeReceptivity(receptivity) {
        if (!receptivity)
            return '';
        return receptivity
            .replace(/\s+/g, '') // remove espaços extras
            .replace(/AND/gi, '*')
            .replace(/&&/g, '*')
            .replace(/OR/gi, '+')
            .replace(/\|\|/g, '+')
            .replace(/NOT/gi, '!')
            .replace(/~/g, '!');
    }
}
