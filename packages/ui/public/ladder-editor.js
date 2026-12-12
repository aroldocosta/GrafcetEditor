/**
 * Editor Visual Ladder (IEC 61131-3) integrado ao @grafcet/core
 */
(function (root) {
  let uidCounter = 1;
  function nextId(prefix = 'ld') {
    return `${prefix}_${Date.now().toString(36)}_${uidCounter++}`;
  }

  function createDefaultStarterRungs() {
    return [
      {
        id: 1,
        comment: 'Acionamento simples (clique para editar ou adicione contatos/paralelo)',
        expression: {
          kind: 'series',
          id: nextId('ser'),
          items: [
            { kind: 'contact', id: nextId('ct'), variant: 'NO', operand: 'I1' },
          ],
        },
        outputs: [
          { kind: 'coil', id: nextId('out'), coilType: 'NORMAL', resourceType: 'Q', channel: 1 },
        ],
      },
    ];
  }

  function cloneNodeWithIds(node) {
    if (!node || typeof node !== 'object') {
      return { kind: 'constant', id: nextId('const'), value: true };
    }
    const id = node.id || nextId(node.kind || 'n');
    if (node.kind === 'series') {
      return {
        kind: 'series',
        id,
        items: (node.items || []).map(cloneNodeWithIds),
      };
    }
    if (node.kind === 'parallel') {
      return {
        kind: 'parallel',
        id,
        branches: (node.branches || []).map(cloneNodeWithIds),
      };
    }
    if (node.kind === 'contact') {
      return {
        kind: 'contact',
        id,
        variant: node.variant === 'NC' ? 'NC' : 'NO',
        operand: String(node.operand || 'I1').toUpperCase(),
        label: node.label,
      };
    }
    if (node.kind === 'compare') {
      return {
        kind: 'compare',
        id,
        analogId: Number(node.analogId) || 1,
        operator: node.operator || '>=',
        value: Number(node.value ?? 2.5),
      };
    }
    return {
      kind: 'constant',
      id,
      value: node.value !== false,
    };
  }

  function cloneOutputWithId(output) {
    const id = output.id || nextId('out');
    if (output.kind === 'timer') {
      return {
        kind: 'timer',
        id,
        timerId: Number(output.timerId) || 1,
        funct: Number(output.funct) || 1,
        preset: Number(output.preset ?? 3),
        offset: Number(output.offset ?? 0),
        description: output.description || '',
      };
    }
    if (output.kind === 'counter') {
      return {
        kind: 'counter',
        id,
        counterId: Number(output.counterId) || 1,
        mode: output.mode === 'RESET' ? 'RESET' : 'COUNT',
        funct: Number(output.funct) || 1,
        preset: Number(output.preset ?? 5),
        offset: Number(output.offset ?? 0),
        description: output.description || '',
      };
    }
    return {
      kind: 'coil',
      id,
      coilType: output.coilType || 'NORMAL',
      resourceType: output.resourceType === 'M' ? 'M' : 'Q',
      channel: Number(output.channel) || 1,
      description: output.description || '',
    };
  }

  function cloneRung(rung, idx) {
    return {
      id: Number(rung.id) || idx + 1,
      comment: rung.comment || '',
      expression: cloneNodeWithIds(rung.expression),
      outputs: Array.isArray(rung.outputs) ? rung.outputs.map(cloneOutputWithId) : [],
    };
  }

  const state = {
    rungs: createDefaultStarterRungs(),
    selected: { rungIndex: 0, kind: 'rung', itemId: null },
    simState: null,
    initialized: false,
  };

  function renumberRungs() {
    state.rungs.forEach((r, idx) => {
      r.id = idx + 1;
    });
  }

  function notifyChange() {
    if (typeof root.debouncedSaveDiagram === 'function') {
      root.debouncedSaveDiagram();
    }
    if (typeof root.updatePlatformToolbarUI === 'function') {
      root.updatePlatformToolbarUI();
    }
  }

  function findNodeAndParent(rootNode, targetId, parent = null, parentKey = null, index = -1) {
    if (!rootNode) return null;
    if (rootNode.id === targetId) {
      return { node: rootNode, parent, parentKey, index };
    }
    if (rootNode.kind === 'series' && Array.isArray(rootNode.items)) {
      for (let i = 0; i < rootNode.items.length; i++) {
        const hit = findNodeAndParent(rootNode.items[i], targetId, rootNode, 'items', i);
        if (hit) return hit;
      }
    } else if (rootNode.kind === 'parallel' && Array.isArray(rootNode.branches)) {
      for (let i = 0; i < rootNode.branches.length; i++) {
        const hit = findNodeAndParent(rootNode.branches[i], targetId, rootNode, 'branches', i);
        if (hit) return hit;
      }
    }
    return null;
  }

  function simplifyNode(node) {
    if (!node) return { kind: 'constant', id: nextId('const'), value: true };
    if (node.kind === 'series') {
      const cleaned = [];
      for (const item of node.items || []) {
        const s = simplifyNode(item);
        if (s.kind === 'constant' && s.value === true && (node.items || []).length > 1) continue;
        if (s.kind === 'series') {
          cleaned.push(...s.items);
        } else {
          cleaned.push(s);
        }
      }
      if (cleaned.length === 0) return { kind: 'constant', id: nextId('const'), value: true };
      if (cleaned.length === 1) return cleaned[0];
      return { kind: 'series', id: node.id || nextId('ser'), items: cleaned };
    }
    if (node.kind === 'parallel') {
      const cleaned = (node.branches || []).map(simplifyNode);
      if (cleaned.length === 0) return { kind: 'constant', id: nextId('const'), value: true };
      if (cleaned.length === 1) return cleaned[0];
      return { kind: 'parallel', id: node.id || nextId('par'), branches: cleaned };
    }
    return node;
  }

  function insertNodeInRung(rungIndex, newNode, anchorNodeId = null) {
    const rung = state.rungs[rungIndex];
    if (!rung) return;

    if (anchorNodeId) {
      const found = findNodeAndParent(rung.expression, anchorNodeId);
      if (found && found.parent && found.parent.kind === 'series') {
        found.parent.items.splice(found.index + 1, 0, newNode);
        rung.expression = simplifyNode(rung.expression);
        state.selected = { rungIndex, kind: 'node', itemId: newNode.id };
        render();
        notifyChange();
        return;
      }
      if (found && found.parent && found.parent.kind === 'parallel') {
        const wrapped = {
          kind: 'series',
          id: nextId('ser'),
          items: [found.node, newNode],
        };
        found.parent.branches[found.index] = wrapped;
        rung.expression = simplifyNode(rung.expression);
        state.selected = { rungIndex, kind: 'node', itemId: newNode.id };
        render();
        notifyChange();
        return;
      }
    }

    if (rung.expression.kind === 'constant') {
      rung.expression = { kind: 'series', id: nextId('ser'), items: [newNode] };
    } else if (rung.expression.kind === 'series') {
      rung.expression.items.push(newNode);
    } else {
      rung.expression = {
        kind: 'series',
        id: nextId('ser'),
        items: [rung.expression, newNode],
      };
    }

    rung.expression = simplifyNode(rung.expression);
    state.selected = { rungIndex, kind: 'node', itemId: newNode.id };
    render();
    notifyChange();
  }

  function wrapNodeInParallel(rungIndex, newBranchNode, anchorNodeId = null) {
    const rung = state.rungs[rungIndex];
    if (!rung) return;

    if (anchorNodeId) {
      const found = findNodeAndParent(rung.expression, anchorNodeId);
      if (found) {
        if (found.parent && found.parent.kind === 'parallel') {
          found.parent.branches.push(newBranchNode);
          rung.expression = simplifyNode(rung.expression);
          state.selected = { rungIndex, kind: 'node', itemId: newBranchNode.id };
          render();
          notifyChange();
          return;
        }
        const parNode = {
          kind: 'parallel',
          id: nextId('par'),
          branches: [found.node, newBranchNode],
        };
        if (!found.parent) {
          rung.expression = parNode;
        } else if (found.parentKey === 'items') {
          found.parent.items[found.index] = parNode;
        } else if (found.parentKey === 'branches') {
          found.parent.branches[found.index] = parNode;
        }
        rung.expression = simplifyNode(rung.expression);
        state.selected = { rungIndex, kind: 'node', itemId: newBranchNode.id };
        render();
        notifyChange();
        return;
      }
    }

    // Sem nó específico: abrir ramo paralelo na expressão inteira do rung
    if (rung.expression.kind === 'parallel') {
      rung.expression.branches.push(newBranchNode);
    } else if (rung.expression.kind === 'constant') {
      rung.expression = newBranchNode;
    } else {
      rung.expression = {
        kind: 'parallel',
        id: nextId('par'),
        branches: [rung.expression, newBranchNode],
      };
    }

    rung.expression = simplifyNode(rung.expression);
    state.selected = { rungIndex, kind: 'node', itemId: newBranchNode.id };
    render();
    notifyChange();
  }

  function addOutputToRung(rungIndex, newOutput) {
    const rung = state.rungs[rungIndex];
    if (!rung) return;
    rung.outputs.push(newOutput);
    state.selected = { rungIndex, kind: 'output', itemId: newOutput.id };
    render();
    notifyChange();
  }

  function deleteNodeById(rungIndex, nodeId) {
    const rung = state.rungs[rungIndex];
    if (!rung) return;
    const found = findNodeAndParent(rung.expression, nodeId);
    if (!found) return;

    if (!found.parent) {
      rung.expression = { kind: 'constant', id: nextId('const'), value: true };
    } else if (found.parentKey === 'items') {
      found.parent.items.splice(found.index, 1);
    } else if (found.parentKey === 'branches') {
      found.parent.branches.splice(found.index, 1);
    }
    rung.expression = simplifyNode(rung.expression);
    state.selected = { rungIndex, kind: 'rung', itemId: null };
    render();
    notifyChange();
  }

  function deleteOutputById(rungIndex, outputId) {
    const rung = state.rungs[rungIndex];
    if (!rung) return;
    rung.outputs = rung.outputs.filter((o) => o.id !== outputId);
    state.selected = { rungIndex, kind: 'rung', itemId: null };
    render();
    notifyChange();
  }

  function addRung() {
    const nextIdx = state.rungs.length;
    const nextCh = Math.min(8, nextIdx + 1);
    const newRung = {
      id: nextIdx + 1,
      comment: '',
      expression: {
        kind: 'series',
        id: nextId('ser'),
        items: [{ kind: 'contact', id: nextId('ct'), variant: 'NO', operand: `I${nextCh}` }],
      },
      outputs: [
        { kind: 'coil', id: nextId('out'), coilType: 'NORMAL', resourceType: 'Q', channel: nextCh },
      ],
    };
    state.rungs.push(newRung);
    renumberRungs();
    state.selected = { rungIndex: state.rungs.length - 1, kind: 'rung', itemId: null };
    render();
    notifyChange();
  }

  function deleteRung(idx) {
    if (state.rungs.length <= 1) {
      if (typeof root.showToast === 'function') {
        root.showToast('Mantenha pelo menos 1 rung no diagrama Ladder.', 2400);
      }
      return;
    }
    state.rungs.splice(idx, 1);
    renumberRungs();
    state.selected = { rungIndex: Math.max(0, idx - 1), kind: 'rung', itemId: null };
    render();
    notifyChange();
  }

  function moveRung(idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= state.rungs.length) return;
    const [item] = state.rungs.splice(idx, 1);
    state.rungs.splice(target, 0, item);
    renumberRungs();
    state.selected = { rungIndex: target, kind: 'rung', itemId: null };
    render();
    notifyChange();
  }

  function applyTool(toolName, explicitRungIndex = null, explicitAnchorNodeId = null) {
    if (root.isSimulationActive) {
      if (typeof root.showToast === 'function') {
        root.showToast('Pare a simulação antes de editar o diagrama Ladder.', 2500);
      }
      return;
    }

    const rungIndex =
      explicitRungIndex !== null
        ? explicitRungIndex
        : Math.min(Math.max(0, state.selected.rungIndex || 0), Math.max(0, state.rungs.length - 1));
    const anchorNodeId =
      explicitAnchorNodeId !== null
        ? explicitAnchorNodeId
        : state.selected.kind === 'node' && state.selected.rungIndex === rungIndex
          ? state.selected.itemId
          : null;

    switch (toolName) {
      case 'contact-no':
        insertNodeInRung(rungIndex, { kind: 'contact', id: nextId('ct'), variant: 'NO', operand: 'I1' }, anchorNodeId);
        break;
      case 'contact-nc':
        insertNodeInRung(rungIndex, { kind: 'contact', id: nextId('ct'), variant: 'NC', operand: 'I2' }, anchorNodeId);
        break;
      case 'compare':
        insertNodeInRung(rungIndex, { kind: 'compare', id: nextId('cmp'), analogId: 1, operator: '>=', value: 2.5 }, anchorNodeId);
        break;
      case 'branch':
        wrapNodeInParallel(rungIndex, { kind: 'contact', id: nextId('ct'), variant: 'NO', operand: 'Q1' }, anchorNodeId);
        break;
      case 'coil-normal':
        addOutputToRung(rungIndex, { kind: 'coil', id: nextId('out'), coilType: 'NORMAL', resourceType: 'Q', channel: 1 });
        break;
      case 'coil-set':
        addOutputToRung(rungIndex, { kind: 'coil', id: nextId('out'), coilType: 'SET', resourceType: 'Q', channel: 1 });
        break;
      case 'coil-reset':
        addOutputToRung(rungIndex, { kind: 'coil', id: nextId('out'), coilType: 'RESET', resourceType: 'Q', channel: 1 });
        break;
      case 'coil-toggle':
        addOutputToRung(rungIndex, { kind: 'coil', id: nextId('out'), coilType: 'TOGGLE', resourceType: 'Q', channel: 1 });
        break;
      case 'timer':
        addOutputToRung(rungIndex, { kind: 'timer', id: nextId('out'), timerId: 1, funct: 1, preset: 3, offset: 0 });
        break;
      case 'counter':
        addOutputToRung(rungIndex, { kind: 'counter', id: nextId('out'), counterId: 1, mode: 'COUNT', funct: 1, preset: 5, offset: 0 });
        break;
    }
  }

  function buildPlatformQuickChips(onSelectToken, allowedGroups = ['I', 'Q', 'M', 'T', 'C', 'R', 'A']) {
    const profile = typeof root.getActivePlatformProfile === 'function' ? root.getActivePlatformProfile() : null;
    const hw = typeof root.getActiveHardwareConfig === 'function' ? root.getActiveHardwareConfig() : null;
    const channels = typeof root.getEffectiveChannels === 'function'
      ? root.getEffectiveChannels(profile, hw)
      : { I: [1, 2, 3, 4], Q: [1, 2, 3, 4], M: [1, 2, 3, 4], T: [1, 2, 3, 4], C: [1, 2], R: [1, 2], A: [1, 2] };

    const wrap = document.createElement('div');
    wrap.className = 'chip-grid';

    const labels = {
      I: 'Entradas (I)',
      Q: 'Saídas (Q)',
      M: 'Memórias (M)',
      T: 'Timers (T)',
      C: 'Contadores (C)',
      R: 'Remotas MQTT (R)',
      A: 'Comparadores (A)',
    };

    allowedGroups.forEach((grp) => {
      const list = channels[grp] || [];
      if (grp === 'R' && profile && profile.limits && profile.limits.maxRemoteInputs === 0) return;
      if (list.length === 0) return;

      const box = document.createElement('div');
      box.className = 'chip-group-box';
      const lbl = document.createElement('div');
      lbl.className = 'chip-group-label';
      lbl.textContent = labels[grp] || grp;
      box.appendChild(lbl);

      const row = document.createElement('div');
      row.className = 'chip-row';
      row.style.flexWrap = 'wrap';
      row.style.height = 'auto';

      list.slice(0, 8).forEach((ch) => {
        const tok = `${grp}${ch}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = tok;
        btn.addEventListener('click', () => onSelectToken(tok));
        row.appendChild(btn);
      });

      box.appendChild(row);
      wrap.appendChild(box);
    });

    return wrap;
  }

  function openEditNodeModal(rungIndex, nodeId) {
    if (root.isSimulationActive) return;
    const rung = state.rungs[rungIndex];
    if (!rung) return;
    const found = findNodeAndParent(rung.expression, nodeId);
    if (!found) return;
    const node = found.node;

    const existing = document.querySelector('.modal-overlay.ladder-edit-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay ladder-edit-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.minWidth = '420px';
    modal.style.maxWidth = '540px';

    if (node.kind === 'contact') {
      modal.innerHTML = `
        <h2>Editar Contato (Rung ${rung.id})</h2>
        <div class="ld-edit-form-row">
          <label>Tipo do Contato</label>
          <select id="ld-edit-variant">
            <option value="NO" ${node.variant === 'NO' ? 'selected' : ''}>Normalmente Aberto (NO) — ┤ ├</option>
            <option value="NC" ${node.variant === 'NC' ? 'selected' : ''}>Normalmente Fechado (NC) — ┤/├</option>
          </select>
        </div>
        <div class="ld-edit-form-row">
          <label>Endereço / Operando</label>
          <input type="text" id="ld-edit-operand" value="${node.operand}" placeholder="Ex: I1, Q1, M1, T1, R1" />
        </div>
        <div id="ld-chips-host"></div>
        <div class="modal-buttons" style="display:flex; justify-content:space-between; margin-top:14px;">
          <button type="button" id="ld-delete-btn" class="modal-btn" style="background:#dc2626; color:#fff;">Remover</button>
          <div>
            <button type="button" id="ld-cancel-btn" class="modal-btn" style="background:#64748b; color:#fff;">Cancelar</button>
            <button type="button" id="ld-save-btn" class="modal-btn" style="background:#2563eb; color:#fff;">Salvar</button>
          </div>
        </div>
      `;

      const opInput = modal.querySelector('#ld-edit-operand');
      modal.querySelector('#ld-chips-host').appendChild(
        buildPlatformQuickChips((tok) => {
          opInput.value = tok;
        })
      );

      modal.querySelector('#ld-save-btn').addEventListener('click', () => {
        const val = opInput.value.trim().toUpperCase();
        if (!val) return;
        node.variant = modal.querySelector('#ld-edit-variant').value === 'NC' ? 'NC' : 'NO';
        node.operand = val;
        overlay.remove();
        render();
        notifyChange();
      });

      modal.querySelector('#ld-delete-btn').addEventListener('click', () => {
        overlay.remove();
        deleteNodeById(rungIndex, nodeId);
      });
    } else if (node.kind === 'compare') {
      const activeProfile = typeof root.getActivePlatformProfile === 'function' ? root.getActivePlatformProfile() : null;
      const maxV = activeProfile?.limits?.adcVref ?? 5.0;
      modal.innerHTML = `
        <h2>Editar Comparador Analógico (Rung ${rung.id})</h2>
        <div class="ld-edit-form-row">
          <label>Canal Analógico (A)</label>
          <input type="number" id="ld-cmp-ch" min="1" max="16" value="${node.analogId || 1}" />
        </div>
        <div class="ld-edit-form-row">
          <label>Operador</label>
          <select id="ld-cmp-op">
            <option value=">=" ${node.operator === '>=' ? 'selected' : ''}>Maior ou igual (&gt;=)</option>
            <option value=">" ${node.operator === '>' ? 'selected' : ''}>Maior que (&gt;)</option>
            <option value="<=" ${node.operator === '<=' ? 'selected' : ''}>Menor ou igual (&lt;=)</option>
            <option value="<" ${node.operator === '<' ? 'selected' : ''}>Menor que (&lt;)</option>
          </select>
        </div>
        <div class="ld-edit-form-row">
          <label>Tensão de Referência (V) — Faixa da placa: 0 a ${maxV}V</label>
          <input type="number" step="0.05" min="0" max="${maxV}" id="ld-cmp-val" value="${node.value ?? 2.5}" />
        </div>
        <div class="modal-buttons" style="display:flex; justify-content:space-between; margin-top:14px;">
          <button type="button" id="ld-delete-btn" class="modal-btn" style="background:#dc2626; color:#fff;">Remover</button>
          <div>
            <button type="button" id="ld-cancel-btn" class="modal-btn" style="background:#64748b; color:#fff;">Cancelar</button>
            <button type="button" id="ld-save-btn" class="modal-btn" style="background:#2563eb; color:#fff;">Salvar</button>
          </div>
        </div>
      `;

      modal.querySelector('#ld-save-btn').addEventListener('click', () => {
        const parsedVal = parseFloat(modal.querySelector('#ld-cmp-val').value);
        node.analogId = Math.max(1, parseInt(modal.querySelector('#ld-cmp-ch').value, 10) || 1);
        node.operator = modal.querySelector('#ld-cmp-op').value || '>=';
        node.value = Number.isNaN(parsedVal) ? 0 : parsedVal;
        overlay.remove();
        render();
        notifyChange();
      });

      modal.querySelector('#ld-delete-btn').addEventListener('click', () => {
        overlay.remove();
        deleteNodeById(rungIndex, nodeId);
      });
    } else {
      return;
    }

    modal.querySelector('#ld-cancel-btn').addEventListener('click', () => overlay.remove());
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
  }

  function openEditOutputModal(rungIndex, outputId) {
    if (root.isSimulationActive) return;
    const rung = state.rungs[rungIndex];
    if (!rung) return;
    const output = rung.outputs.find((o) => o.id === outputId);
    if (!output) return;

    const existing = document.querySelector('.modal-overlay.ladder-edit-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay ladder-edit-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.minWidth = '400px';
    modal.style.maxWidth = '520px';

    if (output.kind === 'coil') {
      modal.innerHTML = `
        <h2>Editar Bobina (Rung ${rung.id})</h2>
        <div class="ld-edit-form-row">
          <label>Tipo de Bobina</label>
          <select id="ld-coil-type">
            <option value="NORMAL" ${output.coilType === 'NORMAL' ? 'selected' : ''}>Normal — ( )</option>
            <option value="SET" ${output.coilType === 'SET' ? 'selected' : ''}>Set / Retenção — (S)</option>
            <option value="RESET" ${output.coilType === 'RESET' ? 'selected' : ''}>Reset — (R)</option>
            <option value="TOGGLE" ${output.coilType === 'TOGGLE' ? 'selected' : ''}>Toggle / Pulso — (Z)</option>
          </select>
        </div>
        <div class="ld-edit-form-row">
          <label>Recurso de Destino</label>
          <select id="ld-coil-res">
            <option value="Q" ${output.resourceType === 'Q' ? 'selected' : ''}>Saída / Relé (Q)</option>
            <option value="M" ${output.resourceType === 'M' ? 'selected' : ''}>Memória Auxiliar (M)</option>
          </select>
        </div>
        <div class="ld-edit-form-row">
          <label>Canal (1..N)</label>
          <input type="number" id="ld-coil-ch" min="1" max="128" value="${output.channel || 1}" />
        </div>
        <div id="ld-chips-host"></div>
        <div class="modal-buttons" style="display:flex; justify-content:space-between; margin-top:14px;">
          <button type="button" id="ld-delete-btn" class="modal-btn" style="background:#dc2626; color:#fff;">Remover</button>
          <div>
            <button type="button" id="ld-cancel-btn" class="modal-btn" style="background:#64748b; color:#fff;">Cancelar</button>
            <button type="button" id="ld-save-btn" class="modal-btn" style="background:#2563eb; color:#fff;">Salvar</button>
          </div>
        </div>
      `;

      const resSel = modal.querySelector('#ld-coil-res');
      const chInp = modal.querySelector('#ld-coil-ch');
      modal.querySelector('#ld-chips-host').appendChild(
        buildPlatformQuickChips(
          (tok) => {
            const m = tok.match(/^([QM])(\d+)$/i);
            if (m) {
              resSel.value = m[1].toUpperCase();
              chInp.value = m[2];
            }
          },
          ['Q', 'M']
        )
      );

      modal.querySelector('#ld-save-btn').addEventListener('click', () => {
        output.coilType = modal.querySelector('#ld-coil-type').value || 'NORMAL';
        output.resourceType = resSel.value === 'M' ? 'M' : 'Q';
        output.channel = Math.max(1, parseInt(chInp.value, 10) || 1);
        overlay.remove();
        render();
        notifyChange();
      });

      modal.querySelector('#ld-delete-btn').addEventListener('click', () => {
        overlay.remove();
        deleteOutputById(rungIndex, outputId);
      });
    } else if (output.kind === 'timer') {
      modal.innerHTML = `
        <h2>Editar Temporizador (Rung ${rung.id})</h2>
        <div class="ld-edit-form-row">
          <label>Canal do Timer (T1..T16)</label>
          <input type="number" id="ld-tm-id" min="1" max="16" value="${output.timerId || 1}" />
        </div>
        <div class="ld-edit-form-row">
          <label>Modo de Operação</label>
          <select id="ld-tm-funct">
            <option value="1" ${Number(output.funct) === 1 ? 'selected' : ''}>1 — TON (Retardo na Energização)</option>
            <option value="2" ${Number(output.funct) === 2 ? 'selected' : ''}>2 — TOFF (Retardo na Desenergização)</option>
            <option value="3" ${Number(output.funct) === 3 ? 'selected' : ''}>3 — INTERMITENTE (Piscante)</option>
          </select>
        </div>
        <div class="ld-edit-form-row">
          <label>Tempo Preset (segundos)</label>
          <input type="number" step="0.1" min="0.1" id="ld-tm-preset" value="${output.preset ?? 3}" />
        </div>
        <div class="ld-edit-form-row">
          <label>Offset / Tempo Desligado (segundos, para Intermitente)</label>
          <input type="number" step="0.1" min="0" id="ld-tm-offset" value="${output.offset ?? 0}" />
        </div>
        <div class="modal-buttons" style="display:flex; justify-content:space-between; margin-top:14px;">
          <button type="button" id="ld-delete-btn" class="modal-btn" style="background:#dc2626; color:#fff;">Remover</button>
          <div>
            <button type="button" id="ld-cancel-btn" class="modal-btn" style="background:#64748b; color:#fff;">Cancelar</button>
            <button type="button" id="ld-save-btn" class="modal-btn" style="background:#2563eb; color:#fff;">Salvar</button>
          </div>
        </div>
      `;

      modal.querySelector('#ld-save-btn').addEventListener('click', () => {
        output.timerId = Math.max(1, parseInt(modal.querySelector('#ld-tm-id').value, 10) || 1);
        output.funct = parseInt(modal.querySelector('#ld-tm-funct').value, 10) || 1;
        output.preset = Math.max(0.1, parseFloat(modal.querySelector('#ld-tm-preset').value) || 1);
        output.offset = Math.max(0, parseFloat(modal.querySelector('#ld-tm-offset').value) || 0);
        overlay.remove();
        render();
        notifyChange();
      });

      modal.querySelector('#ld-delete-btn').addEventListener('click', () => {
        overlay.remove();
        deleteOutputById(rungIndex, outputId);
      });
    } else if (output.kind === 'counter') {
      modal.innerHTML = `
        <h2>Editar Contador (Rung ${rung.id})</h2>
        <div class="ld-edit-form-row">
          <label>Canal do Contador (C1..C8)</label>
          <input type="number" id="ld-cnt-id" min="1" max="8" value="${output.counterId || 1}" />
        </div>
        <div class="ld-edit-form-row">
          <label>Ação</label>
          <select id="ld-cnt-mode">
            <option value="COUNT" ${output.mode !== 'RESET' ? 'selected' : ''}>Contar Pulso (CTU)</option>
            <option value="RESET" ${output.mode === 'RESET' ? 'selected' : ''}>Resetar Contador (RST)</option>
          </select>
        </div>
        <div class="ld-edit-form-row">
          <label>Preset (Contagem Alvo)</label>
          <input type="number" min="1" id="ld-cnt-preset" value="${output.preset ?? 5}" />
        </div>
        <div class="modal-buttons" style="display:flex; justify-content:space-between; margin-top:14px;">
          <button type="button" id="ld-delete-btn" class="modal-btn" style="background:#dc2626; color:#fff;">Remover</button>
          <div>
            <button type="button" id="ld-cancel-btn" class="modal-btn" style="background:#64748b; color:#fff;">Cancelar</button>
            <button type="button" id="ld-save-btn" class="modal-btn" style="background:#2563eb; color:#fff;">Salvar</button>
          </div>
        </div>
      `;

      modal.querySelector('#ld-save-btn').addEventListener('click', () => {
        output.counterId = Math.max(1, parseInt(modal.querySelector('#ld-cnt-id').value, 10) || 1);
        output.mode = modal.querySelector('#ld-cnt-mode').value === 'RESET' ? 'RESET' : 'COUNT';
        output.preset = Math.max(1, parseInt(modal.querySelector('#ld-cnt-preset').value, 10) || 5);
        overlay.remove();
        render();
        notifyChange();
      });

      modal.querySelector('#ld-delete-btn').addEventListener('click', () => {
        overlay.remove();
        deleteOutputById(rungIndex, outputId);
      });
    }

    modal.querySelector('#ld-cancel-btn').addEventListener('click', () => overlay.remove());
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
  }

  function isNodeEnergized(nodeId) {
    return Boolean(state.simState && state.simState.nodeStates && state.simState.nodeStates[nodeId]);
  }

  function renderContactSvg(variant) {
    const slash = variant === 'NC'
      ? '<line x1="11" y1="26" x2="33" y2="6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />'
      : '';
    return `
      <svg class="ld-svg-symbol" width="44" height="32" viewBox="0 0 44 32" aria-hidden="true">
        <line x1="0" y1="16" x2="15" y2="16" stroke="currentColor" stroke-width="2" />
        <line x1="15" y1="5" x2="15" y2="27" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
        <line x1="29" y1="5" x2="29" y2="27" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
        <line x1="29" y1="16" x2="44" y2="16" stroke="currentColor" stroke-width="2" />
        ${slash}
      </svg>
    `;
  }

  function renderCoilSvg(coilType) {
    const letterMap = { NORMAL: '', SET: 'S', RESET: 'R', TOGGLE: 'Z' };
    const letter = letterMap[coilType] || '';
    const letterEl = letter
      ? `<text x="24" y="20.5" text-anchor="middle" fill="currentColor" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="13" font-weight="700">${letter}</text>`
      : '';
    return `
      <svg class="ld-svg-symbol ld-svg-coil" width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
        <line x1="0" y1="16" x2="10" y2="16" stroke="currentColor" stroke-width="2" />
        <path d="M 17 5 A 7 11 0 0 0 17 27" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        <path d="M 31 5 A 7 11 0 0 1 31 27" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        <line x1="38" y1="16" x2="48" y2="16" stroke="currentColor" stroke-width="2" />
        ${letterEl}
      </svg>
    `;
  }

  function renderMiniActionSvg(kind) {
    if (kind === 'contact') {
      return `
        <svg class="ld-mini-svg" width="26" height="16" viewBox="0 0 32 20" aria-hidden="true">
          <line x1="5" y1="10" x2="11" y2="10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <line x1="11" y1="3" x2="11" y2="17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <line x1="21" y1="3" x2="21" y2="17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <line x1="21" y1="10" x2="27" y2="10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        </svg>
      `;
    }
    if (kind === 'parallel') {
      return `
        <svg class="ld-mini-svg" width="26" height="16" viewBox="0 0 32 20" aria-hidden="true">
          <line x1="7" y1="4" x2="25" y2="4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <line x1="16" y1="4" x2="16" y2="16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <line x1="16" y1="16" x2="25" y2="16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        </svg>
      `;
    }
    return `
      <svg class="ld-mini-svg" width="26" height="16" viewBox="0 0 32 20" aria-hidden="true">
        <line x1="3" y1="10" x2="7" y2="10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        <path d="M 12 3 A 5 7 0 0 0 12 17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        <path d="M 20 3 A 5 7 0 0 1 20 17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        <line x1="25" y1="10" x2="29" y2="10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      </svg>
    `;
  }

  function renderNode(node, rungIndex) {
    if (!node) return document.createTextNode('');
    const energized = isNodeEnergized(node.id);

    if (node.kind === 'series') {
      const ser = document.createElement('div');
      ser.className = 'ld-series';
      (node.items || []).forEach((child, idx) => {
        if (idx > 0) {
          const w = document.createElement('div');
          w.className = `ld-wire${isNodeEnergized(child.id) || energized ? ' ld-energized' : ''}`;
          ser.appendChild(w);
        }
        ser.appendChild(renderNode(child, rungIndex));
      });
      return ser;
    }

    if (node.kind === 'parallel') {
      const par = document.createElement('div');
      par.className = `ld-parallel${energized ? ' ld-energized' : ''}`;
      (node.branches || []).forEach((branch) => {
        const brRow = document.createElement('div');
        brRow.className = 'ld-parallel-branch';
        const brEnergized = isNodeEnergized(branch.id);

        const wLeft = document.createElement('div');
        wLeft.className = `ld-wire${brEnergized ? ' ld-energized' : ''}`;
        const wRight = document.createElement('div');
        wRight.className = `ld-wire${brEnergized ? ' ld-energized' : ''}`;

        brRow.appendChild(wLeft);
        brRow.appendChild(renderNode(branch, rungIndex));
        brRow.appendChild(wRight);
        par.appendChild(brRow);
      });
      return par;
    }

    const box = document.createElement('div');
    const isSel = state.selected.kind === 'node' && state.selected.rungIndex === rungIndex && state.selected.itemId === node.id;
    box.className = `ld-node-box${isSel ? ' ld-selected' : ''}${energized ? ' ld-energized' : ''}`;
    box.dataset.nodeId = node.id;

    if (node.kind === 'contact') {
      box.title = `${node.variant === 'NC' ? 'Contato NF' : 'Contato NA'} ${node.operand} (duplo-clique para editar)`;
      box.innerHTML = `
        <div class="ld-node-tag">${node.operand}</div>
        <div class="ld-symbol-wrap">${renderContactSvg(node.variant)}</div>
      `;
    } else if (node.kind === 'compare') {
      box.title = `Comparador Analógico A${node.analogId} ${node.operator} ${node.value}V (duplo-clique para editar)`;
      box.innerHTML = `
        <div class="ld-node-tag">COMP</div>
        <div class="ld-symbol-wrap"><div class="ld-compare-pill">A${node.analogId} ${node.operator} ${node.value}V</div></div>
      `;
    } else {
      box.title = 'Continuidade direta (sempre ligado)';
      box.innerHTML = `
        <div class="ld-node-tag">ON</div>
        <div class="ld-symbol-wrap">
          <svg class="ld-svg-symbol" width="44" height="32" viewBox="0 0 44 32" aria-hidden="true">
            <line x1="0" y1="16" x2="44" y2="16" stroke="currentColor" stroke-width="2" />
          </svg>
        </div>
      `;
    }

    box.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selected = { rungIndex, kind: 'node', itemId: node.id };
      updateSelectionVisuals();
    });

    box.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      if (root.isSimulationActive) {
        if (typeof root.showToast === 'function') {
          root.showToast('Pare a simulação para editar este elemento.', 2500);
        }
        return;
      }
      openEditNodeModal(rungIndex, node.id);
    });

    box.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    box.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const tool = e.dataTransfer?.getData('ladder-tool');
      if (tool) {
        applyTool(tool, rungIndex, node.id);
      }
    });

    return box;
  }

  function renderOutput(output, rungIndex) {
    const energized = isNodeEnergized(output.id);
    const isSel = state.selected.kind === 'output' && state.selected.rungIndex === rungIndex && state.selected.itemId === output.id;

    const isBlockNode = output.kind === 'timer' || output.kind === 'counter';
    const box = document.createElement('div');
    box.className = `ld-node-box${isBlockNode ? ' ld-block-node' : ''}${isSel ? ' ld-selected' : ''}${energized ? ' ld-energized' : ''}`;
    box.dataset.outputId = output.id;
    box.dataset.rungIndex = String(rungIndex);

    if (output.kind === 'coil') {
      box.title = `Bobina ${output.coilType} ${output.resourceType}${output.channel} (duplo-clique para editar)`;
      box.innerHTML = `
        <div class="ld-node-tag">${output.resourceType}${output.channel}</div>
        <div class="ld-symbol-wrap">${renderCoilSvg(output.coilType)}</div>
      `;
    } else if (output.kind === 'timer') {
      const modeLabel = Number(output.funct) === 2 ? 'TOFF' : Number(output.funct) === 3 ? 'INT' : 'TON';
      const simTimer = state.simState?.timers?.[output.timerId];
      const liveText = simTimer ? `${(simTimer.elapsedMs / 1000).toFixed(1)}s / ${output.preset}s` : `${output.preset}s`;
      box.title = `Timer T${output.timerId} (${modeLabel}) Preset ${output.preset}s (duplo-clique para editar)`;
      box.innerHTML = `
        <div class="ld-block-box">
          <div class="ld-block-title">${modeLabel} T${output.timerId}</div>
          <div class="ld-block-meta">${liveText}</div>
        </div>
      `;
    } else if (output.kind === 'counter') {
      const simCnt = state.simState?.counters?.[output.counterId];
      const label = output.mode === 'RESET' ? `RST C${output.counterId}` : `CTU C${output.counterId}`;
      const meta = output.mode === 'RESET'
        ? 'Reset'
        : simCnt
          ? `${simCnt.count} / ${output.preset}`
          : `P: ${output.preset}`;
      box.title = `Contador C${output.counterId} (duplo-clique para editar)`;
      box.innerHTML = `
        <div class="ld-block-box">
          <div class="ld-block-title">${label}</div>
          <div class="ld-block-meta">${meta}</div>
        </div>
      `;
    }

    box.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selected = { rungIndex, kind: 'output', itemId: output.id };
      updateSelectionVisuals();
    });

    box.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      if (root.isSimulationActive) {
        if (typeof root.showToast === 'function') {
          root.showToast('Pare a simulação para editar esta saída.', 2500);
        }
        return;
      }
      openEditOutputModal(rungIndex, output.id);
    });

    return box;
  }

  function updateSelectionVisuals() {
    const container = document.getElementById('ladder-rungs-container');
    if (container) {
      container.querySelectorAll('.ladder-rung-card').forEach((card) => {
        const idx = parseInt(card.dataset.rungIndex || '-1', 10);
        card.classList.toggle('ld-rung-selected', idx === state.selected.rungIndex);
      });
      container.querySelectorAll('.ld-node-box').forEach((box) => {
        const isNodeMatch =
          state.selected.kind === 'node' && box.dataset.nodeId === state.selected.itemId;
        const isOutMatch =
          state.selected.kind === 'output' && box.dataset.outputId === state.selected.itemId;
        box.classList.toggle('ld-selected', Boolean(isNodeMatch || isOutMatch));
      });
    }
    const editBtn = document.getElementById('ld-btn-edit-selected');
    if (editBtn) {
      editBtn.disabled = !state.selected.itemId || Boolean(root.isSimulationActive);
    }
  }

  function render() {
    const container = document.getElementById('ladder-rungs-container');
    if (!container) return;
    container.innerHTML = '';

    state.rungs.forEach((rung, idx) => {
      const rungEnergized = Boolean(state.simState && state.simState.rungStates && state.simState.rungStates[rung.id]);
      const isRungSelected = state.selected.rungIndex === idx;

      const card = document.createElement('div');
      card.className = `ladder-rung-card${isRungSelected ? ' ld-rung-selected' : ''}`;
      card.dataset.rungIndex = String(idx);

      // Header
      const header = document.createElement('div');
      header.className = 'ladder-rung-header';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'ladder-rung-title-group';

      const numBadge = document.createElement('span');
      numBadge.className = `ladder-rung-num${rungEnergized ? ' ld-energized' : ''}`;
      numBadge.textContent = `Rung ${rung.id}`;
      titleGroup.appendChild(numBadge);

      const commentInput = document.createElement('input');
      commentInput.type = 'text';
      commentInput.className = 'ladder-rung-comment';
      commentInput.placeholder = 'Comentário do rung (opcional)...';
      commentInput.value = rung.comment || '';
      commentInput.addEventListener('input', (e) => {
        rung.comment = e.target.value;
        notifyChange();
      });
      commentInput.addEventListener('click', (e) => e.stopPropagation());
      titleGroup.appendChild(commentInput);

      const actions = document.createElement('div');
      actions.className = 'ladder-rung-actions';

      const btnAddContact = document.createElement('button');
      btnAddContact.type = 'button';
      btnAddContact.className = 'ld-mini-btn ld-mini-icon-btn';
      btnAddContact.innerHTML = `<span class="ld-mini-icon">${renderMiniActionSvg('contact')}</span><span class="ld-mini-label">+ Contato</span>`;
      btnAddContact.setAttribute('aria-label', 'Adicionar contato NA em série neste rung');
      btnAddContact.title = 'Adicionar contato NA em série neste rung';
      btnAddContact.addEventListener('click', (e) => {
        e.stopPropagation();
        applyTool('contact-no', idx);
      });

      const btnAddBranch = document.createElement('button');
      btnAddBranch.type = 'button';
      btnAddBranch.className = 'ld-mini-btn ld-mini-icon-btn';
      btnAddBranch.innerHTML = `<span class="ld-mini-icon">${renderMiniActionSvg('parallel')}</span><span class="ld-mini-label">+ Paralelo</span>`;
      btnAddBranch.setAttribute('aria-label', 'Criar ramo paralelo (OR) no contato selecionado ou no rung');
      btnAddBranch.title = 'Criar ramo paralelo (OR) no contato selecionado ou no rung';
      btnAddBranch.addEventListener('click', (e) => {
        e.stopPropagation();
        applyTool('branch', idx);
      });

      const btnAddCoil = document.createElement('button');
      btnAddCoil.type = 'button';
      btnAddCoil.className = 'ld-mini-btn ld-mini-icon-btn';
      btnAddCoil.innerHTML = `<span class="ld-mini-icon">${renderMiniActionSvg('coil')}</span><span class="ld-mini-label">+ Saída</span>`;
      btnAddCoil.setAttribute('aria-label', 'Adicionar bobina de saída neste rung');
      btnAddCoil.title = 'Adicionar bobina de saída neste rung';
      btnAddCoil.addEventListener('click', (e) => {
        e.stopPropagation();
        applyTool('coil-normal', idx);
      });

      const btnUp = document.createElement('button');
      btnUp.type = 'button';
      btnUp.className = 'ld-mini-btn';
      btnUp.textContent = '▲';
      btnUp.disabled = idx === 0;
      btnUp.addEventListener('click', (e) => {
        e.stopPropagation();
        moveRung(idx, -1);
      });

      const btnDown = document.createElement('button');
      btnDown.type = 'button';
      btnDown.className = 'ld-mini-btn';
      btnDown.textContent = '▼';
      btnDown.disabled = idx === state.rungs.length - 1;
      btnDown.addEventListener('click', (e) => {
        e.stopPropagation();
        moveRung(idx, 1);
      });

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'ld-mini-btn danger';
      btnDel.textContent = '✕';
      btnDel.title = 'Remover este rung';
      btnDel.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteRung(idx);
      });

      actions.append(btnAddContact, btnAddBranch, btnAddCoil, btnUp, btnDown, btnDel);
      header.append(titleGroup, actions);
      card.appendChild(header);

      // Diagram area
      const diagram = document.createElement('div');
      diagram.className = 'ladder-rung-diagram';

      const leftRail = document.createElement('div');
      leftRail.className = `ld-power-rail left${state.simState ? ' ld-energized' : ''}`;

      const body = document.createElement('div');
      body.className = 'ld-rung-body';

      const wireIn = document.createElement('div');
      wireIn.className = `ld-wire${state.simState ? ' ld-energized' : ''}`;
      body.appendChild(wireIn);

      body.appendChild(renderNode(rung.expression, idx));

      const wireMid = document.createElement('div');
      wireMid.className = `ld-wire ld-grow${rungEnergized ? ' ld-energized' : ''}`;
      body.appendChild(wireMid);

      if (!rung.outputs || rung.outputs.length === 0) {
        const emptyOut = document.createElement('div');
        emptyOut.className = 'ld-empty-outputs';
        emptyOut.textContent = '+ Clique para adicionar bobina';
        emptyOut.addEventListener('click', (e) => {
          e.stopPropagation();
          applyTool('coil-normal', idx);
        });
        body.appendChild(emptyOut);
      } else {
        const outCol = document.createElement('div');
        const isMultiOut = rung.outputs.length > 1;
        outCol.className = `ld-outputs-column${isMultiOut ? ' multi' : ''}${rungEnergized ? ' ld-energized' : ''}`;
        rung.outputs.forEach((output) => {
          const outRow = document.createElement('div');
          outRow.className = 'ld-output-row';
          if (isMultiOut) {
            const wireSplit = document.createElement('div');
            wireSplit.className = `ld-wire${rungEnergized ? ' ld-energized' : ''}`;
            outRow.appendChild(wireSplit);
          }
          outRow.appendChild(renderOutput(output, idx));
          const wireOut = document.createElement('div');
          wireOut.className = `ld-wire${rungEnergized ? ' ld-energized' : ''}`;
          outRow.appendChild(wireOut);
          outCol.appendChild(outRow);
        });
        body.appendChild(outCol);
      }

      const rightRail = document.createElement('div');
      rightRail.className = `ld-power-rail right${rungEnergized ? ' ld-energized' : ''}`;

      diagram.append(leftRail, body, rightRail);
      card.appendChild(diagram);

      card.addEventListener('click', () => {
        state.selected = { rungIndex: idx, kind: 'rung', itemId: null };
        updateSelectionVisuals();
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.classList.add('ld-drag-over');
      });
      card.addEventListener('dragleave', () => {
        card.classList.remove('ld-drag-over');
      });
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('ld-drag-over');
        const tool = e.dataTransfer?.getData('ladder-tool');
        if (tool) {
          applyTool(tool, idx);
        }
      });

      container.appendChild(card);
    });
    updateSelectionVisuals();
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;

    const paletteEl = document.getElementById('ladder-palette');
    if (paletteEl) {
      paletteEl.querySelectorAll('[data-ladder-tool]').forEach((btn) => {
        const tool = btn.getAttribute('data-ladder-tool');
        btn.addEventListener('click', () => applyTool(tool));
        btn.addEventListener('dragstart', (e) => {
          if (e.dataTransfer) {
            e.dataTransfer.setData('ladder-tool', tool);
            e.dataTransfer.effectAllowed = 'copy';
          }
        });
      });
    }

    document.getElementById('btn-ladder-add-rung')?.addEventListener('click', addRung);
    document.getElementById('ld-btn-add-rung')?.addEventListener('click', addRung);
    document.getElementById('ld-btn-edit-selected')?.addEventListener('click', () => {
      if (root.isSimulationActive) {
        if (typeof root.showToast === 'function') {
          root.showToast('Pare a simulação para editar este elemento.', 2500);
        }
        return;
      }
      if (!state.selected.itemId) return;
      if (state.selected.kind === 'node') {
        openEditNodeModal(state.selected.rungIndex, state.selected.itemId);
      } else if (state.selected.kind === 'output') {
        openEditOutputModal(state.selected.rungIndex, state.selected.itemId);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (typeof root.getActiveProjectLanguage === 'function' && root.getActiveProjectLanguage() !== 'ladder') {
        return;
      }
      if (['INPUT', "TEXTAREA", 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (root.isSimulationActive) return;

      if (e.key === 'Delete' && state.selected.itemId) {
        e.preventDefault();
        if (state.selected.kind === 'node') {
          deleteNodeById(state.selected.rungIndex, state.selected.itemId);
        } else if (state.selected.kind === 'output') {
          deleteOutputById(state.selected.rungIndex, state.selected.itemId);
        }
      }
    });

    render();
  }

  function buildIR() {
    return {
      language: 'ladder',
      hardware: typeof root.getActiveHardwareConfig === 'function' ? root.getActiveHardwareConfig() : undefined,
      rungs: state.rungs.map(cloneRung),
    };
  }

  function getStateData() {
    return {
      rungs: state.rungs.map(cloneRung),
    };
  }

  function loadStateData(ladderData) {
    if (ladderData && Array.isArray(ladderData.rungs) && ladderData.rungs.length > 0) {
      state.rungs = ladderData.rungs.map(cloneRung);
    } else {
      state.rungs = createDefaultStarterRungs();
    }
    renumberRungs();
    state.selected = { rungIndex: 0, kind: 'rung', itemId: null };
    state.simState = null;
    render();
  }

  function resetToStarter() {
    state.rungs = createDefaultStarterRungs();
    renumberRungs();
    state.selected = { rungIndex: 0, kind: 'rung', itemId: null };
    state.simState = null;
    render();
  }

  function applySimulationState(simState) {
    state.simState = simState;
    render();
  }

  function clearSimulationState() {
    state.simState = null;
    render();
  }

  const api = {
    init,
    render,
    buildIR,
    getStateData,
    loadStateData,
    resetToStarter,
    addRung,
    applySimulationState,
    clearSimulationState,
    hasContent: () => state.rungs.length > 0,
  };

  root.LadderEditor = api;
  root.buildLadderIR = buildIR;
})(typeof window !== 'undefined' ? window : globalThis);
