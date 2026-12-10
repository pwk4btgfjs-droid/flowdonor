import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseFmba, parseSklif, validateResults, collect } from "./update-statuses.mjs";
const names = ["0(I)", "A(II)", "B(III)", "AB(IV)"];
const fmbaFixture = names.map(name => `<div class="donor-light__block"><div class="donor-light__box gray">${name}</div><div class="donor-light__box red">Rh+</div><div class="donor-light__box white">Rh-</div></div>`).join(" ");
const sklifFixture = names.flatMap(name => ["Rh+", "Rh-"].map(rh => `${name}</div><div class="title title__primary title__h4 bloodGroups__rh-yellow">${rh}</div>`)).join(" ");
test("FMBA: 8 statuses read from source HTML", () => {
  const result = parseFmba(fmbaFixture);
  assert.equal(result.length, 8);
  assert.equal(result[0].statusCode, "urgent");
  assert.equal(result[1].statusCode, "no_urgent");
  assert.ok(validateResults(result));
});
test("Sklif: 8 statuses read from source HTML", () => {
  const result = parseSklif(sklifFixture);
  assert.ok(validateResults(result));
  assert.equal(result[0].statusCode, "need");
});
test("Partial HTML is not accepted as a verified snapshot", () => {
  assert.equal(validateResults(parseFmba("<html>no statuses</html>")), false);
});
test("Failure preserves last verified status with an error and timestamp", async () => {
  const old = { centers: { sklif: { lastSuccessAt: "2026-12-01T10:00:00Z", groupResults: [{ group: "0(I) Rh+", statusCode: "need" }] } } };
  const result = await collect(old, async () => { throw new Error("offline"); });
  assert.equal(result.centers.sklif.lastSuccessAt, "2026-12-01T10:00:00Z");
  assert.equal(result.centers.sklif.error, "offline");
  assert.equal(result.centers.sklif.groupResults[0].statusCode, "need");
});
