import { t } from '../../../core/i18n/i18n';
import { money } from '../../../shared/money';
import { Order } from '../models/order.models';

/** Número en formato internacional solo con dígitos (sin +, espacios ni guiones). Vacío si no es válido. */
export function cleanPhone(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  return digits.length >= 8 ? digits : '';
}

/** Métodos de pago que se ofrecen en el mensaje de WhatsApp (ajústalos a los que acepte la tienda). */
export const paymentOptions = (): readonly string[] => [
  t('Transferencia bancaria', 'Bank transfer'),
  'Nequi / Daviplata',
  t('PSE (enlace de pago)', 'PSE (payment link)'),
  t('Tarjeta de crédito o débito (enlace de pago)', 'Credit or debit card (payment link)'),
  t('Contra entrega (efectivo)', 'Cash on delivery'),
];

/** Texto prellenado del mensaje de pago con el resumen del pedido. */
export function orderMessage(order: Order): string {
  const lines = [
    t(`Hola Riffo Music 👋 Quiero pagar mi pedido #${order.id}.`, `Hi Riffo Music 👋 I want to pay for my order #${order.id}.`),
    '',
    ...order.items.map((i) => `• ${i.quantity} × ${i.name} — ${money.format(i.finalUnitPrice * i.quantity)}`),
    '',
  ];
  if (order.discountTotal > 0) lines.push(`${t('Descuento', 'Discount')}${order.couponCode ? ` (${order.couponCode})` : ''}: -${money.format(order.discountTotal)}`);
  lines.push(`Total: ${money.format(order.total)}`);
  if (order.shippingAddress) lines.push(`${t('Envío a', 'Ship to')}: ${order.shippingAddress}`);
  lines.push('', t('Opciones de pago:', 'Payment options:'), ...paymentOptions().map((o, i) => `${i + 1}. ${o}`));
  lines.push('', t('Respóndeme con el número de la opción que prefieres y te envío los datos para pagar.', 'Reply with the number of the option you prefer and I will send you the payment details.'));
  return lines.join('\n');
}

/** Enlace wa.me al número de la tienda, o '' si el número no está configurado. */
export function whatsappUrl(order: Order, phone: string | null | undefined): string {
  const n = cleanPhone(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(orderMessage(order))}` : '';
}
