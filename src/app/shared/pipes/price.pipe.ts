import { Pipe, PipeTransform } from '@angular/core';

const fmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });

@Pipe({ name: 'price' })
export class PricePipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return fmt.format(value ?? 0);
  }
}
