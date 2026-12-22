/** Takes words from the page and turns them into paint. */
import { CanvasTexture, LinearMipmapLinearFilter, NoColorSpace, RedFormat } from "three";

interface Line {
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Words {
  lines: Line[];
  style: Pick<CSSStyleDeclaration, "direction" | "fontFamily" | "fontSize" | "fontWeight" | "letterSpacing">;
}

/** The words of an element, line by line, where the page shows them. `scrolled` is how far that is below its place. */
export function read(element: Element, scrolled = 0): Words {
  const lines: Line[] = [];
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    for (const word of (node.nodeValue ?? "").matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const box = range.getBoundingClientRect();
      const top = box.top - scrolled;
      const line = lines.at(-1);
      if (line && Math.abs(line.top - top) < box.height * 0.4) {
        line.text += ` ${word[0]}`;
        line.left = Math.min(line.left, box.left);
        line.right = Math.max(line.right, box.right);
      } else {
        lines.push({ text: word[0], left: box.left, top, right: box.right, bottom: top + box.height });
      }
    }
  }
  return { lines, style: getComputedStyle(element) };
}

/** A picture of the words, with the box it covers on the page. */
export function letter({ lines, style }: Words, sharpness: number) {
  const size = Number.parseFloat(style.fontSize);
  const room = size * 0.12;
  const box = {
    left: Math.min(...lines.map((line) => line.left)) - room,
    top: Math.min(...lines.map((line) => line.top)) - room,
    right: Math.max(...lines.map((line) => line.right)) + room,
    bottom: Math.max(...lines.map((line) => line.bottom)) + room,
  };
  const [width, height] = [box.right - box.left, box.bottom - box.top];
  const scale = Math.min(3, 3600 / width, 2400 / height, Math.max(2, devicePixelRatio * 1.4));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no 2D canvas");
  // White on solid black, so that the red channel is how much of a point the letters cover.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(scale, scale);
  context.fillStyle = "#fff";
  context.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
  context.direction = style.direction === "rtl" ? "rtl" : "ltr";
  context.textAlign = "left";
  if ("letterSpacing" in context) context.letterSpacing = style.letterSpacing;
  for (const line of lines) {
    const measured = context.measureText(line.text);
    const [up, down] = [measured.fontBoundingBoxAscent, measured.fontBoundingBoxDescent];
    // Makes up for small differences between how a page and a canvas set the same words.
    const stretch = (line.right - line.left) / Math.max(1, measured.width);
    context.save();
    context.translate(line.left - box.left, line.top - box.top + (line.bottom - line.top - up - down) / 2 + up);
    context.scale(Math.abs(stretch - 1) < 0.12 ? stretch : 1, 1);
    context.fillText(line.text, 0, 0);
    context.restore();
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = NoColorSpace;
  picture.format = RedFormat;
  picture.anisotropy = sharpness;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  return { picture, box };
}
