import { fonts, layout, sectionTitles, entryHeading } from "../src/resume.js";
import PDFDocument from "pdfkit";
import { Document, Packer, TextRun, Paragraph, BorderStyle } from "docx";
import { Worker } from "node:worker_threads";
export function extract(buffer) {
  return new Promise((resolve, reject) => {
    const task = new Worker(new URL("./extract.mjs", import.meta.url), {
      workerData: buffer,
      resourceLimits: { maxOldGenerationSizeMb: 256 },
    });
    const timer = setTimeout(() => {
      task.terminate();
      reject(Error("Timeout"));
    }, 18000);
    task.on("message", (text) => {
      clearTimeout(timer);
      resolve(text.trim().slice(0, 45000));
      task.terminate();
    });
    task.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}
export function blocks(cv, theme, formatting) {
  const style = layout(theme, formatting),
    list = [];
  const line = (text, size, bold, ink, space, extra = {}) => {
    if (text?.trim())
      list.push({ text: text.trim(), size, bold, ink, space, ...extra });
  };
  const head = { center: style.center, keep: true };
  line(cv.name, style.name, true, "151D2D", 0, { ...head, bar: style.bar });
  line(cv.role, 13, true, style.accent, 2, head);
  line(
    [cv.email, cv.phone, cv.location, cv.links]
      .filter((v) => v?.trim())
      .join("  |  "),
    9.5,
    false,
    "3E4B61",
    3,
    head,
  );
  for (const k of style.order) {
    if (!cv[k]?.trim()) continue;
    line(
      sectionTitles[k].toUpperCase(),
      style.heading,
      true,
      style.accent,
      6 + style.gap * 2,
      { rule: true, keep: true },
    );
    for (const item of cv[k].split("\n")) {
      const text = item.trim().replace(/^[-*•]\s*/, "•  ");
      const strong = entryHeading(k, item);
      line(text, style.body, strong, "222D3E", style.gap + (strong ? 3 : 0), {
        keep: strong,
        bullet: text.startsWith("•"),
      });
    }
  }
  return list;
}
export async function exportCV(
  cv,
  theme,
  format,
  formatting = {},
  onPage = () => {},
) {
  const style = layout(theme, formatting),
    list = blocks(cv, theme, formatting);
  const { margin, width: pageWidth, height } = style;
  const width = pageWidth - margin * 2;
  const rule = {
    color: style.accent,
    size: 6,
    style: BorderStyle.SINGLE,
    space: 3,
  };
  if (format === "docx") {
    const children = list.map(
      (b) =>
        new Paragraph({
          spacing: {
            before: Math.round(b.space * 20),
            after: b.rule ? 95 : 32,
            line: style.gap === 1 ? 245 : 262,
          },
          alignment: b.center ? "center" : "left",
          keepNext: !!b.keep,
          keepLines: b.text.length < 400,
          widowControl: true,
          indent: b.bullet ? { left: 275, hanging: 275 } : undefined,
          border: b.rule
            ? { bottom: rule }
            : b.bar
              ? { top: { ...rule, size: 22, space: 6 } }
              : undefined,
          children: [
            new TextRun({
              text: b.text,
              font: style.font,
              size: Math.round(b.size * 2),
              bold: b.bold,
              color: b.ink,
            }),
          ],
        }),
    );
    const m = margin * 20;
    return Packer.toBuffer(
      new Document({
        sections: [
          {
            properties: {
              page: {
                size: {
                  width: Math.round(pageWidth * 20),
                  height: Math.round(height * 20),
                },
                margin: { top: m, bottom: m, right: m, left: m },
              },
            },
            children,
          },
        ],
      }),
    );
  }
  const pdf = new PDFDocument({
    size: [pageWidth, height],
    margin,
    info: { Title: cv.name + " CV" },
  });
  onPage();
  pdf.on("pageAdded", onPage);
  const chunks = [];
  const result = new Promise((resolve, reject) => {
    pdf.on("data", (d) => chunks.push(d));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  for (const weight of [400, 700])
    pdf.registerFont(
      "w" + weight,
      "node_modules/@fontsource/" +
        fonts[style.font] +
        "/files/" +
        fonts[style.font] +
        "-latin-" +
        weight +
        "-normal.woff",
    );
  const font = (b) =>
    pdf
      .font(b.bold ? "w700" : "w400")
      .fontSize(b.size)
      .fillColor("#" + b.ink);
  const opts = (b) => ({
    width: width - (b.bullet ? 13 : 0),
    lineGap: style.gap === 1 ? 0 : 1,
    align: b.center ? "center" : "left",
  });
  const heights = list.map(
    (b) =>
      b.space +
      font(b).heightOfString(
        b.bullet ? b.text.slice(1).trim() : b.text,
        opts(b),
      ) +
      (b.rule ? 4 : 0) +
      (b.bar ? 10 : 0),
  );
  const stripe = (stroke, y) =>
    pdf
      .moveTo(margin, y)
      .lineTo(pageWidth - margin, y)
      .lineWidth(stroke)
      .strokeColor("#" + style.accent)
      .stroke();
  for (const [i, b] of list.entries()) {
    let required = heights[i];
    for (let j = i; list[j]?.keep && list[j + 1]; j++)
      required += Math.min(90, heights[j + 1]);
    if (
      pdf.y > margin + 1 &&
      pdf.y + Math.min(required, height - 2 * margin) > height - margin
    )
      pdf.addPage();
    if (b.bar) {
      stripe(3, pdf.y);
      pdf.y += 10;
    }
    pdf.y += b.space;
    font(b);
    const y = pdf.y;
    if (b.bullet) pdf.text("•", margin, y, { lineBreak: false });
    pdf.text(
      b.bullet ? b.text.slice(1).trim() : b.text,
      margin + (b.bullet ? 13 : 0),
      y,
      opts(b),
    );
    if (b.rule) {
      stripe(0.65, pdf.y);
      pdf.y += 4;
    }
  }
  pdf.end();
  return result;
}

// Measure actual parsed output, separately from the heuristic writing score.
export async function inspectExport(cv, buffer, pages = 0) {
  const text = await extract(buffer);
  const comparable = (t) =>
    t
      .normalize("NFKC")
      .toLowerCase()
      .replace(/^\s*[-*•]\s*/gm, "")
      .replace(/[\s•\u00ad\u200b]/gu, "");
  const parsed = comparable(text);
  const fields = Object.entries(cv).filter(([k, v]) => v.trim());
  const missing = fields
    .filter(([k, v]) => !parsed.includes(comparable(v)))
    .map(([k]) => sectionTitles[k] || k);
  return { pages, text, fields: fields.length, missing };
}
