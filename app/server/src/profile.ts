import { X509Certificate, createHash } from 'node:crypto';

// An Apple configuration profile holding the home certificate authority. iPhones install a profile
// from Safari reliably; a bare certificate file often just lands in Files.
export function mobileConfig(caPem: Buffer): string {
  const der = new X509Certificate(caPem).raw;
  // Stable identifiers, so installing again replaces the profile instead of adding a second one.
  const uuid = (salt: string) => {
    const hex = createHash('sha256').update(salt).update(der).digest('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`.toUpperCase();
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadCertificateFileName</key><string>machine-room-ca.crt</string>
      <key>PayloadContent</key><data>${der.toString('base64')}</data>
      <key>PayloadDescription</key><string>Lets this phone open the Machine Room phone app securely on the home network.</string>
      <key>PayloadDisplayName</key><string>Machine Room home CA</string>
      <key>PayloadIdentifier</key><string>local.machine-room.ca.certificate</string>
      <key>PayloadType</key><string>com.apple.security.root</string>
      <key>PayloadUUID</key><string>${uuid('certificate')}</string>
      <key>PayloadVersion</key><integer>1</integer>
    </dict>
  </array>
  <key>PayloadDescription</key><string>The Machine Room's home certificate, for the kids' phone app.</string>
  <key>PayloadDisplayName</key><string>Machine Room home CA</string>
  <key>PayloadIdentifier</key><string>local.machine-room.ca</string>
  <key>PayloadRemovalDisallowed</key><false/>
  <key>PayloadType</key><string>Configuration</string>
  <key>PayloadUUID</key><string>${uuid('profile')}</string>
  <key>PayloadVersion</key><integer>1</integer>
</dict>
</plist>
`;
}
