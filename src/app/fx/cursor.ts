import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Fx } from './fx';

/**
 * Lepši kursor (samo računar): običan miš ostaje, samo dobija vintage izgled
 * (strelica boje mastila, ruka-strelica na linkovima, lupa preko fotografija).
 * Izgled je u styles.scss (html.fx-cursor).
 */
@Component({
  selector: 'app-fx-cursor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class FxCursor {
  constructor() {
    const fx = inject(Fx);
    effect(() => document.documentElement.classList.toggle('fx-cursor', fx.on() && fx.finePointer));
  }
}
