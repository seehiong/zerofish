/** One blocking action at a time. Short operations finish without flashing a panel. */
export class BusyDialog {
    delayMs;
    active = false;
    constructor(delayMs = 0) {
        this.delayMs = delayMs;
    }
    get busy() { return this.active; }
    async run(title, detail, task) {
        if (this.active)
            return;
        const modal = document.createElement('dialog');
        modal.className = 'sh-busy';
        modal.setAttribute('aria-label', title);
        modal.addEventListener('cancel', event => event.preventDefault());
        const heading = document.createElement('strong');
        heading.textContent = title;
        const track = document.createElement('div');
        track.className = 'sh-busy-track';
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-label', title);
        const fill = document.createElement('span');
        track.append(fill);
        const status = document.createElement('div');
        status.setAttribute('role', 'status');
        const update = (message, fraction) => {
            status.textContent = message;
            if (fraction === undefined || !Number.isFinite(fraction)) {
                track.removeAttribute('aria-valuenow');
                fill.style.removeProperty('width');
            }
            else {
                const percent = Math.round(100 * Math.max(0, Math.min(1, fraction)));
                track.setAttribute('aria-valuenow', String(percent));
                fill.style.width = percent + '%';
            }
        };
        update(detail);
        modal.append(heading, track, status);
        this.active = true;
        let timer;
        try {
            document.body.append(modal);
            modal.showModal();
            if (this.delayMs > 0) {
                modal.classList.add('sh-busy-pending');
                timer = window.setTimeout(() => modal.classList.remove('sh-busy-pending'), this.delayMs);
            }
            return await task(update);
        }
        finally {
            if (timer !== undefined)
                window.clearTimeout(timer);
            this.active = false;
            modal.close();
            modal.remove();
        }
    }
}
