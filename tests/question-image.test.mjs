import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { prepareQuestionImage } from '../lib/prepare-question-image.ts';
import { MAX_IMAGE_BYTES } from '../lib/question-image.ts';

test('question uploads are resized to WebP and invalid images are rejected', async () => {
  for (const format of ['png', 'jpeg', 'webp']) {
    const bytes = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: 'white' } })
      .toFormat(format).toBuffer();
    const output = await prepareQuestionImage(new File([bytes], 'image.' + format));
    const meta = await sharp(output).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['webp', 2000, 1000]);
  }
  assert.equal(await prepareQuestionImage(new File(['fake'], 'fake.png', { type: 'image/png' })), null);
  assert.equal(await prepareQuestionImage(new File([Buffer.alloc(MAX_IMAGE_BYTES + 1)], 'large.png')), null);
});
