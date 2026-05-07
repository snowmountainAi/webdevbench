// QwikBuild Platform API client - Platform utilities and AI features
// LLM DONT EDIT THIS FILE.
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import {
	APP_ID,
	getOAuthUrl,
	PLATFORM_AI_BASE_URL,
	PRESIGNED_UPLOAD_URL,
	PLATFORM_IS_ADMIN_URL,
	PLATFORM_LEADS_URL,
	PLATFORM_BASE,
	PRESIGNED_DOWNLOAD_URL,
} from "@/constants";

const RECAPTCHA_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

export const getPresignedUrlForUpload = async ({
	fileName,
	contentType,
	jwt,
}: {
	fileName: string;
	contentType: string;
	jwt: string;
}) => {
	const response = await fetch(PRESIGNED_UPLOAD_URL, {
		method: "POST",
		body: JSON.stringify({ fileName, contentType }),
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${jwt}`,
		},
	});

	const { url, key } = await response.json();
	return { url, key };
};

export const getPresignedUrlForDownload = async ({
	key,
	jwt,
}: {
	key: string;
	jwt: string;
}) => {
	const downloadUrl = new URL(PRESIGNED_DOWNLOAD_URL);
	downloadUrl.searchParams.set("key", key);

	const response = await fetch(downloadUrl.toString(), {
		method: "GET",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${jwt}`,
		},
	});

	const { url } = await response.json();
	return url;
};

// Create lead with reCAPTCHA (for contact forms, quote requests)
export async function createLead(data: object) {
	if (!window.grecaptcha) throw new Error("reCAPTCHA not loaded");
	const token = await window.grecaptcha.enterprise.execute(RECAPTCHA_KEY, {
		action: "submit",
	});
	const res = await fetch(PLATFORM_LEADS_URL, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			...data,
			recaptchaToken: token,
			siteKey: RECAPTCHA_KEY,
		}),
	});
	if (!res.ok) throw new Error("Failed to create lead");
	return res.json();
}

/**
 * Generates AI text from a text prompt
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for AI generation
 * @returns {Promise<string>} Generated text response
 */
export const generateAiTextFromText = async ({ jwt, prompt }) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!prompt) {
		throw new Error("Prompt is required");
	}

	const google = createGoogleGenerativeAI({
		apiKey: jwt,
		baseURL: PLATFORM_AI_BASE_URL,
	});

	const { text } = await generateText({
		model: google("gemini-2.5-flash"),
		providerOptions: {
			google: { responseModalities: ["TEXT"] },
		},
		prompt,
		tools: {
			url_context: google.tools.urlContext({}),
			google_search: google.tools.googleSearch({}),
		},
	});

	return text;
};

/**
 * Generates AI text from an image and text prompt
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for AI generation
 * @param {File} image - Image file to analyze
 * @returns {Promise<string|null>} Generated text response or null
 */
export const generateAiTextFromImage = async ({ jwt, prompt, image }) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!image || !prompt) {
		throw new Error("Image and prompt are required");
	}

	if (!image.type.startsWith("image/")) {
		throw new Error("Please select a valid image file.");
	}

	if (image.size > 5 * 1024 * 1024) {
		throw new Error("Image size must be less than 5 MB.");
	}

	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: uploadUrl, key } = await getPresignedUrlForUpload({
		jwt: jwt,
		fileName: `image-${Date.now()}.${image.type.split("/")[1]}`,
		contentType: image.type,
	});

	// Upload the file
	const uploadResponse = await fetch(uploadUrl, {
		method: "PUT",
		body: image,
		headers: {
			"Content-Type": image.type,
		},
	});

	if (!uploadResponse.ok) {
		throw new Error("Failed to upload image");
	}

	// Get the public URL for the uploaded image
	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: imageUrl } = await getPresignedUrlForDownload({ key });

	const google = createGoogleGenerativeAI({
		apiKey: jwt,
		baseURL: PLATFORM_AI_BASE_URL,
	});

	const result = await generateText({
		model: google("gemini-2.5-flash"),
		providerOptions: {
			google: { responseModalities: ["TEXT"] },
		},
		messages: [
			{
				role: "user",
				content: [
					{
						type: "text",
						text: prompt,
					},
					{
						type: "image",
						image: imageUrl,
					},
				],
			},
		],
	});

	const text = result.steps[0].content[0].text;
	if (text) {
		return text;
	}

	return null;
};

/**
 * Generates AI text from a PDF file and text prompt
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for AI generation
 * @param {File} pdfFile - PDF file to analyze
 * @returns {Promise<string|null>} Generated text response or null
 */
export const generateAiTextFromPdf = async ({ jwt, prompt, pdfFile }) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!pdfFile || !prompt) {
		throw new Error("PDF file and prompt are required");
	}

	if (!pdfFile.type.startsWith("application/pdf")) {
		throw new Error("Please select a valid PDF file.");
	}

	if (pdfFile.size > 5 * 1024 * 1024) {
		throw new Error("Pdf file size must be less than 5 MB.");
	}

	// Extract file extension from filename or default to "pdf"
	const pdfExtension = pdfFile.name?.split(".").pop()?.toLowerCase() || "pdf";

	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: uploadUrl, key } = await getPresignedUrlForUpload({
		jwt: jwt,
		fileName: `pdf-${Date.now()}.${pdfExtension}`,
		contentType: pdfFile.type,
	});

	// Upload the file
	const uploadResponse = await fetch(uploadUrl, {
		method: "PUT",
		body: pdfFile,
		headers: {
			"Content-Type": pdfFile.type,
		},
	});

	if (!uploadResponse.ok) {
		throw new Error("Failed to upload PDF");
	}

	// Get the public URL for the uploaded pdf
	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: pdfUrl } = await getPresignedUrlForDownload({ key });

	const google = createGoogleGenerativeAI({
		apiKey: jwt,
		baseURL: PLATFORM_AI_BASE_URL,
	});

	const result = await generateText({
		model: google("gemini-2.5-flash"),
		providerOptions: {
			google: { responseModalities: ["TEXT"] },
		},
		messages: [
			{
				role: "user",
				content: [
					{
						type: "text",
						text: prompt,
					},
					{
						type: "file",
						data: pdfUrl,
						mediaType: "application/pdf",
					},
				],
			},
		],
	});

	const text = result.steps[0].content[0].text;
	if (text) {
		return text;
	}

	return null;
};

/**
 * Generates AI image from a text prompt
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for image generation
 * @returns {Promise<string|null>} Generated image as data URL or null
 */
export const generateAiImageFromText = async ({ jwt, prompt }) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!prompt) {
		throw new Error("Prompt is required");
	}
	const google = createGoogleGenerativeAI({
		apiKey: jwt,
		baseURL: PLATFORM_AI_BASE_URL,
	});

	const result = await generateText({
		model: google("gemini-2.5-flash-image"),
		providerOptions: {
			google: { responseModalities: ["IMAGE"] },
		},
		prompt,
	});

	// Find the image file in the response
	const step = result.steps?.[0];
	const imagePart = step?.content?.find((c) => c.type === "file");

	if (imagePart?.file?.base64Data && imagePart?.file?.mediaType) {
		const mediaType = imagePart?.file?.mediaType;
		const base64Data = imagePart?.file?.base64Data;

		// Construct the data URL string
		return `data:${mediaType};base64,${base64Data}`;
	}

	return null;
};

/**
 * Generates AI image from an existing image and text prompt
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for image generation
 * @param {File} image - Source image file
 * @returns {Promise<string|null>} Generated image as data URL or null
 */
export const generateAiImageFromImage = async ({ jwt, prompt, image }) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!prompt || !image) {
		throw new Error("Prompt and image are required");
	}

	if (!image.type.startsWith("image/")) {
		throw new Error("Please select a valid image file.");
	}

	if (image.size > 5 * 1024 * 1024) {
		throw new Error("Image size must be less than 5 MB.");
	}

	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: uploadUrl, key } = await getPresignedUrlForUpload({
		jwt: jwt,
		fileName: `image-${Date.now()}.${image.type.split("/")[1]}`,
		contentType: image.type,
	});

	// Upload the file
	const uploadResponse = await fetch(uploadUrl, {
		method: "PUT",
		body: image,
		headers: {
			"Content-Type": image.type,
		},
	});

	if (!uploadResponse.ok) {
		throw new Error("Failed to upload image");
	}

	// Get the public URL for the uploaded image
	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: imageUrl } = await getPresignedUrlForDownload({ key });

	const google = createGoogleGenerativeAI({
		apiKey: jwt,
		baseURL: PLATFORM_AI_BASE_URL,
	});

	const result = await generateText({
		model: google("gemini-2.5-flash-image"),
		providerOptions: {
			google: { responseModalities: ["IMAGE"] },
		},
		messages: [
			{
				role: "user",
				content: [
					{
						type: "text",
						text: prompt,
					},
					{
						type: "image",
						image: imageUrl,
					},
				],
			},
		],
	});

	// Find the image file in the response
	const step = result.steps?.[0];
	const imagePart = step?.content?.find((c) => c.type === "file");

	if (imagePart?.file?.base64Data && imagePart?.file?.mediaType) {
		const mediaType = imagePart?.file?.mediaType;
		const base64Data = imagePart?.file?.base64Data;

		// Construct the data URL string
		return `data:${mediaType};base64,${base64Data}`;
	}

	return null;
};

/**
 * Generates AI text from an Audio file and text prompt
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for AI generation
 * @param {File} audioFile - Audio file to analyze
 * @returns {Promise<string|null>} Generated text response or null
 */
export const generateAiTextFromAudio = async ({ jwt, prompt, audioFile }) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!audioFile || !prompt) {
		throw new Error("Audio file and prompt are required");
	}

	// Validate file type for audio (common formats Gemini supports: mp3, wav, mpeg, ogg, flac, webm, etc.)
	if (!audioFile.type.startsWith("audio/")) {
		throw new Error("Please select a valid audio file.");
	}

	if (audioFile.size > 10 * 1024 * 1024) {
		// Set 10 MB limit (adjust as needed)
		throw new Error("Audio file size must be less than 10 MB.");
	}

	// Extract file extension from filename or derive from MIME type
	let audioExtension = audioFile.name?.split(".").pop()?.toLowerCase();
	if (!audioExtension || audioExtension === audioFile.name) {
		// Fallback: derive from MIME type (e.g., "audio/mpeg" -> "mp3", "audio/wav" -> "wav")
		const mimeSubtype = audioFile.type.split("/")[1];
		const mimeToExt = {
			mpeg: "mp3",
			"x-mpeg": "mp3",
			wav: "wav",
			ogg: "ogg",
			flac: "flac",
			webm: "webm",
			aac: "aac",
		};
		audioExtension = mimeToExt[mimeSubtype] || mimeSubtype || "mp3";
	}

	// This function needs to be implemented in backend and frontend. The bucket is R2.
	// Get presigned upload URL
	const { url: uploadUrl, key } = await getPresignedUrlForUpload({
		jwt: jwt,
		fileName: `audio-${Date.now()}.${audioExtension}`,
		contentType: audioFile.type,
	});

	// Upload the audio file
	const uploadResponse = await fetch(uploadUrl, {
		method: "PUT",
		body: audioFile,
		headers: {
			"Content-Type": audioFile.type,
		},
	});

	if (!uploadResponse.ok) {
		throw new Error("Failed to upload audio");
	}

	// Get the public URL for the uploaded audio
	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: audioUrl } = await getPresignedUrlForDownload({ key });

	const google = createGoogleGenerativeAI({
		apiKey: jwt,
		baseURL: PLATFORM_AI_BASE_URL,
	});

	const result = await generateText({
		model: google("gemini-2.5-flash"),
		providerOptions: {
			google: { responseModalities: ["TEXT"] },
		},
		messages: [
			{
				role: "user",
				content: [
					{
						type: "text",
						text: prompt,
					},
					{
						type: "file",
						data: audioUrl,
						mediaType: audioFile.type, // e.g., "audio/mpeg", "audio/wav"
					},
				],
			},
		],
	});

	const text = result.steps[0].content[0]?.text;
	if (text) {
		return text;
	}

	return null;
};

/**
 * Converts a data URL to a File object
 * @param {string} dataUrl - Data URL string (e.g., "data:image/png;base64,...")
 * @param {string} fileName - Optional filename (defaults to generated name)
 * @returns {File} File object
 */
function dataUrlToFile(dataUrl, fileName = null) {
	if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
		throw new Error("Invalid data URL format");
	}

	const [header, base64Data] = dataUrl.split(",");
	const mimeMatch = header.match(/data:([^;]+)/);
	const mimeType = mimeMatch?.[1] || "application/octet-stream";

	// Decode base64 to binary
	const byteCharacters = atob(base64Data);
	const byteNumbers = new Array(byteCharacters.length);
	for (let i = 0; i < byteCharacters.length; i++) {
		byteNumbers[i] = byteCharacters.charCodeAt(i);
	}
	const byteArray = new Uint8Array(byteNumbers);
	const blob = new Blob([byteArray], { type: mimeType });

	// Generate filename if not provided
	if (!fileName) {
		const extension = mimeType.split("/")[1] || "bin";
		fileName = `file-${Date.now()}.${extension}`;
	}

	return new File([blob], fileName, { type: mimeType });
}

/**
 * Saves a data URL (from AI generation) to storage bucket
 * ⚠️ CRITICAL: Use this to save AI-generated files to storage, NOT to database
 * @param {string} jwt - Authentication token
 * @param {string} dataUrl - Data URL from AI generation (e.g., from generateAiImageFromText)
 * @param {string} fileName - Optional filename (defaults to generated name based on MIME type)
 * @returns {Promise<{key: string, mimeType: string}>} Storage key and MIME type. Save ONLY the key to database.
 * @example
 * // Generate AI image
 * const dataUrl = await generateAiImageFromText({ jwt, prompt: "A sunset" });
 * // Save to storage bucket
 * const { key, mimeType } = await saveDataUrlToStorage({ jwt, dataUrl, fileName: "sunset.png" });
 * // Save ONLY the key to database
 * await api("/data/images", { method: "POST", body: JSON.stringify({ storageKey: key, mimeType }) }, jwt);
 */
export const saveDataUrlToStorage = async ({
	jwt,
	dataUrl,
	fileName = null,
}) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!dataUrl) {
		throw new Error("Data URL is required");
	}

	// Convert data URL to File
	const file = dataUrlToFile(dataUrl, fileName);
	const mimeType = file.type;

	// Get presigned upload URL
	// This function needs to be implemented in backend and frontend. The bucket is R2.
	const { url: uploadUrl, key } = await getPresignedUrlForUpload({
		jwt,
		fileName: file.name,
		contentType: mimeType,
	});

	// Upload to storage bucket
	const uploadResponse = await fetch(uploadUrl, {
		method: "PUT",
		body: file,
		headers: {
			"Content-Type": mimeType,
		},
	});

	if (!uploadResponse.ok) {
		throw new Error("Failed to upload file to storage bucket");
	}

	return { key, mimeType };
};

/**
 * Generates AI image and saves it directly to storage bucket
 * ⚠️ CRITICAL: Returns storage key, NOT file data. Save ONLY the key to database.
 * @param {string} jwt - Authentication token
 * @param {string} prompt - Text prompt for image generation
 * @param {string} fileName - Optional filename (defaults to generated name)
 * @returns {Promise<{key: string, mimeType: string, dataUrl: string}>} Storage key, MIME type, and data URL for immediate display
 * @example
 * const { key, mimeType, dataUrl } = await generateAndSaveAiImage({ jwt, prompt: "A sunset" });
 * // Display immediately: <img src={dataUrl} />
 * // Save to database: await api("/data/images", { method: "POST", body: JSON.stringify({ storageKey: key, mimeType }) }, jwt);
 */
export const generateAndSaveAiImage = async ({
	jwt,
	prompt,
	fileName = null,
}) => {
	if (!jwt) {
		window.location.href = getOAuthUrl(window.location.origin, "regular");
	}

	if (!prompt) {
		throw new Error("Prompt is required");
	}

	// Generate image (returns data URL)
	const dataUrl = await generateAiImageFromText({ jwt, prompt });

	if (!dataUrl) {
		throw new Error("Failed to generate image");
	}

	// Extract MIME type for filename if not provided
	if (!fileName) {
		const mimeMatch = dataUrl.match(/data:([^;]+)/);
		const mimeType = mimeMatch?.[1] || "image/png";
		const extension = mimeType.split("/")[1] || "png";
		fileName = `ai-image-${Date.now()}.${extension}`;
	}

	// Save to storage bucket
	const { key, mimeType } = await saveDataUrlToStorage({
		jwt,
		dataUrl,
		fileName,
	});

	return { key, mimeType, dataUrl };
};

/**
 * Saves AI-generated image (from generateAiImageFromImage) to storage bucket
 * ⚠️ CRITICAL: Returns storage key, NOT file data. Save ONLY the key to database.
 * @param {string} jwt - Authentication token
 * @param {string} dataUrl - Data URL from generateAiImageFromImage
 * @param {string} fileName - Optional filename (defaults to generated name)
 * @returns {Promise<{key: string, mimeType: string}>} Storage key and MIME type. Save ONLY the key to database.
 */
export const saveAiImageToStorage = async ({
	jwt,
	dataUrl,
	fileName = null,
}) => {
	return saveDataUrlToStorage({ jwt, dataUrl, fileName });
};
