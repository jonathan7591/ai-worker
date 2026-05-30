import styles from "./MoneyText.module.css";

export function MoneyText({
  amount,
  unit,
  size = "md",
  tone = "default"
}: {
  amount: number;
  unit?: string;
  size?: "sm" | "md" | "lg";
  tone?: "default" | "brand" | "muted";
}) {
  const formatted =
    amount % 1 === 0 ? amount.toString() : amount.toFixed(2).replace(/\.?0+$/, "");

  return (
    <span className={`${styles.wrap} ${styles[size]} ${styles[tone]}`}>
      <span className={styles.symbol}>¥</span>
      <span className={styles.num}>{formatted}</span>
      {unit ? <span className={styles.unit}>{unit}</span> : null}
    </span>
  );
}
