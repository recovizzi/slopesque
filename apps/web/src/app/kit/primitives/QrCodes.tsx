// ?kit: QrCode — an address, black on white in the dark theme too; a longer one; level H.
import { QrCode } from '../../../design';

export const title = 'QrCode';

export default function QrCodes() {
  return (
    <div className="kit-row">
      <QrCode value="https://exemple.org/livre/pipo-le-petit-nuage" label="Code QR du livre Pipo le petit nuage" />
      <QrCode value="https://exemple.org/livre/pipo-le-petit-nuage" label="Code QR, niveau H" level="H" size={120} />
    </div>
  );
}
