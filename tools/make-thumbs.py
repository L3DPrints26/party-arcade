# Small tile pictures for the hub, made from previews/<id>-cover.png. Run after tools/make-previews.ps1.
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'previews')
os.makedirs(os.path.join(root, 'thumbs'), exist_ok=True)
for f in glob.glob(os.path.join(root, '*-cover.png')):
    name = os.path.basename(f)[:-len('-cover.png')]
    Image.open(f).convert('RGB').resize((384, 384), Image.LANCZOS).save(os.path.join(root, 'thumbs', name + '.jpg'), quality=84, optimize=True, progressive=True)
