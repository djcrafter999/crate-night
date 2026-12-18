# Builds content/tilesets/quay-placeholder.png: placeholder cells for Gullet Quay (crate-night:ts_quay).
# Run: python3 tools/make-quay-tiles.py content/tilesets/quay-placeholder.png
import sys
from PIL import Image, ImageDraw, ImageFont
out_path = sys.argv[1]
T = 32
font = ImageFont.load_default()
def tile(bg, label='', fg=(20,20,20,255), border=None):
    im = Image.new('RGBA', (T, T), bg)
    d = ImageDraw.Draw(im)
    if border: d.rectangle((0,0,T-1,T-1), outline=border)
    if label: d.text((T/2, T/2), label, fill=fg, font=font, anchor='mm')
    return im
def cobble():
    im = Image.new('RGBA', (T, T), (128,124,116,255))
    d = ImageDraw.Draw(im)
    for (x, y) in [(2,2),(18,2),(10,12),(26,12),(2,22),(18,22)]:
        d.rounded_rectangle((x, y, x+12, y+8), 2, outline=(104,100,94,255))
    return im
def brick():
    im = Image.new('RGBA', (T, T), (120,62,48,255))
    d = ImageDraw.Draw(im)
    for row in range(4):
        y = row * 8
        d.line((0, y, T, y), fill=(80,40,30,255))
        off = 0 if row % 2 == 0 else 8
        for x in range(off, T, 16):
            d.line((x, y, x, y + 7), fill=(80,40,30,255))
    return im
def water():
    im = Image.new('RGBA', (T, T), (36,70,98,255))
    d = ImageDraw.Draw(im)
    for y in (8, 20):
        d.arc((2, y-4, 14, y+4), 200, 340, fill=(90,140,170,255))
        d.arc((18, y+2, 30, y+10), 200, 340, fill=(90,140,170,255))
    return im
tiles = [
    cobble(),                                                   # 0 cobbles
    brick(),                                                    # 1 Customs House brick
    tile((70,45,30,255), 'DOOR', fg=(230,210,170,255), border=(40,25,15,255)),  # 2 Customs House doors (decorative)
    tile((60,60,64,255), 'LAMP', fg=(250,220,120,255)),         # 3 lamp post
    tile((120,170,220,255), 'A', border=(50,100,160,255)),      # 4 signing pad, table A
    tile((220,160,120,255), 'B', border=(160,90,50,255)),       # 5 signing pad, table B
    tile((110,75,45,255), 'TBL', fg=(240,220,180,255), border=(70,45,25,255)),  # 6 signing table
    tile((150,120,70,255), 'NB', fg=(30,20,10,255), border=(90,60,30,255)),     # 7 notice board
    tile((50,50,55,255), 'BL', fg=(220,220,220,255)),           # 8 bollard
    tile((150,110,60,255), 'CR', fg=(30,20,10,255), border=(100,70,30,255)),    # 9 stacked crates
    tile((180,160,110,255), 'RP', border=(130,110,70,255)),     # 10 coil of rope
    tile((120,90,60,255), 'BN', fg=(240,220,180,255)),          # 11 bench
    water(),                                                    # 12 water
    tile((100,96,90,255), '', border=(70,66,60,255)),           # 13 quay edge stones
]
cols = 4
rows = (len(tiles) + cols - 1) // cols
out = Image.new('RGBA', (cols*T, rows*T), (0,0,0,0))
for i, t in enumerate(tiles):
    out.paste(t, ((i % cols)*T, (i // cols)*T))
out.save(out_path)
print(len(tiles), 'tiles')
