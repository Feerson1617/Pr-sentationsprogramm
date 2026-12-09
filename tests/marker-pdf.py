"""Compare the original worksheet with the same text under two highlighter strokes."""
import sys
import fitz

source, exported = (fitz.open(name) for name in sys.argv[1:])
area = fitz.Rect(125, 163, 472, 172)
original = source[0].get_pixmap(clip=area)
result = exported[-1].get_pixmap(clip=area)
assert (original.width, original.height) == (result.width, result.height)
dark = marked = retained = 0
for y in range(original.height):
    for x in range(original.width):
        before, after = original.pixel(x, y), result.pixel(x, y)
        if max(before) < 92:
            dark += 1
            retained += max(after) < 115
        elif min(before) > 245 and after[0] - after[2] > 28:
            marked += 1
assert dark > 150 and marked > 300, (dark, marked)
assert retained / dark > .95, (retained, dark)
print(f"PDF-Marker: {retained}/{dark} dunkle Schriftpixel erhalten, {marked} helle Hintergrundpixel markiert.")
