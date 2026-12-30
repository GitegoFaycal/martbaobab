// End-to-end API checks against a real, empty PostgreSQL database.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const url = process.env.TEST_DATABASE_URL || "";
if (!/_test(\?|$)/.test(url)) throw new Error("Set TEST_DATABASE_URL to an empty database whose name ends in _test.");
Object.assign(process.env, { DATABASE_URL: url, NODE_ENV: "production", JWT_SECRET: "test-only" });
for (const name of ["SMTP_HOST", "CLIENT_URL", "FRONTEND_URL", "VERCEL_PREVIEW_PATTERN", "DEMO_PASSWORD", "DEMO_WHATSAPP"]) delete process.env[name];

let prisma, server, base, goods, services;
const password = "Abcdef12";

async function call(method, path, { body, token, origin } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(origin ? { origin } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status,
    headers: response.headers,
    json: await response.json(),
    token: response.headers.get("set-cookie")?.match(/loco_token=([^;]+)/)?.[1],
  };
}

let people = 0;
async function signUp(role = "CUSTOMER") {
  people += 1;
  const email = `person${people}@example.com`;
  const phone = `07881${String(people).padStart(5, "0")}`;
  const result = await call("POST", "/auth/register", { body: { name: `Person ${people}`, email, phone, district: "Gasabo", password, role } });
  assert.equal(result.status, 201);
  return { email, phone, token: result.token, id: result.json.user.id };
}
const shopBody = (name) => ({ name, phone: "0788123456", district: "Gasabo" });

before(async () => {
  const cli = createRequire(import.meta.url).resolve("prisma/build/index.js");
  const schema = fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url));
  execFileSync(process.execPath, [cli, "migrate", "deploy", "--schema", schema], { env: process.env, stdio: ["ignore", "ignore", "inherit"] });
  prisma = (await import("../src/config/prisma.js")).default;
  assert.equal(await prisma.user.count(), 0, "the test database must be empty");
  goods = await prisma.category.create({ data: { name: "Goods", slug: "goods", kind: "GOODS" } });
  services = await prisma.category.create({ data: { name: "Services", slug: "services", kind: "SERVICES" } });
  server = (await import("../src/app.js")).default.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  server?.closeAllConnections();
  await prisma?.$disconnect();
});

test("a listing keeps all its photos when edited", async () => {
  const { token } = await signUp("SELLER");
  await call("POST", "/shops", { token, body: shopBody("Photo Shop") });
  const body = { name: "Chair", price: 1000, categoryId: goods.id, imageUrls: [1, 2, 3].map((n) => `https://example.com/${n}.jpg`) };
  assert.equal((await call("POST", "/listings", { token, body })).status, 201);
  const [mine] = (await call("GET", "/listings/mine", { token })).json.listings;
  assert.equal(mine.images.length, 3);
  const edited = await call("PATCH", `/listings/${mine.id}`, { token, body: { ...body, categoryId: services.id, imageUrls: mine.images.map((i) => i.url) } });
  assert.equal(edited.json.listing.images.length, 3);
  assert.equal(edited.json.listing.type, "SERVICE");
});

test("the session returns the saved place, and exact coordinates stay private", async () => {
  const { token, phone, id } = await signUp();
  const profile = { name: "Mason", phone, district: "Gasabo", sector: "Kimironko", cell: "Bibare", village: "Ingeri", lat: -1.94441, lng: 30.12345, headline: "Mason" };
  await call("PATCH", "/accounts/profile", { token, body: profile });
  const { user } = (await call("GET", "/auth/me", { token })).json;
  for (const key of ["sector", "cell", "village", "lat", "lng"]) assert.equal(user[key], profile[key]);
  const { person } = (await call("GET", `/people/${id}`)).json;
  assert.equal(person.sector, "Kimironko");
  assert.ok(!("lat" in person) && !("email" in person));
});

test("new people appear in near-me search straight after signing up", async () => {
  const { id } = await signUp();
  await prisma.user.update({ where: { id }, data: { headline: "Tailor" } });
  const near = await call("GET", "/people?near=-1.94,30.10&radius=50&search=Tailor");
  assert.deepEqual(near.json.people.map((p) => p.id), [id]);
});

test("one shop per seller, even with simultaneous requests, and errors explain themselves", async () => {
  const { token, id } = await signUp("SELLER");
  const results = await Promise.all([1, 2, 3].map((n) => call("POST", "/shops", { token, body: shopBody(`Race ${n}`) })));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  assert.match(results.find((r) => r.status === 409).json.message, /already owns/);
  assert.equal(await prisma.shop.count({ where: { ownerId: id } }), 1);
  const missing = await call("GET", "/listings/nope");
  assert.deepEqual([missing.status, missing.json.message], [404, "Listing not found"]);
});

test("disabling a seller hides their shop, listings and jobs", async () => {
  const { token, id } = await signUp("SELLER");
  await call("POST", "/shops", { token, body: shopBody("Hidden Shop") });
  await call("POST", "/listings", { token, body: { name: "Hidden lamp", price: 5, categoryId: goods.id } });
  await call("POST", "/jobs", { token, body: { title: "Hidden job", description: "Carry bricks all day long.", district: "Gasabo" } });
  const paths = ["/shops/hidden-shop", "/listings/hidden-lamp", "/jobs/hidden-job"];
  // Listings and jobs are read first while active; the shop page is cached for a minute.
  for (const path of paths.slice(1)) assert.equal((await call("GET", path)).status, 200);
  assert.equal((await call("GET", "/listings?search=hidden&district=Gasabo&near=-1.94,30.10&radius=50")).json.pagination.total, 1);
  await prisma.user.update({ where: { id }, data: { active: false } });
  for (const path of paths) assert.equal((await call("GET", path)).status, 404);
  for (const path of ["/listings?search=hidden", "/jobs?search=hidden", "/shops?search=hidden"]) assert.equal((await call("GET", path)).json.pagination.total, 0);
});

test("business sectors count active dealers, and shops filter by sector and contact", async () => {
  const { token, id } = await signUp("SELLER");
  const body = { ...shopBody("Rulindo Tailor"), district: "Rulindo" };
  const count = async () => {
    const { industries, unsorted } = (await call("GET", `/business-sectors?district=Rulindo&t=${Math.random()}`)).json;
    return { fashion: industries.find((i) => i.key === "fashion"), unsorted, size: industries.length };
  };
  const total = async (q) => (await call("GET", `/shops?district=Rulindo&t=${Math.random()}${q}`)).json.pagination.total;

  assert.equal((await call("POST", "/shops", { token, body: { ...body, industry: "nonsense" } })).status, 400);
  assert.equal((await call("POST", "/shops", { token, body })).status, 201);
  assert.deepEqual([(await count()).fashion.dealers, (await count()).unsorted], [0, 1]);

  assert.equal((await call("PATCH", "/shops/me", { token, body: { ...body, industry: "fashion" } })).json.shop.industry, "fashion");
  // A form that does not know the field must not erase it.
  assert.equal((await call("PATCH", "/shops/me", { token, body })).json.shop.industry, "fashion");
  assert.deepEqual(await count(), { fashion: { key: "fashion", dealers: 1 }, unsorted: 0, size: 21 });
  assert.deepEqual([await total("&industry=fashion"), await total("&industry=food"), await total("&contact=1")], [1, 0, 1]);

  await prisma.shop.updateMany({ where: { ownerId: id }, data: { phone: null } });
  assert.equal(await total("&contact=1"), 0);
  await prisma.user.update({ where: { id }, data: { active: false } });
  assert.equal((await count()).fashion.dealers, 0);
});

test("a dealer can be of several types, and lists filter by type", async () => {
  const { token } = await signUp("SELLER");
  const body = { ...shopBody("Nyanza Mills"), district: "Nyanza" };
  const total = async (type) => (await call("GET", `/shops?district=Nyanza&dealerType=${type}`)).json.pagination.total;
  assert.equal((await call("POST", "/shops", { token, body: { ...body, dealerTypes: ["wizard"] } })).status, 400);
  const made = await call("POST", "/shops", { token, body: { ...body, dealerTypes: ["industry", "supplier", "supplier"] } });
  assert.deepEqual(made.json.shop.dealerTypes, ["industry", "supplier"]);
  assert.deepEqual([await total("industry"), await total("supplier"), await total("retailer")], [1, 1, 0]);
  // A form that does not know the field must not erase it; an empty list does.
  assert.deepEqual((await call("PATCH", "/shops/me", { token, body })).json.shop.dealerTypes, ["industry", "supplier"]);
  assert.deepEqual((await call("PATCH", "/shops/me", { token, body: { ...body, dealerTypes: [] } })).json.shop.dealerTypes, []);
});

test("search matches every word, in any order, in names and descriptions", async () => {
  const { token } = await signUp("SELLER");
  await call("POST", "/shops", { token, body: { ...shopBody("Quokka Traders"), description: "Fresh zebu milk and cheese" } });
  await call("POST", "/listings", { token, body: { name: "Charger for any quokka", price: 500, categoryId: goods.id } });
  await call("POST", "/jobs", { token, body: { title: "Quokka keeper", description: "Feed them each morning.", district: "Gasabo" } });
  const total = async (path) => (await call("GET", path)).json.pagination.total;
  assert.deepEqual([await total("/shops?search=quokka"), await total("/shops?search=milk%20ZEBU"), await total("/shops?search=zebu%20rocket")], [1, 1, 0]);
  assert.deepEqual([await total("/listings?search=quokka%20charger"), await total("/listings?search=charger%20rocket")], [1, 0]);
  assert.deepEqual([await total("/jobs?search=keeper%20quokka"), await total("/people?search=quokka%20cheese")], [1, 1]);
  assert.equal(await total("/shops?search=quokka&contact=1"), 1);
});

test("connections show a public number, never a private one", async () => {
  const seller = await signUp("SELLER");
  const buyer = await signUp();
  await call("POST", "/shops", { token: seller.token, body: { ...shopBody("Contact Shop"), whatsapp: "0788999111" } });
  assert.equal((await call("POST", "/connections", { token: buyer.token, body: { personId: seller.id, channel: "CONNECT" } })).status, 201);
  const [made] = (await call("GET", "/connections/mine", { token: buyer.token })).json.asBuyer;
  assert.equal(made.seller.whatsapp, "+250788999111");
  const [received] = (await call("GET", "/connections/mine", { token: seller.token })).json.asSeller;
  assert.equal(received.buyer.whatsapp, null);
  assert.ok(!("phone" in received.buyer) && !("phone" in made.seller) && !("shops" in made.seller));
});

test("changing the password ends other sessions but not this one", async () => {
  const { token } = await signUp();
  const changed = await call("PATCH", "/accounts/change-password", { token, body: { currentPassword: password, newPassword: "Newpass12", confirmPassword: "Newpass12" } });
  assert.equal(changed.status, 200);
  assert.equal((await call("GET", "/auth/me", { token })).status, 401);
  assert.equal((await call("GET", "/auth/me", { token: changed.token })).status, 200);
});

test("page loads never block login, while repeated wrong passwords do", async () => {
  const { token, email } = await signUp();
  for (let i = 0; i < 30; i += 1) assert.equal((await call("GET", "/auth/me", { token })).status, 200);
  const good = await call("POST", "/auth/login", { body: { email, password } });
  assert.equal(good.status, 200);
  assert.equal((await call("GET", "/auth/me", { token: good.token })).status, 200);
  let last;
  for (let i = 0; i < 10; i += 1) last = await call("POST", "/auth/login", { body: { email, password: "wrong" } });
  assert.equal(last.status, 429);
});

test("lookalike sites are refused and password reset does not reveal accounts", async () => {
  const { email } = await signUp();
  assert.equal((await call("GET", "/health", { origin: "https://loco-frontend-attacker.vercel.app" })).status, 403);
  assert.equal((await call("GET", "/health", { origin: "https://martbaobab-frontend.vercel.app" })).status, 200);
  const replies = await Promise.all([email, "nobody@example.com"].map((e) => call("POST", "/accounts/forgot-password", { body: { email: e } })));
  assert.equal(replies[0].status, replies[1].status);
  assert.deepEqual(replies[0].json, replies[1].json);
});

test("showcase accounts are locked, labelled and lose invented numbers; real ones are untouched", async () => {
  const { secureShowcase, LOCKED } = await import("../prisma/secure-showcase.js");
  const real = await signUp("SELLER");
  await call("POST", "/shops", { token: real.token, body: shopBody("Real Shop") });
  const owner = await prisma.user.create({ data: { name: "Demo", email: "owner1@village.loco.rw", phone: "+250780200001", passwordHash: "x", role: "SELLER" } });
  await prisma.shop.create({ data: { name: "Demo Shop", slug: "demo-shop", city: "Gasabo", district: "Gasabo", phone: "+250780200001", whatsapp: "+250780200001", verified: true, ownerId: owner.id } });
  const before = await prisma.user.findUnique({ where: { id: real.id } });

  await secureShowcase(prisma);
  await secureShowcase(prisma);

  const locked = await prisma.user.findUnique({ where: { id: owner.id } });
  assert.deepEqual([locked.demo, locked.phone, locked.passwordHash, locked.sessionVersion], [true, null, LOCKED, 1]);
  const { shop } = (await call("GET", "/shops/demo-shop")).json;
  assert.deepEqual([shop.verified, shop.phone, shop.whatsapp, shop.owner.demo], [false, null, null, true]);
  assert.equal((await call("POST", "/auth/login", { body: { email: "owner1@village.loco.rw", password: "!" } })).status, 401);
  assert.deepEqual(await prisma.user.findUnique({ where: { id: real.id } }), before);
  assert.equal((await call("GET", "/shops/real-shop")).json.shop.phone, "+250788123456");

  await secureShowcase(prisma, { DEMO_WHATSAPP: "078 123 4567" });
  assert.equal((await prisma.shop.findUnique({ where: { slug: "demo-shop" } })).whatsapp, "+250781234567");
});
