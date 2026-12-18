// A small client for monday.com's GraphQL API, for the site's Netlify
// Functions: find a row by a column's value, make a row, change a row's
// columns, and list a board's rows. The token is a monday API token
// (MONDAY_API_TOKEN), the same kind the quote form's Worker uses.
//
// monday counts every request against the account's daily API limit, which
// the quote form and Claude's monday connector share, so callers ask only
// when there's something to do.

export const MONDAY_API_URL = "https://api.monday.com/v2";
/** Pinned, like the quote form's and the ARK designer's, so every caller reads monday the same way. */
export const MONDAY_API_VERSION = "2026-04";
const TIMEOUT_MS = 5000;

export class MondayError extends Error {
  /** kind: "auth", "rate_limited", "daily_limit", "not_found", "bad_value" or "failed". */
  constructor(message, kind) {
    super(message);
    this.name = "MondayError";
    this.kind = kind;
  }
}

/** What kind of failure monday answered, from its HTTP status, error code and message. */
export function classifyMondayError(status, code, message) {
  const c = `${code} ${message}`.toLowerCase();
  if (status === 401 || status === 403 || /not authenticated|unauthorized|usernotauthorized|invalid token|token.*(expired|revoked)/.test(c)) return "auth";
  if (/daily_limit|daily limit/.test(c)) return "daily_limit";
  if (status === 429 || /rate_limit|rate limit|complexity|maxconcurrency|too many/.test(c)) return "rate_limited";
  // A deleted or archived row: monday answers "Cannot change column value for
  // inactive items" (a ColumnValueException), which is a missing row, not a bad value.
  if (/inactiveitems|inactive item/.test(c)) return "not_found";
  // Before not-found: "this status label doesn't exist" is a bad value, not a missing row.
  if (/columnvalue|invalidcolumnid|correctedvalue|invalidargument|invalid value|status label/.test(c)) return "bad_value";
  if (status === 404 || /resourcenotfound|invaliditemid|invalidboardid|not found|does not exist|doesn't exist/.test(c)) return "not_found";
  return "failed";
}

/** One GraphQL request. Returns `data`, or throws a MondayError. */
export async function mondayRequest(token, query, variables = {}, { fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  let res;
  try {
    res = await fetchImpl(MONDAY_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token, "API-Version": MONDAY_API_VERSION },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new MondayError(`monday didn't answer: ${err?.message ?? err}`, "failed");
  }
  const raw = await res.text();
  let body = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    // Not JSON: an HTML error page or a proxy's message.
  }
  const first = body.errors?.[0];
  const code = first?.extensions?.code ?? body.error_code ?? "";
  const message = first?.message ?? body.error_message ?? (res.ok ? "" : raw.slice(0, 200));
  if (!res.ok || first || body.error_code || body.error_message) {
    throw new MondayError(`monday answered ${res.status}${code ? ` ${code}` : ""}: ${message || "no details"}`, classifyMondayError(res.status, code, message));
  }
  return body.data ?? {};
}

/** Rows on a board whose column `columnId` holds exactly `value`. */
export async function findItems(token, { boardId, columnId, value }, opts) {
  const data = await mondayRequest(
    token,
    "query ($board: ID!, $column: String!, $value: String!) { items_page_by_column_values(board_id: $board, limit: 10, columns: [{ column_id: $column, column_values: [$value] }]) { items { id name } } }",
    { board: boardId, column: columnId, value },
    opts,
  );
  return (data.items_page_by_column_values?.items ?? []).map((item) => ({ id: String(item.id), name: item.name }));
}

/** Makes a row and returns its item id. */
export async function createItem(token, { boardId, groupId, name, columnValues }, opts) {
  const data = await mondayRequest(
    token,
    "mutation ($board: ID!, $group: String, $name: String!, $values: JSON) { create_item(board_id: $board, group_id: $group, item_name: $name, column_values: $values) { id } }",
    { board: boardId, group: groupId ?? null, name, values: JSON.stringify(columnValues) },
    opts,
  );
  const id = data.create_item?.id;
  if (id === undefined || id === null || id === "") throw new MondayError("monday made no item id.", "failed");
  return String(id);
}

/** Changes some of a row's columns. */
export async function changeItem(token, { boardId, itemId, columnValues }, opts) {
  await mondayRequest(
    token,
    "mutation ($board: ID!, $item: ID!, $values: JSON!) { change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { id } }",
    { board: boardId, item: itemId, values: JSON.stringify(columnValues) },
    opts,
  );
}

/** Every row on a board (up to `maxPages` × 500), with the text of the columns asked for. */
export async function listItems(token, { boardId, columnIds, maxPages = 10 }, opts) {
  const fields = "cursor items { id name column_values(ids: $columns) { id text } }";
  let data = await mondayRequest(token, `query ($board: [ID!], $columns: [String!]) { boards(ids: $board) { items_page(limit: 500) { ${fields} } } }`, { board: [boardId], columns: columnIds }, opts);
  const board = data.boards?.[0];
  if (!board) throw new MondayError(`monday has no board ${boardId} that this token can see.`, "not_found");
  let page = board.items_page;
  const items = [];
  for (let n = 1; page; n += 1) {
    for (const item of page.items ?? []) {
      items.push({ id: String(item.id), name: item.name, text: Object.fromEntries((item.column_values ?? []).map((c) => [c.id, c.text ?? ""])) });
    }
    if (!page.cursor || n >= maxPages) break;
    data = await mondayRequest(token, `query ($cursor: String!, $columns: [String!]) { next_items_page(limit: 500, cursor: $cursor) { ${fields} } }`, { cursor: page.cursor, columns: columnIds }, opts);
    page = data.next_items_page;
  }
  return items;
}
