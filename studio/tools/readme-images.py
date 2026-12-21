"""Compose the README artwork from 1280x720 client captures and Studio PNG exports."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps

source, fonts = map(Path, sys.argv[1:])
root = Path(__file__).resolve().parents[2]
dest = root / 'docs/images'
ink, panel, white, mint, gold = '#0b111a', '#152333', '#eff7fa', '#67e7bb', '#ffcf78'


def label(image, xy, text, size, color=white, bold=True, anchor='lt'):
    font = ImageFont.truetype(str(fonts / ('segoeuib.ttf' if bold else 'segoeui.ttf')), size)
    ImageDraw.Draw(image).text(xy, text, font=font, fill=color, anchor=anchor)


def card(image, tile, xy, size):
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0]-1, size[1]-1), 16, fill=255)
    image.paste(ImageOps.fit(tile, size, method=Image.Resampling.LANCZOS), xy, mask)


def portrait(path):
    # Locate the subject against the daylight sky without recolouring the capture.
    im = Image.open(path).convert('RGB')
    assert im.size == (1280, 720), path
    # Discard the one-pixel border left by window capture.
    im = im.crop((2, 2, 1278, 718))
    r, g, b = im.split()
    bounds = ImageChops.darker(r, ImageChops.darker(g, b)).point(lambda v: 255 if v < 138 else 0).getbbox()
    assert bounds and bounds[1] > 0 and bounds[3] < im.height, path
    l, t, r, b = bounds
    height = min(im.height, max(350, round(1.2 * max(b-t, (r-l)*.65))))
    width = round(height*1.55)
    x = min(im.width-width, max(0, (l+r-width)//2))
    y = min(im.height-height, max(0, (t+b-height)//2))
    return im.crop((x, y, x+width, y+height))


def cover():
    banner = Image.new('RGB', (1600, 560), ink)
    jade = Image.open(source / 'angles/jade_classic-iso.png').convert('RGB')
    jade = ImageOps.contain(jade, (1010, 560), Image.Resampling.LANCZOS)
    mask = Image.new('L', jade.size, 255)
    for x in range(140):
        ImageDraw.Draw(mask).line((x, 0, x, jade.height), fill=round(x*255/139))
    banner.paste(jade, (1600-jade.width, (560-jade.height)//2), mask)
    label(banner, (72, 80), 'IS7  /  DISPLAY ENGINE', 26, mint)
    label(banner, (65, 150), 'LeDatHPet', 104)
    label(banner, (72, 300), 'Từ khối vuông đến linh thú', 39, gold)
    label(banner, (74, 387), 'LDPet Studio    ×    Paper 1.21.11', 30, white, False)
    label(banner, (74, 477), 'JADE CLASSIC     /     154 BLOCK DISPLAYS', 21, mint)
    banner.save(dest / 'cover.png')


def collection():
    ids = [row.split()[0] for row in (source / 'names.txt').read_text(encoding='utf-8-sig').splitlines()]
    assert len(set(ids)) == len(ids) == 24
    image = Image.new('RGB', (1600, 2016), ink)
    label(image, (44, 36), '24 linh thú', 58)
    label(image, (1554, 65), 'MINECRAFT JAVA   /   1.21.11', 26, mint, anchor='rt')
    for i, name in enumerate(ids):
        with ZipFile(root / f'assets/archives/{name}.ldpet') as archive:
            model = json.loads(archive.read('model.json'))
        assert model['id'] == 'is7mc:'+name
        x, y = 40+i%4*384, 138+i//4*310
        card(image, portrait(source / f'game/{name}.png'), (x, y), (368, 237))
        label(image, (x+2, y+255), model['displayName'], 23)
        label(image, (x+365, y+257), str(len(model['parts'])), 22, gold, anchor='rt')
    image.save(dest / 'companions.png')


def views():
    strip = Image.new('RGB', (1600, 426), panel)
    for i, (angle, title) in enumerate([('front','Chính diện'), ('side','Nhìn ngang'), ('top','Từ trên')]):
        x = 24+i*524
        im = Image.open(source / f'angles/sun_tiger-{angle}.png')
        card(strip, im, (x, 24), (504, 288))
        label(strip, (x+8, 343), f'0{i+1}', 27, mint)
        label(strip, (x+68, 339), title, 32)
    strip.save(dest / 'proportions.png')


cover()
views()
collection()
