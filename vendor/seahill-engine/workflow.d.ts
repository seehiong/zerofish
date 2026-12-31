export interface WorkflowStep {
    id: string;
    label: string;
}
export interface WorkflowOptions {
    /** The stage to open on, for example one saved from the last visit. An unknown ID opens the first. */
    initial?: string;
    /** Return false to stay on the current stage. The host says why. */
    canChange?: (to: WorkflowStep, from: WorkflowStep) => boolean;
    /** Text of the Next button, given the stage it leads to. */
    nextLabel?: (step: WorkflowStep) => string;
}
/** Optional stages for editors and game menus. The host owns each stage's content. */
export declare function mountWorkflow(steps: readonly WorkflowStep[], nav: HTMLElement, previous: HTMLButtonElement, next: HTMLButtonElement, onChange: (step: WorkflowStep, index: number) => void, { initial, canChange, nextLabel }?: WorkflowOptions): {
    readonly current: WorkflowStep;
    /** Returns whether the stage was opened. */
    goTo(id: string): boolean;
    dispose(): void;
};
