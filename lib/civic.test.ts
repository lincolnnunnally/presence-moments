import { test } from "node:test";
import assert from "node:assert/strict";
import { civicLinks, parseThankYous, runMode } from "./civic.ts";

test("a run is civic only when its notes say so", () => {
  assert.equal(runMode({ mode: "civic" }), "civic");
  assert.equal(runMode({}), "ministry");
  assert.equal(runMode({ mode: "CIVIC" }), "ministry");
  assert.equal(runMode({ mode: "ministry" }), "ministry");
});

test("thank-yous need both a business and a gift", () => {
  const list = parseThankYous([
    { business: "Hardware Pizza", gift: "A free fountain drink", address: "131 SW Broad St", when: "Through Dec 31" },
    { business: "No gift named" },
    { gift: "No business named" },
    "not an object",
  ]);
  assert.deepEqual(list, [
    { business: "Hardware Pizza", gift: "A free fountain drink", address: "131 SW Broad St", when: "Through Dec 31" },
  ]);
});

test("thank-yous stored as JSON text are read the same way", () => {
  const list = parseThankYous(JSON.stringify([{ business: "  S'Moore   Coffee ", gift: "10% off a latte" }]));
  assert.deepEqual(list, [{ business: "S'Moore Coffee", gift: "10% off a latte", address: null, when: null }]);
});

test("bad thank-you input gives an empty list, never an error", () => {
  assert.deepEqual(parseThankYous("{not json"), []);
  assert.deepEqual(parseThankYous({ business: "x", gift: "y" }), []);
  assert.deepEqual(parseThankYous(undefined), []);
});

test("thank-yous are capped so a run page stays readable", () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ business: `Shop ${i}`, gift: "A sticker" }));
  assert.equal(parseThankYous(many).length, 12);
});

test("civic links use the ZIP for the weekend feed, and the calendar only when it is https", () => {
  const links = civicLinks({ zip: "30436", events_url: "https://www.lyonsga.gov/calendar.php" }, "Lyons, GA");
  assert.deepEqual(
    links.map((l) => [l.id, l.href]),
    [
      ["weekend", "https://neighborly.unitedundergod.org/weekend?q=30436"],
      ["calendar", "https://www.lyonsga.gov/calendar.php"],
      ["presence", "/"],
    ],
  );
  const noCal = civicLinks({ events_url: "javascript:alert(1)" }, "Lyons, GA");
  assert.deepEqual(
    noCal.map((l) => l.id),
    ["weekend", "presence"],
  );
  assert.equal(noCal[0].href, "https://neighborly.unitedundergod.org/weekend?q=Lyons%2C%20GA");
});

test("without a real town, the weekend link is left out rather than guessed", () => {
  assert.deepEqual(
    civicLinks({}, "this town").map((l) => l.id),
    ["presence"],
  );
});
