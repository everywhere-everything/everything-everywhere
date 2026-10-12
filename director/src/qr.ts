import qrcode from 'qrcode-generator';

// A QR code as one SVG path, one unit square per dark module, so the director draws it without v-html.
export function qrPath(text: string): { size: number; path: string } {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = '';
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) if (code.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`;
  }
  return { size, path };
}

// Phones resolve plain addresses more reliably than .local names, so an IPv4 address comes first.
export function preferredUrl(urls: string[]): string | undefined {
  return urls.find(url => /^https:\/\/\d+\.\d+\.\d+\.\d+[:/]/.test(url)) ?? urls[0];
}

// The home certificate is offered over plain HTTP on the director's own port, at the same host as the phone app.
// iPhones get it as a configuration profile; Android takes the bare certificate.
export function certificateUrl(phoneUrl: string, httpPort: string, file: 'ca.mobileconfig' | 'ca.crt' = 'ca.mobileconfig'): string {
  return `http://${new URL(phoneUrl).hostname}${httpPort ? `:${httpPort}` : ''}/${file}`;
}
