import { ShippingAddress } from '../../../domain/models/address.model';
import { WilayaProvider } from '../../../geographic/enums/wilaya-provider.enum';
import { WilayaResolutionException } from '../../../geographic/exceptions/wilaya-resolution.exception';
import { WilayaResolver } from '../../../geographic/interfaces/wilaya-resolver.interface';
import { WilayaResolutionResult } from '../../../geographic/models/wilaya-resolution.result';

export class EcotrackWilayaResolver implements WilayaResolver {
  // TODO: Replace with Wilaya Repository after geographic module is implemented.
  // This is an isolated in-memory mapping to decouple the domain from Ecotrack's IDs.
  private readonly temporaryMemoryMap: Record<string, string> = {
    'Adrar': '1',
    'Chlef': '2',
    'Laghouat': '3',
    'Oum El Bouaghi': '4',
    'Batna': '5',
    'Béjaïa': '6',
    'Biskra': '7',
    'Béchar': '8',
    'Blida': '9',
    'Bouira': '10',
    'Tamanrasset': '11',
    'Tébessa': '12',
    'Tlemcen': '13',
    'Tiaret': '14',
    'Tizi Ouzou': '15',
    'Alger': '16',
    'Djelfa': '17',
    'Jijel': '18',
    'Sétif': '19',
    'Saïda': '20',
    'Skikda': '21',
    'Sidi Bel Abbès': '22',
    'Annaba': '23',
    'Guelma': '24',
    'Constantine': '25',
    'Médéa': '26',
    'Mostaganem': '27',
    'M\'Sila': '28',
    'Mascara': '29',
    'Ouargla': '30',
    'Oran': '31',
    'El Bayadh': '32',
    'Illizi': '33',
    'Bordj Bou Arréridj': '34',
    'Boumerdès': '35',
    'El Tarf': '36',
    'Tindouf': '37',
    'Tissemsilt': '38',
    'El Oued': '39',
    'Khenchela': '40',
    'Souk Ahras': '41',
    'Tipaza': '42',
    'Mila': '43',
    'Aïn Defla': '44',
    'Naâma': '45',
    'Aïn Témouchent': '46',
    'Ghardaïa': '47',
    'Relizane': '48',
    'Timimoun': '49',
    'Bordj Badji Mokhtar': '50',
    'Ouled Djellal': '51',
    'Béni Abbès': '52',
    'In Salah': '53',
    'In Guezzam': '54',
    'Touggourt': '55',
    'Djanet': '56',
    'El M\'Ghair': '57',
    'El Meniaa': '58',
  };

  resolve(provider: WilayaProvider, address: ShippingAddress): WilayaResolutionResult {
    if (provider !== WilayaProvider.Ecotrack) {
      throw new WilayaResolutionException('EcotrackWilayaResolver can only resolve for Ecotrack provider.', provider, address);
    }

    const cityName = address.city.name;
    const wilayaCode = this.temporaryMemoryMap[cityName];

    if (!wilayaCode) {
      return {
        providerId: provider,
        isResolved: false,
        error: `Could not resolve wilaya code for city: ${cityName}`,
      };
    }

    return {
      providerId: provider,
      isResolved: true,
      wilayaCode,
      wilayaName: cityName, // Currently assuming city name maps to Wilaya name directly
    };
  }
}
