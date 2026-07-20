/**
 * TODO: Verify against official Ecotrack API.
 * This DTO is based on the CourierDZ reference implementation.
 */
export interface EcotrackCreateShipmentRequestDto {
  reference?: string | null;
  nom_client: string;
  telephone: string;
  telephone_2?: string | null;
  adresse: string;
  code_postal?: string | null;
  commune: string;
  code_wilaya: string;
  montant: number;
  remarque?: string | null;
  produit?: string | null;
  stock?: number;
  quantite?: number;
  produit_a_recupere?: string | null;
  boutique?: string | null;
  type: number;
  stop_desk?: number;
}
