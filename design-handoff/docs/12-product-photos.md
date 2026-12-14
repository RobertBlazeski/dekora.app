# 12 · Product photos

Dekora's photos are real Instagram photos: gardens, walls, hands, a car sometimes. **They are shown exactly as they are.**

- **No cutouts.** Automatic outlining misses wrapping edges and fails on clear balloons.
- **No AI redraws.** They change lettering, rose counts and colours, so customers would get something different from what they saw.
- **No colour grade.** We tested one; it greyed out blue and green products, and the owner chose the original colours.

What makes the photos sit calmly in the ivory/burgundy UI is the frame and the owner's crop (the existing pan + zoom cropper). See `photos/examples/shop-grid-real-photos.jpg` for the approved look. That image shows an earlier test with a grade; build it with the photos ungraded.

---

## 1. Frame (frontend)

| Place | Ratio | Radius | Frame |
|---|---|---|---|
| Shop grid / top picks / suggested | 4:5 | 20px image inside a 28px card, 12px padding | card `#FFFDF9`, 2px border `#E8DCD2` |
| Product page gallery | 4:5 | 28px | none (sits on paper) |
| Hero | 4:5 on phone, 5:4 on desktop | 32px | none |
| Bag sheet / order detail thumbs | 1:1 | 14px | 1px `#E8DCD2` |

- **Every product photo is cropped at 4:5 once, by the owner, and shown at 4:5 everywhere.** In the prototype, `Shop.dc.html` uses 3:4. Use 4:5 there instead, so the owner's crop is never re-cropped. The only exception is the 1:1 thumbs, which take a centre square of the 4:5 photo.
- Use `object-fit: cover` (as a safety net only; the file is already 4:5).
- Never letterbox, and never mix ratios in one grid.
- Use `<img loading="lazy" decoding="async">` with a `#F3E3DE` (blush) placeholder background while loading.

## 2. Cropping (owner panel): keep the existing cropper

The old admin already has the right tool: `frontend/projects/admin-app/src/app/components/image-cropper/` and `image-upload/`.

- **How it works:**
  - The owner pans by dragging and zooms with a slider (1×–3×), inside a frame with the exact display ratio.
  - It never allows gaps (the base scale covers the frame).
  - It exports the crop on a canvas at a 1200px long edge.
- **Keep its logic. Restyle it** to the new design:
  - a rounded frame with a blush backdrop;
  - a burgundy slider thumb;
  - "Cancel" (outline) and "Use photo" (burgundy) buttons, each at least 44px tall.
- **Changes:**
  1. **Product photos:** set `[aspectRatio]="4 / 5"` (today they use the default 1:1). The home banner keeps its own ratio.
  2. **Phone:**
     - Add pinch-to-zoom and two-finger pan with Pointer Events, alongside the slider.
     - Set `touch-action: none` on the frame.
     - The frame fills the screen width.
  3. **Show the result live** as it will look in the shop: a small card preview next to the frame (phone: under it).
  4. **Keep the original upload** so re-cropping is lossless. Today `UploadsController` keeps only the cropped file, so "Crop" on an existing photo re-crops an already-cropped image. Store the original and re-open the cropper on it.
- It opens automatically after each upload. In the wizard Photos step, the existing "Crop" button on every photo re-opens it (`06-owner-screens.md`, step 1).

## 3. Upload processing (backend)

- Use **SixLabors.ImageSharp**. Call `AutoOrient()` first, then strip metadata.
- Keep the **original** file, plus the **cropped** 4:5 file from the cropper.
- From the cropped file, make WebP at quality 85 (1200px long edge) and a 600px thumbnail.
- No colour changes of any kind.

## 4. Existing photos

Existing product photos were cropped 1:1. Write a one-off admin list, "Photos to re-crop": it shows every product whose photos are not 4:5, with a "Crop" button on each, so the owner can redo them at 4:5. Until re-cropped, they show with `object-fit: cover` and are centred.

## 5. Guidance shown to the owner (Photos step, small help card)

- Shoot new products against a plain wall in daylight, with no hand if possible.
- Fill most of the frame with the product.
- Portrait photos only. Landscape photos are accepted but warned: "This will be cropped a lot."
