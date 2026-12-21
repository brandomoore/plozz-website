// Workers Static Assets ignores Range. Safari probes MP4s with bytes=0-1.
export async function serveVideo(request, assets) {
  const range = request.headers.get("Range");
  const validator = request.headers.get("If-Range");
  const upstream = new Request(request);
  upstream.headers.delete("Range");
  upstream.headers.delete("If-Range");
  const asset = await assets.fetch(upstream);
  if (asset.status !== 200 || !asset.headers.get("Content-Type")?.startsWith("video/mp4")) return asset;

  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  const full = () => new Response(asset.body, { headers });
  if (request.method !== "GET" || !range) return full();
  if (validator && (validator.startsWith("W/") ||
      (validator !== headers.get("ETag") && validator !== headers.get("Last-Modified")))) return full();

  // Ignore malformed or multipart requests rather than serving an incorrect slice.
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2])) return full();
  const [, first, last] = match;
  if (first && last && Number(last) < Number(first)) return full();

  // Only short, size-limited preview clips live under /videos/.
  const bytes = await asset.arrayBuffer();
  const size = bytes.byteLength;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  if (start >= size) {
    return new Response(null, { status: 416, headers: {
      "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes", "Cache-Control": "no-store",
    } });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(new Uint8Array(bytes, start, end - start + 1), { status: 206, headers });
}
