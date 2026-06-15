import assert from "node:assert/strict";
import { getSafeUserMessage } from "./safe-user-message";

const unsafeMessages = [
  "Failed query: select * from users where password_hash = ?",
  "DATABASE_URL=mysql://root:secret@localhost:3306/app",
  "Unknown column password_hash in field list",
  "select id, adapterConfig from digital_workers",
  "SQL parameters: [\"secret\", \"taskToken\"]"
];

async function main() {
  for (const message of unsafeMessages) {
    const safe = getSafeUserMessage(message, "操作失败，请稍后重试。");
    assert.equal(safe, "操作失败，请稍后重试。");
    assert.equal(/Failed query|select|DATABASE_URL|password_hash|SQL|adapterConfig|taskToken/i.test(safe), false);
  }

  assert.equal(getSafeUserMessage("账号未开通或仍在审核中。", "登录失败，请稍后重试。"), "账号未开通或仍在审核中。");
  assert.equal(getSafeUserMessage(undefined, "登录失败，请稍后重试。"), "登录失败，请稍后重试。");
  assert.equal(getSafeUserMessage("   ", "登录失败，请稍后重试。"), "登录失败，请稍后重试。");
}

void main();
