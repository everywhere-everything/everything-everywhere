// eSCL ("AirScan"), the scanning protocol most network scanners speak: XML over HTTP. Written from the public
// descriptions of the protocol (Mopria's eSCL specification and Apple's AirScan), for one A4 page from the glass.

// A4 in the protocol's units, three-hundredths of an inch.
export const A4 = { width: 2480, height: 3508 };
const NAMESPACES = 'xmlns:scan="http://schemas.hp.com/imaging/escl/2011/05/03" xmlns:pwg="http://www.pwg.org/schemas/2010/12/sm"';

// The settings for a colour scan of the glass at `dpi`, as a JPEG, no larger than the glass allows.
export function scanSettings(dpi: number, max: { width: number; height: number } = A4): string {
  const width = Math.min(A4.width, max.width), height = Math.min(A4.height, max.height);
  return `<?xml version="1.0" encoding="UTF-8"?>
<scan:ScanSettings ${NAMESPACES}>
  <pwg:Version>2.0</pwg:Version>
  <pwg:ScanRegions>
    <pwg:ScanRegion>
      <pwg:ContentRegionUnits>escl:ThreeHundredthsOfInches</pwg:ContentRegionUnits>
      <pwg:XOffset>0</pwg:XOffset>
      <pwg:YOffset>0</pwg:YOffset>
      <pwg:Width>${width}</pwg:Width>
      <pwg:Height>${height}</pwg:Height>
    </pwg:ScanRegion>
  </pwg:ScanRegions>
  <pwg:InputSource>Platen</pwg:InputSource>
  <scan:ColorMode>RGB24</scan:ColorMode>
  <scan:XResolution>${dpi}</scan:XResolution>
  <scan:YResolution>${dpi}</scan:YResolution>
  <pwg:DocumentFormat>image/jpeg</pwg:DocumentFormat>
  <scan:DocumentFormatExt>image/jpeg</scan:DocumentFormatExt>
</scan:ScanSettings>
`;
}

// The first value of an element, whatever its namespace prefix.
const first = (xml: string, element: string) => new RegExp(`<(?:\\w+:)?${element}>([^<]*)</(?:\\w+:)?${element}>`).exec(xml)?.[1]?.trim();

export type Capabilities = { model: string | null; max: { width: number; height: number }; resolutions: number[]; jpeg: 'jpeg' | 'no-jpeg' };

// What the scanner says about its glass: its make and model, how large it is, and what it can send.
export function readCapabilities(xml: string): Capabilities {
  const platen = /<(?:\w+:)?Platen>([\s\S]*?)<\/(?:\w+:)?Platen>/.exec(xml)?.[1] ?? xml;
  const number = (element: string) => Number(first(platen, element)) || undefined;
  const resolutions = [...platen.matchAll(/<(?:\w+:)?XResolution>(\d+)<\/(?:\w+:)?XResolution>/g)].map(match => Number(match[1]));
  return {
    model: first(xml, 'MakeAndModel') ?? null,
    max: { width: number('MaxWidth') ?? A4.width, height: number('MaxHeight') ?? A4.height },
    resolutions: [...new Set(resolutions)].sort((a, b) => a - b),
    jpeg: /image\/jpeg/.test(platen) ? 'jpeg' : 'no-jpeg',
  };
}

// The scanner's own word for its state: Idle, Processing, Testing or Stopped.
export const readState = (xml: string): string | null => first(xml, 'State') ?? null;

// 300 dpi when the scanner offers it, which is plenty for a drawing; otherwise the nearest it has.
export function chooseResolution(offered: number[]): number {
  if (!offered.length || offered.includes(300)) return 300;
  return offered.reduce((best, dpi) => (Math.abs(dpi - 300) < Math.abs(best - 300) ? dpi : best), offered[0]);
}
