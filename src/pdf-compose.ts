import {
  PDFDocument,
  BlendMode,
  LineCapStyle,
  setLineJoin,
  LineJoinStyle,
  PDFName,
  PDFObjectCopier,
  PDFStream,
  clip,
  concatTransformationMatrix,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
} from "pdf-lib";
import type { Doc, Item, Slide } from "./model";
import { stackItems } from "./layers";
import { inkColor, linePath } from "./board";
type Layer = { print: number } | { item: Item } | { marker: Item };
export function planPrint(doc: Doc, pages: number[]) {
  const slices: Slide[] = [];
  const layers = pages.map((n) => {
    const slide = doc.slides[n],
      out: Layer[] = [];
    let slice: Slide = { ...slide, items: [], order: undefined };
    const emit = () => {
      out.push({ print: slices.length });
      slices.push(slice);
      slice = { ...slice, bg: "transparent", bgAsset: undefined, items: [] };
    };
    for (const it of stackItems(doc, slide)) {
      if (it.hidden) continue;
      if (it.pdfAsset && it.opacity === 1) {
        if (!out.length || slice.items.length) emit();
        out.push({ item: it });
      } else if (it.ink?.tool === "marker") {
        if (!out.length || slice.items.length) emit();
        out.push({ marker: it });
      } else slice.items.push(it);
    }
    if (!out.length || slice.items.length) emit();
    return out;
  });
  return { slices, layers };
}
export async function compose(
  doc: Doc,
  plan: ReturnType<typeof planPrint>,
  print: Uint8Array,
) {
  const output = await PDFDocument.create(),
    rendered = await PDFDocument.load(print);
  if (rendered.getPageCount() !== plan.slices.length)
    throw Error("Druckebenen stimmen nicht überein.");
  const sources = new Map<string, PDFDocument>();
  for (const layers of plan.layers) {
    const scale = 72 / 96,
      page = output.addPage([doc.width * scale, doc.height * scale]);
    for (const layer of layers) {
      if ("print" in layer) {
        const src = rendered.getPage(layer.print);
        if (src.node.Contents())
          page.drawPage(await output.embedPage(src), {
            x: 0,
            y: 0,
            width: page.getWidth(),
            height: page.getHeight(),
          });
        continue;
      }
      if ("marker" in layer) {
        const it = layer.marker,
          ink = it.ink!,
          angle = (-it.rotation * Math.PI) / 180;
        const c = scale * Math.cos(angle),
          s = scale * Math.sin(angle);
        const color = inkColor(it.color, true);
        const channel = (offset: number) =>
          parseInt(color.slice(offset, offset + 2), 16) / 255;
        // Blend on the actual PDF backdrop, including original text from lower layers.
        page.pushOperators(
          pushGraphicsState(),
          concatTransformationMatrix(
            c,
            s,
            -s,
            c,
            scale * (it.x + it.w / 2),
            scale * (doc.height - it.y - it.h / 2),
          ),
          concatTransformationMatrix(
            it.w / ink.width,
            0,
            0,
            it.h / ink.height,
            -it.w / 2,
            it.h / 2,
          ),
          setLineJoin(LineJoinStyle.Round),
        );
        page.drawSvgPath(linePath(ink.points), {
          x: 0,
          y: 0,
          borderColor: rgb(channel(1), channel(3), channel(5)),
          borderWidth: it.strokeWidth,
          borderOpacity: it.opacity * 0.7,
          borderLineCap: LineCapStyle.Round,
          blendMode: BlendMode.Darken,
        });
        page.pushOperators(popGraphicsState());
        continue;
      }
      const it = layer.item,
        key = it.pdfAsset!;
      let source = sources.get(key);
      if (!source) {
        source = await PDFDocument.load(doc.media[key]);
        sources.set(key, source);
      }
      const src = source.getPage(it.pdfPage! - 1);
      if (src.node.Annots()?.size()) throw Error("Spezielle PDF-Darstellung");
      const { x, y, width: w, height: h } = src.getCropBox(),
        angle = ((src.getRotation().angle % 360) + 360) % 360;
      const matrices: Record<
        number,
        [number, number, number, number, number, number]
      > = {
        0: [1, 0, 0, 1, -x, -y],
        90: [0, -1, 1, 0, -y, x + w],
        180: [-1, 0, 0, -1, x + w, y + h],
        270: [0, 1, -1, 0, y + h, -x],
      };
      if (!matrices[angle]) throw Error("Unbekannte Seitendrehung.");
      const rotated = angle === 90 || angle === 270,
        sw = rotated ? h : w,
        sh = rotated ? w : h;
      const fit =
        it.fit === "cover"
          ? Math.max(it.w / sw, it.h / sh)
          : Math.min(it.w / sw, it.h / sh);
      const dw = it.fit === "fill" ? it.w : sw * fit,
        dh = it.fit === "fill" ? it.h : sh * fit;
      const dx = ((it.w - dw) * (it.cropX ?? 50)) / 100,
        dy = (it.h - dh) * (1 - (it.cropY ?? 50) / 100);
      const rad = (-it.rotation * Math.PI) / 180,
        cos = Math.cos(rad),
        sin = Math.sin(rad);
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(
          scale * cos,
          scale * sin,
          -scale * sin,
          scale * cos,
          scale * (it.x + it.w / 2),
          scale * (doc.height - it.y - it.h / 2),
        ),
        concatTransformationMatrix(1, 0, 0, 1, -it.w / 2, -it.h / 2),
        rectangle(0, 0, it.w, it.h),
        clip(),
        endPath(),
      );
      page.drawRectangle({
        x: dx,
        y: dy,
        width: dw,
        height: dh,
        color: rgb(1, 1, 1),
      });
      if (src.node.Contents()) {
        const embedded = await output.embedPage(
          src,
          { left: x, bottom: y, right: x + w, top: y + h },
          matrices[angle],
        );
        const group = src.node.lookup(PDFName.of("Group"));
        if (group) {
          await embedded.embed();
          const stream = output.context.lookup(embedded.ref, PDFStream);
          stream.dict.set(
            PDFName.of("Group"),
            PDFObjectCopier.for(source.context, output.context).copy(group),
          );
        }
        page.drawPage(embedded, {
          x: dx,
          y: dy,
          xScale: dw / sw,
          yScale: dh / sh,
        });
      }
      page.pushOperators(popGraphicsState());
    }
  }
  output.setTitle(doc.name);
  return output.save();
}
