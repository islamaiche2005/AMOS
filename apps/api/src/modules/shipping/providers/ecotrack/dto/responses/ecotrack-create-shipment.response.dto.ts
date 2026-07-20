/**
 * TODO: Verify against official Ecotrack API.
 * This DTO is based on the CourierDZ reference implementation.
 */
export interface EcotrackCreateShipmentResponseDto {
  success: boolean;
  message?: string;
  tracking?: string; // Assumed tracking number field based on label fetching
}
