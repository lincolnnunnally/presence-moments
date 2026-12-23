import { test } from "node:test";
import assert from "node:assert/strict";
import { civicLinks, madePurposeSlug, parseThankYous, runMode, runPurpose, townName, withTown } from "./civic.ts";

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

test("a run's purpose comes from Laser, or from what an older run already has", () => {
  assert.equal(runPurpose({ purpose: "welcome" }), "welcome");
  assert.equal(runPurpose({ purpose: "nonsense", kind: "table" }), "table");
  assert.equal(runPurpose({ kind: "place" }), "place");
  assert.equal(runPurpose({ kind: "notice", meetup_weekday: "6", meetup_time: "10:00" }), "meetup");
  assert.equal(runPurpose({}), "encourage");
});

test("the town fills in the ZIP and events link, and the run's own notes win", () => {
  const lyons = { slug: "lyons-ga", name: "Lyons", state: "GA", zip: "30436", events_url: "https://www.lyonsga.gov/calendar.php" };
  const merged = withTown({ town: "lyons-ga" }, lyons);
  assert.equal(merged.zip, "30436");
  assert.equal(merged.events_url, "https://www.lyonsga.gov/calendar.php");
  assert.equal(withTown({ zip: "30474" }, lyons).zip, "30474");
  assert.deepEqual(withTown({ a: 1 }, null), { a: 1 });
  assert.equal(townName(lyons, "Vidalia, GA"), "Lyons, GA");
  assert.equal(townName(null, "Vidalia, GA"), "Vidalia, GA");
});

test("a purpose made in the app lays out like its base, and is found by its slug", () => {
  assert.equal(runPurpose({ purpose: "trail_stop", purpose_base: "place" }), "place");
  assert.equal(runPurpose({ purpose: "trail_stop" }), "encourage");
  assert.equal(madePurposeSlug({ purpose: "trail_stop", purpose_base: "place" }), "trail_stop");
  assert.equal(madePurposeSlug({ purpose: "welcome" }), null);
  assert.equal(madePurposeSlug({ purpose: "Bad Slug!" }), null);
  assert.equal(madePurposeSlug({}), null);
});

test("a church welcome run, or a purpose made on it, lays out as a church welcome", () => {
  assert.equal(runPurpose({ purpose: "church" }), "church");
  assert.equal(runPurpose({ purpose: "easter_welcome", purpose_base: "church" }), "church");
  assert.equal(madePurposeSlug({ purpose: "easter_welcome", purpose_base: "church" }), "easter_welcome");
});
