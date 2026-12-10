import { PlatformRegistry, getEffectiveChannels, } from '../platforms/PlatformProfile.js';
export class ReceptivityValidator {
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
    static HARDWARE_PATTERN = /^(I[1-8]|E[1-8]|Q[1-8]|R[1-8]|M([1-9]|[1-9][0-9]|1[0-1][0-9]|12[0-8])|X([1-9]|[1-9][0-9]|1[0-1][0-9]|12[0-8])|T([1-9]|1[0-6])|C[1-8]|A[1-8]|1|0)$/i;
    static normalize(expression) {
        if (!expression)
            return '';
        return expression
            .replace(/\s+/g, '')
            .replace(/AND/gi, '*')
            .replace(/&&/g, '*')
            .replace(/OR/gi, '+')
            .replace(/\|\|/g, '+')
            .replace(/NOT/gi, '!')
            .replace(/~/g, '!');
    }
    static validateTokenForPlatform(token, profile, hardware) {
        const upper = token.toUpperCase();
        if (upper === '0' || upper === '1')
            return null;
        const m = upper.match(/^([A-Z]+)(\d+)$/);
        if (!m) {
            return `Identificador '${token}' inválido.`;
        }
        const prefix = m[1];
        const ch = parseInt(m[2], 10);
        const channels = getEffectiveChannels(profile, hardware);
        switch (prefix) {
            case 'I':
            case 'E':
                if (profile.requiresPinConfig) {
                    return channels.I.includes(ch)
                        ? null
                        : `Entrada '${upper}' não está mapeada na pinagem atual (${profile.shortName}).`;
                }
                return ch >= 1 && ch <= profile.limits.maxDigitalInputs
                    ? null
                    : `Identificador '${token}' fora do limite de entradas (I1-I${profile.limits.maxDigitalInputs}).`;
            case 'Q':
                if (profile.requiresPinConfig) {
                    return channels.Q.includes(ch)
                        ? null
                        : `Saída '${upper}' não está mapeada na pinagem atual (${profile.shortName}).`;
                }
                return ch >= 1 && ch <= profile.limits.maxDigitalOutputs
                    ? null
                    : `Identificador '${token}' fora do limite de saídas (Q1-Q${profile.limits.maxDigitalOutputs}).`;
            case 'R':
                if (profile.limits.maxRemoteInputs === 0) {
                    return `Remota '${upper}' (MQTT) é exclusiva da plataforma uServer03 e não está disponível em ${profile.shortName}.`;
                }
                return ch >= 1 && ch <= profile.limits.maxRemoteInputs
                    ? null
                    : `Identificador '${token}' fora do limite de remotas (R1-R${profile.limits.maxRemoteInputs}).`;
            case 'M':
            case 'X':
                return ch >= 1 && ch <= profile.limits.maxMemories
                    ? null
                    : `Identificador '${token}' fora do limite de memórias (M1-M${profile.limits.maxMemories}).`;
            case 'T':
                return ch >= 1 && ch <= profile.limits.maxTimers
                    ? null
                    : `Identificador '${token}' fora do limite de temporizadores (T1-T${profile.limits.maxTimers}).`;
            case 'C':
                return ch >= 1 && ch <= profile.limits.maxCounters
                    ? null
                    : `Identificador '${token}' fora do limite de contadores (C1-C${profile.limits.maxCounters}).`;
            case 'A':
                if (profile.requiresPinConfig) {
                    if (channels.A.length === 0) {
                        return `Comparador '${upper}' indisponível: nenhuma entrada analógica mapeada em ${profile.shortName}.`;
                    }
                    const maxA = Math.max(profile.limits.maxComparators, ...channels.A);
                    return ch >= 1 && ch <= maxA
                        ? null
                        : `Identificador '${token}' fora do limite de comparadores analógicos (A1-A${maxA}).`;
                }
                return ch >= 1 && ch <= profile.limits.maxComparators
                    ? null
                    : `Identificador '${token}' fora do limite de comparadores (A1-A${profile.limits.maxComparators}).`;
            default:
                return `Identificador '${token}' desconhecido ou não suportado em ${profile.shortName}.`;
        }
    }
    static validate(expression, profile, hardware) {
        const errors = [];
        if (!expression || expression.trim() === '') {
            return {
                isValid: true,
                normalizedExpression: '1',
                tokens: ['1'],
                errors: []
            };
        }
        const activeProfile = profile || PlatformRegistry.get(hardware?.platformId || 'userver03');
        const normalized = this.normalize(expression);
        // Tokenizar a expressão em identificadores, operadores e parênteses
        const rawTokens = normalized.match(/([a-zA-Z]+\d+|\d+|[+*!()])/g) || [];
        const fullReconstructed = rawTokens.join('');
        // Verificar se houve caracteres inválidos ignorados pela tokenização
        if (fullReconstructed !== normalized) {
            errors.push(`Expressão contém caracteres ou símbolos inválidos.`);
        }
        // Validar cada token identificador/operando contra os limites da plataforma ativa
        const validatedTokens = [];
        for (const token of rawTokens) {
            if (/^[+*!()]$/.test(token)) {
                validatedTokens.push(token);
            }
            else {
                const tokenErr = this.validateTokenForPlatform(token, activeProfile, hardware);
                if (tokenErr) {
                    errors.push(tokenErr);
                }
                else {
                    validatedTokens.push(token.toUpperCase());
                }
            }
        }
        // Validar balanço de parênteses
        let parenDepth = 0;
        for (const token of rawTokens) {
            if (token === '(')
                parenDepth++;
            if (token === ')')
                parenDepth--;
            if (parenDepth < 0) {
                errors.push(`Parêntese de fechamento ')' sem parêntese de abertura '(' prévio.`);
                break;
            }
        }
        if (parenDepth > 0) {
            errors.push(`Há ${parenDepth} parêntese(s) '(' não fechado(s).`);
        }
        // Validar sequências inválidas de operadores (ex: **, ++, *+)
        for (let i = 0; i < rawTokens.length - 1; i++) {
            const current = rawTokens[i];
            const next = rawTokens[i + 1];
            if (/^[+*]$/.test(current) && /^[+*]$/.test(next)) {
                errors.push(`Operadores consecutivos inválidos: '${current}${next}'.`);
            }
        }
        const isValid = errors.length === 0;
        return {
            isValid,
            normalizedExpression: normalized,
            tokens: validatedTokens,
            errors
        };
    }
}
