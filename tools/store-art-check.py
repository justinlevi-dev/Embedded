# Turns store-art/*-raw.png into the files to upload, and proves them against
# Apple's creative-asset specification: exact size, no alpha channel, and a
# proof image with the art safe area drawn on it.
import sys, os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'store-art')
SPEC = { 'header': ((3840,1646), (1097,493,1646,661)),
         'search': ((3840,2560), (836,765,2168,1030)) }
ok = True
for name,(size,safe) in SPEC.items():
    raw = os.path.join(ROOT, name+'-raw.png')
    im = Image.open(raw)
    if im.size != size:
        print(name, 'WRONG SIZE', im.size, 'expected', size); ok = False; continue
    rgb = Image.new('RGB', size, (5,6,13)); rgb.paste(im.convert('RGBA'), mask=im.convert('RGBA').split()[3])
    out = os.path.join(ROOT, '%s-%dx%d.png' % (name, size[0], size[1]))
    rgb.save(out, optimize=True)
    chk = Image.open(out)
    good = chk.mode == 'RGB' and chk.size == size and 'transparency' not in chk.info
    ok &= good
    print('%-7s %s  mode=%s  %.1f MB  %s' % (name, 'x'.join(map(str,chk.size)), chk.mode, os.path.getsize(out)/1e6, 'OK' if good else 'FAIL'))
    x,y,w,h = safe
    proof = rgb.copy(); d = ImageDraw.Draw(proof, 'RGBA')
    for box in ((0,0,size[0],y),(0,y+h,size[0],size[1]),(0,y,x,y+h),(x+w,y,size[0],y+h)):
        d.rectangle(box, fill=(0,0,0,110))
    d.rectangle((x,y,x+w,y+h), outline=(255,255,255,255), width=6)
    proof.thumbnail((1600,1600)); proof.save(os.path.join(ROOT, name+'-proof.png'))
    small = rgb.copy(); small.thumbnail((1600,1600)); small.save(os.path.join(ROOT, name+'-preview.png'))
    os.remove(raw)
sys.exit(0 if ok else 1)
