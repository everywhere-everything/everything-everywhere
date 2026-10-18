#!/usr/bin/env bash
# Run as the normal desktop user on Raspberry Pi OS with desktop, using labwc.
set -euo pipefail
if [[ "$(uname -s)" != Linux || ! -r /proc/device-tree/model ]]; then
  echo 'Run this installer on the Raspberry Pi, not on the Mac.' >&2; exit 1
fi
if [[ "$(id -u)" == 0 ]]; then
  echo 'Run as the normal desktop user, without sudo. It requests sudo where needed.' >&2; exit 1
fi
for tool in python3 chromium labwc raspi-config systemctl; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. Use Raspberry Pi OS with desktop and labwc." >&2; exit 1; }
done
systemctl --user show-environment >/dev/null
sudo -v
mkdir -p "$HOME/.config/systemd/user" "$HOME/.config/labwc" "$HOME/.local/bin" "$HOME/.local/state/machine-room"

# The game and director run in a container that deploy.py starts; Docker restarts it after reboots.
# Debian's docker.io, chosen by the user. The docker group is root-equivalent; it lets deploys run without sudo.
if ! command -v docker >/dev/null; then sudo apt-get update && sudo apt-get install -y docker.io; fi
sudo systemctl enable --now docker.service
# avahi-browse lets the Pi helper find the family's printer and scanner on the home network (Bonjour).
if ! command -v avahi-browse >/dev/null; then sudo apt-get install -y avahi-utils; fi
sudo usermod -aG docker "$(id -un)"

# The Python static server it replaces served on the same port.
if [[ -f "$HOME/.config/systemd/user/machine-room-web.service" ]]; then
  systemctl --user disable --now machine-room-web.service || true
  rm "$HOME/.config/systemd/user/machine-room-web.service"
fi

cat > "$HOME/.config/systemd/user/machine-room-tv.service" <<'UNIT'
[Unit]
Description=Machine Room TV browser

[Service]
ExecStart=%h/.local/bin/machine-room-browser
Restart=always
RestartSec=3
StandardOutput=null
StandardError=null
NoNewPrivileges=true
UNIT

# The Pi helper: allowlisted administration for the server and its gamekeeper, over a socket mounted into the container.
cat > "$HOME/.config/systemd/user/machine-room-helper.service" <<'UNIT'
[Unit]
Description=Machine Room Pi helper

[Service]
ExecStart=/usr/bin/python3 %h/machine-room/machine-room-helper.py
Restart=always
RestartSec=3
StandardOutput=null
StandardError=null

[Install]
WantedBy=default.target
UNIT

cat > "$HOME/.local/bin/machine-room-browser" <<'BROWSER'
#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import time
import urllib.request
# The container can take a while after boot; the service restarts this script if it gives up.
for attempt in range(300):
    try:
        with urllib.request.urlopen('http://127.0.0.1:8080/tv/games/platformer/index.html', timeout=1) as response:
            if response.status == 200:
                break
    except OSError:
        pass
    time.sleep(0.1)
else:
    raise SystemExit('Local game server did not become ready.')
PY
# Without WebRtcPipeWireCamera, Chromium reads cameras directly instead of asking the desktop's camera portal, whose
# "Allow app to use camera" dialog appeared whenever push-to-talk looked for the controller's microphone. The
# camera is then governed by the policy below, like the microphone.
# The debugging port listens on the Pi itself only; reach it from the family's computer through an SSH tunnel.
exec chromium --kiosk --no-first-run --no-default-browser-check \
  --disable-background-networking --disable-sync --password-store=basic \
  --remote-debugging-port=9222 \
  --autoplay-policy=no-user-gesture-required --disable-pinch \
  --disable-features=Translate,TranslateUI,WebRtcPipeWireCamera \
  --user-data-dir="$HOME/.local/state/machine-room/chromium" http://127.0.0.1:8080/tv/
BROWSER

# Game sound belongs on the TV. USB devices outrank HDMI by default, so a plugged-in
# DualSense would otherwise take over as the speaker.
mkdir -p "$HOME/.config/wireplumber/wireplumber.conf.d"
cat > "$HOME/.config/wireplumber/wireplumber.conf.d/51-machine-room-tv-audio.conf" <<'AUDIO'
monitor.alsa.rules = [
  {
    matches = [ { node.name = "~alsa_output.usb-Sony_Interactive_Entertainment_DualSense.*" } ]
    actions = { update-props = { priority.session = 500, priority.driver = 500 } }
  }
]
AUDIO

# kanshi reapplies this whenever the TV reconnects; display.py alone only runs at login,
# so an HDMI renegotiation fell back to the TV's preferred 4096x2160 at 30 Hz.
kanshi_config="$HOME/.config/kanshi/config"
mkdir -p "$(dirname "$kanshi_config")"
if [[ ! -s "$kanshi_config" ]]; then
  cat > "$kanshi_config" <<'KANSHI'
# Machine Room: keep whichever TV is connected at an advertised 1080p/60 mode for low input lag.
profile machine-room-tv {
  output * mode 1920x1080@60Hz
}
KANSHI
elif ! grep -q 'Machine Room' "$kanshi_config"; then
  echo "Existing kanshi config left unchanged; add a 1920x1080@60Hz profile for the TV by hand if needed." >&2
fi

cat > "$HOME/.local/bin/machine-room-session" <<'SESSION'
#!/usr/bin/env bash
set -euo pipefail
# Import display variables only, rather than copying the entire login environment.
for variable in WAYLAND_DISPLAY DISPLAY XDG_RUNTIME_DIR XDG_SESSION_TYPE XDG_CURRENT_DESKTOP; do
  if [[ -n "${!variable:-}" ]]; then systemctl --user import-environment "$variable"; fi
done
if command -v wlr-randr >/dev/null && [[ -f "$HOME/machine-room/display.py" ]]; then
  # Unsupported modes leave the existing display untouched; don't block play.
  python3 "$HOME/machine-room/display.py" --apply || true
fi
systemctl --user restart machine-room-tv.service
SESSION
chmod 755 "$HOME/.local/bin/machine-room-browser" "$HOME/.local/bin/machine-room-session"

# User autostart overrides labwc's default. Preserve it so panel/network/audio
# startup is not accidentally removed. Preserve a pre-existing user file too.
autostart="$HOME/.config/labwc/autostart"
if [[ ! -f "$autostart" ]]; then
  if [[ -f /etc/xdg/labwc/autostart ]]; then cp /etc/xdg/labwc/autostart "$autostart";
  else touch "$autostart"; fi
fi
if ! grep -qF '# Machine Room TV startup' "$autostart"; then
  cp -n "$autostart" "$autostart.before-machine-room" || true
  cat >> "$autostart" <<'AUTOSTART'

# Machine Room TV startup
"$HOME/.local/bin/machine-room-session" &
AUTOSTART
fi
# The kiosk page may open USB DualSense controllers (054c:0ce6, Edge 054c:0df2) over WebHID, their
# microphones for push-to-talk, and a webcam for the lab, without a prompt.
sudo mkdir -p /etc/chromium/policies/managed
sudo tee /etc/chromium/policies/managed/machine-room.json >/dev/null <<'POLICY'
{
  "WebHidAllowDevicesForUrls": [
    { "devices": [ { "vendor_id": 1356, "product_id": 3302 }, { "vendor_id": 1356, "product_id": 3570 } ], "urls": [ "http://127.0.0.1:8080" ] }
  ],
  "AudioCaptureAllowedUrls": [ "http://127.0.0.1:8080" ],
  "VideoCaptureAllowedUrls": [ "http://127.0.0.1:8080" ],
  "TranslateEnabled": false
}
POLICY
# hidraw access: DualSense for the desktop user's browser, Stream Deck (Elgato 0fd9) for the server container,
# which joins plugdev. Nothing else gains raw HID access.
sudo tee /etc/udev/rules.d/70-machine-room-hid.rules >/dev/null <<'UDEV'
KERNEL=="hidraw*", ATTRS{idVendor}=="054c", ATTRS{idProduct}=="0ce6|0df2", MODE="0660", GROUP="plugdev", TAG+="uaccess"
KERNEL=="hidraw*", ATTRS{idVendor}=="0fd9", MODE="0660", GROUP="plugdev"
UDEV
# The DualSense touchpad would move the desktop's pointer over the TV; the desktop ignores it. The games read the
# touchpad over WebHID, which this does not touch.
sudo tee /etc/udev/rules.d/71-machine-room-touchpad.rules >/dev/null <<'UDEV'
SUBSYSTEM=="input", KERNEL=="event*", ATTRS{name}=="*Wireless Controller Touchpad", ENV{LIBINPUT_IGNORE_DEVICE}="1"
UDEV
sudo udevadm control --reload-rules
sudo udevadm trigger --subsystem-match=hidraw
sudo udevadm trigger --subsystem-match=input

# Lets this account power off or reboot over SSH without a password, and nothing else.
# Overriding shutdown inhibitors still requires authentication.
sudo tee /etc/polkit-1/rules.d/50-machine-room-power.rules >/dev/null <<POLKIT
polkit.addRule(function (action, subject) {
  var allowed = ['org.freedesktop.login1.power-off', 'org.freedesktop.login1.power-off-multiple-sessions',
                 'org.freedesktop.login1.reboot', 'org.freedesktop.login1.reboot-multiple-sessions'];
  if (subject.user === '$(id -un)' && allowed.indexOf(action.id) >= 0) return polkit.Result.YES;
});
POLKIT
sudo chmod 644 /etc/polkit-1/rules.d/50-machine-room-power.rules
sudo raspi-config nonint do_boot_behaviour B4
sudo raspi-config nonint do_blanking 1
systemctl --user daemon-reload
systemctl --user enable --now machine-room-helper.service
# User services (the helper) keep running while nobody is logged in.
sudo loginctl enable-linger "$USER"
echo 'Installed Docker and TV auto-start. Reboot when ready.'
echo 'Recovery: systemctl --user stop machine-room-tv.service'
