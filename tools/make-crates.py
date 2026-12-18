# Placeholder crate sprites: idle and two crack frames, small and large.
# Run: python3 tools/make-crates.py content/sprites
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
T = 32
def crate(size, frame):
    im = Image.new('RGBA', (T, T), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    w = 18 if size == 'small' else 28
    h = 14 if size == 'small' else 22
    x0 = (T - w) // 2; y0 = T - h - 1
    wood = (176, 120, 64, 255); dark = (110, 70, 35, 255)
    if frame == 0:
        d.rectangle((x0, y0, x0 + w - 1, y0 + h - 1), fill=wood, outline=dark)
        d.line((x0, y0, x0 + w - 1, y0 + h - 1), fill=dark)
        d.line((x0 + w - 1, y0, x0, y0 + h - 1), fill=dark)
    else:
        lift = 4 * frame
        d.rectangle((x0, y0 + 3, x0 + w - 1, y0 + h - 1), fill=wood, outline=dark)
        d.rectangle((x0 - frame, y0 - lift, x0 + w - 1 + frame, y0 - lift + 2), fill=wood, outline=dark)
        d.rectangle((x0 + 2, y0 + 3, x0 + w - 3, y0 + 5), fill=(40, 25, 10, 255))
        for i in range(frame * 2):
            sx = x0 + (i * 7) % w; sy = y0 - 2 - (i * 5) % (lift + 2)
            d.point((sx, sy), fill=(230, 200, 140, 255))
    return im
for size in ('small', 'large'):
    sheet = Image.new('RGBA', (T * 3, T), (0, 0, 0, 0))
    for f in range(3):
        sheet.paste(crate(size, f), (f * T, 0))
    sheet.save(f'{out}/placeholder-crate-{size}.png')
