// A workspace with no repository: healthy, but no verbs.

import { strict as assert } from "node:assert";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, test } from "node:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createApp } from "../src/app.js";
import { Repo } from "../src/repo.js";
import { FakeGit } from "./fake-git.js";

const REASON = "/workspace was not a git work tree";

let httpServer: Server;
let endpoint: URL;
const clients: Client[] = [];

async function connect(mode: "auto" | "legacy"): Promise<Client> {
  const client = new Client({ name: "git-signing-test", version: "0.0.0" }, { versionNegotiation: { mode } });
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  clients.push(client);
  return client;
}

before(async () => {
  httpServer = createApp({ idle: REASON }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => httpServer.once("listening", resolve));
  endpoint = new URL(`http://127.0.0.1:${(httpServer.address() as AddressInfo).port}/mcp`);
});

after(async () => {
  await Promise.all(clients.map((client) => client.close()));
  await new Promise<void>((resolve, reject) => httpServer.close((err) => (err ? reject(err) : resolve())));
});

describe("with no repository", () => {
  test("answers the launcher's readiness probe", async () => {
    const res = await fetch(new URL("/healthz", endpoint));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });

  for (const mode of ["auto", "legacy"] as const) {
    test(`lists no tools and says why (${mode})`, async () => {
      const client = await connect(mode);
      assert.deepEqual((await client.listTools()).tools, []);
      const instructions = client.getInstructions() ?? "";
      assert.match(instructions, /^No verbs/);
      assert.ok(instructions.includes(REASON), instructions);
    });
  }

  test("refuses a call to a verb it would otherwise have", async () => {
    const client = await connect("auto");
    await assert.rejects(client.callTool({ name: "sign_commits", arguments: {} }), /Tool sign_commits not found/);
  });
});

describe("Repo.isRepo", () => {
  test("is true in a work tree and false outside one", async () => {
    const isRepo = (git: FakeGit) => new Repo(git.run, "/workspace", async () => false).isRepo();
    assert.equal(await isRepo(new FakeGit()), true);
    assert.equal(await isRepo(new FakeGit({ isRepo: false })), false);
  });
});
