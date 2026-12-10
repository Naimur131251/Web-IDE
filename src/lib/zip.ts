import type { TreeNode } from "./workspace";

/**
 * Minimal ZIP support without a library:
 * - download: store-only ZIP writer (no compression, valid everywhere)
 * - upload: central-directory parser + DecompressionStream for deflate
 */

export interface ZipFileEntry {
  path: string;
  content: string;
}

export function flattenTree(tree: TreeNode[], prefix = ""): ZipFileEntry[] {
  const files: ZipFileEntry[] = [];
  for (const node of tree) {
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.type === "folder") files.push(...flattenTree(node.children ?? [], path));
    else files.push({ path, content: node.content ?? "" });
  }
  return files;
}

// --- ZIP writer (store only) ---

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipBlob(files: ZipFileEntry[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.path);
    const data = encoder.encode(file.content);
    const crc = crc32(data);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 filenames
    local.setUint16(8, 0, true); // store
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, data);

    const header = new DataView(new ArrayBuffer(46));
    header.setUint32(0, 0x02014b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 20, true);
    header.setUint16(8, 0x0800, true);
    header.setUint16(10, 0, true);
    header.setUint32(16, crc, true);
    header.setUint32(20, data.length, true);
    header.setUint32(24, data.length, true);
    header.setUint16(28, name.length, true);
    header.setUint32(42, offset, true);
    central.push(new Uint8Array(header.buffer), name);

    offset += 30 + name.length + data.length;
  }

  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], {
    type: "application/zip",
  });
}

export function downloadProjectZip(projectName: string, tree: TreeNode[]) {
  const blob = createZipBlob(flattenTree(tree));
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${projectName.replace(/[^\w-]+/g, "-") || "project"}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// --- ZIP reader ---

const SKIP_DIRS = ["__MACOSX/", "node_modules/", ".git/", ".next/"];
const BINARY_EXT =
  /\.(png|jpe?g|gif|webp|ico|svg|mp3|mp4|wav|ogg|pdf|zip|rar|7z|exe|dll|so|dylib|bin|woff2?|ttf|otf|eot|class|jar|pyc)$/i;
const MAX_FILES = 200;
const MAX_TOTAL_BYTES = 1_000_000;

export interface ZipImportResult {
  tree: TreeNode[];
  fileCount: number;
  skipped: number;
  firstFile: string | null;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readZipFile(file: File): Promise<ZipImportResult> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  // Find End Of Central Directory record.
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error("INVALID_ZIP");

  const entryCount = view.getUint16(eocd + 10, true);
  let pos = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries: ZipFileEntry[] = [];
  let skipped = 0;
  let totalBytes = 0;

  for (let i = 0; i < entryCount; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLength = view.getUint16(pos + 28, true);
    const extraLength = view.getUint16(pos + 30, true);
    const commentLength = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(buffer.subarray(pos + 46, pos + 46 + nameLength));
    pos += 46 + nameLength + extraLength + commentLength;

    if (
      name.endsWith("/") ||
      SKIP_DIRS.some((dir) => name.includes(dir)) ||
      BINARY_EXT.test(name)
    ) {
      if (!name.endsWith("/")) skipped++;
      continue;
    }
    if (entries.length >= MAX_FILES) {
      skipped++;
      continue;
    }

    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);

    let data: Uint8Array;
    if (method === 0) data = compressed;
    else if (method === 8) data = await inflateRaw(compressed);
    else {
      skipped++;
      continue;
    }
    totalBytes += data.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error("ZIP_TOO_LARGE");
    entries.push({ path: name.replace(/\\/g, "/"), content: decoder.decode(data) });
  }

  if (entries.length === 0) throw new Error("ZIP_EMPTY");

  // Strip a common root folder (e.g. my-project/index.html -> index.html).
  const firstSegments = new Set(entries.map((e) => e.path.split("/")[0]));
  const stripRoot =
    firstSegments.size === 1 && entries.every((e) => e.path.includes("/"));
  const files = stripRoot
    ? entries.map((e) => ({ ...e, path: e.path.split("/").slice(1).join("/") }))
    : entries;

  return {
    tree: treeFromFiles(files),
    fileCount: files.length,
    skipped,
    firstFile:
      files.find((f) => f.path === "index.html")?.path ?? files[0]?.path ?? null,
  };
}

function treeFromFiles(files: ZipFileEntry[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const file of files) {
    const parts = file.path.split("/").filter(Boolean);
    let level = root;
    for (let i = 0; i < parts.length - 1; i++) {
      let folder = level.find((n) => n.type === "folder" && n.name === parts[i]);
      if (!folder) {
        folder = { name: parts[i], type: "folder", children: [] };
        level.push(folder);
      }
      level = folder.children as TreeNode[];
    }
    level.push({ name: parts[parts.length - 1], type: "file", content: file.content });
  }
  return root;
}
