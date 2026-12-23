import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media filtered by type", () => {
  async function seed(): Promise<void> {
    const items = [
      { title: "Book 1", type: "book", status: "completed", rating: 3 },
      { title: "Movie", type: "movie", status: "completed", rating: 4 },
      { title: "Book 2", type: "book", status: "completed", rating: 5 },
      { title: "Series", type: "series", status: "in_progress" },
      { title: "Book 3", type: "book", status: "planned" },
      { title: "Game", type: "game", status: "planned" },
    ];
    for (const item of items) {
      await agent.post("/media").send(item).expect(201);
    }
  }

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media?${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  it.each([
    ["book", ["Book 3", "Book 2", "Book 1"]],
    ["movie", ["Movie"]],
    ["series", ["Series"]],
    ["game", ["Game"]],
  ])("returns only items of type %s, newest first", async (type, expected) => {
    await seed();

    expect(await titles(`type=${type}`)).toEqual(expected);
  });

  it("returns all types without the filter", async () => {
    await seed();

    expect(await titles("")).toEqual([
      "Game",
      "Book 3",
      "Series",
      "Book 2",
      "Movie",
      "Book 1",
    ]);
  });

  it("returns only items that match both type and status", async () => {
    await seed();

    expect(await titles("type=book&status=completed")).toEqual([
      "Book 2",
      "Book 1",
    ]);
  });

  it("sorts the filtered items by rating", async () => {
    await seed();

    expect(await titles("type=book&sortBy=rating")).toEqual([
      "Book 2",
      "Book 1",
      "Book 3",
    ]);
    expect(await titles("type=book&sortBy=rating&order=asc")).toEqual([
      "Book 1",
      "Book 2",
      "Book 3",
    ]);
  });

  it("paginates and counts only the matching items", async () => {
    await seed();

    const res = await agent.get(
      "/media?type=book&sortBy=rating&perPage=2&page=2",
    );

    expect(res.body).toMatchObject({
      items: [{ title: "Book 3" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("returns an empty list when nothing matches", async () => {
    await seed();

    const res = await agent.get("/media?type=game&status=completed");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0, totalPages: 0 });
  });

  it("returns an empty page with the real totals past the last page", async () => {
    await seed();

    const res = await agent.get("/media?type=book&perPage=2&page=3");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 3, totalPages: 2 });
  });

  it("does not include another user's items", async () => {
    await seed();
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" })
      .expect(201);
    await otherAgent
      .post("/media")
      .send({ title: "Other game", type: "game" })
      .expect(201);

    expect(await titles("type=game")).toEqual(["Game"]);
  });

  it.each([
    ["an unknown value", "type=music"],
    ["another letter case", "type=Book"],
    ["an empty value", "type="],
    ["two different values", "type=book&type=movie"],
    ["the same value twice", "type=book&type=book"],
  ])("rejects %s", async (_case, query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
    expect(res.body).toHaveProperty("errors.type");
  });
});

describe("GET /media sorted by rating", () => {
  async function seed(): Promise<void> {
    const items = [
      { title: "A", status: "completed", rating: 3 },
      { title: "B", status: "planned" },
      { title: "C", status: "completed", rating: 5 },
      { title: "D", status: "completed", rating: 3 },
      { title: "E", status: "in_progress" },
    ];
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  }

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media?${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map((item) => item.title);
  }

  it("puts the highest ratings first by default", async () => {
    await seed();

    expect(await titles("sortBy=rating")).toEqual(["C", "D", "A", "E", "B"]);
  });

  it("puts the highest ratings first with order=desc", async () => {
    await seed();

    expect(await titles("sortBy=rating&order=desc")).toEqual([
      "C",
      "D",
      "A",
      "E",
      "B",
    ]);
  });

  it("puts the lowest ratings first with order=asc, unrated items last", async () => {
    await seed();

    expect(await titles("sortBy=rating&order=asc")).toEqual([
      "D",
      "A",
      "C",
      "E",
      "B",
    ]);
  });

  it("keeps the newest-first order without sortBy", async () => {
    await seed();

    expect(await titles("")).toEqual(["E", "D", "C", "B", "A"]);
  });

  it("works with the status filter and pagination", async () => {
    await seed();

    const res = await agent.get(
      "/media?status=completed&sortBy=rating&perPage=2&page=2",
    );

    expect(res.body).toMatchObject({
      items: [{ title: "A" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("keeps the newest-first order for a status that has no ratings", async () => {
    await seed();
    await agent
      .post("/media")
      .send({ title: "F", type: "book", status: "planned" });

    expect(await titles("status=planned&sortBy=rating")).toEqual(["F", "B"]);
    expect(await titles("status=planned&sortBy=rating&order=asc")).toEqual([
      "F",
      "B",
    ]);
  });

  it("does not include another user's items", async () => {
    await seed();
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent
      .post("/media")
      .send({ title: "Z", type: "book", status: "completed", rating: 5 });

    expect(await titles("sortBy=rating")).toEqual(["C", "D", "A", "E", "B"]);
  });

  it.each([
    ["order without sortBy", "order=asc", "order"],
    ["an unknown sortBy", "sortBy=title", "sortBy"],
    ["an unknown order", "sortBy=rating&order=up", "order"],
    ["a sortBy with other casing", "sortBy=Rating", "sortBy"],
    ["an order with other casing", "sortBy=rating&order=ASC", "order"],
    ["an empty sortBy", "sortBy=", "sortBy"],
    ["an empty order", "sortBy=rating&order=", "order"],
    ["a repeated sortBy", "sortBy=rating&sortBy=rating", "sortBy"],
    ["a repeated order", "sortBy=rating&order=asc&order=asc", "order"],
  ])("rejects %s", async (_name, query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty(`errors.${field}`);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
