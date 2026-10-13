#!/usr/bin/env python3
"""Find NASA images that the Machine Room may use, and save chosen ones with their rights record.

  find.py search "moon surface" [--pages 2] [--all]   list candidates, screened (only usable ones unless --all)
  find.py fetch <nasa_id> [<nasa_id> ...]             re-screen, download, and record each in the library
  find.py list                                        show the library and each image's review state

Images land in the ignored .local/art-library/nasa/<nasa_id>/ with meta.json; .local/art-library/library.json
indexes them. Nothing here decides that an image is suitable for children: a person reviews every one.
"""
import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API = 'https://images-api.nasa.gov'
ROOT = Path(__file__).resolve().parents[3]
LIBRARY = ROOT / '.local/art-library'

# Credits that are NASA's own (NASA centres and JPL, which Caltech runs for NASA). Anything else is a partner.
NASA_CREDIT = re.compile(r'^(nasa|jpl|caltech|jpl-caltech|gsfc|goddard|jsc|ksc|msfc|arc|ames|grc|glenn|larc|langley|afrc|armstrong|ssc|stennis|hq|'
                         r"nasa's [\w ]+|nasa [\w ]+ center|nasa/[\w\-/ ]+)$", re.I)
# Partners whose images carry their own licence (ESA's are CC BY, not public domain), and press agencies.
THIRD_PARTY = re.compile(r'\b(esa|eso|stsci|aura|noao|noirlab|cxc|sao|university|univ\.?|universit|observator|institut|getty|associated press|'
                         r'ap photo|reuters|afp|courtesy|copyright|©|\(c\)|all rights reserved|roscosmos|jaxa|csa|isro|dlr|cnes|spacex|boeing|'
                         r'lockheed|northrop|blue origin|bill ingalls|ssi|space science institute|msss|malin|swri|southwest research|'
                         r'jhuapl|johns hopkins|applied physics laboratory)\b', re.I)
# Missions shared with partners whose images are often theirs (ESA's Hubble and Webb images are CC BY), even when
# NASA's record names no one: left out rather than guessed.
JOINT_MISSIONS = re.compile(r'\b(hubble|webb|jwst|soho|herschel|planck|gaia|euclid|cassini|huygens|rosetta|juice|bepicolombo|solar orbiter)\b', re.I)
# People can't appear: privacy and publicity rights apply even when the photo is public domain.
PEOPLE = re.compile(r'\b(astronauts?|crew|portraits?|people|persons?|employees?|engineers?|scientists?|technicians?|students?|visitors?|'
                    r'children|kids|family|families|audience|spectators?|team|officials?|administrator|president|ceremony|selfie|'
                    r'press conference|mr\.|mrs\.|ms\.|dr\.)\b', re.I)
# NASA's insignia, logotype and identifiers are not public domain.
MARKS = re.compile(r'\b(logo|logotype|insignia|meatball|worm|emblem|patch|seal|badge|wordmark)\b', re.I)


def screen(data):
    """Returns ('usable' | 'check' | 'no', reasons) for one item's `data` from the search API.

    'check' means usable on the record, but the description hints at something a person must look for in the
    picture itself (usually people): it may still be fine, as in "photographed by the crew".
    """
    no, check = [], []
    if data.get('media_type') != 'image':
        no.append('not an image')
    credits = [part.strip() for field in ('secondary_creator', 'photographer') for part in re.split(r'[,;&]| and ', data.get(field) or '') if part.strip()]
    for credit in credits:
        if THIRD_PARTY.search(credit) or not NASA_CREDIT.match(credit):
            no.append(f'credit is not NASA alone: {credit}')
    named = ' '.join([data.get('title', ''), ' '.join(data.get('keywords') or [])])
    # The id counts too: some uploads name the mission only there ("hubble-sees-...").
    text = f"{named} {data.get('description', '')} {data.get('nasa_id', '').replace('-', ' ').replace('_', ' ')}"
    for pattern, reason in ((THIRD_PARTY, 'mentions a third party'), (JOINT_MISSIONS, 'joint mission with a partner'), (MARKS, 'may show NASA marks')):
        if pattern.search(text):
            no.append(f'{reason}: {pattern.search(text).group(0)}')
    if PEOPLE.search(named):
        no.append(f'shows people: {PEOPLE.search(named).group(0)}')
    elif PEOPLE.search(text):
        check.append(f'description mentions people: {PEOPLE.search(text).group(0)}')
    return ('no', no) if no else ('check', check) if check else ('usable', [])


def credit_line(data):
    """NASA asks to be acknowledged as the source; partner-free JPL images are credited NASA/JPL-Caltech."""
    who = (data.get('secondary_creator') or data.get('center') or '').upper()
    return 'NASA/JPL-Caltech' if 'JPL' in who else 'NASA'


def get(url):
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.load(response)


def search(query, pages, show_all):
    for page in range(1, pages + 1):
        found = get(f'{API}/search?{urllib.parse.urlencode({"q": query, "media_type": "image", "page": page, "page_size": 50})}')
        for item in found['collection']['items']:
            data = item['data'][0]
            verdict, reasons = screen(data)
            if verdict != 'no' or show_all:
                mark = verdict + (f': {"; ".join(reasons)}' if reasons else '')
                print(f"{data['nasa_id']}\t{data.get('date_created', '')[:10]}\t{data.get('title', '')[:70]}\t{mark}")


def fetch(nasa_ids):
    LIBRARY.mkdir(parents=True, exist_ok=True)
    index_file = LIBRARY / 'library.json'
    index = json.loads(index_file.read_text()) if index_file.exists() else {}
    for nasa_id in nasa_ids:
        if not re.fullmatch(r'[A-Za-z0-9_.\-]+', nasa_id):
            print(f'{nasa_id}: not a NASA id', file=sys.stderr)
            continue
        items = get(f'{API}/search?{urllib.parse.urlencode({"nasa_id": nasa_id})}')['collection']['items']
        if not items:
            print(f'{nasa_id}: not found', file=sys.stderr)
            continue
        data = items[0]['data'][0]
        verdict, reasons = screen(data)
        if verdict == 'no':
            print(f'{nasa_id}: skipped ({"; ".join(reasons)})', file=sys.stderr)
            continue
        assets = [entry['href'] for entry in get(f'{API}/asset/{urllib.parse.quote(nasa_id)}')['collection']['items']]
        # The large rendition is plenty for a 1080p TV and keeps the Pi's image small.
        image = next((href for size in ('~large.jpg', '~orig.jpg', '~medium.jpg') for href in assets if href.endswith(size)), None)
        if not image:
            print(f'{nasa_id}: no JPEG rendition', file=sys.stderr)
            continue
        folder = LIBRARY / 'nasa' / nasa_id
        folder.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(image.replace('http://', 'https://'), timeout=120) as response:
            (folder / 'image.jpg').write_bytes(response.read())
        meta = {
            'source': 'NASA Image and Video Library', 'nasa_id': nasa_id, 'title': data.get('title', ''),
            'date': data.get('date_created', '')[:10], 'center': data.get('center', ''),
            'credit': credit_line(data), 'page': f'https://images.nasa.gov/details/{nasa_id}', 'file': image,
            'rights': 'NASA material is generally not subject to copyright in the United States (NASA media guidelines); '
                      'acknowledge NASA as the source; no NASA insignia, no identifiable people, no implied endorsement.',
            'keywords': data.get('keywords') or [], 'description': (data.get('description') or '')[:500],
            'screened': datetime.now(timezone.utc).isoformat(timespec='seconds'),
            # A person sets this to "approved" or "rejected" after looking at the picture.
            'review': 'pending', 'tags': [], 'look_for': reasons,
        }
        (folder / 'meta.json').write_text(json.dumps(meta, indent=2, ensure_ascii=False) + '\n')
        index[nasa_id] = {key: meta[key] for key in ('title', 'credit', 'review', 'tags')}
        print(f'{nasa_id}: saved to {folder.relative_to(ROOT)}')
    index_file.write_text(json.dumps(index, indent=2, ensure_ascii=False) + '\n')


def list_library():
    index_file = LIBRARY / 'library.json'
    for nasa_id, entry in (json.loads(index_file.read_text()) if index_file.exists() else {}).items():
        print(f"{nasa_id}\t{entry['review']}\t{entry['credit']}\t{', '.join(entry['tags'])}\t{entry['title'][:60]}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    find = commands.add_parser('search')
    find.add_argument('query')
    find.add_argument('--pages', type=int, default=1)
    find.add_argument('--all', action='store_true', help='also list what the screen rejects, with reasons')
    take = commands.add_parser('fetch')
    take.add_argument('nasa_ids', nargs='+')
    commands.add_parser('list')
    args = parser.parse_args()
    if args.command == 'search':
        search(args.query, max(1, min(args.pages, 10)), args.all)
    elif args.command == 'fetch':
        fetch(args.nasa_ids)
    else:
        list_library()


if __name__ == '__main__':
    main()
