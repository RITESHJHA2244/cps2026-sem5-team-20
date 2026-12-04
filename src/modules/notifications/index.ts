// Public API of the notifications module. Other code imports only this file.
// This module depends on neither the candidates nor the scheduling module.
export { recordDelivery, listDeliveries } from "./deliveries";
export type { Delivery } from "./deliveries";
