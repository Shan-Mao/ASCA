import concurrent.futures
import io
import json
from pathlib import Path
import sys
import tempfile
import urllib.parse
import urllib.request
from PIL import Image, ImageOps, ImageDraw

QUERIES = {
    'heritage': 'brick hospital incategory:CC-Zero',
    'corridor': 'hospital corridor incategory:CC-Zero',
    'tea': 'glass tea cup incategory:CC-Zero',
}
HEADERS = {'User-Agent': 'MeiluAssetResearch/1.0 (static interactive fiction assets)'}

def request(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as response:
        if response.status != 200: raise ValueError(response.status)
        return response.read()

def search(category, query, staging):
    folder = Path(tempfile.mkdtemp(prefix=category + '-', dir=staging))
    params = {'action':'query', 'format':'json', 'generator':'search', 'gsrsearch': query, 'gsrnamespace':6, 'gsrlimit':5, 'prop':'imageinfo', 'iiprop':'url|extmetadata', 'iiurlwidth':960}
    raw = request('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params))
    (folder / 'response.json').write_bytes(raw)
    pages = sorted(json.loads(raw).get('query', {}).get('pages', {}).values(), key=lambda p:p.get('index',999))
    records = []
    for index, page in enumerate(pages):
        info = page['imageinfo'][0]; metadata = info.get('extmetadata', {})
        license_name = metadata.get('LicenseShortName',{}).get('value','')
        if license_name != 'CC0': continue
        records.append({'category':category,'index':index,'title':page['title'],'page_url':info['descriptionurl'],'url':info.get('thumburl', info['url']),'original_url':info['url'],'license':license_name,'license_url':metadata.get('LicenseUrl',{}).get('value',''),'artist':metadata.get('Artist',{}).get('value',''),'folder':str(folder)})
    return records

def photo(record):
    try:
        folder = Path(tempfile.mkdtemp(prefix='image-',dir=record['folder']))
        data = request(record['url']); (folder / 'original.jpg').write_bytes(data)
        image = Image.open(io.BytesIO(data)); image.load(); record['file'] = str(folder / 'original.jpg');
        return record, ImageOps.fit(image.convert('RGB'),(280,210))
    except Exception as error:
        print(record['title'], str(error), file=sys.stderr); return record, None

if __name__ == '__main__':
    staging = Path(sys.argv[1]); staging.mkdir(parents=True,exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        records = [r for batch in pool.map(lambda item:search(*item,staging),QUERIES.items()) for r in batch]
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool: results = list(pool.map(photo,records))
    sheet = Image.new('RGB',(1400,720),'white'); draw = ImageDraw.Draw(sheet)
    categories = list(QUERIES)
    for record,image in results:
        x = record['index']*280; y = categories.index(record['category'])*240
        if image: sheet.paste(image,(x,y))
        draw.text((x+5,y+212),record['category']+'-'+str(record['index']),fill='black')
    sheet.save(staging/'cc0-contact-sheet.jpg')
    (staging/'candidates.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps([{k:r[k] for k in ('category','index','title','license','file') if k in r} for r in records],ensure_ascii=False,indent=2))
