import { collectOperandsFromLadderNode, } from '../ir/LadderIR.js';
import { PlatformRegistry, } from '../platforms/PlatformProfile.js';
import { ReceptivityValidator } from './ReceptivityValidator.js';
export class LadderValidator {
    /**
     * Valida estrutura, operandos por plataforma e conflitos semânticos de um diagrama Ladder.
     */
    static validate(ir, profile, hardware) {
        const errors = [];
        const warnings = [];
        const activeProfile = profile || PlatformRegistry.get(hardware?.platformId || ir.hardware?.platformId || 'userver03');
        const activeHardware = hardware || ir.hardware;
        if (!ir.rungs || ir.rungs.length === 0) {
            errors.push('O diagrama Ladder deve possuir ao menos 1 rung (degrau).');
            return { isValid: false, errors, warnings };
        }
        const normalCoilUsage = new Map();
        const timerUsage = new Map();
        for (const rung of ir.rungs) {
            const rungLabel = `Rung ${rung.id}`;
            if (!rung.outputs || rung.outputs.length === 0) {
                errors.push(`${rungLabel}: nenhuma bobina ou bloco de saída conectado ao barramento direito.`);
            }
            // Validar árvore de expressão de entrada
            this.validateNodeStructure(rung.expression, rungLabel, errors);
            // Validar operandos de entrada contra a plataforma
            const inputTokens = collectOperandsFromLadderNode(rung.expression);
            for (const tok of inputTokens) {
                const tokenErr = ReceptivityValidator.validateTokenForPlatform(tok, activeProfile, activeHardware);
                if (tokenErr) {
                    errors.push(`${rungLabel}: ${tokenErr}`);
                }
            }
            // Validar saídas e detectar bobinas normais duplicadas (double coil)
            for (const output of rung.outputs || []) {
                if (output.kind === 'coil') {
                    const res = (output.resourceType || 'Q').toUpperCase();
                    const ch = Number(output.channel);
                    if (!['Q', 'M'].includes(res) || isNaN(ch) || ch < 1) {
                        errors.push(`${rungLabel}: bobina inválida (${res}${output.channel}).`);
                        continue;
                    }
                    const targetKey = `${res}${ch}`;
                    const tokErr = ReceptivityValidator.validateTokenForPlatform(targetKey, activeProfile, activeHardware);
                    if (tokErr) {
                        errors.push(`${rungLabel}: ${tokErr}`);
                    }
                    if (output.coilType === 'NORMAL') {
                        if (!normalCoilUsage.has(targetKey))
                            normalCoilUsage.set(targetKey, []);
                        normalCoilUsage.get(targetKey).push(rung.id);
                    }
                }
                else if (output.kind === 'timer') {
                    const tid = Number(output.timerId);
                    if (isNaN(tid) || tid < 1) {
                        errors.push(`${rungLabel}: temporizador com ID inválido (${output.timerId}).`);
                        continue;
                    }
                    const tokErr = ReceptivityValidator.validateTokenForPlatform(`T${tid}`, activeProfile, activeHardware);
                    if (tokErr) {
                        errors.push(`${rungLabel}: ${tokErr}`);
                    }
                    if (!timerUsage.has(tid))
                        timerUsage.set(tid, []);
                    timerUsage.get(tid).push(rung.id);
                }
                else if (output.kind === 'counter') {
                    const cid = Number(output.counterId);
                    if (isNaN(cid) || cid < 1) {
                        errors.push(`${rungLabel}: contador com ID inválido (${output.counterId}).`);
                        continue;
                    }
                    const tokErr = ReceptivityValidator.validateTokenForPlatform(`C${cid}`, activeProfile, activeHardware);
                    if (tokErr) {
                        errors.push(`${rungLabel}: ${tokErr}`);
                    }
                }
            }
        }
        for (const [targetKey, rungIds] of normalCoilUsage.entries()) {
            if (rungIds.length > 1) {
                warnings.push(`Bobina dupla (Double Coil) em ${targetKey} nos Rungs [${rungIds.join(', ')}]: em Ladder, recomenda-se acionar cada bobina normal em apenas um rung (ou usar Set/Reset).`);
            }
        }
        for (const [tid, rungIds] of timerUsage.entries()) {
            if (rungIds.length > 1) {
                errors.push(`Temporizador T${tid} acionado em múltiplos rungs [${rungIds.join(', ')}]: cada temporizador deve ter apenas uma instrução de acionamento.`);
            }
        }
        return {
            isValid: errors.length === 0,
            errors,
            warnings,
        };
    }
    static validateNodeStructure(node, rungLabel, errors) {
        if (!node) {
            errors.push(`${rungLabel}: expressão de entrada ausente.`);
            return;
        }
        switch (node.kind) {
            case 'contact':
                if (!node.operand || !node.operand.trim()) {
                    errors.push(`${rungLabel}: contato sem endereço/operando definido.`);
                }
                break;
            case 'compare':
                if (!node.analogId || node.analogId < 1) {
                    errors.push(`${rungLabel}: comparador analógico com canal inválido.`);
                }
                break;
            case 'constant':
                break;
            case 'series':
                if (!node.items || node.items.length === 0) {
                    errors.push(`${rungLabel}: ramo em série vazio.`);
                }
                else {
                    node.items.forEach((child) => this.validateNodeStructure(child, rungLabel, errors));
                }
                break;
            case 'parallel':
                if (!node.branches || node.branches.length === 0) {
                    errors.push(`${rungLabel}: ramo paralelo vazio.`);
                }
                else {
                    node.branches.forEach((branch) => this.validateNodeStructure(branch, rungLabel, errors));
                }
                break;
        }
    }
}
