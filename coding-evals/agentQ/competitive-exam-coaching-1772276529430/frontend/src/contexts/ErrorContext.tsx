import {
	createContext,
	useCallback,
	useContext,
	useMemo,
	useState,
} from "react";
import type { ReactNode } from "react";
import { ShowError } from "@/components/ShowError";

interface ErrorContextValue {
	/**
	 * Show an error in the global error dialog.
	 */
	showError: (error: unknown, context?: string) => void;

	/**
	 * Clear the current error.
	 */
	clearError: () => void;

	/**
	 * The current error being displayed.
	 */
	currentError: unknown | null;

	/**
	 * Context information about the current error.
	 */
	errorContext: string | undefined;
}

const ErrorContext = createContext<ErrorContextValue | undefined>(undefined);

/**
 * Hook to access the global error context.
 *
 * @example
 * ```tsx
 * const { showError, clearError } = useError();
 *
 * try {
 *   await someOperation();
 * } catch (error) {
 *   showError(error, "Failed to load user data");
 * }
 * ```
 */
export function useError(): ErrorContextValue {
	const context = useContext(ErrorContext);
	if (!context) {
		// Return a safe fallback that doesn't throw
		return {
			showError: () => {
				// Silently fail if context is not available
				console.error("useError must be used within ErrorProvider");
			},
			clearError: () => {},
			currentError: null,
			errorContext: undefined,
		};
	}
	return context;
}

interface ErrorProviderProps {
	children: ReactNode;
}

/**
 * ErrorProvider Component
 *
 * Provides global error handling functionality to the application.
 * Wrap your app with this provider to enable global error display.
 *
 * @example
 * ```tsx
 * <ErrorProvider>
 *   <App />
 * </ErrorProvider>
 * ```
 */
export function ErrorProvider({ children }: ErrorProviderProps) {
	const [error, setError] = useState<unknown | null>(null);
	const [context, setContext] = useState<string | undefined>(undefined);

	const showError = useCallback((err: unknown, ctx?: string) => {
		try {
			setError(err);
			setContext(ctx);
		} catch {
			// Silently fail if state update errors
			console.error("Failed to set error state");
		}
	}, []);

	const clearError = useCallback(() => {
		try {
			setError(null);
			setContext(undefined);
		} catch {
			// Silently fail if state update errors
			console.error("Failed to clear error state");
		}
	}, []);

	const value = useMemo<ErrorContextValue>(
		() => ({
			showError,
			clearError,
			currentError: error,
			errorContext: context,
		}),
		[showError, clearError, error, context],
	);

	return (
		<ErrorContext.Provider value={value}>
			{children}
			<ShowError error={error} onClose={clearError} context={context} />
		</ErrorContext.Provider>
	);
}
