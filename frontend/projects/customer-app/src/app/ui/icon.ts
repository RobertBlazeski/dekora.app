import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The shop's small drawings: one weight, round ends, a little softness. */
@Component({
  selector: 'fr-i',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<svg [attr.width]="s()" [attr.height]="s()" viewBox="0 0 24 24" fill="none" stroke="currentColor" [attr.stroke-width]="w()" stroke-linecap="round" stroke-linejoin="round">
    @switch (n()) {
      @case ('home') { <path d="M4 11.2 11 4.900a1.500 1.500 0 0 1 2 0l7 6.300V18.500a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" [attr.fill]="f()" /><path d="M12 17.200c-2.600-1.700-3.200-3-3.200-4a1.700 1.700 0 0 1 3.200-.8 1.700 1.700 0 0 1 3.200.8c0 1-.6 2.300-3.200 4z" [attr.stroke]="on() ? 'var(--bg)' : 'currentColor'" /> }
      @case ('gifts') { <rect x="3.600" y="8.600" width="16.800" height="4" rx="1.400" [attr.fill]="f()" /><path d="M5.200 12.600V19a1.600 1.600 0 0 0 1.600 1.600h10.400a1.600 1.600 0 0 0 1.600-1.600v-6.400" [attr.fill]="f()" /><path d="M12 8.600v12" [attr.stroke]="on() ? 'var(--bg)' : 'currentColor'" /><path d="M12 8.400C11 5 8.800 3.600 7.500 4.600S7.700 8.400 12 8.400zm0 0c1-3.400 3.200-4.800 4.500-3.800S16.300 8.400 12 8.400z" /> }
      @case ('bow') { <path d="M12 10.500C9.800 6.300 4.800 4.500 3.900 6.600 3 8.700 4.600 13.600 12 12.300M12 10.500c2.200-4.200 7.200-6 8.100-3.900.9 2.100-.7 7-8.100 5.700" [attr.fill]="f()" /><path d="M11 13.300 7.200 20l2.600-.6 1.400 1.700M13 13.300l3.800 6.700-2.600-.6-1.400 1.700" /><rect x="10.100" y="9.200" width="3.800" height="4.300" rx="1.500" [attr.fill]="on() ? 'currentColor' : 'var(--bg)'" /> }
      @case ('balloon') { <path d="M12 3.200c3.700 0 6.200 2.800 6.200 6.300 0 3.800-3 7.300-6.200 7.300s-6.200-3.500-6.200-7.300c0-3.500 2.500-6.300 6.200-6.300z" [attr.fill]="f()" /><path d="m12 16.800-1.200 1.500h2.400zM12 18.400c-1.300 1 1.300 1.700 0 2.900" /><path d="M9 8.600c.2-1.400 1.100-2.300 2.300-2.500" [attr.stroke]="on() ? 'var(--bg)' : 'currentColor'" /> }
      @case ('me') { <circle cx="12" cy="8.300" r="4" [attr.fill]="f()" /><path d="M4.600 20.300c.5-3.900 3.600-6 7.400-6s6.900 2.100 7.400 6" [attr.fill]="f()" /> }
      @case ('bag') { <path d="M5.600 8.300h12.800l1 10.300a2 2 0 0 1-2 2.200H6.600a2 2 0 0 1-2-2.200z" [attr.fill]="f()" /><path d="M8.600 10.700V7.200a3.400 3.400 0 0 1 6.800 0v3.500" /> }
      @case ('search') { <circle cx="10.800" cy="10.800" r="6.300" /><path d="m15.600 15.600 4.200 4.200" /> }
      @case ('heart') { <path d="M12 20C5.800 15.900 3.600 12.700 3.600 9.400A4.500 4.500 0 0 1 12 7.200a4.500 4.500 0 0 1 8.400 2.200c0 3.300-2.200 6.500-8.400 10.600z" [attr.fill]="f()" /> }
      @case ('back') { <path d="M14.500 5.500 8 12l6.500 6.500" /> }
      @case ('next') { <path d="M9.500 5.500 16 12l-6.500 6.500" /> }
      @case ('down') { <path d="m5.500 9 6.500 6.500L18.500 9" /> }
      @case ('close') { <path d="m6 6 12 12M18 6 6 18" /> }
      @case ('plus') { <path d="M12 5v14M5 12h14" /> }
      @case ('minus') { <path d="M5 12h14" /> }
      @case ('check') { <path d="m5 12.700 4.600 4.500L19 7.300" /> }
      @case ('dice') { <rect x="4" y="4" width="16" height="16" rx="4.500" [attr.fill]="f()" /><path d="M8.600 8.600h.01M15.400 8.600h.01M12 12h.01M8.600 15.400h.01M15.400 15.400h.01" stroke-width="2.600" [attr.stroke]="on() ? 'var(--bg)' : 'currentColor'" /> }
      @case ('cal') { <rect x="3.800" y="5.200" width="16.400" height="15" rx="3.400" [attr.fill]="f()" /><path d="M8 3.400v3.400M16 3.400v3.400M4 10h16" /><path d="M12 17.300c-1.900-1.200-2.300-2.100-2.300-2.900a1.200 1.200 0 0 1 2.300-.6 1.200 1.200 0 0 1 2.300.6c0 .8-.4 1.700-2.300 2.900z" /> }
      @case ('van') { <path d="M3 6.500h10.500v10H3zM13.500 10h3.700l3.300 3.400v3.100h-7z" /><circle cx="7.300" cy="17.300" r="1.800" fill="var(--bg)" /><circle cx="16.700" cy="17.300" r="1.800" fill="var(--bg)" /> }
      @case ('cash') { <rect x="3" y="6.500" width="18" height="11" rx="2.400" /><circle cx="12" cy="12" r="2.500" /><path d="M6.300 9.700h.01M17.700 14.300h.01" stroke-width="2.200" /> }
      @case ('hand') { <path d="M12 20.500c-4.600-3-7.200-5.700-7.200-8.700A3.600 3.600 0 0 1 12 10.200a3.600 3.600 0 0 1 7.200 1.600c0 3-2.600 5.700-7.200 8.700zM12 7V3.500M8 6.700 6.400 4.500M16 6.700l1.600-2.200" /> }
      @case ('phone') { <path d="M6.200 3.900h2.700l1.500 3.900-1.900 1.500a11.500 11.500 0 0 0 5.200 5.200l1.500-1.900 3.900 1.500v2.700a2 2 0 0 1-2.200 2A15.300 15.300 0 0 1 4.200 6.100a2 2 0 0 1 2-2.200z" /> }
      @case ('ig') { <rect x="3.700" y="3.700" width="16.600" height="16.600" rx="5" /><circle cx="12" cy="12" r="3.900" /><path d="M16.800 7.200h.01" stroke-width="2.400" /> }
      @case ('pen') { <path d="m4.500 19.500.9-4L16 4.900a1.800 1.800 0 0 1 2.500 0l.6.600a1.800 1.800 0 0 1 0 2.500L8.500 18.600z" /> }
      @case ('card') { <rect x="3.300" y="5.500" width="17.400" height="13" rx="2.600" /><path d="m4 7 8 6 8-6" /> }
      @case ('undo') { <path d="M8.500 5 4.300 9.200l4.200 4.200" /><path d="M4.500 9.200h9.300a5.200 5.200 0 0 1 0 10.400H10" /> }
      @case ('swap') { <path d="M5.200 10.400a7 7 0 0 1 12.300-2.700l1.300 1.500M18.800 13.600a7 7 0 0 1-12.300 2.700l-1.300-1.500" /><path d="M19.200 4.900v4.400h-4.400M4.800 19.100v-4.400h4.400" /> }
      @case ('share') { <path d="M12 14.500V4M8 7.500 12 3.700l4 3.800M5 12.500v5.700a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.700" /> }
      @case ('star') { <path d="m12 3.900 2.500 5.100 5.600.8-4 4 .9 5.600-5-2.700-5 2.700.9-5.600-4-4 5.600-.8z" [attr.fill]="f()" /> }
      @case ('spark') { <path d="M12 3.500c.7 4.600 2.900 6.800 7.500 7.500-4.600.7-6.800 2.900-7.500 7.500-.7-4.600-2.900-6.800-7.500-7.500 4.600-.7 6.800-2.900 7.500-7.500z" [attr.fill]="f()" /> }
      @case ('coin') { <circle cx="12" cy="12" r="8.500" [attr.fill]="f()" /><path d="M12 16c-2.300-1.500-2.800-2.600-2.800-3.600a1.500 1.500 0 0 1 2.800-.7 1.500 1.500 0 0 1 2.800.7c0 1-.5 2.100-2.800 3.600z" /> }
      @case ('filter') { <path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /> }
      @case ('copy') { <rect x="9" y="9" width="11" height="11" rx="2.800" /><path d="M5.500 15H5a1.600 1.600 0 0 1-1.600-1.600V5A1.600 1.600 0 0 1 5 3.400h8.400A1.600 1.600 0 0 1 15 5v.5" /> }
      @case ('out') { <path d="M13.500 4H7a2.500 2.500 0 0 0-2.500 2.500v11A2.500 2.500 0 0 0 7 20h6.500M10.500 12H20M16.500 8.500 20 12l-3.500 3.500" /> }
      @case ('trash') { <path d="M5 7h14M9.500 7V4.800h5V7M7 7l.8 12.200h8.400L17 7" /> }
      @case ('globe') { <circle cx="12" cy="12" r="8.300" /><path d="M3.900 12h16.200M12 3.700c2.600 2.400 3.600 5.100 3.600 8.300s-1 5.900-3.600 8.300c-2.600-2.400-3.600-5.100-3.600-8.300s1-5.900 3.600-8.300z" /> }
      @case ('help') { <circle cx="12" cy="12" r="8.300" /><path d="M9.700 9.600a2.400 2.400 0 1 1 3.500 2.200c-.8.4-1.200.9-1.200 1.700M12 16.400h.01" /> }
      @case ('box') { <path d="M4 8.200 12 4l8 4.200v7.600L12 20l-8-4.200zM4 8.200l8 4.200 8-4.200M12 12.400V20" /> }
    }
  </svg>`,
  styles: `:host { display: inline-flex; flex: none; } svg { display: block; overflow: visible; }`,
})
export class Icon {
  readonly n = input.required<string>();
  readonly s = input(24);
  readonly w = input(1.9);
  /** Filled: the chosen tab, the saved heart. */
  readonly on = input(false);
  protected f(): string {
    return this.on() ? 'currentColor' : 'none';
  }
}
