/**
 * A large, brief message for something the player must not miss, such as a new wave or a reshuffled board.
 * One shows at a time, and a new one replaces it. Taps pass through it. Style it with announcer.css.
 */
export class Announcer {
    // Screen readers only announce changes to a live region that is already on the page.
    region = document.createElement('div');
    timer;
    constructor(host = document.body) {
        this.region.className = 'sh-announcer';
        this.region.setAttribute('role', 'status');
        host.append(this.region);
    }
    show({ title, detail, seconds = 2.5 }) {
        const card = document.createElement('div');
        card.className = 'sh-announcement';
        card.style.animationDuration = `${seconds}s`;
        const heading = document.createElement('strong');
        heading.textContent = title;
        card.append(heading);
        if (detail) {
            const text = document.createElement('span');
            text.textContent = detail;
            card.append(text);
        }
        window.clearTimeout(this.timer);
        this.region.replaceChildren(card);
        this.timer = window.setTimeout(() => this.clear(), seconds * 1000);
    }
    clear() {
        window.clearTimeout(this.timer);
        this.region.replaceChildren();
    }
    dispose() {
        this.clear();
        this.region.remove();
    }
}
