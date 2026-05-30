"use client";

import { UserPlus } from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";

const roleOptions = [
  {
    value: "employer",
    label: "雇主注册",
    title: "发布任务、查看进度、验收结果",
    description: "注册后进入任务台。"
  },
  {
    value: "owner",
    label: "Owner 邀请码注册",
    title: "管理数字员工、派单和结算",
    description: "需要平台发放的邀请码。"
  }
];

type InviteStatus = "idle" | "checking" | "valid" | "invalid";

export function RegisterInterestForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [selectedRole, setSelectedRole] = useState(roleOptions[0].value);
  const [inviteCode, setInviteCode] = useState("");
  const [inviteStatus, setInviteStatus] = useState<InviteStatus>("idle");

  useEffect(() => {
    if (selectedRole !== "owner") {
      setInviteStatus("idle");
      return;
    }

    const code = inviteCode.trim();
    if (!code) {
      setInviteStatus("idle");
      return;
    }
    if (code.length < 6) {
      setInviteStatus("invalid");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setInviteStatus("checking");
      try {
        const valid = await verifyInviteCode(code, controller.signal);
        setInviteStatus(valid ? "valid" : "invalid");
      } catch {
        if (!controller.signal.aborted) setInviteStatus("invalid");
      }
    }, 320);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [inviteCode, selectedRole]);

  async function submitInterest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    if (selectedRole === "owner") {
      const validInvite = await verifyInviteCode(inviteCode.trim());
      if (!validInvite) {
        setMessage("");
        setError("邀请码无效或已关闭，请确认后再注册。");
        setInviteStatus("invalid");
        return;
      }
      setInviteStatus("valid");
    }

    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/beta-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          contact: form.get("contact"),
          role: form.get("role"),
          scenario: selectedRole === "owner" ? "Owner 邀请码注册" : "雇主自主注册",
          inviteCode: form.get("inviteCode"),
          password: form.get("password"),
          confirmPassword: form.get("confirmPassword")
        })
      });
      const payload = await response.json().catch(() => null) as {
        ok?: boolean;
        reason?: string;
        application?: { applicationId?: string; accountUserId?: string };
      } | null;

      if (!response.ok || !payload?.ok) {
        setError(payload?.reason ?? "注册失败，请稍后重试。");
        return;
      }

      formElement.reset();
      setSelectedRole(roleOptions[0].value);
      setInviteCode("");
      setInviteStatus("idle");
      setMessage("账号已完成开通，可以使用手机号或邮箱登录。");
    } catch {
      setError("注册失败，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="register-panel" onSubmit={submitInterest}>
      <div>
        <span className="guild-kicker">注册账号</span>
        <h1>创建新账号</h1>
        <p>平台运营账号由内部创建，不在这里开放。</p>
      </div>
      <fieldset className="register-role-group">
        <legend>注册方式</legend>
        <div className="register-role-options">
          {roleOptions.map((role) => (
            <label className={selectedRole === role.value ? "is-selected" : ""} key={role.value}>
              <input
                checked={selectedRole === role.value}
                name="role"
                onChange={() => setSelectedRole(role.value)}
                type="radio"
                value={role.value}
              />
              <span>{role.label}</span>
              <strong>{role.title}</strong>
              <em>{role.description}</em>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        <span>{selectedRole === "owner" ? "拥有者名称 / 团队名" : "姓名 / 企业名"}</span>
        <input name="name" placeholder={selectedRole === "owner" ? "例如：邀约服务商 A" : "例如：星野个护旗舰店"} required />
      </label>
      <label>
        <span>手机号或邮箱</span>
        <input autoComplete="username" name="contact" placeholder="手机号或邮箱" required />
      </label>
      {selectedRole === "owner" ? (
        <label className={`register-invite-field register-invite-field--${inviteStatus}`}>
          <span>邀请码</span>
          <input
            aria-describedby="invite-code-status"
            aria-invalid={inviteStatus === "invalid"}
            name="inviteCode"
            onChange={(event) => setInviteCode(event.target.value)}
            placeholder="请输入平台发放的邀请码"
            required
            value={inviteCode}
          />
          <em id="invite-code-status">{getInviteStatusText(inviteStatus)}</em>
        </label>
      ) : null}
      <label>
        <span>密码</span>
        <input autoComplete="new-password" name="password" placeholder="至少 8 位，包含字母和数字" required type="password" />
      </label>
      <label>
        <span>确认密码</span>
        <input autoComplete="new-password" name="confirmPassword" placeholder="再次输入密码" required type="password" />
      </label>
      {message ? <p className="register-success">{message}</p> : null}
      {error ? <p className="register-error">{error}</p> : null}
      <button className="guild-primary login-submit" disabled={pending || (selectedRole === "owner" && inviteStatus !== "valid")} type="submit">
        <UserPlus size={17} />
        {pending ? "注册中" : "注册账号"}
      </button>
      <p className="auth-switch">
        已有内测账号？<a href="/login">返回登录</a>
      </p>
    </form>
  );
}

async function verifyInviteCode(inviteCode: string, signal?: AbortSignal): Promise<boolean> {
  if (!inviteCode) return false;
  const response = await fetch("/api/beta-applications/invite-code", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ inviteCode }),
    signal
  });
  const payload = await response.json().catch(() => null) as { valid?: boolean } | null;
  return response.ok && payload?.valid === true;
}

function getInviteStatusText(status: InviteStatus): string {
  if (status === "checking") return "正在校验邀请码...";
  if (status === "valid") return "邀请码可用";
  if (status === "invalid") return "邀请码无效或已关闭";
  return "Owner 注册需通过平台发放的邀请码。";
}
