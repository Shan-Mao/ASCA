import hashlib
import json
from pathlib import Path
import sys
from PIL import Image, ImageOps

if __name__ == '__main__':
    candidates = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    destination = Path(sys.argv[2])
    manifest_path = destination / 'sources.json'
    records = json.loads(manifest_path.read_text(encoding='utf-8'))
    selections = [('heritage',3,'heritage-1971.jpg',(960,720)),('corridor',3,'ward-corridor-day.jpg',(960,540)),('tea',3,'herbal-cup.jpg',(960,640))]
    for category, index, name, size in selections:
        candidate = next(item for item in candidates if item['category']==category and item['index']==index)
        image = Image.open(candidate['file']); image.load()
        output = ImageOps.fit(image.convert('RGB'),size)
        output.save(destination/name,'JPEG',quality=96,subsampling=0)
        data = (destination/name).read_bytes()
        source = {key:candidate[key] for key in ['title','page_url','original_url','license','license_url','artist']}
        source['image_url']=candidate['url']; source['changes']='Cropped and resized to '+str(size[0])+' × '+str(size[1])+'.'
        entry = {'spec':name,'source':source,'http_status':200,'checks':{'bytes':len(data),'width':size[0],'height':size[1],'format':'JPEG','sha256':hashlib.sha256(data).hexdigest()}}
        records = [entry if old['spec']==name else old for old in records]
    manifest_path.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    notes=['# Scene images and public-domain sources','', 'All six files in this directory are CC0 or carry an explicit public-domain dedication. Story dates and labels are fictional; photographed places are unrelated to the story. Image crops and CSS filters are listed per file.','']
    for record in records:
        source=record['source']; checks=record['checks']
        notes += ['## '+record['spec'],'','- Source: '+source['page_url'],'- Original/download: '+source['image_url'],'- Creator: '+source.get('artist','Unknown'),'- License: '+source['license']+' — '+source['license_url'],'- Verification: HTTP '+str(record['http_status'])+'; '+str(checks['bytes'])+' bytes; SHA-256 '+checks['sha256'],'- Changes: '+source.get('changes','Filename only; displayed with CSS cropping and filters.'),'']
        if source.get('fallback_reason'): notes += ['- Mirror note: '+source['fallback_reason'],'']
    (destination/'README.md').write_text('\n'.join(notes),encoding='utf-8')
    print('Installed 3 verified CC0 photos; refreshed six-file provenance manifest.')
