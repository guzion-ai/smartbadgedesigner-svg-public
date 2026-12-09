// Sample template inserted on first run so a fresh clone opens with a working
// example instead of an empty list. Elements carry ids (firstName, lastName,
// uid, photo, barcode) because data binding resolves targets by element id.

const FRONT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 508" width="320" height="508">
  <rect x="0" y="0" width="320" height="508" rx="12" fill="#1b1f2a"/>
  <rect x="0" y="0" width="320" height="86" rx="12" fill="#2b3346"/>
  <rect x="0" y="74" width="320" height="12" fill="#2b3346"/>
  <text x="160" y="52" id="badgeTitle" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#f2f4f8" letter-spacing="2">VISITOR</text>

  <rect x="90" y="112" width="140" height="140" rx="70" fill="#39415a"/>
  <image x="90" y="112" width="140" height="140" id="photo" href="" preserveAspectRatio="xMidYMid slice"/>

  <text x="160" y="300" id="firstName" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#f2f4f8">First Name</text>
  <text x="160" y="334" id="lastName" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#f2f4f8">Last Name</text>

  <text x="160" y="374" id="company" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="15" fill="#9aa4bd">[COMPANY]</text>

  <rect x="40" y="398" width="240" height="56" rx="6" fill="#ffffff"/>
  <image x="48" y="404" width="224" height="44" id="barcode" href=""/>

  <text x="160" y="478" id="uid" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#9aa4bd">[UID-000000]</text>
</svg>`;

const BACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 508" width="320" height="508">
  <rect x="0" y="0" width="320" height="508" rx="12" fill="#1b1f2a"/>
  <text x="160" y="60" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#f2f4f8">Conditions of Entry</text>
  <text x="160" y="110" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#9aa4bd">Wear this badge visibly at all times.</text>
  <text x="160" y="136" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#9aa4bd">Return it to reception on departure.</text>
  <text x="160" y="162" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#9aa4bd">Not transferable.</text>

  <text x="160" y="240" id="validUntil" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="15" fill="#f2f4f8">VALID UNTIL [DD MMM YYYY]</text>
</svg>`;

export const SEED_TEMPLATE = {
  name: "Visitor Badge",
  description: "Sample template demonstrating text, photo, and barcode binding.",
  front_svg: FRONT_SVG,
  back_svg: BACK_SVG,
};
