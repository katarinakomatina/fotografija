import { Injectable, computed, inject, signal } from '@angular/core';
import { Data } from '../core/data';

/**
 * EFEKTI (animacije pri skrolovanju, 3D, kursor, prelazi između stranica)
 * -----------------------------------------------------------------------
 * Sve je u folderu src/app/fx. Uključuje se / isključuje u adminu
 * (Tekstovi i naslovna → "Animacije i efekti"), što se čuva kao site.effects u content.json.
 * Kad je isključeno, sajt izgleda tačno kao pre — svaki efekat tada ne radi ništa.
 * Za ljude koji su u sistemu uključili "smanji pokrete" (reduced motion) efekti su uvek isključeni.
 */
@Injectable({ providedIn: 'root' })
export class Fx {
  private readonly data = inject(Data);
  private readonly reduced = signal(
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  /** miš (ne prst) — 3D naginjanje i kursor samo tada */
  readonly finePointer = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches;

  readonly on = computed(() => this.data.site()?.effects !== false && !this.reduced());

  // ---- jedna zajednička petlja: svi efekti se računaju zajedno, jednom po frejmu ----
  private readonly jobs = new Set<() => void>();
  private queued = false;
  private listening = false;

  /** registruje funkciju koja se poziva pri skrolu / promeni veličine; vraća "odjavi" */
  each(fn: () => void): () => void {
    this.jobs.add(fn);
    this.listen();
    this.tick();
    return () => this.jobs.delete(fn);
  }

  tick = (): void => {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      for (const f of this.jobs) f();
    });
  };

  // ---- položaj miša (-1..1), za "3D" pomeranje naslovne ----
  readonly mouse = { x: 0, y: 0 };

  private listen(): void {
    if (this.listening || typeof window === 'undefined') return;
    this.listening = true;
    window.addEventListener('scroll', this.tick, { passive: true });
    window.addEventListener('resize', this.tick, { passive: true });
    if (this.finePointer) {
      window.addEventListener(
        'pointermove',
        (e) => {
          this.mouse.x = (e.clientX / innerWidth) * 2 - 1;
          this.mouse.y = (e.clientY / innerHeight) * 2 - 1;
          this.tick();
        },
        { passive: true },
      );
    }
  }
}

/** pomoćno: broj u granicama */
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
