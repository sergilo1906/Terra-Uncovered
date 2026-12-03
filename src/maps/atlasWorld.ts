// Situa els rètols originals de les grans referències, també al mapa sense connexió.
import regions from '../../assets/atlas-world-labels/positions.json';
export const worldLabelPositions = regions;

export function worldLabelBand(zoom: number) {
  return zoom < 2.6 ? 'world' : zoom < 4.5 ? 'ocean' : 'hidden';
}

export const worldLabelImages = {
  'es-north-america': require('../../assets/atlas-world-labels/es-north-america.png'),
  'en-north-america': require('../../assets/atlas-world-labels/en-north-america.png'),
  'es-south-america': require('../../assets/atlas-world-labels/es-south-america.png'),
  'en-south-america': require('../../assets/atlas-world-labels/en-south-america.png'),
  'es-europe': require('../../assets/atlas-world-labels/es-europe.png'),
  'en-europe': require('../../assets/atlas-world-labels/en-europe.png'),
  'es-africa': require('../../assets/atlas-world-labels/es-africa.png'),
  'en-africa': require('../../assets/atlas-world-labels/en-africa.png'),
  'es-asia': require('../../assets/atlas-world-labels/es-asia.png'),
  'en-asia': require('../../assets/atlas-world-labels/en-asia.png'),
  'es-australia': require('../../assets/atlas-world-labels/es-australia.png'),
  'en-australia': require('../../assets/atlas-world-labels/en-australia.png'),
  'es-antarctica': require('../../assets/atlas-world-labels/es-antarctica.png'),
  'en-antarctica': require('../../assets/atlas-world-labels/en-antarctica.png'),
  'es-atlantic': require('../../assets/atlas-world-labels/es-atlantic.png'),
  'en-atlantic': require('../../assets/atlas-world-labels/en-atlantic.png'),
  'es-pacific': require('../../assets/atlas-world-labels/es-pacific.png'),
  'en-pacific': require('../../assets/atlas-world-labels/en-pacific.png'),
  'es-indian': require('../../assets/atlas-world-labels/es-indian.png'),
  'en-indian': require('../../assets/atlas-world-labels/en-indian.png'),
  'es-arctic': require('../../assets/atlas-world-labels/es-arctic.png'),
  'en-arctic': require('../../assets/atlas-world-labels/en-arctic.png'),
  'es-southern': require('../../assets/atlas-world-labels/es-southern.png'),
  'en-southern': require('../../assets/atlas-world-labels/en-southern.png'),
};
