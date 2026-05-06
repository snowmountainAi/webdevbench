// === PASSWORD HASHING UTILITIES (Deno Deploy Compatible) ===
/**
 * Password hashing and verification using Web Crypto API (PBKDF2).
 *
 * WHY NOT BCRYPT?
 * ───────────────
 * bcrypt libraries (e.g., deno.land/x/bcrypt) use Web Workers internally.
 * Web Workers are NOT supported on Deno Deploy. Using bcrypt will cause
 * the server to crash with an Internal Server Error on every password
 * hash/verify call in production.
 *
 * THIS IMPLEMENTATION:
 * ────────────────────
 * - PBKDF2 with 100,000 iterations + SHA-256 (industry-standard security)
 * - 16-byte random salt per password via crypto.getRandomValues()
 * - Storage format: hex_salt:hex_hash (store this in the database password_hash column)
 * - Constant-time comparison to prevent timing attacks
 * - Zero external dependencies — uses only built-in crypto.subtle
 * - Works on Deno Deploy, Deno CLI, and all Web Crypto API environments
 *
 * USAGE:
 * ──────
 * import { hashPassword, verifyPassword } from "./password.ts";
 *
 * // Signup: Hash the password before storing
 * const passwordHash = await hashPassword(plainTextPassword);
 * // Store passwordHash in database (e.g., users.password_hash column)
 *
 * // Login: Verify the password against stored hash
 * const isValid = await verifyPassword(plainTextPassword, storedPasswordHash);
 * if (!isValid) return c.json({ error: "Invalid credentials" }, 401);
 */

const PBKDF2_ITERATIONS = 100_000;
const HASH_ALGORITHM = "SHA-256";
const SALT_LENGTH = 16; // bytes
const KEY_LENGTH = 32; // bytes (256 bits)

/**
 * Convert a Uint8Array to a hex string.
 */
function toHex(buffer: Uint8Array): string {
	return Array.from(buffer)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

/**
 * Convert a hex string to a Uint8Array.
 */
function fromHex(hex: string): Uint8Array {
	const bytes = new Uint8Array(hex.length / 2);
	for (let i = 0; i < hex.length; i += 2) {
		bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
	}
	return bytes;
}

/**
 * Derive a key from a password and salt using PBKDF2.
 */
async function deriveKey(
	password: string,
	salt: Uint8Array,
): Promise<Uint8Array> {
	const encoder = new TextEncoder();
	const keyMaterial = await crypto.subtle.importKey(
		"raw",
		encoder.encode(password),
		"PBKDF2",
		false,
		["deriveBits"],
	);

	const derivedBits = await crypto.subtle.deriveBits(
		{
			name: "PBKDF2",
			salt: salt as unknown as BufferSource,
			iterations: PBKDF2_ITERATIONS,
			hash: HASH_ALGORITHM,
		},
		keyMaterial,
		KEY_LENGTH * 8, // bits
	);

	return new Uint8Array(derivedBits);
}

/**
 * Hash a plain-text password.
 *
 * Returns a string in the format "hex_salt:hex_hash" suitable for
 * storing in a database text/varchar column (e.g., password_hash).
 *
 * @example
 * const hash = await hashPassword("mySecurePassword123");
 * // hash = "a1b2c3d4...:e5f6a7b8..."
 */
export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
	const hash = await deriveKey(password, salt);
	return `${toHex(salt)}:${toHex(hash)}`;
}

/**
 * Verify a plain-text password against a stored hash.
 *
 * Uses constant-time comparison to prevent timing attacks.
 *
 * @param password - The plain-text password to verify
 * @param storedHash - The stored hash string in "hex_salt:hex_hash" format
 * @returns true if the password matches, false otherwise
 *
 * @example
 * const isValid = await verifyPassword("mySecurePassword123", user.passwordHash);
 */
export async function verifyPassword(
	password: string,
	storedHash: string,
): Promise<boolean> {
	const [saltHex, hashHex] = storedHash.split(":");
	if (!saltHex || !hashHex) return false;

	const salt = fromHex(saltHex);
	const expectedHash = fromHex(hashHex);
	const actualHash = await deriveKey(password, salt);

	// Constant-time comparison to prevent timing attacks
	if (expectedHash.length !== actualHash.length) return false;

	let mismatch = 0;
	for (let i = 0; i < expectedHash.length; i++) {
		mismatch |= expectedHash[i] ^ actualHash[i];
	}
	return mismatch === 0;
}
