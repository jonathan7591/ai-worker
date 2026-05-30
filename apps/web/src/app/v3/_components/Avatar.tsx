import styles from "./Avatar.module.css";

export function Avatar({
  text,
  emoji,
  bg,
  size = "md"
}: {
  text?: string;
  emoji?: string;
  bg: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
}) {
  const content = text || emoji || "?";
  // Check if the content is a standard Chinese character or English letter (monogram style)
  const isMonogram = /[\u4e00-\u9fa5a-zA-Z]/.test(content);

  return (
    <span
      className={`${styles.avatar} ${styles[size]} ${isMonogram ? styles.monogram : styles.emojiWrap}`}
      style={{ background: bg }}
    >
      <span className={styles.content}>{content}</span>
    </span>
  );
}
