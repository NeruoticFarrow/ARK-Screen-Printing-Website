import assert from "node:assert/strict";
import test from "node:test";
import { MONDAY_API_VERSION, MondayError, changeItem, classifyMondayError, createItem, findItems, listItems, mondayRequest } from "../lib/monday.mjs";

function fakeFetch(answer) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init, body: JSON.parse(init.body) });
    const { status = 200, body } = answer(calls[calls.length - 1], calls.length);
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { calls, fetchImpl };
}

test("every request carries the token and the pinned API version", async () => {
  const monday = fakeFetch(() => ({ body: { data: { create_item: { id: 42 } } } }));
  const id = await createItem("tok", { boardId: "7", groupId: "topics", name: "Sam · ABCD1234", columnValues: { text_x: "a" } }, { fetchImpl: monday.fetchImpl });
  assert.equal(id, "42");
  const { url, init, body } = monday.calls[0];
  assert.equal(url, "https://api.monday.com/v2");
  assert.equal(init.method, "POST");
  assert.equal(init.headers.Authorization, "tok");
  assert.equal(init.headers["API-Version"], MONDAY_API_VERSION);
  assert.equal(MONDAY_API_VERSION, "2026-04");
  assert.deepEqual(body.variables, { board: "7", group: "topics", name: "Sam · ABCD1234", values: JSON.stringify({ text_x: "a" }) }, "column values go as a JSON string");
});

test("monday's errors are sorted into kinds", () => {
  assert.equal(classifyMondayError(401, "", "Not Authenticated"), "auth");
  assert.equal(classifyMondayError(200, "DAILY_LIMIT_EXCEEDED", "Daily limit exceeded"), "daily_limit");
  assert.equal(classifyMondayError(429, "", ""), "rate_limited");
  assert.equal(classifyMondayError(200, "ComplexityException", "Complexity budget exhausted"), "rate_limited");
  assert.equal(classifyMondayError(200, "ColumnValueException", "Cannot change column value for inactive items"), "not_found", "a deleted row");
  assert.equal(classifyMondayError(200, "ColumnValueException", "invalid value, please check our API documentation"), "bad_value");
  assert.equal(classifyMondayError(200, "InvalidItemIdException", "Item not found"), "not_found");
  assert.equal(classifyMondayError(502, "", "<html>Bad gateway</html>"), "failed");
});

test("an error answer throws a MondayError with its kind; a dropped connection is a plain failure", async () => {
  const refused = fakeFetch(() => ({ body: { errors: [{ message: "invalid value, please check our API documentation", extensions: { code: "ColumnValueException" } }] } }));
  await assert.rejects(changeItem("tok", { boardId: "7", itemId: "9", columnValues: { phone_x: { phone: "1" } } }, { fetchImpl: refused.fetchImpl }), (err) => err instanceof MondayError && err.kind === "bad_value" && /ColumnValueException/.test(err.message));
  const html = fakeFetch(() => ({ status: 502, body: "<html>Bad gateway</html>" }));
  await assert.rejects(mondayRequest("tok", "query { me { id } }", {}, { fetchImpl: html.fetchImpl }), (err) => err.kind === "failed" && /502/.test(err.message));
  const down = async () => { throw new Error("getaddrinfo ENOTFOUND api.monday.com"); };
  await assert.rejects(mondayRequest("tok", "query { me { id } }", {}, { fetchImpl: down }), (err) => err.kind === "failed" && /ENOTFOUND/.test(err.message));
});

test("finding rows by a column's value", async () => {
  const monday = fakeFetch(() => ({ body: { data: { items_page_by_column_values: { items: [{ id: 5, name: "Sam · ABCD1234" }] } } } }));
  assert.deepEqual(await findItems("tok", { boardId: "7", columnId: "text_order", value: "ABCD1234" }, { fetchImpl: monday.fetchImpl }), [{ id: "5", name: "Sam · ABCD1234" }]);
  assert.match(monday.calls[0].body.query, /items_page_by_column_values/);
  assert.deepEqual(monday.calls[0].body.variables, { board: "7", column: "text_order", value: "ABCD1234" });
});

test("listing a board follows its cursor page by page", async () => {
  const pages = [
    { items: [{ id: 1, name: "a", column_values: [{ id: "text_order", text: "AAAA0001" }] }], cursor: "c1" },
    { items: [{ id: 2, name: "b", column_values: [{ id: "text_order", text: "AAAA0002" }] }], cursor: "c2" },
    { items: [{ id: 3, name: "c", column_values: [{ id: "text_order", text: null }] }], cursor: null },
  ];
  const monday = fakeFetch((call, n) => ({ body: { data: n === 1 ? { boards: [{ items_page: pages[0] }] } : { next_items_page: pages[n - 1] } } }));
  const items = await listItems("tok", { boardId: "7", columnIds: ["text_order"] }, { fetchImpl: monday.fetchImpl });
  assert.deepEqual(items, [
    { id: "1", name: "a", text: { text_order: "AAAA0001" } },
    { id: "2", name: "b", text: { text_order: "AAAA0002" } },
    { id: "3", name: "c", text: { text_order: "" } },
  ]);
  assert.equal(monday.calls.length, 3);
  assert.equal(monday.calls[2].body.variables.cursor, "c2");
  const none = fakeFetch(() => ({ body: { data: { boards: [] } } }));
  await assert.rejects(listItems("tok", { boardId: "7", columnIds: [] }, { fetchImpl: none.fetchImpl }), (err) => err.kind === "not_found");
});
