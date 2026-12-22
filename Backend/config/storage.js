import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedClient = null;
let cachedConfigKey = "";

/**
 * Reads S3-compatible configuration supporting BOTH:
 *  - Neon Object Storage default env vars (AWS_ENDPOINT_URL_S3 / AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_REGION)
 *  - Generic S3 / Cloudflare R2 env vars (S3_ENDPOINT / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY / S3_REGION)
 */
export const getStorageConfig = () => {
  const endpoint =
    process.env.AWS_ENDPOINT_URL_S3 ||
    process.env.AWS_ENDPOINT_URL ||
    process.env.S3_ENDPOINT ||
    "";
  const region = process.env.AWS_REGION || process.env.S3_REGION || "auto";
  const accessKeyId =
    process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || "";
  const secretAccessKey =
    process.env.AWS_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY || "";
  const bucket =
    process.env.S3_BUCKET ||
    process.env.NEON_STORAGE_BUCKET ||
    process.env.AWS_S3_BUCKET ||
    "storage";

  return { endpoint, region, accessKeyId, secretAccessKey, bucket };
};

export const isStorageConfigured = () => {
  const { endpoint, accessKeyId, secretAccessKey, bucket } = getStorageConfig();
  return Boolean(endpoint && accessKeyId && secretAccessKey && bucket);
};

export const getBucketName = () => getStorageConfig().bucket;

const getClient = () => {
  const cfg = getStorageConfig();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey) {
    const err = new Error(
      "Object storage is not configured. Set AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and S3_BUCKET in Backend/.env."
    );
    err.status = 503;
    throw err;
  }

  const configKey = `${cfg.endpoint}|${cfg.region}|${cfg.accessKeyId}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      // Required by Neon Object Storage (matches Neon's S3 client snippet)
      forcePathStyle: true,
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
};

/** Upload a buffer to the private S3-compatible bucket. */
export const uploadObject = async ({ key, buffer, contentType, originalName }) => {
  const client = getClient();
  const bucket = getBucketName();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      Metadata: originalName
        ? { "original-name": encodeURIComponent(String(originalName).slice(0, 200)) }
        : undefined,
    })
  );

  return { bucket, key };
};

/** Generate a short-lived signed URL for viewing or downloading a private object. */
export const getSignedObjectUrl = async ({
  key,
  bucket,
  expiresIn = 3600,
  download = false,
  filename,
}) => {
  const client = getClient();
  const safeName = filename
    ? String(filename).replace(/[^a-zA-Z0-9._-]/g, "_")
    : "file";

  const command = new GetObjectCommand({
    Bucket: bucket || getBucketName(),
    Key: key,
    ...(download
      ? { ResponseContentDisposition: `attachment; filename="${safeName}"` }
      : {}),
  });

  return getSignedUrl(client, command, { expiresIn });
};

/** Delete an object from the private S3-compatible bucket. */
export const deleteObject = async ({ key, bucket }) => {
  const client = getClient();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket || getBucketName(),
      Key: key,
    })
  );
};

