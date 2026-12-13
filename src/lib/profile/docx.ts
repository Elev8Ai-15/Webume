import { Unzip, UnzipInflate } from "fflate";
import { SaxesParser } from "saxes";

// Read the Word body only. Ignore attachments, linked resources and macros.
// Stream in bounded chunks even if a ZIP header understates the inflated size.
export function readWordBody(bytes: Uint8Array) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0,
    found = false,
    complete = false,
    xml = "",
    entries = 0;
  const zip = new Unzip((file) => {
    if (++entries > 1000) throw Error("Too many archive entries");
    if (file.name !== "word/document.xml") return;
    if (found) throw Error("Ambiguous Word document");
    found = true;
    file.ondata = (error, chunk, done) => {
      if (error) throw error;
      length += chunk.length;
      if (length > 3_000_000) throw Error("Document body too large");
      xml += decoder.decode(chunk, { stream: !done });
      complete = done;
    };
    file.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 2048)
    zip.push(bytes.subarray(i, i + 2048), i + 2048 >= bytes.length);
  if (!complete) throw Error("Missing Word body");
  const parser = new SaxesParser({ xmlns: true });
  let reading = false,
    text = "";
  parser.on("doctype", () => {
    throw Error("Unsupported document type");
  });
  parser.on("opentag", (tag) => {
    reading = tag.local === "t";
    if (tag.local === "tab" || tag.local === "br") text += " ";
  });
  parser.on("text", (value) => {
    if (reading) text += value;
  });
  parser.on("closetag", (tag) => {
    reading = false;
    if (tag.local === "p") text += "\n";
  });
  parser.write(xml).close();
  return text.trim();
}
