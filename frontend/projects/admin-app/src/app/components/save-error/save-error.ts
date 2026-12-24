import { Component, inject } from '@angular/core';
import { SaveErrors } from '../../core/errors/save-errors';

@Component({
  selector: 'app-save-error',
  template: `
    @if (errors.message(); as m) {
      <div class="se" role="alert">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></svg>
        <p>{{ m }}</p>
        <button type="button" (click)="errors.dismiss()" aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    }
  `,
  styles: `
    .se {
      position: fixed;
      top: calc(12px + env(safe-area-inset-top, 0px));
      left: 12px;
      right: 12px;
      z-index: 200;
      max-width: 520px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 8px 8px 14px;
      border-radius: 16px;
      background: #fff6f4;
      border: 1px solid #e9b9b3;
      color: #8e1330;
      box-shadow: 0 12px 26px rgba(43, 30, 33, 0.14);
      animation: seIn 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    }
    p {
      flex: 1;
      margin: 0;
      font-size: 14px;
      line-height: 1.4;
      color: #4e2a30;
    }
    button {
      flex: none;
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 12px;
      background: transparent;
      color: #8e1330;
      cursor: pointer;
    }
    @keyframes seIn {
      from { opacity: 0; transform: translateY(-10px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .se { animation-duration: 0.15s; }
      @keyframes seIn { from { opacity: 0; } }
    }
  `,
})
export class SaveError {
  protected readonly errors = inject(SaveErrors);
}
