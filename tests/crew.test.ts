import { expect, it } from "vitest";
import { crewOf, workingNow } from "../components/crew.ts";
import type { RunStep } from "../components/view-types.ts";

const step = (id: string, who: string, state: RunStep["state"]): RunStep => ({ id, who, state, text: "" });
const SECOND = "Second reader, a different AI";

it("names both readers while both are reading", () => {
  expect(workingNow([])).toEqual([]);
  expect(workingNow([step("1", "Reader", "working"), step("2", SECOND, "working")])).toEqual(["Reader", "Second reader"]);
});

it("the guide works from the first check until the investigator starts", () => {
  const read = [step("1", "Reader", "done"), step("2", SECOND, "done"), step("3", "Source check", "done")];
  expect(workingNow(read)).toEqual(["Tarnfield’s guide"]);
  expect(workingNow([...read, step("4", "Underwriting guide, rule B2", "done"), step("5", "Investigator", "working")])).toEqual(["Investigator"]);
});

it("a switch to the backup AI is not shown as a worker of its own", () => {
  expect(workingNow([step("1", "Reader", "working"), step("2", "Backup", "done")])).toEqual(["Reader"]);
});

it("when the run is over, a person is next", () => {
  expect(crewOf([step("1", "Reader", "done")], false).map((w) => w.state)).toEqual(["done", "done", "done", "done", "next"]);
  expect(crewOf([step("1", "Reader", "done")], false, true).at(-1)!.state).toBe("done"); // already decided
});
