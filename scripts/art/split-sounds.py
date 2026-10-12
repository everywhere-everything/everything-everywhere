#!/usr/bin/env python3
"""Split a family voice recording into separate takes for one game cue.

Usage: scripts/art/split-sounds.py <recording> <cue> [--min-peak -15]
Writes .local/family-art/sounds/<cue>-<n>.ogg (ignored; family recordings are never committed).
"""
import argparse
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
CUES = ['jump', 'fall', 'start']


def ffmpeg(*args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *args], capture_output=True, text=True, check=True).stderr


def takes(log, duration, min_length=0.12):
    """Sounding stretches between the silences ffmpeg reports."""
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    edges = [0.0] + ends
    stops = starts + [duration]
    return [(a, b) for a, b in zip(edges, stops) if b - a >= min_length]


def peak(recording, start, stop):
    log = ffmpeg('-ss', f'{start}', '-to', f'{stop}', '-i', str(recording), '-af', 'volumedetect', '-f', 'null', '-')
    return float(re.search(r'max_volume: ([-\d.]+)', log).group(1))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('recording', type=Path)
    parser.add_argument('cue', choices=CUES)
    parser.add_argument('--min-peak', type=float, default=-15, help='Quieter stretches are treated as clicks or room noise')
    args = parser.parse_args()
    out = ROOT / '.local/family-art/sounds'
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob(f'{args.cue}-*.ogg'):
        old.unlink()
    log = ffmpeg('-i', str(args.recording), '-af', 'silencedetect=noise=-35dB:d=0.15', '-f', 'null', '-')
    duration = float(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(args.recording)], text=True))
    kept = 0
    for start, stop in takes(log, duration):
        level = peak(args.recording, start, stop)
        if level < args.min_peak:
            continue
        kept += 1
        begin, end = max(0, start - 0.04), min(duration, stop + 0.08)
        length = end - begin
        # Even out loudness between takes and soften the cut edges.
        filters = f'volume={-3 - level}dB,afade=t=in:d=0.01,afade=t=out:st={max(0, length - 0.04)}:d=0.04'
        ffmpeg('-y', '-ss', f'{begin}', '-to', f'{end}', '-i', str(args.recording), '-af', filters,
               '-c:a', 'libopus', '-b:a', '64k', '-map_metadata', '-1', str(out / f'{args.cue}-{kept}.ogg'))
        print(f'{args.cue}-{kept}.ogg  {begin:.2f}-{end:.2f}s  peak {level:.1f} dB')
    print(f'{kept} take(s) for {args.cue}.')


if __name__ == '__main__':
    main()
