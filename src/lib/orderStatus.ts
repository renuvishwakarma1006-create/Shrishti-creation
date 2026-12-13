/** The nine order statuses, in the order an order moves through them. Values match the `orders.status` check constraint. */
export const ORDER_STATUSES = [
  { value: 'enquiry_received', label: 'Enquiry received' },
  { value: 'awaiting_quotation', label: 'Awaiting quotation' },
  { value: 'awaiting_confirmation', label: 'Awaiting confirmation' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'design_in_progress', label: 'Design in progress' },
  { value: 'awaiting_customer_approval', label: 'Awaiting customer approval' },
  { value: 'ready_for_printing', label: 'Ready for printing' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number]['value'];
export const orderStatusLabel = (value: string): string => ORDER_STATUSES.find((s) => s.value === value)?.label ?? value;
/** Position 0..7 for the progress tracker; cancelled has no position. */
export const orderStatusStep = (value: string): number => ORDER_STATUSES.findIndex((s) => s.value === value);
