import { describe, it } from "node:test";
import assert from "node:assert";
import { generateGoogleAuthUrl } from "../src/services/auth/google.service";
import { generateGithubAuthUrl } from "../src/services/auth/github.service";
import { resolveOAuthCallbackUrl } from "../src/config/env";
import { googleAuth, googleCallback } from "../src/controllers/auth.controller";

describe("OAuth URL Generation and State Security", () => {
    it("should generate a secure Google OAuth URL with CSRF state parameter", () => {
        const { url, state } = generateGoogleAuthUrl(true);

        assert.ok(url);
        assert.ok(state);
        assert.strictEqual(state.length, 64); // 32 bytes hex
        assert.ok(url.includes("accounts.google.com"));
        assert.ok(url.includes(state));
        assert.ok(url.includes("scope="));
    });

    it("should resolve production Render callback URL when request host is production", () => {
        const callbackUrl = resolveOAuthCallbackUrl(
            "google",
            "https://lifeflow-1-qzfb.onrender.com"
        );
        assert.strictEqual(
            callbackUrl,
            "https://lifeflow-1-qzfb.onrender.com/api/auth/google/callback"
        );

        const { url } = generateGoogleAuthUrl(true, callbackUrl);
        assert.ok(
            url.includes(
                encodeURIComponent("https://lifeflow-1-qzfb.onrender.com/api/auth/google/callback")
            )
        );
    });

    it("should preserve localhost callback URL for local development", () => {
        const callbackUrl = resolveOAuthCallbackUrl("google", "http://localhost:5000");
        assert.strictEqual(callbackUrl, "http://localhost:5000/api/auth/google/callback");
    });

    it("should set oauth_state cookie and redirect to Google with exact redirect_uri", () => {
        const cookiesSet: Record<string, string> = {};
        let redirectedTo = "";

        const req: any = {
            query: { prompt: "select_account" },
            headers: {},
            protocol: "https",
            get: (name: string) => (name.toLowerCase() === "host" ? "lifeflow-1-qzfb.onrender.com" : undefined),
        };
        const res: any = {
            clearCookie: () => {},
            cookie: (name: string, val: string) => {
                cookiesSet[name] = val;
            },
            redirect: (url: string) => {
                redirectedTo = url;
            },
        };

        googleAuth(req, res);

        assert.ok(cookiesSet.oauth_state);
        assert.ok(redirectedTo.includes("accounts.google.com"));
        assert.ok(
            redirectedTo.includes(
                encodeURIComponent("https://lifeflow-1-qzfb.onrender.com/api/auth/google/callback")
            )
        );
    });

    it("should reject OAuth callback with mismatched CSRF state", async () => {
        let redirectedTo = "";
        const req: any = {
            query: { code: "dummy_code", state: "attacker_state" },
            cookies: { oauth_state: "real_state" },
            headers: {},
        };
        const res: any = {
            clearCookie: () => {},
            redirect: (url: string) => {
                redirectedTo = url;
            },
        };

        await googleCallback(req, res);
        assert.ok(redirectedTo.includes("/login?error=state_mismatch"));
    });

    it("should handle OAuth denial and missing authorization code cleanly", async () => {
        let deniedRedirect = "";
        await googleCallback(
            { query: { error: "access_denied" }, cookies: {}, headers: {} } as any,
            {
                clearCookie: () => {},
                redirect: (u: string) => {
                    deniedRedirect = u;
                },
            } as any
        );
        assert.ok(deniedRedirect.includes("/login?error=access_denied"));

        let missingCodeRedirect = "";
        await googleCallback(
            {
                query: { state: "abc" },
                cookies: { oauth_state: "abc" },
                headers: {},
            } as any,
            {
                clearCookie: () => {},
                redirect: (u: string) => {
                    missingCodeRedirect = u;
                },
            } as any
        );
        assert.ok(missingCodeRedirect.includes("/login?error=missing_code"));
    });

    it("should generate a secure GitHub OAuth URL with CSRF state parameter", () => {
        const { url, state } = generateGithubAuthUrl(true);

        assert.ok(url);
        assert.ok(state);
        assert.strictEqual(state.length, 64); // 32 bytes hex
        assert.ok(url.includes("github.com/login/oauth/authorize"));
        assert.ok(url.includes(state));
        assert.ok(url.includes("read%3Auser") || url.includes("read:user"));
        assert.ok(url.includes("user%3Aemail") || url.includes("user:email"));
    });
});
