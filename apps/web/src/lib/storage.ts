import { AwsClient } from "aws4fetch";

import { isStorageConfigured, loadWebEnv, type WebEnv } from "./env";

/** Minimal S3 client for the private photo bucket. All access goes through the app server. */
export function createStorage(env: WebEnv) {
  if (!isStorageConfigured(env) || !env.ENDPOINT || !env.BUCKET) return null;
  const client = new AwsClient({
    accessKeyId: env.ACCESS_KEY_ID ?? "",
    secretAccessKey: env.SECRET_ACCESS_KEY ?? "",
    region: env.REGION,
    service: "s3",
  });
  const endpoint = new URL(env.ENDPOINT);
  const bucket = env.BUCKET;

  function urlFor(key: string): string {
    const path = key.split("/").map(encodeURIComponent).join("/");
    if (env.BUCKET_URL_STYLE === "virtual") {
      return `${endpoint.protocol}//${bucket}.${endpoint.host}/${path}`;
    }
    return `${endpoint.origin}/${encodeURIComponent(bucket)}/${path}`;
  }

  async function check(response: Response, action: string): Promise<Response> {
    if (response.ok) return response;
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    throw new Error(`Bucket ${action} failed (${response.status}): ${detail}`);
  }

  return {
    async put(key: string, body: Uint8Array<ArrayBuffer>, contentType: string) {
      await check(
        await client.fetch(urlFor(key), {
          method: "PUT",
          body,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(body.byteLength),
          },
        }),
        "upload",
      );
    },
    /** The object's body stream, or null if it does not exist. */
    async get(key: string): Promise<ReadableStream<Uint8Array> | null> {
      const response = await client.fetch(urlFor(key), { method: "GET" });
      if (response.status === 404) return null;
      return (await check(response, "download")).body;
    },
    async remove(key: string) {
      const response = await client.fetch(urlFor(key), { method: "DELETE" });
      if (response.status !== 404) await check(response, "delete");
    },
  };
}

export type Storage = NonNullable<ReturnType<typeof createStorage>>;

export function getStorage(): Storage | null {
  return createStorage(loadWebEnv());
}
