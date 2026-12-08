# Compresses the raw renders from render-sprites.py into img/sprites/<game>/*.webp. Ball frames become one sheet.
# Usage: python tools/pack-sprites.py <raw_dir>
import glob, os, re, sys
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', 'sprites')
for game in ('volley-heads', 'soccer-random'):
    src = os.path.join(sys.argv[1], game)
    out = os.path.join(root, game)
    os.makedirs(out, exist_ok=True)
    sheets = {}
    for f in sorted(glob.glob(os.path.join(src, '*.png'))):
        name = os.path.basename(f)[:-4]
        m = re.match(r'(ball.*)_(\d\d)$', name)
        if m:
            sheets.setdefault(m.group(1), []).append(f)
            continue
        im = Image.open(f)
        if name.startswith('bg_'):
            im.convert('RGB').save(os.path.join(out, name + '.webp'), quality=78, method=6)
        else:
            im.save(os.path.join(out, name + '.webp'), quality=86, alpha_quality=92, method=6)
    for name, files in sheets.items():
        w, h = Image.open(files[0]).size
        cols = 6 if len(files) == 24 else 5
        sheet = Image.new('RGBA', (cols * w, (len(files) + cols - 1) // cols * h))
        for i, f in enumerate(files):
            sheet.paste(Image.open(f), (i % cols * w, i // cols * h))
        sheet.save(os.path.join(out, name + '.webp'), quality=84, alpha_quality=90, method=6)
    total = sum(os.path.getsize(f) for f in glob.glob(os.path.join(out, '*.webp')))
    print(game, len(glob.glob(os.path.join(out, '*.webp'))), 'files', total // 1024, 'KB')
