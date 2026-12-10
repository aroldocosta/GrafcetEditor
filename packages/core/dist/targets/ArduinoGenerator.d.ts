import { ICodeGenerator, GeneratedOutput } from '../generator/ICodeGenerator.js';
import { ProjectIR } from '../ir/LadderIR.js';
export declare class ArduinoGenerator implements ICodeGenerator {
    readonly targetId = "arduino";
    readonly name = "Arduino / ESP12 / ESP32 (Wiring/C++)";
    readonly fileExtension = "ino";
    readonly mimeType = "text/x-c++src";
    generate(ir: ProjectIR): GeneratedOutput;
    private resolveChannelLists;
    private emitHardwarePreamble;
    private emitTimerStructAndUpdater;
    private emitReadInputsAndUpdateTimers;
    private generateLadder;
    private generateGrafcet;
    private translateReceptivityToCpp;
}
