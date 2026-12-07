import { afterEach, describe, expect, it } from "vitest";
import {
  type SignInStandIn,
  serveSignInNotes,
} from "../../../../../tests/helpers/mcpSignInStandIn";
import { signInToServer } from "./signIn";

/**
 * Issue #799: a sign-in that gives a lasting key only for `offline_access`
 * ended with its first access key. The scope is asked only where the
 * sign-in's document lists it.
 */

const served: SignInStandIn[] = [];

afterEach(async () => {
  for (const standIn of served.splice(0)) await standIn.close();
});

async function signIn(offline: boolean) {
  const standIn = await serveSignInNotes("modern", { offline });
  served.push(standIn);
  let asked: string | null = null;
  let browsed: Promise<string> | undefined;
  const issued = await signInToServer({
    name: "Notes",
    server: standIn.url,
    network: "local",
    challenge: { scope: "notes:read notes:write" },
    signal: new AbortController().signal,
    now: Date.now,
    open: async (page) => {
      asked = new URL(page).searchParams.get("scope");
      browsed = standIn.browse(page);
    },
  });
  await browsed;
  return { asked, issued };
}

describe("the scopes an MCP sign-in asks", () => {
  it("adds offline_access for a sign-in that lists it, and gets a lasting key", async () => {
    const { asked, issued } = await signIn(true);
    expect(asked).toBe("notes:read notes:write offline_access");
    expect(issued.refreshToken).toEqual(expect.any(String));
  });

  it("asks only the server's own scopes of a sign-in that does not list it", async () => {
    const { asked } = await signIn(false);
    expect(asked).toBe("notes:read notes:write");
  });
});
