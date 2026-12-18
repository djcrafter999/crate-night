# Placeholder figure sheet: the template character tinted per figure, 2 idle frames each
# (the second one pixel lower). Run: python3 tools/make-figures.py content/sprites
import sys
from PIL import Image, ImageOps
out = sys.argv[1]
T = 32
base = Image.open(f'{out}/placeholder-character.png').convert('RGBA').crop((0, 0, T, T))
FIGURES = [
    ('vole', (150, 40, 40)), ('penhallow', (120, 90, 50)), ('harrow', (40, 40, 60)),
    ('oyelaran', (130, 60, 150)), ('minnow', (60, 150, 160)), ('pell', (90, 110, 80)),
    ('rook', (160, 130, 60)), ('sal', (200, 80, 120)), ('tobias', (100, 100, 100)),
]
def tint(im, color):
    grey = ImageOps.grayscale(im)
    col = ImageOps.colorize(grey, black=(10, 10, 10), white=color, mid=tuple(min(255, c + 60) for c in color))
    col = col.convert('RGBA'); col.putalpha(im.getchannel('A'))
    return col
sheet = Image.new('RGBA', (T * 2, T * len(FIGURES)), (0, 0, 0, 0))
for row, (_, color) in enumerate(FIGURES):
    f = tint(base, color)
    sheet.paste(f, (0, row * T))
    sheet.paste(f.crop((0, 0, T, T - 1)), (T, row * T + 1))
sheet.save(f'{out}/placeholder-figures.png')
print(' '.join(n for n, _ in FIGURES))
