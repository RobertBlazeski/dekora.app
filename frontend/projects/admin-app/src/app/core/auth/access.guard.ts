import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { canSee } from '../../layout/nav-links';
import { AuthService } from './auth.service';

/** Team access: pages above someone's level send them to Orders (the server enforces it too). */
export function accessGuard(need: 'orders' | 'products' | 'everything'): CanActivateFn {
  return () => (canSee(inject(AuthService).access(), need) ? true : inject(Router).createUrlTree(['/orders']));
}
