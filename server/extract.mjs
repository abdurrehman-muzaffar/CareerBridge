import { parentPort, workerData } from "node:worker_threads";
const buffer = Buffer.from(workerData);
async function extract() {
  if (buffer.subarray(0, 4).toString() === "%PDF") {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdf = await getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      isEvalSupported: false,
    }).promise;
    if (pdf.numPages > 15) throw Error("Limit your CV to 15 pages.");
    let text = "";
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const { items } = await page.getTextContent();
      let y = -1;
      for (const item of items) {
        if (!item.str) continue;
        text += (Math.abs(y - item.transform[5]) > 3 ? "\n" : " ") + item.str;
        y = item.transform[5];
      }
      text += "\n";
    }
    return text;
  }
  if (buffer.subarray(0, 2).toString() === "PK") {
    const mammoth = await import("mammoth");
    return (await mammoth.extractRawText({ buffer })).value;
  }
  if (buffer.includes(0)) throw Error("Unsupported format");
  return buffer.toString("utf8");
}
parentPort.postMessage(await extract());
