# Phone app

Status: **decided for the prototype** (decision 49). The kids' companion: a web page on any phone on the home Wi-Fi, served by the Pi at `https://<pi>:8443/phone/`. It is an input like the controllers, with a touch screen and a camera. Used by the [cockpit](game-modes/cockpit.md), [Jamback](game-modes/jamback.md) (show a colour, line things up as a row) and [Madscan](game-modes/madscan.md) (the searcher's camera and "Grab!"); other games show "waiting". The repairer's phone can also set the pressure by tilting ("Tilt to set the pressure": forwards for more, back for less). The pilot's phone can also steer by tilting, like a yoke ("Steer by tilting", landscape works best; "Level here" sets the neutral position). iPhones ask for motion permission the first time.

## Opening it

The director's **setup page** shows the certificate QR code; the director page shows the phone app's QR code once the Pi has its certificate:

1. **Certificate (once per phone)**: the home certificate authority. Phones only allow the camera on HTTPS pages, and only trust the Pi's HTTPS once this certificate is installed.
   - iPhone: the QR code opens `http://<pi>:8080/ca.mobileconfig`, an Apple configuration profile. Open it in **Safari** (other browsers cannot install profiles) and allow the download, then Settings → Profile Downloaded → Install, then Settings → General → About → Certificate Trust Settings → turn on "Machine Room home CA". A bare `.crt` served as a download only landed in Files on the user's iPhone, which is why the profile exists.
   - Android: the panel links `http://<pi>:8080/ca.crt`; install it under Settings → Security → Encryption & credentials → Install a certificate → CA certificate (wording varies by phone). Not yet tested.
2. **Phone app**: opens the app. The phone asks which seat it is next to (remembered on the phone, changeable at the bottom).

Without a certificate on the Pi, the panel explains how to make one, and the app still works over plain HTTP without the camera.

## The certificate

`deployment/tls/make-certs.sh [name-or-ip ...]` (default `machine-room.local`; `yarn setup` adds the Pi's address) writes ignored `.local/tls/`:

- `ca.key` and `ca.crt`: the home certificate authority, made once. **`ca.key` never leaves the Mac.** The authority is limited by name constraints to `.local` names, `localhost` and home address ranges (192.168.x, 10.x, 127.x), so even a leaked key could not vouch for a real website. Phones may still not honour name constraints on user-installed authorities; treat `ca.key` as a secret either way.
- `server.key` and `server.crt`: the Pi's certificate, valid 820 days (phones refuse longer). Run the script again with the new address if the Pi's address changes, then deploy.

`yarn deploy` copies `server.key`, `server.crt` and `ca.crt` to `~/machine-room/tls/` on the Pi and mounts them read-only into the container, which then also listens on port 8443. The key file must be readable by the container's `node` user (uid 1000), which is the Pi's first account.

## Preflight

While the [preflight](proposals/system-check.md) runs, the phone's screen floods with the world's colour at the same moment as every other device, plays the wake-up tune and vibrates (Android only; iPhones cannot vibrate from a web page), and the phone tells the server it answered. iPhones play no sound until the page has been touched once, so a phone that was never tapped stays silent. Not yet tried on a real phone.

## Privacy

The camera only runs while "Fit a new part" is open, and stops when the page is hidden. Each tenth of a second the phone averages the colours in the middle square of the picture and keeps only the name of the colour (red, yellow, green, blue or none). No picture is stored, sent or shown anywhere but the phone's own screen. The server never receives camera data. Seat choice is the only thing stored on the phone.

In [Madscan](game-modes/madscan.md) (decisions 91 and 96), the searcher's camera picture goes live to the TV over WebRTC, phone to TV, during a round only, after the searcher turns the camera on; the phone shows "The TV can see this" while it does. It is never recorded or stored. Otherwise the picture never leaves the phone.

## Code

Vue 3 + Vite in `app/pages/phone/`; the socket code is shared with the director (`app/shared/connection.ts`). Colour recognition is in `app/pages/phone/src/colour.ts`, with tests.

## Decisions

- **Choices** (*user*). The Pico talks to the Node server over a WebSocket on the home Wi-Fi, and the phone app is Vue 3 and Vite like the director. A home certificate authority, installed once on each phone, gives the phone HTTPS for the camera. The QR code library is `qrcode-generator` (MIT, bundled into the director).
- **The model's choices.** The certificate is made with `openssl` and limited by name constraints. The Pi serves HTTPS on port 8443 next to HTTP on 8080. Phones and the panel announce themselves with `hello` so the director can list them.
- **Object recognition** (*user*). It runs on the phone with MediaPipe's object detector and the EfficientDet-Lite0 model, both served from the Pi so it works without the internet. The picture never leaves the phone for this, except where a game shows it on the TV (below).
- **Live picture** (*user*). The cockpit's camera jobs and Madscan send the phone's camera picture to the TV over the home network. The Pi only passes on how the two find each other, only during a round, and the picture is never recorded or kept.
