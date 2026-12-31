/** Optional stages for editors and game menus. The host owns each stage's content. */
export function mountWorkflow(steps, nav, previous, next, onChange, { initial, canChange, nextLabel = step => step.label + " →" } = {}) {
    if (!steps.length)
        throw new Error("A workflow needs at least one stage.");
    if (new Set(steps.map(step => step.id)).size !== steps.length) {
        throw new Error("Workflow stage IDs must be unique.");
    }
    const previousChildren = Array.from(nav.childNodes);
    const previousDisabled = previous.disabled;
    const nextHidden = next.hidden;
    const nextChildren = Array.from(next.childNodes);
    const listeners = new AbortController();
    const { signal } = listeners;
    let current = Math.max(0, steps.findIndex(step => step.id === initial));
    const buttons = steps.map((step, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.stage = step.id;
        const number = document.createElement("span");
        number.className = "stage-number";
        number.textContent = String(index + 1).padStart(2, "0");
        number.setAttribute("aria-hidden", "true");
        button.append(number, step.label);
        button.addEventListener("click", () => select(index), { signal });
        return button;
    });
    function reveal() {
        const button = buttons[current];
        if (nav.scrollWidth <= nav.clientWidth)
            return;
        const offset = button.getBoundingClientRect().left - nav.getBoundingClientRect().left;
        if (offset < 0 || offset + button.offsetWidth > nav.clientWidth) {
            nav.scrollLeft += offset - (nav.clientWidth - button.offsetWidth) / 2;
        }
    }
    function select(index, focus = false) {
        if (signal.aborted)
            return false;
        const target = Math.max(0, Math.min(steps.length - 1, index));
        if (target !== current && canChange?.(steps[target], steps[current]) === false)
            return false;
        current = target;
        show(focus);
        return true;
    }
    function show(focus = false) {
        // Hiding or disabling the focused button would drop a keyboard user back to the top of the page.
        const focused = document.activeElement;
        buttons.forEach((button, i) => {
            if (i === current)
                button.setAttribute("aria-current", "step");
            else
                button.removeAttribute("aria-current");
        });
        previous.disabled = current === 0;
        next.hidden = current === steps.length - 1;
        if (!next.hidden)
            next.textContent = nextLabel(steps[current + 1]);
        if (focus || (focused === next && next.hidden) || (focused === previous && previous.disabled)) {
            buttons[current].focus({ preventScroll: true });
        }
        reveal();
        onChange(steps[current], current);
    }
    previous.addEventListener("click", () => select(current - 1), { signal });
    next.addEventListener("click", () => select(current + 1), { signal });
    nav.addEventListener("keydown", event => {
        const index = buttons.indexOf(event.target);
        if (index < 0)
            return;
        const rtl = getComputedStyle(nav).direction === "rtl";
        const targets = { Home: 0, End: steps.length - 1,
            ArrowLeft: index + (rtl ? 1 : -1), ArrowRight: index + (rtl ? -1 : 1) };
        const target = targets[event.key];
        if (target === undefined)
            return;
        event.preventDefault();
        select(target, true);
    }, { signal });
    nav.replaceChildren(...buttons);
    show();
    // Also covers a workflow that is mounted hidden, and a phone that is turned.
    const resized = new ResizeObserver(reveal);
    resized.observe(nav);
    return {
        get current() { return steps[current]; },
        /** Returns whether the stage was opened. */
        goTo(id) {
            const index = steps.findIndex(step => step.id === id);
            return index !== -1 && select(index);
        },
        dispose() {
            if (signal.aborted)
                return;
            listeners.abort();
            resized.disconnect();
            nav.replaceChildren(...previousChildren);
            previous.disabled = previousDisabled;
            next.hidden = nextHidden;
            next.replaceChildren(...nextChildren);
        },
    };
}
