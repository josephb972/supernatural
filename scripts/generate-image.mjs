#!/usr/bin/env node
// Generate an image with a Gemini image model (Nano Banana) and save it to disk.
//
// Usage:
//   node scripts/generate-image.mjs --prompt "..." --out assets/body/neutral-front.png \
//     [--model gemini-2.5-flash-image] [--ref path/to/reference.png] [--aspect 2:3]
//
// The key is read from GEMINI_API_KEY (never from the repo, never printed).
// Build-time tool only: the app itself never calls any image service.

import { Buffer } from 'node:buffer';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, extname } from 'node:path';
import { parseArgs } from 'node:util';

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const { values } = parseArgs({
  options: {
    prompt: { type: 'string' },
    out: { type: 'string' },
    model: { type: 'string', default: 'gemini-2.5-flash-image' },
    ref: { type: 'string', multiple: true },
    aspect: { type: 'string', default: '2:3' },
  },
});

if (!values.prompt || !values.out) {
  console.error('Need --prompt and --out. See the header of this file.');
  process.exit(2);
}
const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error('GEMINI_API_KEY is not set in this environment.');
  process.exit(2);
}

const parts = [{ text: values.prompt }];
for (const path of values.ref ?? []) {
  const mime = MIME[extname(path).toLowerCase()];
  if (!mime) throw new Error(`Unsupported reference image type: ${path}`);
  parts.push({ inlineData: { mimeType: mime, data: (await readFile(path)).toString('base64') } });
}

const url = `https://generativelanguage.googleapis.com/v1beta/models/${values.model}:generateContent`;
const res = await fetch(url, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
  body: JSON.stringify({
    contents: [{ parts }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: values.aspect },
    },
  }),
});

if (!res.ok) {
  // Print only the status and Google's message, never the request (it carries the key).
  const body = await res.json().catch(() => ({}));
  console.error(`Gemini API error ${res.status}: ${body?.error?.message ?? 'no message'}`);
  process.exit(1);
}

const json = await res.json();
const img = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
if (!img) {
  console.error('No image in the response (the model may have declined the prompt).');
  process.exit(1);
}

await mkdir(dirname(values.out), { recursive: true });
await writeFile(values.out, Buffer.from(img.inlineData.data, 'base64'));
console.log(`Saved ${values.out} (${img.inlineData.mimeType})`);
