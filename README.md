# Play Everything Everywhere

This is open-source, physical-first, double-barreled, self-building, AI-assisted, all-fam game platform for adventures. It blurs the line between building and play.

## High concept

- Everything in your house is playable

## Play / build

Connect a computer to a screen (a Pi to a TV, a Mini to a monitor, etc).

Then Claude take the wheel and prompt:

```
Play https://github.com/everywhere-everything/everything-everywhere
```


## Tech

![The parent's laptop takes Machine Room from GitHub, deploys it to a Raspberry Pi and directs play in a browser; the Pi runs the server in a container, a kiosk browser for the TV and a helper outside the container, and talks to devices on USB and Wi-Fi; cloud services are optional; changes go back to GitHub as pull requests.](docs/assets/architecture.svg)

The parent's laptop fetches Machine Room from GitHub, installs it on the Pi and directs play from a browser. The Pi does the rest: the server in a container, a kiosk browser that shows the TV, and a small helper outside the container that looks after the Pi. Everything except the Pi and the TV is optional. Fixes and new devices go back to GitHub as pull requests. More in [architecture](docs/architecture.md).

## Licence

MIT, see [LICENSE](LICENSE). The licence covers the code and docs in this repository; a family's own drawings, photos and voices are never part of it.
