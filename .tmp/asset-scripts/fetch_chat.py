"""Fetch scene photographs into isolated download directories, then validate and install."""
import argparse
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import tempfile
import urllib.request
from PIL import Image, ImageOps, ImageDraw

PHOTOS = [
    ('night-desk.jpg', 'https://images.unsplash.com/photo-1741259712563-15c865bf8e9a?w=800&h=600&fit=crop', 'https://unsplash.com/photos/cozy-nighttime-setup-with-tea-and-lamp-LJc_SkvgNis', 'Unsplash License'),
    ('window-rain.jpg', 'https://images.unsplash.com/photo-1780764818552-ec80ed39f841?w=800&h=600&fit=crop', 'https://unsplash.com/photos/blurry-city-lights-through-a-wet-window-at-night-H8R6aIW_OdE', 'Unsplash License'),
    ('misty-hill-road.jpg', 'https://images.unsplash.com/photo-1485236715568-ddc5ee6ca227?w=800&h=600&fit=crop', 'https://unsplash.com/photos/road-through-foggy-forest-in-lyndhurst-7CME6Wlgrdk', 'Unsplash License'),
    ('old-gate-sign.jpg', 'https://images.unsplash.com/photo-1759206642747-7301e862dee6?w=800&h=600&fit=crop', 'https://unsplash.com/photos/dark-wrought-iron-gate-in-front-of-a-dense-forest-jSwwaCcSZ0Y', 'Unsplash License'),
]

def fetch(item, staging, destination):
    name, url, page, license_name = item
    folder = Path(tempfile.mkdtemp(prefix=Path(name).stem + '-', dir=staging))
    request = urllib.request.Request(url, headers={'User-Agent': 'MeiluSceneAssetFetcher/1.0'})
    with urllib.request.urlopen(request, timeout=25) as response:
        status = response.status
        data = response.read()
    if status != 200 or not data:
        raise RuntimeError(f'{name}: HTTP {status}, {len(data)} bytes')
    (folder / 'original.jpg').write_bytes(data)
    image = Image.open(io.BytesIO(data)); image.load()
    image = ImageOps.fit(image.convert('RGB'), (400, 300))
    image.save(destination / name, 'JPEG', quality=91, optimize=True)
    output = (destination / name).read_bytes()
    return {'spec': name, 'source': {'page_url': page, 'image_url': url, 'license': license_name, 'license_url': 'https://unsplash.com/license' if license_name.startswith('Unsplash') else 'https://www.pexels.com/license/'}, 'http_status': status, 'checks': {'width': 400, 'height': 300, 'bytes': len(output), 'sha256': hashlib.sha256(output).hexdigest()}, 'changes': 'Centre crop and resize to 400 × 300. Source license is not CC0.'}

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('destination'); parser.add_argument('staging'); args = parser.parse_args()
    destination = Path(args.destination); destination.mkdir(parents=True, exist_ok=True)
    staging = Path(args.staging); staging.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        records = list(executor.map(lambda item: fetch(item, staging, destination), PHOTOS))
    (destination / 'sources.json').write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    sheet = Image.new('RGB', (800, 648), 'white'); draw = ImageDraw.Draw(sheet)
    for index, (name, *_) in enumerate(PHOTOS):
        x, y = (index % 2) * 400, (index // 2) * 324
        sheet.paste(Image.open(destination / name), (x, y)); draw.text((x + 8, y + 303), name, fill='black')
    sheet.save(staging / 'contact-sheet.jpg')
    print(json.dumps(records, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
