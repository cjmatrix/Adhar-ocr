import sharp from 'sharp'

export async function preprocessForOcr(imageBuffer) {
  return sharp(imageBuffer)
    .rotate()
    .resize({ width: 1600, kernel: sharp.kernel.lanczos3 })
    .extend({
      top: 20,
      bottom: 20,
      left: 20,
      right: 20,
      background: { r: 255, g: 255, b: 255 },
    })
    .grayscale()
    .normalize()
    .sharpen({ sigma: 1.0 })
    .toColourspace('b-w')
    .png()
    .toBuffer()
}
