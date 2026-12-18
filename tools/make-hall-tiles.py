# Builds content/tilesets/hall-placeholder.png from the template's placeholder sheet.
# Run: python3 tools/make-hall-tiles.py content/tilesets/placeholder-tileset.png content/tilesets/hall-placeholder.png
import sys
from PIL import Image, ImageDraw, ImageFont
src = Image.open(sys.argv[1]).convert('RGBA')
out_path = sys.argv[2]
T = 32
def cell(i):
    c = i % 4; r = i // 4
    return src.crop((c*T, r*T, c*T+T, r*T+T))
font = ImageFont.load_default()
def tile(bg, label, fg=(20,20,20,255), border=None):
    im = Image.new('RGBA', (T, T), bg)
    d = ImageDraw.Draw(im)
    if border: d.rectangle((0,0,T-1,T-1), outline=border)
    d.text((T/2, T/2), label, fill=fg, font=font, anchor='mm')
    return im
def brick():
    im = Image.new('RGBA', (T, T), (70,62,72,255))
    d = ImageDraw.Draw(im)
    for row in range(4):
        y = row * 8
        d.line((0, y, T, y), fill=(45,40,48,255))
        off = 0 if row % 2 == 0 else 8
        for x in range(off, T, 16):
            d.line((x, y, x, y + 7), fill=(45,40,48,255))
    return im
tiles = [
    tile((168,160,142,255), '', border=(150,142,124,255)),  # 0 floor (plain, so maps read)
    brick(),                                            # 1 brick wall
    tile((150,105,60,255), 'ST', border=(110,75,40,255)),   # 2 stage floor
    tile((90,60,35,255), 'RL', fg=(240,220,180,255), border=(60,40,20,255)),  # 3 rail
    tile((200,170,60,255), 'PAD', border=(130,100,20,255)), # 4 booth pad
    tile((120,110,100,255), 'BK', fg=(230,230,230,255)),    # 5 booth back
    tile((95,95,105,255), 'PL', fg=(230,230,230,255), border=(50,50,60,255)), # 6 plinth
    tile((110,70,40,255), 'CT', fg=(240,220,180,255), border=(70,45,25,255)), # 7 pawn counter
    tile((60,90,70,255), 'TB', fg=(230,240,230,255), border=(30,60,40,255)),  # 8 collector table
    tile((210,190,120,255), 'PW', border=(150,120,50,255)), # 9 pawn tile
    tile((150,200,160,255), 'CO', border=(80,140,90,255)),  # 10 collector tile
    tile((120,170,220,255), 'SIGN', border=(50,100,160,255)),# 11 signing pad (M1-M2; unused since M3)
    cell(7),                                            # 12 door, closed
    tile((40,30,22,255), 'OPEN', fg=(240,220,180,255), border=(120,90,50,255)),  # 13 door, open (Closing, M3)
]
cols = 4
rows = (len(tiles) + cols - 1) // cols
out = Image.new('RGBA', (cols*T, rows*T), (0,0,0,0))
for i, t in enumerate(tiles):
    out.paste(t, ((i % cols)*T, (i // cols)*T))
out.save(out_path)
print(len(tiles), 'tiles')
