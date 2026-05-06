import { useCallback, useEffect, useState } from "react";
import type { FocusEvent } from "react";
import { toast } from "sonner";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

export interface ShowErrorProps {
	/**
	 * The error to display. Can be an Error object, string, or any value.
	 */
	error: unknown | null | undefined;

	/**
	 * Callback when the error dialog is closed.
	 */
	onClose?: () => void;

	/**
	 * Optional context information about where the error occurred.
	 */
	context?: string;

	/**
	 * Optional custom title for the error dialog.
	 */
	title?: string;

	/**
	 * Optional custom description for the error dialog.
	 */
	description?: string;
}

/**
 * Safely converts any value to a string representation.
 * This function is designed to NEVER throw an error.
 */
function safeStringify(value: unknown): string {
	try {
		if (value === null || value === undefined) {
			return String(value);
		}
		if (typeof value === "string") {
			return value;
		}
		if (value instanceof Error) {
			return value.message || value.toString() || "Unknown error";
		}
		if (typeof value === "object") {
			try {
				return JSON.stringify(value, null, 2);
			} catch {
				return String(value);
			}
		}
		return String(value);
	} catch {
		return "Unable to display error";
	}
}

/**
 * Safely gets error details including stack trace if available.
 */
function getErrorDetails(error: unknown): string {
	try {
		if (error instanceof Error) {
			const message = error.message || "Unknown error";
			const stack = error.stack || "";
			const name = error.name || "Error";

			let details = `Error Type: ${name}\n`;
			details += `Error Message: ${message}\n`;

			if (stack) {
				details += `\nStack Trace:\n${stack}`;
			}

			return details;
		}
		return safeStringify(error);
	} catch {
		return safeStringify(error);
	}
}

/**
 * Safely formats error content with context.
 */
function formatErrorContent(error: unknown, context?: string): string {
	try {
		const errorDetails = getErrorDetails(error);

		let content = "--- Application Error ---\n";

		if (context) {
			content += `Context: ${context}\n`;
		}

		content += `\n${errorDetails}\n`;
		content +=
			"\nTo fix this error, please copy and paste this error in the coding agent chat.";

		return content;
	} catch {
		// If formatting fails, return minimal safe version
		try {
			return `--- Application Error ---\nError: ${safeStringify(error)}\n\nTo fix this error, please copy and paste this error in the coding agent chat.`;
		} catch {
			return "An error occurred. Please check the browser console for details.";
		}
	}
}

/**
 * Safely copies text to clipboard with fallback.
 */
async function safeCopyToClipboard(text: string): Promise<boolean> {
	try {
		if (navigator?.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
		// Fallback for older browsers
		const textArea = document.createElement("textarea");
		textArea.value = text;
		textArea.style.position = "fixed";
		textArea.style.opacity = "0";
		document.body.appendChild(textArea);
		textArea.select();
		try {
			document.execCommand("copy");
			document.body.removeChild(textArea);
			return true;
		} catch {
			document.body.removeChild(textArea);
			return false;
		}
	} catch {
		return false;
	}
}

/**
 * ShowError Component
 *
 * A robust error display component that shows errors in a dialog popup.
 *
 * **CRITICAL REQUIREMENT:** This component is designed to NEVER fail itself.
 * All operations are wrapped in try-catch blocks and use safe fallbacks.
 *
 * Features:
 * - Displays errors in a Dialog popup
 * - Formats error details with context
 * - Copy to clipboard functionality
 * - Toast notification on successful copy
 * - Handles any type of error (Error objects, strings, unknown values)
 *
 * @example
 * ```tsx
 * <ShowError
 *   error={someError}
 *   onClose={() => setError(null)}
 *   context="API call to /data/users"
 * />
 * ```
 */
export function ShowError({
	error,
	onClose,
	context,
	title = "Application Error",
	description = "An error occurred in the application.",
}: ShowErrorProps) {
	const [errorContent, setErrorContent] = useState<string>("");
	const [isOpen, setIsOpen] = useState(false);

	// Safely update error content when error changes
	useEffect(() => {
		try {
			if (error !== null && error !== undefined) {
				const formatted = formatErrorContent(error, context);
				setErrorContent(formatted);
				setIsOpen(true);
			} else {
				setIsOpen(false);
				setErrorContent("");
			}
		} catch (err) {
			// If formatting fails, use minimal safe version
			try {
				setErrorContent(`Error occurred: ${safeStringify(error)}`);
				setIsOpen(true);
			} catch {
				setErrorContent("An error occurred but could not be displayed.");
				setIsOpen(true);
			}
		}
	}, [error, context]);

	// Handle dialog close
	const handleOpenChange = useCallback(
		(open: boolean) => {
			try {
				setIsOpen(open);
				if (!open && onClose) {
					onClose();
				}
			} catch {
				// Silently fail if close handler errors
				setIsOpen(false);
			}
		},
		[onClose],
	);

	// Handle copy to clipboard
	const handleCopy = useCallback(async () => {
		try {
			// Remove the header and footer lines before copying
			let contentToCopy = errorContent;
			try {
				// Remove "--- Application Error ---" line
				contentToCopy = contentToCopy.replace(
					/^--- Application Error ---\n?/gm,
					"",
				);
				// Remove the instruction line at the end
				contentToCopy = contentToCopy.replace(
					/\n?To fix this error, please copy and paste this error in the coding agent chat\.?$/gm,
					"",
				);
				// Clean up any extra leading/trailing newlines
				contentToCopy = contentToCopy.trim();
			} catch {
				// If cleaning fails, use original content
				contentToCopy = errorContent;
			}

			const success = await safeCopyToClipboard(contentToCopy);
			if (success) {
				try {
					toast.success("Copied to clipboard");
				} catch {
					// If toast fails, silently continue
				}
			} else {
				try {
					toast.error("Failed to copy to clipboard");
				} catch {
					// If toast fails, silently continue
				}
			}
		} catch {
			// Silently fail if copy operation errors
		}
	}, [errorContent]);

	// Render with maximum safety - wrap entire render in try-catch
	try {
		return (
			<Dialog open={isOpen} onOpenChange={handleOpenChange}>
				<DialogContent className="bg-[#0e0e18] border-white/8 text-white sm:max-w-lg">
					<DialogHeader>
						<DialogTitle className="text-red-400">{title}</DialogTitle>
						<DialogDescription className="text-white/40">
							{description}
						</DialogDescription>
					</DialogHeader>
					<textarea
						readOnly
						value={errorContent}
						className="w-full h-40 bg-black/30 border border-white/10 rounded-xl p-3 text-sm text-white/70 font-mono resize-none"
						onFocus={(e: FocusEvent<HTMLTextAreaElement>) => {
							try {
								e.target.select();
							} catch {
								// Silently fail
							}
						}}
					/>
					<button
						onClick={handleCopy}
						className="w-full py-2 rounded-xl bg-white/6 hover:bg-white/10 text-white/70 text-sm font-medium transition-colors"
						type="button"
					>
						📋 Copy Error Details
					</button>
				</DialogContent>
			</Dialog>
		);
	} catch (renderError) {
		// If render fails, return minimal safe fallback
		try {
			return (
				<div
					style={{
						position: "fixed",
						top: "50%",
						left: "50%",
						transform: "translate(-50%, -50%)",
						backgroundColor: "#0e0e18",
						border: "1px solid rgba(255, 255, 255, 0.08)",
						borderRadius: "8px",
						padding: "16px",
						color: "white",
						zIndex: 9999,
						maxWidth: "500px",
						width: "90%",
					}}
				>
					<h3 style={{ color: "#f87171", marginBottom: "8px" }}>Error</h3>
					<p style={{ color: "rgba(255, 255, 255, 0.7)", fontSize: "14px" }}>
						{safeStringify(error)}
					</p>
				</div>
			);
		} catch {
			// Ultimate fallback - return null to prevent app crash
			return null;
		}
	}
}
