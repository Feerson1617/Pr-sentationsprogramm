import { berlinTime } from "./berlin-time";
import { drawList } from "./text-layout";
import { labelBox, wrapCaption, lineLabelPlacement } from "./shape-label";
import { gridTracks, cellMinimum } from "./table-layout";
import {
  vertices,effectPosition,
  arrowTip,
  connector,
  isLine,
  resolveLine,
} from "./connectors";
import { inkColor, linePath } from "./board";
import { stackItems } from "./layers";
import {formatTime,type Doc} from "./model";
import {timerCaption} from "./timer-caption";
import {displayedTableCell,statisticsColumn} from "./statistics";

// A contenteditable line break can be a BR or a new block after inline text.
function captionText(html: string) {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  let result = "";
  function visit(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      result += node.textContent ?? "";
      return;
    }
    if (node.nodeName === "BR") {
      result += "\n";
      return;
    }
    const block = ["DIV", "P", "LI"].includes(node.nodeName);
    if (block && result && !result.endsWith("\n")) result += "\n";
    const start = result.length;
    node.childNodes.forEach(visit);
    if (block && (result.length === start || !result.endsWith("\n")))
      result += "\n";
  }
  body.childNodes.forEach(visit);
  return result;
}

// Compact cover for the native catalogue. It is generated only when a file changes.
export async function cover(doc: Doc) {
  const s = doc.slides[0],
    canvas = document.createElement("canvas");
  const scale = Math.min(192 / doc.width, 128 / doc.height);
  canvas.width = Math.max(1, Math.round(doc.width * scale));
  canvas.height = Math.max(1, Math.round(doc.height * scale));
  const c = canvas.getContext("2d");
  if (!c) return "";
  c.scale(scale, scale);
  c.fillStyle = s.bg;
  c.fillRect(0, 0, doc.width, doc.height);
  const picture = async (
    asset: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fit = "cover",
    cropX = 50,
    cropY = 50,
    zoom = 1,
    view?: import("./image-crop").CropRect,
  ) => {
    const img = new Image();
    img.src = doc.media[asset];
    await img.decode();
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const ratio =
      fit === "contain"
        ? Math.min(w / img.width, h / img.height)
        : Math.max(w / img.width, h / img.height);
    const dw = fit === "fill" ? w : ratio * img.width,
      dh = fit === "fill" ? h : ratio * img.height;
    if (view)
      c.drawImage(
        img,
        x - (w * view.x) / view.w,
        y - (h * view.y) / view.h,
        w / view.w,
        h / view.h,
      );
    else
      c.drawImage(
        img,
        x + ((w - dw * zoom) * cropX) / 100,
        y + ((h - dh * zoom) * cropY) / 100,
        dw * zoom,
        dh * zoom,
      );
    c.restore();
  };
  if (s.bgAsset) await picture(s.bgAsset, 0, 0, doc.width, doc.height);
  const items = stackItems(doc, s),
    targets = new Map(items.map((it) => [it.id, it]));
  for (const element of items) {
    if (element.hidden) continue;
    const it = resolveLine(element, targets);
    c.save();
    c.globalAlpha = it.opacity;
    c.translate(it.x + it.w / 2, it.y + it.h / 2);
    c.rotate((it.rotation * Math.PI) / 180);
    c.translate(-it.w / 2, -it.h / 2);
    if (it.kind === "image" && it.asset)
      await picture(
        it.asset,
        0,
        0,
        it.w,
        it.h,
        it.fit ?? "fill",
        it.cropX,
        it.cropY,
        it.cropZoom,
        it.cropRect,
      );
    else if(it.kind==="valueSquare"||it.kind==="valueLegend")
      await (await import("./value-preview")).drawValues(c,it,doc);
    else if(it.workshop) (await import("./workshop")).drawBoard(c,it.workshop,it.w,it.h);
    else if (it.chart)
      await (
        await import("./chart-preview")
      ).drawChart(c, it, doc.design?.palette);
    else if (it.kind === "text" && /<(ul|ol|font|i|b|u)\b/i.test(it.html ?? ""))
      drawList(c, it);
    else if (it.kind === "text") {
      const html = new DOMParser().parseFromString(
        (it.html || "").replace(/<br\s*\/?>/gi, "\n"),
        "text/html",
      );
      c.fillStyle = it.color;
      c.font =
        (it.weight || 400) +
        " " +
        (it.size || 32) +
        "px " +
        JSON.stringify(it.font || "DM Sans");
      c.textBaseline = "top";
      (html.body.textContent || "")
        .split("\n")
        .forEach((line, i) =>
          c.fillText(line, 0, i * (it.size || 32) * (it.leading || 1.1), it.w),
        );
    } else if (it.kind === "ink" && it.ink) {
      const marker = it.ink.tool === "marker";
      c.scale(it.w / it.ink.width, it.h / it.ink.height);
      c.strokeStyle = inkColor(it.color, marker);
      c.lineWidth = it.strokeWidth ?? 1;
      c.lineCap = "round";
      c.lineJoin = "round";
      if (marker) {
        c.globalCompositeOperation = "darken";
        c.globalAlpha *= 0.7;
      }
      c.stroke(new Path2D(linePath(it.ink.points)));
    } else if (it.wallClock) {
      c.fillStyle="#fff"; c.fillRect(0,0,it.w,it.h);
      c.fillStyle=it.color; c.font="650 "+Math.min(it.w*.305,it.h*.78)+"px system-ui";
      c.textBaseline="middle"; c.textAlign="center";
      c.fillText(berlinTime(),it.w/2,it.h/2,it.w*.96);
    } else if (it.kind === "timer") {
      const caption=timerCaption(it.timerName,it.w,it.h,it.timerStyle?.size);
      const h=it.h-(caption?.height??0),radius=Math.min(it.w,h)*.42;
      c.strokeStyle=it.color;c.lineWidth=Math.max(.5,radius*.08);
      c.beginPath();c.arc(it.w/2,h/2,radius,0,Math.PI*2);c.stroke();
      c.fillStyle=it.color;c.font="600 "+Math.max(.5,radius*.48)+"px sans-serif";
      c.textAlign="center";c.textBaseline="middle";
      c.fillText(formatTime((it.seconds??300)*1000),it.w/2,h/2,radius*1.65);
      if(caption){
        c.fillStyle="#fff";c.fillRect(it.w*.025,h+caption.height*.05,it.w*.95,caption.height*.9);
        c.strokeStyle=it.color;c.lineWidth=Math.max(.5,it.w*.005);
        c.strokeRect(it.w*.025,h+caption.height*.05,it.w*.95,caption.height*.9);
        c.fillStyle=it.timerStyle?.color??"#243229";c.font=(it.timerStyle?.italic?"italic ":"")+(it.timerStyle?.bold===false?"400 ":"600 ")+caption.font+"px sans-serif";
        caption.lines.forEach((line,i)=>c.fillText(line,it.w/2,h+caption.height/2+(i-(caption.lines.length-1)/2)*caption.font*1.1,it.w*.9));
      }
    } else if (["app", "audio", "video", "camera"].includes(it.kind)) {
      c.fillStyle = "#e5ede6";
      c.fillRect(0, 0, it.w, it.h);
      c.fillStyle = "#25382b";
      c.font = "28px sans-serif";
      c.fillText(
        it.kind === "camera"
          ? "Dokumentenkamera"
          : (it.app?.name ?? "Anwendung"),
        8,
        36,
        it.w - 16,
      );
    } else if (it.kind === "table" && it.table) {
      const t = it.table,
        gap = it.strokeWidth ?? 0,
        rows = gridTracks(t.rows, it.h, gap, cellMinimum.rows),
        cols = gridTracks(t.cols, it.w, gap, cellMinimum.cols);
      c.fillStyle = it.stroke ?? "#ffffff";
      c.fillRect(0, 0, it.w, it.h);
      c.font =
        (it.weight ?? 400) +
        " " +
        (it.size ?? 26) +
        "px " +
        JSON.stringify(it.font);
      c.textBaseline = "top";
      rows.forEach(({ start: y, width: h }, r) => {
        cols.forEach(({ start: x, width: w }, k) => {
          const cell = t.cells[r][k];
          const vote=t.ratings?.find(e=>e.id===cell.rating);
          c.fillStyle = cell.fill ?? it.fill;
          c.fillRect(x, y, w, h);
          if(vote){c.fillStyle=vote.color+"18";c.fillRect(x,y,w,h)}
          c.save();
          c.beginPath();
          c.rect(x, y, w, h);
          c.clip();
          c.fillStyle = vote?.color??cell.color ?? it.color;
          c.font =
            (cell.italic?"italic ":"")+(cell.bold === undefined
              ? (it.weight ?? 400)
              : cell.bold
                ? 700
                : 400) +
            " " +
            (cell.size ?? it.size ?? 26) +
            "px " +
            JSON.stringify(it.font);
          c.textAlign = cell.align ?? it.align ?? "left";
          (t.ratings&&!r&&!k?t.ratings.map(e=>e.symbol+" "+e.name).join("\n"):(vote?vote.symbol+" ":"")+displayedTableCell(cell,!!it.statisticsSource&&statisticsColumn(r,k)))
            .split("\n")
            .forEach((line, n) =>
              c.fillText(
                line,
                x +
                  (c.textAlign === "center"
                    ? w / 2
                    : c.textAlign === "right"
                      ? w - 4
                      : 4),
                y + 2 + n * (cell.size ?? it.size ?? 26) * 1.15,
                Math.max(1, w - 8),
              ),
            );
          c.restore();
        });
      });
    } else if (isLine(it)) {
      const pts = vertices(it);
      c.lineWidth = it.strokeWidth || 4;
      c.strokeStyle = it.stroke || it.color;
      const draw = (p: typeof pts) => {
        c.beginPath();
        c.moveTo(p[0].x, p[0].y);
        p.slice(1).forEach((q) => c.lineTo(q.x, q.y));
        c.stroke();
      };
      draw(pts);
      if(it.connection?.effect){
        const p=effectPosition(it);c.save();c.fillStyle="#fff";c.beginPath();c.arc(p.x,p.y,13,0,Math.PI*2);c.fill();
        c.fillStyle=it.stroke||it.color;c.textAlign="center";c.textBaseline="middle";c.font="bold 22px sans-serif";c.fillText(it.connection.effect,p.x,p.y);c.restore();
      }
      const head = connector(it).head;
      for (const [side, p] of [
        ["start", pts],
        ["end", [...pts].reverse()],
      ] as const)
        if (head === side || head === "both")
          draw(
            arrowTip(
              p[0],
              p.find((q) => q.x !== p[0].x || q.y !== p[0].y) ?? p[0],
              c.lineWidth,
            ),
          );
    } else if (it.kind === "shape") {
      c.fillStyle = it.fill;
      c.fillRect(0, 0, it.w, it.h);
    }
    if (it.kind === "shape" && /<(ul|ol|font|i|b|u)\b/i.test(it.html ?? ""))
      drawList(c, it);
    else if (it.kind === "shape" && it.html) {
      const box = labelBox(it),
        size = it.size ?? 26;
      const text = captionText(it.html);
      c.font =
        (it.weight ?? 400) +
        " " +
        size +
        "px " +
        JSON.stringify(it.font ?? "DM Sans");
      await document.fonts.load(c.font, text.slice(0, 128)).catch(() => []);
      const lines = wrapCaption(
        text,
        box.w,
        (value) => c.measureText(value).width,
      );
      const lineHeight = size * (it.leading ?? 1.15),
        available = Math.max(0, box.h - lines.length * lineHeight);
      c.save();
      c.translate(box.x + box.w / 2, box.y + box.h / 2);
      if (isLine(it)) c.rotate(lineLabelPlacement(it).angle * Math.PI / 180);
      c.translate(-box.w / 2, -box.h / 2);
      c.beginPath();
      c.rect(0, 0, box.w, box.h);
      c.clip();
      c.fillStyle = it.color;
      c.textAlign = isLine(it)?"center":it.align ?? "center";
      c.textBaseline = "middle";
      const x =
        c.textAlign === "left"
          ? 0
          : c.textAlign === "right"
            ? box.w
            : box.w / 2;
      const y =
        isLine(it)?available/2:it.verticalAlign === "top"
          ? 0
          : it.verticalAlign === "bottom"
            ? available
            : available / 2;
      for (let n = 0; n < lines.length && y + n * lineHeight < box.h; n++){
        if(isLine(it)){c.strokeStyle="#fff";c.lineWidth=Math.max(1,size*.12);c.strokeText(lines[n],x,y+(n+.5)*lineHeight);}
        c.fillText(lines[n], x, y + (n + 0.5) * lineHeight);
      }
      c.restore();
    }
    c.restore();
  }
  return canvas.toDataURL("image/webp", 0.7);
}
