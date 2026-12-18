import sharp from 'sharp';
import { random } from '../js/core/generator.js';
sharp.cache(false);
export async function* variants(image, label, opts) {
    const r = random(label.seed + ':augment');
    const selected = opts?.enabled && r() < opts.probability;
    if (!selected || opts.keepOriginal) yield { image, label, ext: 'png' };
    if (!selected) return;
    const sample = ([a, b]) => a + (b - a) * r();
    for (let i = 0; i < opts.variantsPerSelectedImage; i++) {
        const a = structuredClone(label),
            { width, height } = a.page;
        a.parentId = a.sampleId;
        a.sampleId += '-aug' + i;
        const ops = (a.augmentation = {});
        let pipeline = sharp(image);
        if (r() < opts.resize.probability) {
            const scale = sample(opts.resize.scaleRange),
                w = Math.round(width * scale),
                h = Math.round(height * scale);
            pipeline = pipeline.resize(w, h, { fit: 'fill' });
            a.page.width = w;
            a.page.height = h;
            ops.scale = scale;
            for (const row of [
                ...a.annotations.lines,
                ...a.annotations.ignoredRegions,
                ...(a.annotations.rows || []),
            ])
                row.box = row.box.map((v, k) =>
                    (k < 2 ? Math.floor : Math.ceil)(k % 2 ? (v * h) / height : (v * w) / width),
                );
        }
        if (r() < opts.blur.probability) pipeline = pipeline.blur((ops.sigma = sample(opts.blur.sigmaRange)));
        const jpeg = r() < opts.jpeg.probability || !Object.keys(ops).length;
        if (jpeg)
            pipeline = pipeline.jpeg({ quality: (ops.quality = Math.round(sample(opts.jpeg.qualityRange))) });
        yield { image: await pipeline.toBuffer(), label: a, ext: jpeg ? 'jpg' : 'png' };
    }
}
export async function dhash(image) {
    const d = await sharp(image).resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer();
    let h = 0n;
    for (let i = 0; i < 72; i++) if (i % 9 !== 8) h = (h << 1n) | BigInt(d[i] > d[i + 1]);
    return h.toString(16).padStart(16, '0');
}
