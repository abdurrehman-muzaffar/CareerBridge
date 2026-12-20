import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
process.env.DB_FILE = ":memory:";
const { account } = await import("../server/store.mjs");
test("account creation, isolation, optimistic sync and logout", async () => {
  const app = express();
  app.use(express.json());
  let code;
  account(app, async (v) => {
    code = v.code;
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const call = (path, body, cookie = "", method = "POST") =>
      fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
        method,
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const data = {
      email: "example@example.org",
      role: "student",
      password: "test-password-456",
    };
    await call("code", data);
    const created = await call("auth", {
      ...data,
      register: true,
      code,
      state: { name: "First" },
    });
    const cookie = created.headers.get("set-cookie").split(";")[0];
    const account = await created.json();
    assert.equal(account.email, data.email);
    assert.equal(account.state.name, "First");
    const update = { revision: 0, state: { name: "Second" } };
    assert.equal((await call("me", update, cookie, "PUT")).status, 200);
    assert.equal((await call("me", update, cookie, "PUT")).status, 409);
    await call("logout", {}, cookie);
    assert.equal((await call("me", update, cookie, "PUT")).status, 403);
    assert.equal(
      (
        await call("auth", {
          ...data,
          register: false,
          password: "wrong-password",
        })
      ).status,
      401,
    );
    const login = await call("auth", { ...data, register: false });
    assert.equal((await login.json()).state.name, "Second");
    const active = login.headers.get("set-cookie").split(";")[0];
    const reset = {
      ...data,
      password: "new-password-478",
      register: false,
      purpose: "reset",
    };
    assert.equal((await call("code", reset)).status, 200);
    assert.equal(
      (await call("auth", { ...reset, role: "employer", code })).status,
      400,
    );
    assert.equal((await call("auth", { ...reset, code })).status, 200);
    assert.equal((await call("me", update, active, "PUT")).status, 403);
    assert.equal(
      (await call("auth", { ...data, register: false })).status,
      401,
    );
    assert.equal(
      (await call("auth", { ...reset, purpose: "register" })).status,
      200,
    );
  } finally {
    server.close();
  }
});
test("production never reveals a verification code through the test inbox", async () => {
  const mode = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  const app = express();
  app.use(express.json());
  account(app);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/access",
    );
    assert.equal((await r.json()).sandbox, false);
  } finally {
    if (mode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = mode;
    server.close();
  }
});
