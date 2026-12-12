import sys
import fitz

doc = fitz.open(sys.argv[1])
assert len(doc) == 2
first, second = [page.get_pixmap() for page in doc]
dark = retained = marked = 0
for y in range(150, 195):
    for x in range(265, 553):
        original, output = first.pixel(x,y), second.pixel(x,y)
        if max(original) < 90:
            dark += 1
            retained += max(output) < 115
        elif min(original) > 242 and max(output)-min(output) > 12:
            marked += 1
assert dark > 300 and retained > dark*.96 and marked > 300, (dark,retained,marked)
assert sum('/Darken' in doc.xref_object(i) for i in range(1,doc.xref_length())) >= 1
print(f"Nativer Export zweier Folio-Seiten ohne importierte PDF-Ebene: {retained}/{dark} dunkle Schriftpixel erhalten, {marked} markierte helle Pixel, PDF-Mischmethode Darken.")
