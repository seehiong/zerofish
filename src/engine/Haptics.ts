const HAPTICS_STORAGE_KEY = 'zerofish_haptics_v1';

/**
 * Safe mobile haptic vibration controller built on the Vibration API.
 * Gracefully no-ops on desktop browsers or devices without vibration support.
 */
export class Haptics {
  private enabled: boolean;

  constructor() {
    this.enabled = this.loadPreference();
  }

  private loadPreference(): boolean {
    try {
      const raw = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
      if (raw === '0') return false;
    } catch {
      // Ignore storage access errors
    }
    return true;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      window.localStorage.setItem(HAPTICS_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    if (next) {
      this.tap();
    }
  }

  private pulse(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore blocked vibration calls before user gesture
    }
  }

  public tap(): void {
    this.pulse(12);
  }

  public match(combo: number): void {
    if (combo >= 4) {
      this.pulse([18, 22, 32, 22, 24]);
    } else if (combo >= 2) {
      this.pulse([16, 24, 28]);
    } else {
      this.pulse([14, 24, 20]);
    }
  }

  public mismatch(): void {
    this.pulse([38, 28, 38]);
  }

  public sonarBlast(): void {
    this.pulse([28, 30, 60, 28, 40]);
  }

  public shieldBlock(): void {
    this.pulse([22, 18, 18]);
  }

  public lifeLost(): void {
    this.pulse([75, 40, 95]);
  }

  public reshuffle(): void {
    this.pulse([14, 24, 14, 24, 14]);
  }

  public waveClear(): void {
    this.pulse([18, 26, 24, 26, 42]);
  }

  public victory(): void {
    this.pulse([20, 30, 25, 30, 65]);
  }

  public koiBonus(): void {
    this.pulse([14, 18, 14, 18, 28]);
  }

  public bossHit(): void {
    this.pulse([22, 18, 36]);
  }

  public bossDefeat(): void {
    this.pulse([26, 24, 38, 24, 78]);
  }
}
