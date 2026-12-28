import { Injectable, signal } from '@angular/core';
import { Person, Rel } from '../core/people.service';

/** Opens "who is it for?" from anywhere; with a person it edits that one. */
@Injectable({ providedIn: 'root' })
export class WhoService {
  readonly open = signal(false);
  readonly person = signal<Person | null>(null);
  readonly dateFirst = signal(false);
  ask(person: Person | null = null, dateFirst = false): void {
    this.person.set(person);
    this.dateFirst.set(dateFirst);
    this.open.set(true);
  }
}

export const REL_TEXT = {
  mk: { gf: 'Девојка', wife: 'Сопруга', mom: 'Мама', daughter: 'Ќерка', friend: 'Другарка', sis: 'Сестра', kid: 'Дете', him: 'За него', other: 'Некој друг' },
  en: { gf: 'Girlfriend', wife: 'Wife', mom: 'Mum', daughter: 'Daughter', friend: 'Friend', sis: 'Sister', kid: 'Child', him: 'For him', other: 'Someone else' },
  sq: { gf: 'E dashura', wife: 'Gruaja', mom: 'Mami', daughter: 'Vajza', friend: 'Shoqja', sis: 'Motra', kid: 'Fëmija', him: 'Për të (ai)', other: 'Dikush tjetër' },
} satisfies Record<string, Record<Rel, string>>;
export const MONTHS_LONG = {
  mk: ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  sq: ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'],
};
