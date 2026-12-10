import { ICodeGenerator, GeneratedOutput } from '../generator/ICodeGenerator.js';
import { ProjectIR } from '../ir/LadderIR.js';
export declare class Userver03Generator implements ICodeGenerator {
    readonly targetId = "userver03";
    readonly name = "userver03 (Boolean Expressions JSON)";
    readonly fileExtension = "cfg";
    readonly mimeType = "application/json";
    generate(ir: ProjectIR): GeneratedOutput;
    private generateLadder;
    private generateGrafcet;
    /**
     * Formata a saída no padrão do interpretador userver03
     */
    private formatInterpreterConfig;
    /**
     * Normaliza operadores lógicos para a sintaxe do userver03 (*, +, !)
     */
    private normalizeReceptivity;
}
