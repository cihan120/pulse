import { isId } from "@/server/ids";
import { getPostImage } from "@/server/posts";

/**
 * GET /images/posts/<post id>: an uploaded post image. A post's image never
 * changes, but it is deleted with its post, so the cache lifetime is short
 * (5 minutes, also used by the image optimizer): a deleted image stops being
 * served soon after, instead of living on in caches for a year. The type is one of the raster types accepted at
 * upload; nosniff and the sandboxing CSP keep a browser from treating the
 * bytes as anything else when the URL is opened directly.
 */
export async function GET(_request: Request, ctx: RouteContext<"/images/posts/[id]">) {
  const { id } = await ctx.params;
  const image = isId(id) ? await getPostImage(id) : null;
  if (!image) {
    return new Response("Not found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.mime,
      "Content-Length": String(image.bytes.byteLength),
      "Cache-Control": "public, max-age=300, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
