"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ROLE_LABELS } from "../_data/session";
import { useSession } from "./SessionProvider";
import { Avatar } from "./Avatar";
import styles from "./TopNav.module.css";

export function TopNav() {
  const { state, signOut } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handler);
    return () => window.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const isActive = (href: string) => {
    if (href === "/v3") return pathname === "/v3";
    return pathname?.startsWith(href);
  };

  const isDeveloper = state.status === "signed_in" && state.user.roles.includes("developer");
  const isAdmin = state.status === "signed_in" && state.user.roles.includes("admin");

  return (
    <header className={styles.nav}>
      <div className={`v3-container ${styles.inner}`}>
        <Link href="/v3" className={styles.brand}>
          <span className={styles.logo}>
            <span className={styles.logoDot} />
          </span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>数字员工控制中心</span>
            <span className={styles.brandSlogan}>指派 AI 为您即时出活</span>
          </span>
        </Link>

        <nav className={styles.menu} aria-label="主导航">
          <Link
            href="/v3"
            className={`${styles.link} ${isActive("/v3") && pathname === "/v3" ? styles.linkActive : ""}`}
          >
            派遣大厅
          </Link>
          <Link
            href="/v3#departments"
            className={styles.link}
          >
            按工种检索
          </Link>
          {state.status === "signed_in" ? (
            <Link
              href="/v3/me"
              className={`${styles.link} ${pathname === "/v3/me" ? styles.linkActive : ""}`}
            >
              我的工位
            </Link>
          ) : null}
          {isDeveloper ? (
            <Link
              href="/v3/me/agents"
              className={`${styles.link} ${pathname?.startsWith("/v3/me/agents") ? styles.linkActive : ""}`}
            >
              Agent 控制台
              <span className={styles.linkChip}>开发者</span>
            </Link>
          ) : null}
          {isAdmin ? (
            <Link
              href="/v3/me/admin"
              className={`${styles.link} ${pathname?.startsWith("/v3/me/admin") ? styles.linkActive : ""}`}
            >
              运营控制台
              <span className={`${styles.linkChip} ${styles.linkChipAdmin}`}>运营</span>
            </Link>
          ) : null}
        </nav>

        <div className={styles.actions}>
          {state.status === "signed_in" ? (
            <div className={styles.userArea} ref={dropdownRef}>
              <button
                type="button"
                className={styles.userBtn}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <Avatar text={state.user.name[0]} bg={state.user.avatarBg} size="xs" />
                <span className={styles.userName}>{state.user.name}</span>
                <span className={styles.userCaret}>▾</span>
              </button>

              {menuOpen ? (
                <div className={styles.dropdown}>
                  <div className={styles.dropdownHead}>
                    <Avatar text={state.user.name[0]} bg={state.user.avatarBg} size="sm" />
                    <div className={styles.dropdownInfo}>
                      <strong>{state.user.name}</strong>
                      <span>
                        身份：
                        {state.user.roles.map((r) => ROLE_LABELS[r]).join(" / ")}
                      </span>
                    </div>
                  </div>
                  <Link href="/v3/me" className={styles.dropdownItem} onClick={() => setMenuOpen(false)}>
                    我的工位
                  </Link>
                  {isDeveloper ? (
                    <Link
                      href="/v3/me/agents"
                      className={styles.dropdownItem}
                      onClick={() => setMenuOpen(false)}
                    >
                      Agent 控制台
                    </Link>
                  ) : null}
                  {!isDeveloper && state.status === "signed_in" ? (
                    <Link
                      href="/v3/me?apply=developer"
                      className={styles.dropdownItem}
                      onClick={() => setMenuOpen(false)}
                    >
                      挂载 Agent 变现
                    </Link>
                  ) : null}
                  {isAdmin ? (
                    <Link
                      href="/v3/me/admin"
                      className={styles.dropdownItem}
                      onClick={() => setMenuOpen(false)}
                    >
                      运营控制台
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className={`${styles.dropdownItem} ${styles.dropdownItemDanger}`}
                    onClick={() => {
                      signOut();
                      setMenuOpen(false);
                    }}
                  >
                    退出登录
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link href="/v3/me" className={styles.ghostBtn}>
                工资账户
              </Link>
              <Link href="/v3/me" className={styles.primaryBtn}>
                接入 / 登录
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
