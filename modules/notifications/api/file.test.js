/**
 * Runs the `_js` in file.yaml that reads an attachment link's path,
 * "<notification_id>/<index>", before the notification is looked up. A path it
 * refuses answers a bare 404.
 */
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

import { load as loadYaml } from "js-yaml";

const here = dirname(fileURLToPath(import.meta.url));
const code = loadYaml(readFileSync(join(here, "file.yaml"), "utf8"))
  .routine.find((step) => step[":set_state"]?.attachment)[":set_state"]
  .attachment._js;

const readPath = (path) => new Function("state", code)(() => path);

test("reads the notification and a whole-number index", () => {
  expect(readPath("notification-1/0")).toEqual({
    notification_id: "notification-1",
    index: 0,
  });
  expect(readPath("notification-1/2147483647")).toEqual({
    notification_id: "notification-1",
    index: 2147483647,
  });
});

test.each([
  ["a negative index", "notification-1/-1"],
  ["an index that is not a number", "notification-1/x"],
  ["a fractional index", "notification-1/1.5"],
  ["an index past $arrayElemAt's 32-bit range", "notification-1/99999999999"],
  ["no index", "notification-1"],
  ["an empty index", "notification-1/"],
  ["an extra segment", "notification-1/0/extra"],
  ["no notification", "/0"],
  ["no path", undefined],
])("refuses %s", (_, path) => {
  expect(readPath(path)).toBeNull();
});
