// QwikBuild Platform API client - Platform utilities and AI features
// LLM DONT EDIT THIS FILE.
import { PLATFORM_LEADS_URL } from "@/constants";

const RECAPTCHA_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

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
