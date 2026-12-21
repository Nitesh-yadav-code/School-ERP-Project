import test from "node:test";
import assert from "node:assert/strict";
import {
  round2,
  computeStatus,
  isOverpaid,
  applyConcession,
  escapeRegex,
} from "../utils/feeHelpers.js";

test("round2 avoids binary floating point artefacts", () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(100.005), 100.01);
  assert.equal(round2(899.1000000001), 899.1);
});

test("computeStatus derives pending / partial / paid accurately", () => {
  assert.equal(computeStatus(1000, 0), "pending");
  assert.equal(computeStatus(1000, 400), "partial");
  assert.equal(computeStatus(1000, 1000), "paid");
  assert.equal(computeStatus(1000, 999.998), "paid"); // within EPSILON
});

test("isOverpaid detects overpayment beyond tolerance", () => {
  assert.equal(isOverpaid(1000, 1000), false);
  assert.equal(isOverpaid(1000, 1000.004), false);
  assert.equal(isOverpaid(1000, 1000.01), true);
  assert.equal(isOverpaid(1000, 1500), true);
});

test("applyConcession clamps percentages between 0 and 100", () => {
  assert.deepEqual(applyConcession(1000, 0), {
    originalAmount: 1000,
    amount: 1000,
    concessionAmount: 0,
  });
  assert.deepEqual(applyConcession(1000, 25), {
    originalAmount: 1000,
    amount: 750,
    concessionAmount: 250,
  });
  assert.deepEqual(applyConcession(1000, 150), {
    originalAmount: 1000,
    amount: 0,
    concessionAmount: 1000,
  });
  assert.deepEqual(applyConcession(1000, -10), {
    originalAmount: 1000,
    amount: 1000,
    concessionAmount: 0,
  });
});

test("escapeRegex escapes special regex characters", () => {
  assert.equal(escapeRegex("RCPT-001 (A+B)?"), "RCPT-001 \\(A\\+B\\)\\?");
});

