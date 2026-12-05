/**
 * Size a remote Unsplash photo for the box it fills: a crop at 1x and 2x for `srcSet`.
 * Local dish photos (public/foods/*.webp, ~800px wide) are already sized and pass through.
 */
export function sizedImage(url: string, width: number, height: number): { src: string; srcSet?: string } {
  if (!url.startsWith("https://images.unsplash.com/")) {
    return { src: url };
  }

  const at = (scale: number) => {
    const sized = new URL(url);
    sized.searchParams.set("w", String(Math.round(width * scale)));
    sized.searchParams.set("h", String(Math.round(height * scale)));
    sized.searchParams.set("fit", "crop");
    sized.searchParams.set("q", "75");
    sized.searchParams.set("auto", "format");
    return sized.toString();
  };

  return { src: at(2), srcSet: `${at(1)} 1x, ${at(2)} 2x` };
}
