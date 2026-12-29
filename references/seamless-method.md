# The seamless panorama method (where it comes from)

A popular Canva tutorial shows the manual version:
1. Instagram posts are 1080 px wide (1080x1350 for 4:5, 1080x1080 square).
2. Multiply by the number of slides: 4 slides = a 4320x1350 custom canvas.
3. Add column guides: 4 columns, gap 0, margin 0, so the cuts are visible while designing.
4. Design across the guides, letting photos overlap into the next column on purpose: that is what
   makes the swipe feel continuous.
5. Split with an "Image Splitter" app (1 row, N columns), place each piece on its own 1080x1350 page,
   and download only those pages as PNG.

This skill does steps 2-5 in code: the cut is exact to the pixel (no scaling, no gaps), it checks the
result by gluing the slides back together and comparing every pixel, and it shows a preview strip and a
seam contact sheet. Made a wide design in Canva anyway? `node panorama.mjs --canvas design.png --slides 4`.
