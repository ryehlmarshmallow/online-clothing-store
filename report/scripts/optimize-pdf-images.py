#!/usr/bin/env python3
"""Rebuild a PDF's embedded raster images at their native resolution.

The goal is to shrink a compiled report PDF *without resampling*.  Downsampling
(the usual Ghostscript /ebook trick) is what makes text inside screenshots and
diagrams soft.  Instead each image is re-encoded with the codec that suits its
content:

  * flat graphics / UI screenshots / diagrams -> indexed palette + Flate
    (lossless when the image already has <= 256 colours, visually lossless
    otherwise, and text edges keep every original pixel of geometry)
  * photographic content -> JPEG 4:4:4 at high quality (no chroma softening,
    native resolution, so UI text stays sharp)

Text, vector art, fonts, links and bookmarks are untouched: only the image
XObjects are replaced.  The original PDF is never modified.

Requirements: pikepdf, Pillow, numpy.

  python3 -m venv .venv
  .venv/bin/pip install pikepdf pillow numpy
  .venv/bin/python scripts/optimize-pdf-images.py main.pdf optimized/main-hq.pdf

Usage:
  python optimize-pdf-images.py main.pdf out.pdf
  python optimize-pdf-images.py main.pdf out.pdf --jpeg-quality 92 --report out.csv
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import os
import struct
import sys
import time

import numpy as np
from PIL import Image

try:
    import pikepdf
except ImportError:  # pragma: no cover
    sys.exit(
        "pikepdf is required:\n"
        "  python3 -m venv .venv && .venv/bin/pip install pikepdf pillow numpy"
    )


# --------------------------------------------------------------------------- #
# encoding helpers
# --------------------------------------------------------------------------- #

def _png_idat(pil_img: Image.Image) -> bytes:
    """Return the concatenated IDAT payload of a PNG encoding.

    That payload is a zlib stream of PNG-filtered rows, i.e. exactly what a PDF
    /FlateDecode stream with /Predictor 15 expects.
    """
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG", optimize=True, compress_level=9)
    data = buf.getvalue()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    off, idat, ihdr = 8, bytearray(), None
    while off < len(data):
        length = struct.unpack(">I", data[off : off + 4])[0]
        ctype = data[off + 4 : off + 8]
        if ctype == b"IHDR":
            ihdr = struct.unpack(">IIBBBBB", data[off + 8 : off + 8 + length])
        elif ctype == b"IDAT":
            idat += data[off + 8 : off + 8 + length]
        off += 12 + length
    if ihdr is None or ihdr[2] != 8 or ihdr[3] != 3:
        raise ValueError(f"unexpected PNG encoding: {ihdr}")
    return bytes(idat)


def _palette_png(indices: np.ndarray, palette: np.ndarray) -> bytes:
    h, w = indices.shape
    if palette.shape != (256, 3):
        raise ValueError(f"palette must be 256x3, got {palette.shape}")
    pil = Image.fromarray(indices.astype(np.uint8), "P")
    pil.putpalette(palette.astype(np.uint8).flatten().tolist())
    idat = _png_idat(pil)
    assert len(idat) > 0
    return idat


def encode_exact_palette(arr: np.ndarray):
    """Lossless palette encoding for images with <= 256 distinct colours."""
    h, w, _ = arr.shape
    uniq, inverse = np.unique(arr.reshape(-1, 3), axis=0, return_inverse=True)
    if len(uniq) > 256:
        raise ValueError(f"not an exact palette image ({len(uniq)} colours)")
    palette = np.zeros((256, 3), np.uint8)
    palette[: len(uniq)] = uniq
    palette[len(uniq) :] = uniq[-1]
    indices = inverse.reshape(h, w).astype(np.uint8)
    return _palette_png(indices, palette), palette, indices, len(uniq)


def encode_quantized_palette(arr: np.ndarray, colours: int = 256):
    """Median-cut palette encoding; pixel geometry is untouched."""
    h, w, _ = arr.shape
    pil = Image.fromarray(arr, "RGB")
    q = pil.quantize(colors=colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    indices = np.asarray(q)
    raw = q.getpalette()[: 256 * 3]
    palette = np.zeros((256, 3), np.uint8)
    palette.reshape(-1)[: len(raw)] = raw
    n = len(q.getcolors(256) or [])
    return _palette_png(indices, palette), palette, indices, n


def photo_fraction(arr: np.ndarray, block: int = 16, rich: int = 120) -> float:
    """Fraction of blocks that look photographic (many distinct colours).

    Text and flat UI blocks contain a handful of colours even when they are
    high-contrast; photographs contain hundreds.  This is what separates a
    screenshot with a product photo from a pure diagram.
    """
    a = arr.astype(np.uint32)
    h, w = a.shape[:2]
    bh, bw = h // block, w // block
    if bh == 0 or bw == 0:
        return 0.0
    key = (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2]
    blocks = (
        key[: bh * block, : bw * block]
        .reshape(bh, block, bw, block)
        .transpose(0, 2, 1, 3)
        .reshape(bh, bw, block * block)
    )
    blocks.sort(axis=2)
    counts = 1 + (np.diff(blocks, axis=2) != 0).sum(axis=2)
    return float((counts > rich).mean())


def encode_jpeg(arr: np.ndarray, quality: int) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(arr, "RGB").save(
        buf, format="JPEG", quality=quality, subsampling=0, optimize=True, progressive=False
    )
    return buf.getvalue()


# --------------------------------------------------------------------------- #
# PDF image helpers
# --------------------------------------------------------------------------- #

def decode_image(img) -> tuple[np.ndarray, object]:
    """Return (RGB uint8 array, base colourspace) without colour conversion.

    Indexed images are expanded through their own lookup table, so the array
    holds the same numeric samples a viewer will interpret in the base space.
    """
    w, h = int(img.Width), int(img.Height)
    cs = img.ColorSpace
    if isinstance(cs, pikepdf.Array) and str(cs[0]) == "/Indexed":
        hival = int(cs[2])
        lookup = bytes(cs[3])
        palette = np.frombuffer(lookup, np.uint8)[: (hival + 1) * 3].reshape(-1, 3)
        indices = np.frombuffer(img.read_bytes(), np.uint8).reshape(h, w)
        return palette[indices], cs[1]
    raw = img.read_bytes()
    expected = w * h * 3
    if len(raw) < expected:
        raise ValueError(f"decoded image too short: {len(raw)} < {expected}")
    return np.frombuffer(raw, np.uint8)[:expected].reshape(h, w, 3), cs


def quality_metrics(original: np.ndarray, candidate: np.ndarray) -> dict:
    diff = np.abs(original.astype(np.int16) - candidate.astype(np.int16))
    mse = float(np.mean(diff.astype(np.float64) ** 2))
    return {
        "psnr": 99.0 if mse == 0 else round(10 * math.log10(255.0 * 255.0 / mse), 2),
        "max_err": int(diff.max()),
        "mean_err": round(float(diff.mean()), 3),
    }


def apply_palette(img, data: bytes, palette: np.ndarray, base, width: int) -> None:
    img.write(
        data,
        filter=pikepdf.Name("/FlateDecode"),
        decode_parms=pikepdf.Dictionary(
            Predictor=15, Colors=1, BitsPerComponent=8, Columns=width
        ),
    )
    img.ColorSpace = pikepdf.Array(
        [pikepdf.Name("/Indexed"), base, 255, pikepdf.String(palette.tobytes())]
    )
    img.BitsPerComponent = 8
    if "/Decode" in img:
        del img.Decode


def apply_jpeg(img, data: bytes, base) -> None:
    img.write(data, filter=pikepdf.Name("/DCTDecode"))
    img.BitsPerComponent = 8
    img.ColorSpace = base
    if "/DecodeParms" in img:
        del img.DecodeParms
    if "/Decode" in img:
        del img.Decode


# --------------------------------------------------------------------------- #
# main
# --------------------------------------------------------------------------- #

def main() -> int:
    ap = argparse.ArgumentParser(
        description="Shrink a PDF by re-encoding images at native resolution.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Dependencies: pikepdf, Pillow, numpy.\n"
            "  python3 -m venv .venv && .venv/bin/pip install pikepdf pillow numpy\n"
            "  .venv/bin/python scripts/optimize-pdf-images.py main.pdf out.pdf"
        ),
    )
    ap.add_argument("input", help="source PDF (never modified)")
    ap.add_argument("output", help="destination PDF")
    ap.add_argument("--jpeg-quality", type=int, default=92,
                    help="JPEG quality for photo images (default 92)")
    ap.add_argument("--palette-colours", type=int, default=256,
                    help="palette size for flat images (default 256)")
    ap.add_argument("--photo-threshold", type=float, default=0.01,
                    help="fraction of photographic blocks that triggers JPEG (default 0.01)")
    ap.add_argument("--photo-ratio", type=float, default=1.5,
                    help="JPEG must be at most this many times the palette encoding (default 1.5)")
    ap.add_argument("--report", help="write a per-image CSV report here")
    ap.add_argument("--json", help="write a JSON summary here")
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args()

    if not os.path.isfile(args.input):
        ap.error(f"input PDF not found: {args.input}")
    if os.path.abspath(args.input) == os.path.abspath(args.output):
        ap.error("input and output must differ (the original is never modified)")

    t0 = time.time()
    pdf = pikepdf.open(args.input)
    pages = len(pdf.pages)
    # Collect unique image objects, keeping the first page they appear on.
    seen: dict[tuple[int, int], dict] = {}
    for page_number, page in enumerate(pdf.pages, start=1):
        for name, img in page.get_images().items():
            if img.objgen not in seen:
                seen[img.objgen] = {"page": page_number, "name": name, "img": img}

    rows: list[dict] = []
    totals = {"original": 0, "new": 0, "palette": 0, "jpeg": 0, "kept": 0}
    for idx, (_gen, info) in enumerate(sorted(seen.items()), start=1):
        img = info["img"]
        w, h = int(img.Width), int(img.Height)
        original_bytes = len(img.read_raw_bytes())
        totals["original"] += original_bytes
        row = {
            "page": info["page"],
            "name": info["name"],
            "width": w,
            "height": h,
            "original_bytes": original_bytes,
        }

        flt = str(img.get("/Filter", ""))
        if flt == "/DCTDecode":
            row.update(mode="keep", new_bytes=original_bytes, note="already JPEG")
        else:
            arr, base = decode_image(img)
            colours = Image.fromarray(arr, "RGB").getcolors(257)
            if colours is not None:
                data, palette, indices, n = encode_exact_palette(arr)
                decoded = palette[indices]
                mode, detail = "palette-exact", f"{n} colours (lossless)"
            else:
                pal_data, palette, indices, n = encode_quantized_palette(
                    arr, args.palette_colours
                )
                pal_decoded = palette[indices]
                jpg_data = encode_jpeg(arr, args.jpeg_quality)
                frac = photo_fraction(arr)
                row["photo_frac"] = round(frac, 4)
                if frac >= args.photo_threshold and len(jpg_data) < args.photo_ratio * len(pal_data):
                    data, decoded = jpg_data, np.asarray(
                        Image.open(io.BytesIO(jpg_data)).convert("RGB")
                    )
                    mode, detail = "jpeg", f"q{args.jpeg_quality}"
                else:
                    data, decoded = pal_data, pal_decoded
                    mode, detail = "palette", f"{n} colours"
                del pal_data, jpg_data, pal_decoded

            stats = quality_metrics(arr, decoded)
            row.update(mode=mode, new_bytes=len(data), detail=detail, **stats)
            if len(data) >= original_bytes:
                row.update(mode="keep", new_bytes=original_bytes,
                           note="re-encode not smaller")
            elif mode == "jpeg":
                apply_jpeg(img, data, base)
            else:
                apply_palette(img, data, palette, base, w)

        if row["mode"] == "keep":
            totals["kept"] += 1
            totals["new"] += original_bytes
        else:
            totals["jpeg" if row["mode"] == "jpeg" else "palette"] += 1
            totals["new"] += row["new_bytes"]
        rows.append(row)
        if not args.quiet and idx % 10 == 0:
            print(f"  {idx}/{len(seen)} images processed...", file=sys.stderr)

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    pdf.save(
        args.output,
        object_stream_mode=pikepdf.ObjectStreamMode.generate,
        compress_streams=True,
        recompress_flate=False,
    )
    pdf.close()

    size = os.path.getsize(args.output)
    src_size = os.path.getsize(args.input)
    summary = {
        "input": args.input,
        "output": args.output,
        "input_bytes": src_size,
        "output_bytes": size,
        "pages": pages,
        "images": {
            "total": len(rows),
            "palette": totals["palette"],
            "jpeg": totals["jpeg"],
            "kept": totals["kept"],
            "original_bytes": totals["original"],
            "new_bytes": totals["new"],
        },
        "elapsed_s": round(time.time() - t0, 1),
    }

    if args.report:
        fieldnames: list[str] = []
        for r in rows:
            for k in r:
                if k not in fieldnames:
                    fieldnames.append(k)
        with open(args.report, "w", newline="") as fh:
            writer = csv.DictWriter(fh, fieldnames=fieldnames, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
    if args.json:
        with open(args.json, "w") as fh:
            json.dump({"summary": summary, "images": rows}, fh, indent=2)

    if not args.quiet:
        print(
            f"{args.input}: {src_size/1048576:.2f} MiB -> {args.output}: "
            f"{size/1048576:.2f} MiB ({100*size/src_size:.1f}%), {pages} pages, "
            f"{len(rows)} images [{totals['palette']} palette, {totals['jpeg']} JPEG, "
            f"{totals['kept']} kept], {summary['elapsed_s']}s"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
