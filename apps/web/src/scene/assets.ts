import {
  ClampToEdgeWrapping,
  Data3DTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  RGFormat,
  Texture,
} from "three";
import { at } from "./math.ts";

async function get(url: string, signal: AbortSignal): Promise<Response> {
  const answer = await fetch(url, { signal });
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  return answer;
}

/** A picture whose numbers are used as they are: no colour management, no premultiplied alpha. */
const picture = async (url: string, signal: AbortSignal): Promise<ImageBitmap> =>
  createImageBitmap(await (await get(url, signal)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });

/** A material that repeats: its slope in red and green, its tone in blue. */
export async function surface(url: string, sharpness: number, signal: AbortSignal): Promise<Texture> {
  const texture = new Texture(await picture(url, signal));
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = sharpness;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

interface Atlas {
  /** Points of the volume along x, y and z. */
  size: readonly [number, number, number];
  /** How many slices lie side by side. */
  columns: number;
  /** A second channel, stored to the right of the first. */
  channels: 1 | 2;
  repeat: boolean;
}

/** A volume whose slices are laid out as tiles in one grey picture. */
export async function volume(url: string, atlas: Atlas, signal: AbortSignal): Promise<Data3DTexture> {
  const image = await picture(url, signal);
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("no 2D canvas");
  context.drawImage(image, 0, 0);
  image.close();
  const { size, columns, channels, repeat } = atlas;
  const [nx, ny, nz] = size;
  const data = new Uint8Array(nx * ny * nz * channels);
  for (let row = 0; row * columns < nz; row++) {
    const pixels = context.getImageData(0, row * ny, canvas.width, ny).data;
    for (let column = 0; column < columns; column++) {
      const slice = (row * columns + column) * nx * ny * channels;
      for (let y = 0; y < ny; y++) {
        for (let c = 0; c < channels; c++) {
          const from = (y * canvas.width + (c * columns + column) * nx) * 4;
          const to = slice + y * nx * channels + c;
          for (let x = 0; x < nx; x++) data[to + x * channels] = at(pixels, from + x * 4);
        }
      }
    }
    // Let the page breathe between two rows of slices.
    await new Promise((resume) => setTimeout(resume));
    signal.throwIfAborted();
  }
  const texture = new Data3DTexture(data, nx, ny, nz);
  texture.format = channels === 1 ? RedFormat : RGFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.wrapS = texture.wrapT = texture.wrapR = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Reads a packed model. Each column of numbers is stored as the differences between neighbours, because small numbers
 * compress well. Big ones keep all their low bytes first and their high bytes after.
 */
export class Columns {
  private place = 0;
  private readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  /** The counts at the start of the file. */
  counts(many: number): number[] {
    const view = new DataView(this.bytes.buffer, this.bytes.byteOffset + this.place, many * 4);
    this.place += many * 4;
    return Array.from({ length: many }, (_, i) => view.getUint32(i * 4, true));
  }

  /** Bytes as they are. */
  raw(count: number): Uint8Array {
    this.place += count;
    return this.bytes.subarray(this.place - count, this.place);
  }

  /** Small whole numbers, -128 to 127. */
  small(count: number): Int8Array {
    const from = this.raw(count);
    const out = new Int8Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) {
      value += at(from, i);
      out[i] = value;
    }
    return out;
  }

  /** Whole numbers of up to 16 bits, before differences are taken. */
  words(count: number): Uint16Array {
    const low = this.raw(count);
    const high = this.raw(count);
    return Uint16Array.from({ length: count }, (_, i) => at(low, i) | (at(high, i) << 8));
  }

  /** Whole numbers with a sign, times `scale`. */
  numbers(count: number, scale: number): Float32Array {
    const from = this.words(count);
    const out = new Float32Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) {
      const code = at(from, i);
      value += (code >>> 1) ^ -(code & 1);
      out[i] = value * scale;
    }
    return out;
  }
}

/** Fetches a packed model. The browser unpacks the gzip itself. */
export async function model(url: string, signal: AbortSignal): Promise<Columns> {
  const { body } = await get(url, signal);
  if (!body) throw new Error(`${url} is empty`);
  const unpacked = body.pipeThrough(new DecompressionStream("gzip"));
  return new Columns(new Uint8Array(await new Response(unpacked).arrayBuffer()));
}
