import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { authMiddleware } from "../middleware/authMiddleware.js";
import {
  permissionMiddleware,
  anyPermissionMiddleware,
} from "../middleware/permissionMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";

const mockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
};

test("authMiddleware rejects missing, malformed, and invalid tokens with 401", () => {
  process.env.JWT_SECRET = "unit-test-secret-key-32-chars-long!!";

  for (const header of [undefined, "Basic abc", "Bearer   ", "Bearer bad.token"]) {
    const req = { headers: header ? { authorization: header } : {} };
    const res = mockRes();
    let calledNext = false;
    authMiddleware(req, res, () => {
      calledNext = true;
    });
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 401);
  }
});

test("authMiddleware accepts valid Bearer token and attaches req.user", () => {
  process.env.JWT_SECRET = "unit-test-secret-key-32-chars-long!!";
  const token = jwt.sign(
    { id: "u1", role: "Teacher", permissions: ["STUDENT_VIEW"], accountId: "a1" },
    process.env.JWT_SECRET
  );
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = mockRes();
  let calledNext = false;

  authMiddleware(req, res, () => {
    calledNext = true;
  });

  assert.equal(calledNext, true);
  assert.equal(req.user.id, "u1");
  assert.equal(req.user.role, "Teacher");
});

test("permissionMiddleware and anyPermissionMiddleware enforce RBAC and SuperAdmin bypass", () => {
  const teacherReq = { user: { role: "Teacher", permissions: ["STUDENT_VIEW"] } };
  const superReq = { user: { role: "SuperAdmin", permissions: [] } };
  const anonReq = {};

  // Missing user -> 401
  let res = mockRes();
  let next = false;
  permissionMiddleware(["STUDENT_VIEW"])(anonReq, res, () => { next = true; });
  assert.equal(next, false);
  assert.equal(res.statusCode, 401);

  // Teacher lacks FEE_PAY -> 403
  res = mockRes();
  next = false;
  permissionMiddleware(["STUDENT_VIEW", "FEE_PAY"])(teacherReq, res, () => { next = true; });
  assert.equal(next, false);
  assert.equal(res.statusCode, 403);

  // Teacher satisfies anyPermissionMiddleware -> passes
  res = mockRes();
  next = false;
  anyPermissionMiddleware(["STUDENT_PROMOTE", "STUDENT_VIEW"])(teacherReq, res, () => { next = true; });
  assert.equal(next, true);

  // SuperAdmin bypasses all checks
  res = mockRes();
  next = false;
  permissionMiddleware(["ACCOUNT_CREATE", "FEE_RECEIPT_CANCEL"])(superReq, res, () => { next = true; });
  assert.equal(next, true);
});

test("tenantMiddleware scopes non-SuperAdmin and blocks unassigned users", () => {
  const unassigned = { user: { role: "Admin" } };
  let res = mockRes();
  let next = false;
  tenantMiddleware()(unassigned, res, () => { next = true; });
  assert.equal(next, false);
  assert.equal(res.statusCode, 403);

  const schoolAdmin = { user: { role: "Admin", accountId: "school-123" } };
  res = mockRes();
  next = false;
  tenantMiddleware()(schoolAdmin, res, () => { next = true; });
  assert.equal(next, true);
  assert.equal(schoolAdmin.tenantAccountId, "school-123");

  const superAdmin = { user: { role: "SuperAdmin" } };
  res = mockRes();
  next = false;
  tenantMiddleware()(superAdmin, res, () => { next = true; });
  assert.equal(next, true);
});

