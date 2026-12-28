import { describe, expect, it } from 'vitest';
import { Order } from '../models/order.models';
import { cleanPhone, orderMessage, whatsappUrl } from './whatsapp';

const order: Order = {
  id: 'abc123',
  status: 'PENDING',
  subtotal: 100,
  discountTotal: 10,
  couponCode: 'WELCOME10',
  total: 90,
  createdAt: '2026-11-29T10:00:00Z',
  shippingAddress: 'Calle 1 #2-3',
  items: [{ productId: 'p1', name: 'Fender Strat', quantity: 2, unitPrice: 50, finalUnitPrice: 50 }],
};

describe('whatsapp', () => {
  it('limpia el número a solo dígitos', () => {
    expect(cleanPhone('+57 300 123-4567')).toBe('573001234567');
    expect(cleanPhone('')).toBe('');
    expect(cleanPhone('123')).toBe('');
  });

  it('el mensaje incluye pedido, ítems, descuento, total y dirección', () => {
    const m = orderMessage(order);
    expect(m).toContain('#abc123');
    expect(m).toContain('2 × Fender Strat');
    expect(m).toContain('WELCOME10');
    expect(m).toContain('Total:');
    expect(m).toContain('Calle 1 #2-3');
  });

  it('genera un enlace wa.me codificado, o vacío sin número', () => {
    const url = whatsappUrl(order, '+57 300 123 4567');
    expect(url.startsWith('https://wa.me/573001234567?text=')).toBe(true);
    expect(url).not.toContain(' ');
    expect(whatsappUrl(order, '')).toBe('');
  });
});
