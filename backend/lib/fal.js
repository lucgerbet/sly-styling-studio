// Talks to fal.ai's queue REST API directly (same simple pattern for every model):
// POST https://queue.fal.run/{model} to submit, GET .../requests/{id}/status to poll,
// GET .../requests/{id} for the final result. Auth via "Authorization: Key $FAL_KEY".
//
// Model used: fal-ai/gemini-25-flash-image/edit ("Nano Banana") — takes an ARRAY of
// reference images (image_urls) + a prompt describing how to combine them. This is the
// one that actually supports combining a design photo + a fabric photo (or several SKU
// photos + a mannequin photo for Looks) in a single call — unlike Higgsfield's Soul
// Reference endpoint, which only accepts one reference image.
const QUEUE_BASE = 'https://queue.fal.run';
const MODEL = 'fal-ai/gemini-25-flash-image/edit';
const POLL_INTERVAL_MS = 3000;
const MAX_POLL_TIME_MS = 5 * 60 * 1000;

export function isConfigured() {
  return Boolean(process.env.FAL_KEY && process.env.PUBLIC_BASE_URL);
}

function authHeaders() {
  return {
    Authorization: `Key ${process.env.FAL_KEY}`,
    'Content-Type': 'application/json',
  };
}

// filenameToUrl: turn an uploads/ filename into a URL fal.ai's servers can fetch —
// requires this backend to be reachable from the internet (i.e. the deployed instance,
// not localhost). PUBLIC_BASE_URL must be set to that reachable origin.
export function filenameToUrl(filename) {
  return `${process.env.PUBLIC_BASE_URL}/api/uploads/${filename}`;
}

async function pollUntilDone(statusUrl, resultUrl) {
  const startTime = Date.now();
  while (true) {
    if (Date.now() - startTime > MAX_POLL_TIME_MS) {
      throw new Error('fal.ai generation timed out while polling for a result');
    }
    const res = await fetch(statusUrl, { headers: authHeaders() });
    if (!res.ok) throw new Error(`fal.ai status check failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    if (data.status === 'COMPLETED') {
      const resultRes = await fetch(resultUrl, { headers: authHeaders() });
      if (!resultRes.ok) throw new Error(`fal.ai result fetch failed: ${resultRes.status} ${await resultRes.text()}`);
      return resultRes.json();
    }
    if (data.status !== 'IN_QUEUE' && data.status !== 'IN_PROGRESS') {
      throw new Error(`fal.ai generation failed: ${JSON.stringify(data)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

// imageUrls: ordered array of reference image URLs (design + fabric, or mannequin + garments).
// prompt: instruction describing how to combine/edit them.
export async function generateImage({ imageUrls, prompt, aspectRatio = '3:4' }) {
  if (!isConfigured()) {
    throw new Error('fal.ai not configured — set FAL_KEY and PUBLIC_BASE_URL in backend/.env');
  }

  const submitRes = await fetch(`${QUEUE_BASE}/${MODEL}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ prompt, image_urls: imageUrls, aspect_ratio: aspectRatio }),
  });
  if (!submitRes.ok) {
    throw new Error(`fal.ai request failed: ${submitRes.status} ${await submitRes.text()}`);
  }
  const submitted = await submitRes.json();

  const result = await pollUntilDone(submitted.status_url, submitted.response_url);
  const resultUrl = result.images?.[0]?.url;
  if (!resultUrl) throw new Error('fal.ai returned no result image URL');

  const imageRes = await fetch(resultUrl);
  if (!imageRes.ok) throw new Error(`Failed to download generated image: ${imageRes.status}`);
  return Buffer.from(await imageRes.arrayBuffer());
}
