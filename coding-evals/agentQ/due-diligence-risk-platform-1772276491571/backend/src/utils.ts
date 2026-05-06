import { S3Client } from "@aws-sdk/client-s3";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

// Validate S3 configuration
const S3_ENDPOINT = Deno.env.get("APP_S3_ENDPOINT");
const S3_ACCESS_KEY_ID = Deno.env.get("APP_S3_ACCESS_KEY_ID");
const S3_SECRET_ACCESS_KEY = Deno.env.get("APP_S3_SECRET_ACCESS_KEY");
const BUCKET_NAME = Deno.env.get("APP_S3_BUCKET_NAME");

// Check for missing or invalid values (including "None" string)
const isValid = (value: string | undefined): boolean => {
	return (
		value !== undefined && value !== null && value !== "" && value !== "None"
	);
};

const missingVars: string[] = [];
if (!isValid(S3_ENDPOINT)) missingVars.push("APP_S3_ENDPOINT");
if (!isValid(S3_ACCESS_KEY_ID)) missingVars.push("APP_S3_ACCESS_KEY_ID");
if (!isValid(S3_SECRET_ACCESS_KEY))
	missingVars.push("APP_S3_SECRET_ACCESS_KEY");
if (!isValid(BUCKET_NAME)) missingVars.push("APP_S3_BUCKET_NAME");

if (missingVars.length > 0) {
	throw new Error(
		`Missing or invalid S3 configuration. Please set the following environment variables: ${missingVars.join(", ")}. ` +
			`Current values: APP_S3_ENDPOINT=${S3_ENDPOINT || "not set"}, ` +
			`APP_S3_ACCESS_KEY_ID=${S3_ACCESS_KEY_ID ? "set" : "not set"}, ` +
			`APP_S3_SECRET_ACCESS_KEY=${S3_SECRET_ACCESS_KEY ? "set" : "not set"}, ` +
			`APP_S3_BUCKET_NAME=${BUCKET_NAME || "not set"}`,
	);
}

const S3 = new S3Client({
	region: "auto",
	endpoint: Deno.env.get("APP_S3_ENDPOINT")!,
	credentials: {
		accessKeyId: Deno.env.get("APP_S3_ACCESS_KEY_ID")!,
		secretAccessKey: Deno.env.get("APP_S3_SECRET_ACCESS_KEY")!,
	},
});

export const getPresignedUrlForUpload = async ({ fileName, contentType }: { fileName: string; contentType: string }) => {
	const key = `${randomUUID()}-${fileName}`;

	const command = new PutObjectCommand({
		Bucket: BUCKET_NAME,
		Key: key,
		ContentType: contentType,
	});

	const presignedUrl = await getSignedUrl(S3, command, {
		expiresIn: 300,
	});

	return { url: presignedUrl, key };
};

export const getPresignedUrlForDownload = async ({ key }: { key: string }) => {
	const command = new GetObjectCommand({
		Bucket: BUCKET_NAME,
		Key: key,
	});

	const presignedUrl = await getSignedUrl(S3, command, {
		expiresIn: 300,
	});

	return { url: presignedUrl, key };
};
