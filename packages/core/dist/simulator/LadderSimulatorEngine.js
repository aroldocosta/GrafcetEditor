import { collectOperandsFromLadderNode, ladderNodeToEvalExpression, } from '../ir/LadderIR.js';
import { ExpressionEvaluator } from './ExpressionEvaluator.js';
export class LadderSimulatorEngine {
    ir = null;
    timers = new Map();
    inputs = new Map();
    remotes = new Map();
    analogs = new Map();
    outputs = new Map();
    memories = new Map();
    counters = new Map();
    prevToggleStates = new Map();
    rungStates = new Map();
    nodeStates = new Map();
    cycleCount = 0;
    isRunning = false;
    intervalId = null;
    scanRateMs = 50;
    onStateChangeCallbacks = [];
    constructor(ir) {
        if (ir) {
            this.loadIR(ir);
        }
    }
    loadIR(ir) {
        this.stop();
        this.ir = ir;
        this.reset();
    }
    reset() {
        this.inputs.clear();
        this.remotes.clear();
        this.analogs.clear();
        this.outputs.clear();
        this.memories.clear();
        this.timers.clear();
        this.counters.clear();
        this.prevToggleStates.clear();
        this.rungStates.clear();
        this.nodeStates.clear();
        this.cycleCount = 0;
        if (!this.ir)
            return;
        if (this.ir.timers) {
            for (const t of this.ir.timers) {
                this.timers.set(t.id, {
                    id: t.id,
                    funct: t.funct ?? t.functionType ?? 1,
                    presetMs: (t.preset ?? 5) * 1000,
                    offsetMs: (t.offset ?? 0) * 1000,
                    elapsedMs: 0,
                    done: false,
                    active: false,
                });
            }
        }
        if (this.ir.counters) {
            for (const c of this.ir.counters) {
                this.counters.set(c.id, {
                    id: c.id,
                    funct: c.funct ?? c.functionType ?? 1,
                    preset: c.preset ?? 5,
                    count: 0,
                    prevTrigger: false,
                    done: false,
                });
            }
        }
        for (const rung of this.ir.rungs || []) {
            this.rungStates.set(rung.id, false);
            for (const tok of collectOperandsFromLadderNode(rung.expression)) {
                const m = tok.match(/^([A-Z]+)(\d+)$/);
                if (!m)
                    continue;
                const p = m[1];
                const ch = parseInt(m[2], 10);
                if (p === 'T' && !this.timers.has(ch)) {
                    this.timers.set(ch, {
                        id: ch,
                        funct: 1,
                        presetMs: 5000,
                        offsetMs: 0,
                        elapsedMs: 0,
                        done: false,
                        active: false,
                    });
                }
                else if (p === 'C' && !this.counters.has(ch)) {
                    this.counters.set(ch, {
                        id: ch,
                        funct: 1,
                        preset: 5,
                        count: 0,
                        prevTrigger: false,
                        done: false,
                    });
                }
            }
            for (const output of rung.outputs || []) {
                if (output.kind === 'coil') {
                    if (output.resourceType === 'Q' && !this.outputs.has(output.channel)) {
                        this.outputs.set(output.channel, false);
                    }
                    else if (output.resourceType === 'M' && !this.memories.has(output.channel)) {
                        this.memories.set(output.channel, false);
                    }
                }
                else if (output.kind === 'timer') {
                    this.timers.set(output.timerId, {
                        id: output.timerId,
                        funct: output.funct ?? 1,
                        presetMs: (output.preset ?? 5) * 1000,
                        offsetMs: (output.offset ?? 0) * 1000,
                        elapsedMs: 0,
                        done: false,
                        active: false,
                    });
                }
                else if (output.kind === 'counter') {
                    const existing = this.counters.get(output.counterId);
                    if (!existing || output.preset !== undefined) {
                        this.counters.set(output.counterId, {
                            id: output.counterId,
                            funct: output.funct ?? existing?.funct ?? 1,
                            preset: output.preset ?? existing?.preset ?? 5,
                            count: 0,
                            prevTrigger: false,
                            done: false,
                        });
                    }
                }
            }
        }
        this.notifySubscribers();
    }
    start(scanRateMs = 50) {
        if (this.isRunning)
            return;
        this.scanRateMs = scanRateMs;
        this.isRunning = true;
        this.step(this.scanRateMs);
        this.intervalId = setInterval(() => {
            this.step(this.scanRateMs);
        }, this.scanRateMs);
        this.notifySubscribers();
    }
    pause() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
        this.notifySubscribers();
    }
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
        this.reset();
    }
    step(dtMs = 50) {
        if (!this.ir)
            return;
        this.cycleCount++;
        this.nodeStates.clear();
        const timerTriggers = new Map();
        // Avaliar cada rung sequencialmente (topo -> base)
        for (const rung of this.ir.rungs || []) {
            const ctx = this.buildEvalContext();
            const energized = this.evaluateNodeWithTracking(rung.expression, ctx);
            this.rungStates.set(rung.id, energized);
            (rung.outputs || []).forEach((output, idx) => {
                const outKey = output.id || `rung_${rung.id}_out_${idx}`;
                if (output.kind === 'coil') {
                    const targetMap = output.resourceType === 'M' ? this.memories : this.outputs;
                    if (output.coilType === 'SET') {
                        if (energized)
                            targetMap.set(output.channel, true);
                    }
                    else if (output.coilType === 'RESET') {
                        if (energized)
                            targetMap.set(output.channel, false);
                    }
                    else if (output.coilType === 'TOGGLE') {
                        const prev = this.prevToggleStates.get(outKey) ?? false;
                        if (energized && !prev) {
                            targetMap.set(output.channel, !(targetMap.get(output.channel) ?? false));
                        }
                        this.prevToggleStates.set(outKey, energized);
                    }
                    else {
                        targetMap.set(output.channel, energized);
                    }
                    this.nodeStates.set(outKey, targetMap.get(output.channel) ?? false);
                }
                else if (output.kind === 'timer') {
                    timerTriggers.set(output.timerId, energized);
                    const tm = this.timers.get(output.timerId);
                    this.nodeStates.set(outKey, Boolean(tm?.done || energized));
                }
                else if (output.kind === 'counter') {
                    const cnt = this.counters.get(output.counterId);
                    if (cnt) {
                        if (output.mode === 'RESET') {
                            if (energized) {
                                cnt.count = 0;
                                cnt.done = false;
                            }
                        }
                        else {
                            if (energized && !cnt.prevTrigger) {
                                cnt.count++;
                                cnt.done = cnt.count >= cnt.preset;
                            }
                            cnt.prevTrigger = energized;
                        }
                        this.nodeStates.set(outKey, cnt.done);
                    }
                }
            });
        }
        // Atualizar temporizadores após avaliação dos rungs
        this.updateTimers(dtMs, timerTriggers);
        this.notifySubscribers();
    }
    evaluateNodeWithTracking(node, ctx) {
        if (!node)
            return true;
        let res = false;
        switch (node.kind) {
            case 'constant':
                res = node.value;
                break;
            case 'contact':
            case 'compare':
                res = ExpressionEvaluator.evaluate(ladderNodeToEvalExpression(node), ctx);
                break;
            case 'series':
                res = (node.items || []).every((item) => this.evaluateNodeWithTracking(item, ctx));
                break;
            case 'parallel': {
                // Avaliar todas as branches para rastreamento visual, retornando OR
                const results = (node.branches || []).map((branch) => this.evaluateNodeWithTracking(branch, ctx));
                res = results.some(Boolean);
                break;
            }
        }
        if (node.id) {
            this.nodeStates.set(node.id, res);
        }
        return res;
    }
    updateTimers(dtMs, triggers) {
        for (const [id, timer] of this.timers.entries()) {
            const triggered = triggers.get(id) ?? false;
            timer.active = triggered;
            if (timer.funct === 2) {
                if (triggered) {
                    timer.done = true;
                    timer.elapsedMs = 0;
                }
                else if (timer.done) {
                    timer.elapsedMs += dtMs;
                    if (timer.elapsedMs >= timer.presetMs) {
                        timer.elapsedMs = timer.presetMs;
                        timer.done = false;
                    }
                }
            }
            else if (timer.funct === 3) {
                if (triggered) {
                    const tOn = timer.presetMs > 0 ? timer.presetMs : 1000;
                    const tOff = timer.offsetMs > 0 ? timer.offsetMs : tOn;
                    timer.elapsedMs = (timer.elapsedMs + dtMs) % (tOn + tOff);
                    timer.done = timer.elapsedMs < tOn;
                }
                else {
                    timer.elapsedMs = 0;
                    timer.done = false;
                }
            }
            else {
                if (triggered) {
                    if (!timer.done) {
                        timer.elapsedMs += dtMs;
                        if (timer.elapsedMs >= timer.presetMs) {
                            timer.elapsedMs = timer.presetMs;
                            timer.done = true;
                        }
                    }
                }
                else {
                    timer.elapsedMs = 0;
                    timer.done = false;
                }
            }
        }
    }
    buildEvalContext() {
        const timersDone = new Map();
        for (const [id, t] of this.timers.entries()) {
            timersDone.set(id, t.done);
        }
        const countersDone = new Map();
        for (const [id, c] of this.counters.entries()) {
            countersDone.set(id, c.done);
        }
        return {
            inputs: this.inputs,
            outputs: this.outputs,
            remotes: this.remotes,
            analogs: this.analogs,
            memories: this.memories,
            steps: this.memories,
            timers: timersDone,
            counters: countersDone,
        };
    }
    setDigitalInput(channel, state) {
        this.inputs.set(channel, state);
        if (!this.isRunning) {
            this.notifySubscribers();
        }
    }
    setRemoteInput(channel, state) {
        this.remotes.set(channel, state);
        if (!this.isRunning) {
            this.notifySubscribers();
        }
    }
    setAnalogInput(channel, value) {
        this.analogs.set(channel, value);
        if (!this.isRunning) {
            this.notifySubscribers();
        }
    }
    setMemory(channel, state) {
        this.memories.set(channel, state);
        this.notifySubscribers();
    }
    getState() {
        const timersRecord = {};
        for (const [id, t] of this.timers.entries()) {
            timersRecord[id] = { ...t };
        }
        const countersRecord = {};
        for (const [id, c] of this.counters.entries()) {
            countersRecord[id] = { id: c.id, count: c.count, preset: c.preset, done: c.done };
        }
        return {
            activeSteps: [],
            validTransitions: [],
            rungStates: Object.fromEntries(this.rungStates.entries()),
            nodeStates: Object.fromEntries(this.nodeStates.entries()),
            inputs: Object.fromEntries(this.inputs.entries()),
            remotes: Object.fromEntries(this.remotes.entries()),
            analogs: Object.fromEntries(this.analogs.entries()),
            outputs: Object.fromEntries(this.outputs.entries()),
            memories: Object.fromEntries(this.memories.entries()),
            timers: timersRecord,
            counters: countersRecord,
            cycleCount: this.cycleCount,
            isRunning: this.isRunning,
        };
    }
    subscribe(callback) {
        this.onStateChangeCallbacks.push(callback);
        callback(this.getState());
        return () => {
            this.onStateChangeCallbacks = this.onStateChangeCallbacks.filter((cb) => cb !== callback);
        };
    }
    notifySubscribers() {
        const state = this.getState();
        for (const cb of this.onStateChangeCallbacks) {
            cb(state);
        }
    }
}
