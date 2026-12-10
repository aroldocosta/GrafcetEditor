/**
 * Grafcet Compiler Bridge - Converte a estrutura de UI do GrafcetEditor
 * para o formato do interpretador userver03 (code_param.cfg).
 */

function buildGrafcetIR(stepsList, options = {}) {
  const skipStructureValidation = Boolean(options && options.skipStructureValidation);
  const steps = [];
  const transitions = [];
  const processedTransitions = new Set();
  const stepsMap = new Map(stepsList.map(s => [s.id, s]));

  // Validação Estrutural IEC 60848: Cada Divergência em "E" deve ter no máximo 1 etapa conectada na entrada
  if (!skipStructureValidation) {
    const andDivergences = stepsList.filter(s => s.type === 'and_divergence');
    for (const andDiv of andDivergences) {
      const incomingRealSteps = (andDiv.inputs || []).filter(inId => {
        const node = stepsMap.get(inId);
        return node && (node.type === 'start_step' || node.type === 'active_step');
      });
      if (incomingRealSteps.length > 1) {
        const msg = `Erro Estrutural GRAFCET (IEC 60848): A Divergência em "E" possui ${incomingRealSteps.length} etapas de entrada conectadas. Pela norma, é permitida apenas 1 etapa/transição comum antes da barra dupla.`;
        alert(msg);
        throw new Error(msg);
      }
    }
  }

  // 1. Filtrar e mapear apenas etapas reais (Start e Active)
  const realSteps = stepsList.filter(s => s.type === 'start_step' || s.type === 'active_step');

  // Mapear ID interno para o número visual da etapa (1, 2, 3...)
  const idToVisualMap = new Map();
  realSteps.forEach((s, idx) => {
    let visualNum = idx + 1;
    if (s.element) {
      const inner = s.element.querySelector('.inner-rect');
      if (inner && inner.textContent.trim()) {
        const parsed = parseInt(inner.textContent.trim(), 10);
        if (!isNaN(parsed)) visualNum = parsed;
      }
    } else if (s.stepNumber !== undefined && !isNaN(Number(s.stepNumber))) {
      visualNum = Number(s.stepNumber);
    }
    idToVisualMap.set(s.id, visualNum);
  });

  realSteps.forEach((s) => {
    const visualFromId = idToVisualMap.get(s.id) || s.id;

    // Converter Ações da UI para o modelo IR
    const irActions = (s.actions || []).map((a) => {
      const qualifier = a.qualifier || (a.type === 'S' ? 'S' : a.type === 'R' ? 'R' : a.type === 'Z' ? 'Z' : a.type === 'T' ? 'T' : 'X');
      const resourceType = a.resourceType || 'Q';
      const channel = Number(a.channel) || 1;
      const target = a.target || `${resourceType}${channel}`;

      return {
        qualifier: qualifier,
        resourceType: resourceType,
        channel: channel,
        target: target,
        type: qualifier,
        description: a.description || '',
        functionType: a.functionType,
        preset: a.preset,
        offset: a.offset,
        port: a.port
      };
    });

    steps.push({
      id: visualFromId,
      isInitial: s.type === 'start_step',
      actions: irActions
    });

    // 2. Resolver as transições de saída a partir de s
    if (s.outputs && s.outputs.length > 0) {
      s.outputs.forEach((targetStepId) => {
        const targetNode = stepsMap.get(targetStepId);
        if (!targetNode) return;

        // Caso A: Conexão direta Step -> Step
        if (targetNode.type === 'start_step' || targetNode.type === 'active_step') {
          const transKey = `${s.id}->${targetNode.id}`;
          if (!processedTransitions.has(transKey)) {
            processedTransitions.add(transKey);
            const toVisualId = idToVisualMap.get(targetNode.id) || targetNode.id;
            const receptivity = (s.transitions && s.transitions[0] && s.transitions[0].receptivity) 
              ? s.transitions[0].receptivity 
              : `I${visualFromId}`;

            transitions.push({
              id: transitions.length + 1,
              fromSteps: [visualFromId],
              toSteps: [toVisualId],
              receptivity: receptivity
            });
          }
        }
        // Caso B: Step -> Divergência OR
        else if (targetNode.type === 'or_divergence') {
          const branches = [0, 1];
          branches.forEach(branchIdx => {
            const destId = targetNode.branchOutputs ? targetNode.branchOutputs[String(branchIdx)] : undefined;
            if (destId) {
              const destNode = stepsMap.get(destId);
              if (destNode && (destNode.type === 'start_step' || destNode.type === 'active_step')) {
                const transKey = `${s.id}->div(${targetNode.id}:${branchIdx})->${destNode.id}`;
                if (!processedTransitions.has(transKey)) {
                  processedTransitions.add(transKey);
                  const destVisualId = idToVisualMap.get(destNode.id) || destNode.id;
                  const receptivity = (targetNode.transitions && targetNode.transitions[branchIdx] && targetNode.transitions[branchIdx].receptivity)
                    ? targetNode.transitions[branchIdx].receptivity
                    : `1`;

                  transitions.push({
                    id: transitions.length + 1,
                    fromSteps: [visualFromId],
                    toSteps: [destVisualId],
                    receptivity: receptivity
                  });
                }
              }
            }
          });
        }
        // Caso C: Step -> Convergência OR
        else if (targetNode.type === 'or_convergence') {
          if (targetNode.outputs && targetNode.outputs.length > 0) {
            targetNode.outputs.forEach(finalDestId => {
              const finalDestNode = stepsMap.get(finalDestId);
              if (finalDestNode && (finalDestNode.type === 'start_step' || finalDestNode.type === 'active_step')) {
                const transKey = `${s.id}->conv(${targetNode.id})->${finalDestNode.id}`;
                if (!processedTransitions.has(transKey)) {
                  processedTransitions.add(transKey);
                  const finalDestVisualId = idToVisualMap.get(finalDestNode.id) || finalDestNode.id;
                  const receptivity = (s.transitions && s.transitions[0] && s.transitions[0].receptivity)
                    ? s.transitions[0].receptivity
                    : `I${visualFromId}`;

                  transitions.push({
                    id: transitions.length + 1,
                    fromSteps: [visualFromId],
                    toSteps: [finalDestVisualId],
                    receptivity: receptivity
                  });
                }
              }
            });
          }
        }
        // Caso D: Step -> Divergência AND (Ativação Paralela)
        else if (targetNode.type === 'and_divergence') {
          const transKey = `${s.id}->and_div(${targetNode.id})`;
          if (!processedTransitions.has(transKey)) {
            processedTransitions.add(transKey);
            const destVisualIds = [];
            [0, 1].forEach(branchIdx => {
              const destId = targetNode.branchOutputs ? targetNode.branchOutputs[String(branchIdx)] : undefined;
              if (destId) {
                const destNode = stepsMap.get(destId);
                if (destNode && (destNode.type === 'start_step' || destNode.type === 'active_step')) {
                  const destVisualId = idToVisualMap.get(destNode.id) || destNode.id;
                  if (!destVisualIds.includes(destVisualId)) {
                    destVisualIds.push(destVisualId);
                  }
                }
              }
            });
            if (destVisualIds.length > 0) {
              const receptivity = (s.transitions && s.transitions[0] && s.transitions[0].receptivity)
                ? s.transitions[0].receptivity
                : `I${visualFromId}`;

              transitions.push({
                id: transitions.length + 1,
                fromSteps: [visualFromId],
                toSteps: destVisualIds,
                receptivity: receptivity
              });
            }
          }
        }
        // Caso E: Step -> Convergência AND (Sincronização de Ramos)
        else if (targetNode.type === 'and_convergence') {
          const transKey = `and_conv(${targetNode.id})`;
          if (!processedTransitions.has(transKey)) {
            processedTransitions.add(transKey);
            const fromVisualIds = [];
            if (targetNode.branchInputs) {
              [0, 1].forEach(branchIdx => {
                const srcId = targetNode.branchInputs[String(branchIdx)];
                if (srcId) {
                  const srcNode = stepsMap.get(srcId);
                  if (srcNode && (srcNode.type === 'start_step' || srcNode.type === 'active_step')) {
                    const srcVisualId = idToVisualMap.get(srcNode.id) || srcNode.id;
                    if (!fromVisualIds.includes(srcVisualId)) {
                      fromVisualIds.push(srcVisualId);
                    }
                  }
                }
              });
            }
            if (fromVisualIds.length === 0 && targetNode.inputs) {
              targetNode.inputs.forEach(srcId => {
                const srcNode = stepsMap.get(srcId);
                if (srcNode && (srcNode.type === 'start_step' || srcNode.type === 'active_step')) {
                  const srcVisualId = idToVisualMap.get(srcNode.id) || srcNode.id;
                  if (!fromVisualIds.includes(srcVisualId)) {
                    fromVisualIds.push(srcVisualId);
                  }
                }
              });
            }

            if (targetNode.outputs && targetNode.outputs.length > 0) {
              targetNode.outputs.forEach(finalDestId => {
                const finalDestNode = stepsMap.get(finalDestId);
                if (finalDestNode && (finalDestNode.type === 'start_step' || finalDestNode.type === 'active_step')) {
                  const finalDestVisualId = idToVisualMap.get(finalDestNode.id) || finalDestNode.id;
                  const receptivity = (targetNode.transitions && targetNode.transitions[0] && targetNode.transitions[0].receptivity)
                    ? targetNode.transitions[0].receptivity
                    : `1`;

                  if (fromVisualIds.length > 0) {
                    transitions.push({
                      id: transitions.length + 1,
                      fromSteps: fromVisualIds,
                      toSteps: [finalDestVisualId],
                      receptivity: receptivity
                    });
                  }
                }
              });
            }
          }
        }
      });
    }
  });

  steps.sort((a, b) => a.id - b.id);

  // Coletar configurações de Timers declarados nas ações e transições
  const timersMap = new Map();
  steps.forEach((s) => {
    (s.actions || []).forEach((a) => {
      let resourceType = (a.resourceType || '').toUpperCase();
      let channel = Number(a.channel);
      if (resourceType === 'T' && !isNaN(channel)) {
        if (!timersMap.has(channel) || a.preset !== undefined) {
          timersMap.set(channel, {
            id: channel,
            funct: a.functionType ?? (timersMap.get(channel)?.funct ?? 1),
            preset: a.preset ?? (timersMap.get(channel)?.preset ?? 5),
            offset: a.offset ?? (timersMap.get(channel)?.offset ?? 0)
          });
        }
      }
    });
  });

  transitions.forEach((t) => {
    if (t.receptivity) {
      const timerMatches = t.receptivity.match(/\bT(\d+)\b/gi);
      if (timerMatches) {
        timerMatches.forEach((m) => {
          const id = parseInt(m.substring(1), 10);
          if (!isNaN(id) && !timersMap.has(id)) {
            timersMap.set(id, { id: id, funct: 1, preset: 5, offset: 0 });
          }
        });
      }
    }
  });

  const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
  const hardware = typeof getActiveHardwareConfig === 'function' ? getActiveHardwareConfig() : undefined;

  return {
    hardware: hardware,
    steps: steps,
    transitions: transitions,
    timers: timers,
    counters: [],
    comparats: []
  };
}

function normalizeReceptivity(receptivity) {
  if (!receptivity) return '';
  return receptivity
    .replace(/\s+/g, '')
    .replace(/AND/gi, '*')
    .replace(/&&/g, '*')
    .replace(/OR/gi, '+')
    .replace(/\|\|/g, '+')
    .replace(/NOT/gi, '!')
    .replace(/~/g, '!');
}

function validateGrafcetStructure(ir) {
  const transitionsFromStep = new Map();
  for (const s of ir.steps) {
    transitionsFromStep.set(s.id, []);
  }
  for (const t of ir.transitions) {
    for (const fromId of t.fromSteps) {
      if (transitionsFromStep.has(fromId)) transitionsFromStep.get(fromId).push(t);
    }
  }

  const divergences = ir.transitions.filter(t => t.toSteps.length > 1);
  for (const div of divergences) {
    const branchSteps = new Map();
    for (let branchIdx = 0; branchIdx < div.toSteps.length; branchIdx++) {
      const rootStepId = div.toSteps[branchIdx];
      const visited = new Set();
      const queue = [rootStepId];

      while (queue.length > 0) {
        const currId = queue.shift();
        if (visited.has(currId)) continue;
        visited.add(currId);

        const outgoing = transitionsFromStep.get(currId) || [];
        for (const outT of outgoing) {
          if (outT.fromSteps.length === 1) {
            for (const nextStepId of outT.toSteps) {
              if (!visited.has(nextStepId)) queue.push(nextStepId);
            }
          }
        }
      }
      branchSteps.set(branchIdx, visited);
    }

    // Verificar cruzamentos parciais entre ramais
    for (let i = 0; i < div.toSteps.length; i++) {
      for (let j = i + 1; j < div.toSteps.length; j++) {
        const stepsI = branchSteps.get(i);
        const stepsJ = branchSteps.get(j);

        for (const sId of stepsI) {
          if (stepsJ.has(sId)) {
            const err = `Erro Estrutural GRAFCET (IEC 60848 item 3.1): Cruzamento parcial detectado! A Etapa ${sId} pertence simultaneamente aos ramais ${i + 1} e ${j + 1}.`;
            alert(err);
            throw new Error(err);
          }
          const outgoing = transitionsFromStep.get(sId) || [];
          for (const t of outgoing) {
            if (t.fromSteps.length === 1) {
              for (const targetId of t.toSteps) {
                if (stepsJ.has(targetId) && !stepsI.has(targetId)) {
                  const err = `Erro Estrutural GRAFCET (IEC 60848 item 3.1): Cruzamento parcial proibido! Transição salta da Etapa ${sId} (Ramal ${i + 1}) diretamente para a Etapa ${targetId} (Ramal ${j + 1}) no meio do paralelismo.`;
                  alert(err);
                  throw new Error(err);
                }
              }
            }
          }
        }
      }
    }

    // 3. Alerta de receptividades homônimas em divergência e convergência associadas
    const candidateConvergences = ir.transitions.filter(t => t.fromSteps.length > 1);
    for (const conv of candidateConvergences) {
      if (div.receptivity && conv.receptivity) {
        const normDiv = div.receptivity.trim().toUpperCase();
        const normConv = conv.receptivity.trim().toUpperCase();
        if (normDiv === normConv && normDiv !== '1' && normDiv !== 'TRUE') {
          console.warn(`[Aviso GRAFCET]: A transição de abertura (Divergência ${div.id}) e a transição de fechamento (Convergência ${conv.id}) compartilham a mesma receptividade "${div.receptivity}". Isso pode causar disparo prematuro da convergência por corrida de sinal.`);
        }
      }
    }
  }
}

function generateUserver03(ir) {
  // Validar estrutura topológica e regras de segurança IEC 60848
  validateGrafcetStructure(ir);

  const lines = [];

  // 0. Validar limite de 127 memórias
  for (const s of ir.steps) {
    if (s.id > 127) {
      alert(`Limite de memória excedido: Etapa ${s.id} ultrapassa o limite máximo de 127 memórias (M128 é reservada para inicialização direta).`);
      throw new Error(`Limite de memória excedido: Etapa ${s.id} > 127.`);
    }
  }

  // 1. Equações de Evolução das Etapas (SMn e RMn)
  const setMap = new Map();
  const resetMap = new Map();

  // Inicializar etapas do tipo Start com o termo de boot '!M128'
  ir.steps.forEach((s) => {
    if (s.isInitial) {
      setMap.set(s.id, ['!M128']);
    }
  });

  ir.transitions.forEach((t) => {
    const receptivity = normalizeReceptivity(t.receptivity);
    const fromCond = t.fromSteps.map((id) => `M${id}`).join('*');
    const fullCond = receptivity ? `${fromCond}*${receptivity}` : fromCond;

    t.toSteps.forEach((toId) => {
      if (!setMap.has(toId)) setMap.set(toId, []);
      setMap.get(toId).push(fullCond);
    });

    t.fromSteps.forEach((fromId) => {
      if (!resetMap.has(fromId)) resetMap.set(fromId, []);
      resetMap.get(fromId).push(fullCond);
    });
  });

  for (const [stepId, conditions] of setMap.entries()) {
    lines.push(`SM${stepId}=${conditions.join('+')}`);
  }

  for (const [stepId, conditions] of resetMap.entries()) {
    lines.push(`RM${stepId}=${conditions.join('+')}`);
  }

  // 2. Ações Associadas às Etapas (agrupadas por chave de bobina)
  const actionsMap = new Map();

  ir.steps.forEach((s) => {
    const stepMarker = `M${s.id}`;
    (s.actions || []).forEach((a) => {
      const q = (a.qualifier || 'X').toUpperCase();
      let resourceType = (a.resourceType || '').toUpperCase();
      let channel = a.channel;

      if (!resourceType && a.target) {
        const match = a.target.match(/^([A-Za-z]+)(\d+)$/);
        if (match) {
          resourceType = match[1].toUpperCase();
          channel = match[2];
        }
      }

      if (!resourceType) resourceType = 'Q';
      if (channel === undefined || channel === null) channel = 1;

      let effectiveQualifier = q;
      if (q === 'T') {
        resourceType = 'T';
        effectiveQualifier = 'X';
      }

      const targetStr = `${resourceType}${channel}`;
      let coilPrefix = 'X';

      if (effectiveQualifier === 'X' || effectiveQualifier === 'N' || effectiveQualifier === 'P') {
        coilPrefix = 'X';
      } else if (effectiveQualifier === 'S') {
        coilPrefix = 'S';
      } else if (effectiveQualifier === 'R') {
        coilPrefix = 'R';
      } else if (effectiveQualifier === 'Z') {
        coilPrefix = 'Z';
      } else {
        coilPrefix = effectiveQualifier;
      }

      const coilKey = `${coilPrefix}${targetStr}`;

      if (!actionsMap.has(coilKey)) {
        actionsMap.set(coilKey, []);
      }
      const stepList = actionsMap.get(coilKey);
      if (!stepList.includes(stepMarker)) {
        stepList.push(stepMarker);
      }
    });
  });

  for (const [coilKey, stepMarkers] of actionsMap.entries()) {
    lines.push(`${coilKey}=${stepMarkers.join('+')}`);
  }

  // Adicionar retenção da memória auxiliar de inicialização direta (M128) sempre na última linha
  lines.push('SM128=1');

  // 3. Coletar e agrupar parâmetros de recursos T (Timer), C (Contador), A (Comparador Analógico)
  const timersMap = new Map();
  const countersMap = new Map();
  const comparatsMap = new Map();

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

  ir.steps.forEach((s) => {
    (s.actions || []).forEach((a) => {
      let resourceType = (a.resourceType || '').toUpperCase();
      let channel = Number(a.channel);

      if (!resourceType && a.target) {
        const match = a.target.match(/^([A-Za-z]+)(\d+)$/);
        if (match) {
          resourceType = match[1].toUpperCase();
          channel = Number(match[2]);
        }
      }

      if (resourceType === 'T' && !isNaN(channel)) {
        if (!timersMap.has(channel) || a.preset !== undefined) {
          timersMap.set(channel, {
            id: channel,
            funct: a.functionType ?? (timersMap.get(channel)?.funct ?? 1),
            preset: a.preset ?? (timersMap.get(channel)?.preset ?? 5),
            offset: a.offset ?? (timersMap.get(channel)?.offset ?? 0)
          });
        }
      } else if (resourceType === 'C' && !isNaN(channel)) {
        if (!countersMap.has(channel) || a.preset !== undefined) {
          countersMap.set(channel, {
            id: channel,
            funct: a.functionType ?? (countersMap.get(channel)?.funct ?? 1),
            preset: a.preset ?? (countersMap.get(channel)?.preset ?? 5),
            offset: a.offset ?? (countersMap.get(channel)?.offset ?? 0)
          });
        }
      } else if (resourceType === 'A' && !isNaN(channel)) {
        if (!comparatsMap.has(channel) || a.preset !== undefined) {
          comparatsMap.set(channel, {
            id: channel,
            offset: a.offset ?? (comparatsMap.get(channel)?.offset ?? 0),
            funct: a.functionType ?? (comparatsMap.get(channel)?.funct ?? 2),
            preset: a.preset ?? (comparatsMap.get(channel)?.preset ?? 2.15),
            analogId: a.port ?? (comparatsMap.get(channel)?.analogId ?? 1)
          });
        }
      }
    });
  });

  ir.transitions.forEach((t) => {
    if (t.receptivity) {
      const timerMatches = t.receptivity.match(/\bT(\d+)\b/gi);
      if (timerMatches) {
        timerMatches.forEach((m) => {
          const id = parseInt(m.substring(1), 10);
          if (!isNaN(id) && !timersMap.has(id)) {
            timersMap.set(id, { id: id, funct: 1, preset: 5, offset: 0 });
          }
        });
      }

      const counterMatches = t.receptivity.match(/\bC(\d+)\b/gi);
      if (counterMatches) {
        counterMatches.forEach((m) => {
          const id = parseInt(m.substring(1), 10);
          if (!isNaN(id) && !countersMap.has(id)) {
            countersMap.set(id, { id: id, funct: 1, preset: 5, offset: 0 });
          }
        });
      }

      const comparerMatches = t.receptivity.match(/\bA(\d+)\b/gi);
      if (comparerMatches) {
        comparerMatches.forEach((m) => {
          const id = parseInt(m.substring(1), 10);
          if (!isNaN(id) && !comparatsMap.has(id)) {
            comparatsMap.set(id, { id: id, offset: 0, funct: 2, preset: 2.15, analogId: 1 });
          }
        });
      }
    }
  });

  const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
  const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
  const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);

  const formattedOutput = formatInterpreterConfig({
    lines: lines,
    timers: timers,
    counters: counters,
    comparats: comparats
  });

  return {
    filename: 'code_param.cfg',
    output: formattedOutput,
    content: formattedOutput,
    lines: lines,
    config: {
      lines,
      timers,
      counters,
      comparats
    }
  };
}

function formatInterpreterConfig(data) {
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

function translateReceptivityToCpp(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === '1' || trimmed.toUpperCase() === 'TRUE') return 'true';
  if (trimmed === '0' || trimmed.toUpperCase() === 'FALSE') return 'false';

  let expr = trimmed
    .replace(/\bAND\b/gi, ' && ')
    .replace(/\bOR\b/gi, ' || ')
    .replace(/\bNOT\b/gi, '!')
    .replace(/\*/g, ' && ')
    .replace(/\+/g, ' || ')
    .replace(/~/g, '!')
    .replace(/\s+/g, ' ')
    .trim();

  // Substituir literais booleanos standalone antes de indexar arrays (I[1], etc.)
  expr = expr
    .replace(/(?<![.\d])\b1\b(?![.\d])/g, 'true')
    .replace(/(?<![.\d])\b0\b(?![.\d])/g, 'false');

  // Substituir identificadores respeitando limites completos (ex: I1 -> I[1], sem quebrar I10)
  expr = expr.replace(/\b([IEQMTCAR])(\d+)\b/gi, (_match, rawPrefix, numStr) => {
    const p = rawPrefix.toUpperCase();
    const ch = parseInt(numStr, 10);
    if (p === 'E') return `I[${ch}]`;
    if (p === 'X') return `M[${ch}]`;
    return `${p}[${ch}]`;
  });

  return expr;
}

function generateArduino(ir, profileOverride, hardwareOverride) {
  const requestedId = (hardwareOverride && hardwareOverride.platformId)
    || (ir.hardware && ir.hardware.platformId)
    || 'arduino_nano';
  const profile = profileOverride || (typeof getPlatformProfile === 'function'
    ? getPlatformProfile(requestedId === 'userver03' ? 'arduino_nano' : requestedId)
    : null);

  if (!profile) {
    throw new Error('Catálogo de plataformas não carregado (platforms.js).');
  }

  const hardware = hardwareOverride
    || (ir.hardware && ir.hardware.platformId !== 'userver03' ? ir.hardware : createDefaultHardwareConfig(profile.id));

  if (typeof auditPlatformCompatibility === 'function') {
    const audit = auditPlatformCompatibility(ir, profile, hardware);
    if (!audit.compatible) {
      throw new Error(audit.errors.map(e => `[${e.location}] ${e.message}`).join('\n'));
    }
  }

  const timersMap = new Map();
  const countersMap = new Map();
  const comparatsMap = new Map();
  const usedMemoryIds = new Set();

  (ir.steps || []).forEach(s => usedMemoryIds.add(s.id));

  (ir.timers || []).forEach(t => {
    timersMap.set(t.id, {
      id: t.id,
      funct: t.funct ?? t.functionType ?? 1,
      presetMs: Math.max(10, Math.round((t.preset ?? 5) * 1000)),
      offsetMs: Math.max(0, Math.round((t.offset ?? 0) * 1000)),
    });
  });

  (ir.counters || []).forEach(c => {
    countersMap.set(c.id, {
      id: c.id,
      funct: c.funct ?? c.functionType ?? 1,
      preset: c.preset ?? 5,
      offset: c.offset ?? 0,
    });
  });

  (ir.comparats || ir.comparers || []).forEach(cmp => {
    comparatsMap.set(cmp.id, {
      id: cmp.id,
      funct: cmp.funct ?? cmp.functionType ?? 2,
      preset: cmp.preset ?? 2.15,
      offset: cmp.offset ?? 0,
      analogId: cmp.analogId ?? cmp.port ?? 1,
    });
  });

  (ir.steps || []).forEach(step => {
    (step.actions || []).forEach(action => {
      const qual = (action.qualifier || action.type || 'X').toUpperCase();
      let res = (action.resourceType || 'Q').toUpperCase();
      let ch = Number(action.channel) || 1;
      if (action.target && !action.resourceType) {
        const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
        if (m) {
          res = m[1].toUpperCase();
          ch = parseInt(m[2], 10);
        }
      }
      if (qual === 'T') res = 'T';

      if (res === 'M') usedMemoryIds.add(ch);
      if (res === 'T' && (!timersMap.has(ch) || action.preset !== undefined)) {
        timersMap.set(ch, {
          id: ch,
          funct: action.functionType ?? (timersMap.get(ch)?.funct ?? 1),
          presetMs: Math.max(10, Math.round((action.preset ?? 5) * 1000)),
          offsetMs: Math.max(0, Math.round((action.offset ?? 0) * 1000)),
        });
      } else if (res === 'C' && (!countersMap.has(ch) || action.preset !== undefined)) {
        countersMap.set(ch, {
          id: ch,
          funct: action.functionType ?? (countersMap.get(ch)?.funct ?? 1),
          preset: action.preset ?? (countersMap.get(ch)?.preset ?? 5),
          offset: action.offset ?? (countersMap.get(ch)?.offset ?? 0),
        });
      } else if (res === 'A' && (!comparatsMap.has(ch) || action.preset !== undefined)) {
        comparatsMap.set(ch, {
          id: ch,
          funct: action.functionType ?? (comparatsMap.get(ch)?.funct ?? 2),
          preset: action.preset ?? (comparatsMap.get(ch)?.preset ?? 2.15),
          offset: action.offset ?? (comparatsMap.get(ch)?.offset ?? 0),
          analogId: action.port ?? (comparatsMap.get(ch)?.analogId ?? ch),
        });
      }
    });
  });

  (ir.transitions || []).forEach(trans => {
    const expr = trans.receptivity || '';
    (expr.match(/\b[MX](\d+)\b/gi) || []).forEach(m => usedMemoryIds.add(parseInt(m.substring(1), 10)));
    (expr.match(/\bT(\d+)\b/gi) || []).forEach(m => {
      const id = parseInt(m.substring(1), 10);
      if (!timersMap.has(id)) timersMap.set(id, { id, funct: 1, presetMs: 5000, offsetMs: 0 });
    });
    (expr.match(/\bC(\d+)\b/gi) || []).forEach(m => {
      const id = parseInt(m.substring(1), 10);
      if (!countersMap.has(id)) countersMap.set(id, { id, funct: 1, preset: 5, offset: 0 });
    });
    (expr.match(/\bA(\d+)\b/gi) || []).forEach(m => {
      const id = parseInt(m.substring(1), 10);
      if (!comparatsMap.has(id)) comparatsMap.set(id, { id, funct: 2, preset: 2.15, offset: 0, analogId: 1 });
    });
  });

  const inputChannels = Object.keys(hardware.pins.I || {}).map(Number).filter(n => Boolean(hardware.pins.I[n])).sort((a, b) => a - b);
  const outputChannels = Object.keys(hardware.pins.Q || {}).map(Number).filter(n => Boolean(hardware.pins.Q[n])).sort((a, b) => a - b);
  const analogChannels = Object.keys(hardware.pins.A || {}).map(Number).filter(n => Boolean(hardware.pins.A[n])).sort((a, b) => a - b);

  const maxMem = Math.max(1, ...Array.from(usedMemoryIds));
  const maxI = Math.max(1, ...inputChannels, 1);
  const maxQ = Math.max(1, ...outputChannels, 1);
  const maxA = Math.max(1, ...analogChannels, ...Array.from(comparatsMap.values()).map(c => c.analogId), 1);
  const timers = Array.from(timersMap.values()).sort((a, b) => a.id - b.id);
  const counters = Array.from(countersMap.values()).sort((a, b) => a.id - b.id);
  const comparats = Array.from(comparatsMap.values()).sort((a, b) => a.id - b.id);

  const inputMode = hardware.inputMode || profile.defaultInputMode;
  const relayActiveLow = hardware.relayActiveLow ?? profile.defaultRelayActiveLow;
  const adcMax = (1 << profile.limits.adcBits) - 1;
  const adcVref = profile.limits.adcVref.toFixed(2);

  const out = [];
  out.push('/* ============================================================================');
  out.push(' * Código Wiring/C++ gerado automaticamente pelo GrafcetEditor (OficinaBR)');
  out.push(` * Plataforma Alvo : ${profile.name}`);
  out.push(` * Arquitetura     : ${profile.architecture.toUpperCase()} (${profile.limits.adcBits}-bit ADC @ ${profile.limits.adcVref}V)`);
  out.push(' * Padrão          : IEC 60848 (Ciclo de varredura não-bloqueante via millis())');
  out.push(' * ============================================================================ */');
  out.push('');
  out.push('#include <Arduino.h>');
  out.push('');
  out.push('// Configurações Gerais de Hardware');
  out.push('#define SCAN_INTERVAL_MS   20UL');
  out.push(`#define INPUT_ACTIVE_LOW   ${inputMode === 'INPUT_PULLUP' ? 'true' : 'false'}`);
  out.push(`#define RELAY_ACTIVE_LOW   ${relayActiveLow ? 'true' : 'false'}`);
  out.push(`#define ADC_MAX_COUNTS     ${adcMax}.0f`);
  out.push(`#define ADC_VREF_VOLTS     ${adcVref}f`);
  out.push('');

  out.push('// Mapeamento de Entradas Digitais (I)');
  inputChannels.forEach(ch => out.push(`const uint8_t PIN_I${ch} = ${hardware.pins.I[ch]};`));
  out.push('');
  out.push('// Mapeamento de Saídas Digitais / Relés (Q)');
  outputChannels.forEach(ch => out.push(`const uint8_t PIN_Q${ch} = ${hardware.pins.Q[ch]};`));
  if (analogChannels.length > 0) {
    out.push('');
    out.push('// Mapeamento de Entradas Analógicas (A)');
    analogChannels.forEach(ch => out.push(`const uint8_t PIN_A${ch} = ${hardware.pins.A[ch]};`));
  }
  out.push('');

  out.push(`// Estados do GRAFCET (1-indexado até M${maxMem})`);
  out.push(`bool M[${maxMem + 1}] = {false};`);
  out.push(`bool M_next[${maxMem + 1}] = {false};`);
  out.push(`bool I[${maxI + 1}] = {false};`);
  out.push(`bool Q[${maxQ + 1}] = {false};`);
  if (analogChannels.length > 0) {
    out.push(`float A_volts[${maxA + 1}] = {0.0f};`);
  }

  const hasToggleQ = (ir.steps || []).some(s =>
    (s.actions || []).some(a => (a.qualifier || a.type || '').toUpperCase() === 'Z')
  );
  if (hasToggleQ) {
    out.push(`bool prevToggleStep[${maxMem + 1}] = {false};`);
  }

  if (timers.length > 0) {
    const maxT = Math.max(...timers.map(t => t.id));
    out.push('');
    out.push('// Temporizadores (1=TON, 2=TOFF, 3=INTERMITENTE)');
    out.push('struct GrafcetTimer {');
    out.push('  uint8_t funct;');
    out.push('  unsigned long presetMs;');
    out.push('  unsigned long offsetMs;');
    out.push('  unsigned long elapsedMs;');
    out.push('  bool trigger;');
    out.push('  bool done;');
    out.push('};');
    out.push(`bool T[${maxT + 1}] = {false};`);
    out.push(`GrafcetTimer timerCfg[${maxT + 1}];`);
  }

  if (counters.length > 0) {
    const maxC = Math.max(...counters.map(c => c.id));
    out.push('');
    out.push('// Contadores (detecção por borda de subida)');
    out.push('struct GrafcetCounter {');
    out.push('  uint8_t funct;');
    out.push('  long preset;');
    out.push('  long offset;');
    out.push('  long count;');
    out.push('  bool prevTrigger;');
    out.push('  bool done;');
    out.push('};');
    out.push(`bool C[${maxC + 1}] = {false};`);
    out.push(`GrafcetCounter counterCfg[${maxC + 1}];`);
  }

  if (comparats.length > 0) {
    const maxCmp = Math.max(...comparats.map(cmp => cmp.id));
    out.push('');
    out.push('// Comparadores Analógicos (1: <=, 2: >=, 3: <, 4: >)');
    out.push('struct GrafcetComparator {');
    out.push('  uint8_t funct;');
    out.push('  uint8_t analogId;');
    out.push('  float preset;');
    out.push('  float offset;');
    out.push('  bool done;');
    out.push('};');
    out.push(`bool A[${maxCmp + 1}] = {false};`);
    out.push(`GrafcetComparator compCfg[${maxCmp + 1}];`);
  }

  out.push('');
  out.push('unsigned long lastScanMs = 0;');
  out.push('');

  out.push('void readInputs() {');
  inputChannels.forEach(ch => out.push(`  I[${ch}] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I${ch}) == LOW) : (digitalRead(PIN_I${ch}) == HIGH);`));
  analogChannels.forEach(ch => out.push(`  A_volts[${ch}] = (analogRead(PIN_A${ch}) * ADC_VREF_VOLTS) / ADC_MAX_COUNTS;`));
  out.push('}');
  out.push('');

  if (timers.length > 0) {
    out.push('void updateTimers(unsigned long dtMs) {');
    timers.forEach(t => {
      out.push(`  // T${t.id}`);
      out.push('  {');
      out.push(`    GrafcetTimer &tm = timerCfg[${t.id}];`);
      out.push('    if (tm.funct == 2) { // TOFF');
      out.push('      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }');
      out.push('      else if (tm.done) {');
      out.push('        tm.elapsedMs += dtMs;');
      out.push('        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }');
      out.push('      }');
      out.push('    } else if (tm.funct == 3) { // INTERMITENTE');
      out.push('      if (tm.trigger) {');
      out.push('        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;');
      out.push('        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;');
      out.push('        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);');
      out.push('        tm.done = (tm.elapsedMs < tOn);');
      out.push('      } else { tm.elapsedMs = 0; tm.done = false; }');
      out.push('    } else { // TON');
      out.push('      if (tm.trigger) {');
      out.push('        if (!tm.done) {');
      out.push('          tm.elapsedMs += dtMs;');
      out.push('          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }');
      out.push('        }');
      out.push('      } else { tm.elapsedMs = 0; tm.done = false; }');
      out.push('    }');
      out.push(`    T[${t.id}] = tm.done;`);
      out.push('  }');
    });
    out.push('}');
    out.push('');
  }

  if (comparats.length > 0) {
    out.push('void updateComparators() {');
    comparats.forEach(cmp => {
      out.push('  {');
      out.push(`    GrafcetComparator &cp = compCfg[${cmp.id}];`);
      out.push('    float val = A_volts[cp.analogId];');
      out.push('    float target = cp.preset + cp.offset;');
      out.push('    if (cp.funct == 1) cp.done = (val <= target);');
      out.push('    else if (cp.funct == 3) cp.done = (val < target);');
      out.push('    else if (cp.funct == 4) cp.done = (val > target);');
      out.push('    else cp.done = (val >= target);');
      out.push(`    A[${cmp.id}] = cp.done;`);
      out.push('  }');
    });
    out.push('}');
    out.push('');
  }

  out.push('void evaluateTransitions() {');
  out.push(`  for (int i = 1; i <= ${maxMem}; i++) M_next[i] = M[i];`);
  out.push('');
  (ir.transitions || []).forEach(trans => {
    const fromCond = trans.fromSteps.map(id => `M[${id}]`).join(' && ');
    const recExpr = translateReceptivityToCpp(trans.receptivity || '1');
    const fullCond = fromCond ? `(${fromCond}) && (${recExpr})` : recExpr;
    out.push(`  // Transição ${trans.id}: Etapas [${trans.fromSteps.join(',')}] -> [${trans.toSteps.join(',')}]`);
    out.push(`  if (${fullCond}) {`);
    trans.fromSteps.forEach(fId => {
      if (!trans.toSteps.includes(fId)) out.push(`    M_next[${fId}] = false;`);
    });
    trans.toSteps.forEach(tId => out.push(`    M_next[${tId}] = true;`));
    out.push('  }');
  });
  out.push('');
  out.push(`  for (int i = 1; i <= ${maxMem}; i++) M[i] = M_next[i];`);
  out.push('}');
  out.push('');

  out.push('void executeActions() {');
  const continuousOutputs = new Map();
  const setOutputs = new Map();
  const resetOutputs = new Map();
  const toggleOutputs = new Map();
  const timerTriggers = new Map();
  const counterTriggers = new Map();

  (ir.steps || []).forEach(step => {
    (step.actions || []).forEach(action => {
      let qual = (action.qualifier || action.type || 'X').toUpperCase();
      let res = (action.resourceType || 'Q').toUpperCase();
      let ch = Number(action.channel) || 1;
      if (action.target && !action.resourceType) {
        const m = action.target.match(/^([a-zA-Z]+)(\d+)$/);
        if (m) {
          res = m[1].toUpperCase();
          ch = parseInt(m[2], 10);
        }
      }
      if (qual === 'T') {
        res = 'T';
        qual = 'X';
      }

      if (res === 'Q') {
        const bucket = qual === 'S' ? setOutputs : qual === 'R' ? resetOutputs : qual === 'Z' ? toggleOutputs : continuousOutputs;
        if (!bucket.has(ch)) bucket.set(ch, []);
        bucket.get(ch).push(step.id);
      } else if (res === 'T') {
        if (!timerTriggers.has(ch)) timerTriggers.set(ch, []);
        timerTriggers.get(ch).push(step.id);
      } else if (res === 'C') {
        if (!counterTriggers.has(ch)) counterTriggers.set(ch, []);
        counterTriggers.get(ch).push({ stepId: step.id, qualifier: qual });
      }
    });
  });

  outputChannels.forEach(ch => {
    const contSteps = continuousOutputs.get(ch) || [];
    const setSteps = setOutputs.get(ch) || [];
    const rstSteps = resetOutputs.get(ch) || [];
    const tglSteps = toggleOutputs.get(ch) || [];

    if (contSteps.length > 0) out.push(`  Q[${ch}] = ${contSteps.map(id => `M[${id}]`).join(' || ')};`);
    if (setSteps.length > 0) out.push(`  if (${setSteps.map(id => `M[${id}]`).join(' || ')}) Q[${ch}] = true;`);
    if (rstSteps.length > 0) out.push(`  if (${rstSteps.map(id => `M[${id}]`).join(' || ')}) Q[${ch}] = false;`);
    tglSteps.forEach(sId => out.push(`  if (M[${sId}] && !prevToggleStep[${sId}]) Q[${ch}] = !Q[${ch}];`));
  });

  if (hasToggleQ) {
    const toggledIds = new Set();
    toggleOutputs.forEach(list => list.forEach(id => toggledIds.add(id)));
    toggledIds.forEach(sId => out.push(`  prevToggleStep[${sId}] = M[${sId}];`));
  }

  timers.forEach(t => {
    const stepsForT = timerTriggers.get(t.id) || [];
    out.push(`  timerCfg[${t.id}].trigger = ${stepsForT.length > 0 ? stepsForT.map(id => `M[${id}]`).join(' || ') : 'false'};`);
  });

  counters.forEach(c => {
    const actionsForC = counterTriggers.get(c.id) || [];
    const rstC = actionsForC.filter(a => a.qualifier === 'R').map(a => `M[${a.stepId}]`);
    const incC = actionsForC.filter(a => a.qualifier !== 'R').map(a => `M[${a.stepId}]`);
    if (rstC.length > 0) out.push(`  if (${rstC.join(' || ')}) { counterCfg[${c.id}].count = 0; counterCfg[${c.id}].done = false; }`);
    out.push('  {');
    out.push(`    bool trg = (${incC.length > 0 ? incC.join(' || ') : 'false'});`);
    out.push(`    if (trg && !counterCfg[${c.id}].prevTrigger) {`);
    out.push(`      counterCfg[${c.id}].count++;`);
    out.push(`      counterCfg[${c.id}].done = (counterCfg[${c.id}].count >= counterCfg[${c.id}].preset);`);
    out.push('    }');
    out.push(`    counterCfg[${c.id}].prevTrigger = trg;`);
    out.push(`    C[${c.id}] = counterCfg[${c.id}].done;`);
    out.push('  }');
  });
  out.push('}');
  out.push('');

  out.push('void writeOutputs() {');
  outputChannels.forEach(ch => out.push(`  digitalWrite(PIN_Q${ch}, (RELAY_ACTIVE_LOW ? !Q[${ch}] : Q[${ch}]) ? HIGH : LOW);`));
  out.push('}');
  out.push('');

  out.push('void setup() {');
  inputChannels.forEach(ch => {
    const pinId = hardware.pins.I[ch];
    const pinDesc = profile.pins.find(p => p.id === pinId);
    const canPullup = pinDesc ? pinDesc.pullupSupported !== false : true;
    out.push(`  pinMode(PIN_I${ch}, ${inputMode === 'INPUT_PULLUP' && canPullup ? 'INPUT_PULLUP' : 'INPUT'});`);
  });
  outputChannels.forEach(ch => {
    out.push(`  pinMode(PIN_Q${ch}, OUTPUT);`);
    out.push(`  digitalWrite(PIN_Q${ch}, RELAY_ACTIVE_LOW ? HIGH : LOW);`);
  });
  (ir.steps || []).forEach(step => {
    if (step.isInitial) out.push(`  M[${step.id}] = true; // Etapa inicial`);
  });
  timers.forEach(t => out.push(`  timerCfg[${t.id}] = {${t.funct}, ${t.presetMs}UL, ${t.offsetMs}UL, 0UL, false, false};`));
  counters.forEach(c => out.push(`  counterCfg[${c.id}] = {${c.funct}, ${c.preset}L, ${c.offset}L, 0L, false, false};`));
  comparats.forEach(cmp => out.push(`  compCfg[${cmp.id}] = {${cmp.funct}, ${cmp.analogId}, ${cmp.preset}f, ${cmp.offset}f, false};`));
  out.push('  lastScanMs = millis();');
  out.push('}');
  out.push('');

  out.push('void loop() {');
  out.push('  unsigned long now = millis();');
  out.push('  unsigned long dtMs = now - lastScanMs;');
  out.push('  if (dtMs >= SCAN_INTERVAL_MS) {');
  out.push('    lastScanMs = now;');
  out.push('    readInputs();');
  if (timers.length > 0) out.push('    updateTimers(dtMs);');
  if (comparats.length > 0) out.push('    updateComparators();');
  out.push('    evaluateTransitions();');
  out.push('    executeActions();');
  out.push('    writeOutputs();');
  out.push('  }');
  out.push('#if defined(ESP8266) || defined(ESP32)');
  out.push('  yield();');
  out.push('#endif');
  out.push('}');

  const code = out.join('\n');
  return {
    filename: `grafcet_${profile.id}.ino`,
    output: code,
    content: code,
    platformId: profile.id,
    platformName: profile.name,
  };
}

function showCompilationBlockedModal(audit, profile) {
  let overlay = document.querySelector(".modal-overlay.compile-overlay");
  if (overlay) overlay.remove();

  overlay = document.createElement("div");
  overlay.className = "modal-overlay compile-overlay";

  const modal = document.createElement("div");
  modal.className = "modal";
  modal.style.maxWidth = "600px";

  const itemsHtml = audit.errors
    .map(err => `<li><b>[${err.location}]</b> ${err.message}</li>`)
    .join('');

  modal.innerHTML = `
    <h2 style="color:#b91c1c;">Compilação Bloqueada — Ajustes Necessários</h2>
    <p style="font-size:0.88rem; color:#334155; margin-bottom:10px;">
      O diagrama possui itens incompatíveis com a plataforma ativa (<b>${profile.name}</b>). Resolva os itens abaixo antes de compilar:
    </p>
    <ul style="max-height:220px; overflow-y:auto; background:#fef2f2; border:1px solid #fecaca; border-radius:6px; padding:10px 14px 10px 26px; font-size:0.84rem; color:#991b1b; line-height:1.45;">
      ${itemsHtml}
    </ul>
    <div class="modal-buttons" style="margin-top:14px; display:flex; justify-content:flex-end; gap:8px;">
      <button id="blocked-open-platform-btn" class="modal-btn" style="background:#0284c7; color:white;">Configurar Plataforma / Pinos</button>
      <button id="blocked-close-btn" class="modal-btn" style="background:#6c757d; color:white;">Fechar</button>
    </div>
  `;

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  modal.querySelector('#blocked-close-btn').addEventListener('click', () => overlay.remove());
  modal.querySelector('#blocked-open-platform-btn').addEventListener('click', () => {
    overlay.remove();
    if (typeof showPlatformModal === 'function') {
      showPlatformModal({ mode: 'switch' });
    }
  });
}

function compile(steps) {
  const activeLang = typeof getActiveProjectLanguage === 'function' ? getActiveProjectLanguage() : 'grafcet';
  const activeProfile = typeof getActivePlatformProfile === 'function' ? getActivePlatformProfile() : null;
  const activeHardware = typeof getActiveHardwareConfig === 'function' ? getActiveHardwareConfig() : null;

  if (activeLang === 'ladder') {
    const core = window.GrafcetCore;
    if (!core || typeof buildLadderIR !== 'function') {
      alert('Motor Ladder não carregado. Recarregue a página.');
      return null;
    }
    const ir = buildLadderIR();
    const validation = core.LadderValidator.validate(ir, activeProfile, activeHardware);
    if (!validation.isValid) {
      alert('Erros no diagrama Ladder:\n\n• ' + validation.errors.join('\n• '));
      return null;
    }
    if (activeProfile && typeof auditPlatformCompatibility === 'function') {
      const audit = auditPlatformCompatibility(ir, activeProfile, activeHardware);
      if (!audit.compatible) {
        showCompilationBlockedModal(audit, activeProfile);
        return null;
      }
    }

    let besOutput = null;
    try {
      const res = core.CodeGeneratorRegistry.generate('userver03', ir);
      besOutput = { output: res.content, content: res.content, filename: res.filename, metadata: res.metadata };
    } catch (err) {
      console.warn('BES preview indisponível:', err.message);
    }

    let ardOutput = null;
    if (activeProfile && activeProfile.supportsARD) {
      const res = core.CodeGeneratorRegistry.generate('arduino', ir);
      ardOutput = { output: res.content, content: res.content, filename: res.filename, metadata: res.metadata };
    }

    if (validation.warnings && validation.warnings.length > 0 && typeof showToast === 'function') {
      showToast(validation.warnings[0], 4000);
    }

    showCompileModal({
      besOutput,
      ardOutput,
      activeProfile,
      activeHardware,
    });

    return (activeProfile && activeProfile.supportsARD && ardOutput) ? ardOutput : besOutput;
  }

  const ir = buildGrafcetIR(stepsList);

  if (activeProfile && typeof auditPlatformCompatibility === 'function') {
    const audit = auditPlatformCompatibility(ir, activeProfile, activeHardware);
    if (!audit.compatible) {
      showCompilationBlockedModal(audit, activeProfile);
      return null;
    }
  }

  let besOutput = null;
  try {
    besOutput = generateUserver03(ir);
  } catch (err) {
    console.warn("BES preview indisponível:", err.message);
  }

  let ardOutput = null;
  if (activeProfile && activeProfile.supportsARD) {
    ardOutput = generateArduino(ir, activeProfile, activeHardware);
  }

  console.log("=== COMPILAÇÃO ===", activeProfile ? activeProfile.id : 'userver03');
  if (besOutput) console.log(besOutput.output);
  if (ardOutput) console.log(ardOutput.output);

  showCompileModal({
    besOutput,
    ardOutput,
    activeProfile,
    activeHardware,
  });

  return (activeProfile && activeProfile.supportsARD && ardOutput) ? ardOutput : besOutput;
}

function showCompileModal(compileDataOrCode) {
  const payload = typeof compileDataOrCode === 'string'
    ? { besOutput: { output: compileDataOrCode, filename: 'code_param.cfg' }, ardOutput: null, activeProfile: null }
    : (compileDataOrCode || {});

  const activeProfile = payload.activeProfile || (typeof getActivePlatformProfile === 'function' ? getActivePlatformProfile() : null);
  const besCode = payload.besOutput ? (payload.besOutput.output || payload.besOutput.content || '') : '';
  const ardCode = payload.ardOutput ? (payload.ardOutput.output || payload.ardOutput.content || '') : '';
  const isOpenPlatform = Boolean(activeProfile && activeProfile.supportsARD);
  const oficinaUrl = typeof OFICINABR_URL === 'string' ? OFICINABR_URL : 'https://www.oficinabr.com.br';

  let activeTarget = isOpenPlatform ? 'ARD' : 'BES';

  let overlay = document.querySelector(".modal-overlay.compile-overlay");
  if (overlay) overlay.remove();

  overlay = document.createElement("div");
  overlay.className = "modal-overlay compile-overlay";

  const modal = document.createElement("div");
  modal.className = "modal compile-modal";
  modal.style.minWidth = "600px";
  modal.style.maxWidth = "780px";

  modal.innerHTML = `
    <div class="compile-modal-header">
      <div>
        <h2 id="compile-modal-title" style="margin:0;">Código Gerado (code_param.cfg)</h2>
        <div id="compile-modal-subtitle" style="font-size:12.5px; color:#64748b; margin-top:4px;"></div>
      </div>
      <div class="target-tabs" role="tablist">
        <button type="button" id="tab-bes" class="target-tab-btn">BES <small>(uServer03)</small></button>
        <button type="button" id="tab-ard" class="target-tab-btn">ARD <small>(Wiring / C++)</small></button>
      </div>
    </div>

    <div id="compile-context-banner" class="compile-context-banner" style="display:none;"></div>

    <textarea id="compiled-code-area" readonly style="
      width: 100%;
      height: 340px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12.5px;
      line-height: 1.45;
      padding: 12px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #0f172a;
      color: #e2e8f0;
      box-sizing: border-box;
      resize: vertical;
      white-space: pre;
    "></textarea>

    <div class="modal-buttons" style="margin-top: 14px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
      <div style="font-size: 12px; color: #64748b;">
        Plataforma ativa: <b>${activeProfile ? activeProfile.shortName : 'uServer03'}</b>
      </div>
      <div style="display: flex; gap: 8px;">
        <button id="copy-compiled-btn" class="modal-btn" style="background: #28a745; color: white;">Copiar</button>
        <button id="download-compiled-btn" class="modal-btn" style="background: #007bff; color: white;">Baixar .cfg</button>
        <button id="close-compiled-btn" class="modal-btn" style="background: #6c757d; color: white;">Fechar</button>
      </div>
    </div>
  `;

  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  const titleEl = modal.querySelector('#compile-modal-title');
  const subtitleEl = modal.querySelector('#compile-modal-subtitle');
  const bannerEl = modal.querySelector('#compile-context-banner');
  const textareaEl = modal.querySelector('#compiled-code-area');
  const tabBesBtn = modal.querySelector('#tab-bes');
  const tabArdBtn = modal.querySelector('#tab-ard');
  const copyBtn = modal.querySelector('#copy-compiled-btn');
  const downloadBtn = modal.querySelector('#download-compiled-btn');
  const closeBtn = modal.querySelector('#close-compiled-btn');

  let currentCode = '';
  let currentFilename = 'code_param.cfg';

  function renderActiveTab() {
    tabBesBtn.classList.toggle('active', activeTarget === 'BES');
    tabArdBtn.classList.toggle('active', activeTarget === 'ARD');

    if (activeTarget === 'BES') {
      titleEl.textContent = 'Código Gerado (code_param.cfg)';
      subtitleEl.textContent = 'Boolean Expression Script — exclusivo para interpretador uServer03 (OficinaBR).';
      currentCode = besCode || '// Diagrama excede limites padrão do uServer03.';
      currentFilename = 'code_param.cfg';
      downloadBtn.textContent = 'Baixar .cfg';
      downloadBtn.disabled = !besCode;
      copyBtn.disabled = !besCode;

      if (isOpenPlatform) {
        bannerEl.style.display = 'flex';
        bannerEl.className = 'compile-context-banner info';
        bannerEl.innerHTML = `
          <span>💡 <b>Preview BES (uServer03):</b> No hardware/firmware <b>uServer03 (OficinaBR)</b>, este mesmo fluxo roda diretamente sem recompilar na Arduino IDE e libera Remotas MQTT (R1–R8).</span>
          <a href="${oficinaUrl}" target="_blank" rel="noopener noreferrer">Conhecer OficinaBR ↗</a>
        `;
      } else {
        bannerEl.style.display = 'none';
        bannerEl.innerHTML = '';
      }
    } else {
      titleEl.textContent = `Código Gerado (${payload.ardOutput ? payload.ardOutput.filename : 'grafcet.ino'})`;
      subtitleEl.textContent = activeProfile && activeProfile.supportsARD
        ? `Wiring/C++ não-bloqueante para ${activeProfile.name} (pronto para Arduino IDE / PlatformIO).`
        : 'Wiring/C++ standalone para Arduino Nano/Uno, Mega, ESP-12 e ESP32.';

      if (isOpenPlatform && ardCode) {
        currentCode = ardCode;
        currentFilename = payload.ardOutput.filename;
        downloadBtn.textContent = 'Baixar .ino';
        downloadBtn.disabled = false;
        copyBtn.disabled = false;
        bannerEl.style.display = 'none';
        bannerEl.innerHTML = '';
      } else {
        currentCode = [
          '// Código Wiring/C++ (ARD) requer uma placa de arquitetura aberta com pinagem definida.',
          '// Este projeto está configurado para a plataforma gerenciada uServer03 (BES).',
          '// Clique em "Selecionar Placa Aberta" acima para definir Arduino/ESP e mapear os pinos.'
        ].join('\n');
        currentFilename = 'grafcet_arduino.ino';
        downloadBtn.textContent = 'Baixar .ino';
        downloadBtn.disabled = true;
        copyBtn.disabled = true;
        bannerEl.style.display = 'flex';
        bannerEl.className = 'compile-context-banner warn';
        bannerEl.innerHTML = `
          <span>🔌 Para gerar o sketch <b>.ino</b> em Wiring/C++, escolha uma placa Arduino/ESP e defina a pinagem do projeto.</span>
          <button type="button" id="banner-select-open-board">Selecionar Placa Aberta</button>
        `;
        const switchBtn = bannerEl.querySelector('#banner-select-open-board');
        if (switchBtn) {
          switchBtn.addEventListener('click', () => {
            overlay.remove();
            if (typeof showPlatformModal === 'function') {
              showPlatformModal({ mode: 'switch', preselectPlatformId: 'arduino_nano' });
            }
          });
        }
      }
    }

    // IMPORTANTE: sempre usar .value (nunca innerHTML) para preservar '#include <Arduino.h>' e operadores C++
    textareaEl.value = currentCode;
  }

  tabBesBtn.addEventListener('click', () => {
    activeTarget = 'BES';
    renderActiveTab();
  });

  tabArdBtn.addEventListener('click', () => {
    activeTarget = 'ARD';
    renderActiveTab();
  });

  copyBtn.addEventListener("click", () => {
    if (!currentCode) return;
    navigator.clipboard.writeText(currentCode).then(() => {
      copyBtn.innerText = "Copiado!";
      setTimeout(() => { copyBtn.innerText = "Copiar"; }, 2000);
    });
  });

  downloadBtn.addEventListener("click", () => {
    if (downloadBtn.disabled || !currentCode) return;
    const blob = new Blob([currentCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = currentFilename;
    a.click();
    URL.revokeObjectURL(url);
  });

  closeBtn.addEventListener("click", () => {
    overlay.remove();
  });

  renderActiveTab();
}
