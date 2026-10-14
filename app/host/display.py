#!/usr/bin/env python3
"""Prefer an advertised 1080p/60 HDMI mode for the TV game, without guessing modes."""
import argparse
import json
import subprocess


def updates(outputs):
    result = []
    for output in outputs:
        if not output.get('enabled') or not output.get('name', '').startswith('HDMI-'):
            continue
        modes = output.get('modes', [])
        current = next((m for m in modes if m.get('current')), {})
        if current.get('width') == 1920 and current.get('height') == 1080 and current.get('refresh', 0) >= 59.9:
            continue
        chosen = next((m for m in modes if m.get('width') == 1920 and m.get('height') == 1080 and 59.9 <= m.get('refresh', 0) <= 60.1), None)
        if chosen:
            result.append((output['name'], f"1920x1080@{chosen['refresh']}Hz"))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true', help='Apply supported changes; otherwise only report them')
    args = parser.parse_args()
    outputs = json.loads(subprocess.check_output(['wlr-randr', '--json'], text=True))
    for name, mode in updates(outputs):
        print(f'{name}: prefer {mode}')
        if args.apply:
            subprocess.run(['wlr-randr', '--output', name, '--mode', mode], check=True)


if __name__ == '__main__':
    main()
