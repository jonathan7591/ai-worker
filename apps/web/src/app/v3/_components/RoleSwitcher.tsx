"use client";

import { useState } from "react";
import { PRESET_USERS, ROLE_LABELS } from "../_data/session";
import { useSession } from "./SessionProvider";
import styles from "./RoleSwitcher.module.css";

/**
 * 开发期身份切换悬浮工具。
 * 一期没有真实账号系统，靠它在「访客 / 雇主 / 开发者 / 运营」之间切换，
 * 用来预览同一外壳在不同身份下的样子。
 */
export function RoleSwitcher() {
  const { state, signIn, signOut } = useSession();
  const [open, setOpen] = useState(false);

  const current =
    state.status === "signed_in"
      ? `${state.user.name} · ${state.user.roles.map((r) => ROLE_LABELS[r]).join(" / ")}`
      : "访客";

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={styles.fab}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className={styles.fabDot} />
        <span className={styles.fabText}>{current}</span>
        <span className={styles.fabHint}>切身份</span>
      </button>

      {open ? (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <strong>开发期身份</strong>
            <span>仅本机生效，刷新仍保留</span>
          </div>

          <button
            type="button"
            className={`${styles.option} ${state.status === "guest" ? styles.optionActive : ""}`}
            onClick={() => {
              signOut();
              setOpen(false);
            }}
          >
            <span className={styles.optAvatar}>👤</span>
            <span className={styles.optInfo}>
              <span className={styles.optName}>访客</span>
              <span className={styles.optMeta}>未登录，只能浏览公开页面</span>
            </span>
          </button>

          {PRESET_USERS.map((u) => {
            const active = state.status === "signed_in" && state.user.id === u.id;
            return (
              <button
                type="button"
                key={u.id}
                className={`${styles.option} ${active ? styles.optionActive : ""}`}
                onClick={() => {
                  signIn(u.id);
                  setOpen(false);
                }}
              >
                <span className={styles.optAvatar} style={{ background: u.avatarBg }}>
                  {u.avatarEmoji}
                </span>
                <span className={styles.optInfo}>
                  <span className={styles.optName}>{u.name}</span>
                  <span className={styles.optMeta}>
                    {u.roles.map((r) => ROLE_LABELS[r]).join(" + ")}
                  </span>
                </span>
              </button>
            );
          })}

          <div className={styles.panelFoot}>真实账号体系上线后此工具会移除</div>
        </div>
      ) : null}
    </div>
  );
}
