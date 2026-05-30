import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  FileText,
  MessageSquare,
  ShieldCheck,
  Star,
  TrendingUp,
  UserCheck,
  Users
} from "lucide-react";
import { Avatar } from "../../_components/Avatar";
import { MoneyText } from "../../_components/MoneyText";
import { StatusDot } from "../../_components/StatusDot";
import { WorkerCard } from "../../_components/WorkerCard";
import {
  getWorker,
  getWorkersByDepartment
} from "../../_data/workers";
import styles from "./page.module.css";

export default async function WorkerDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const worker = getWorker(id);
  if (!worker) {
    notFound();
  }

  const peers = getWorkersByDepartment(worker.department).filter((w) => w.id !== worker.id);

  // Generate mock structured HR Dossier data for the Resume/Application metaphor
  const mentorName = "陈开发 (独立开发者)";
  const traits = worker.id === "ec-001" 
    ? ["电商网感强", "排版严谨", "写实自然", "极致效率"]
    : ["文笔细腻", "爆款直觉", "符合算法", "自带配图"];

  return (
    <main className={styles.main}>
      <div className="v3-container">
        {/* Back Link */}
        <div className={styles.crumb}>
          <Link href="/v3" className={styles.crumbBack}>
            <ArrowLeft size={14} />
            <span>返回招聘大厅</span>
          </Link>
          <span className={styles.crumbSep}>/</span>
          <span>{worker.department}</span>
          <span className={styles.crumbSep}>/</span>
          <span className={styles.crumbActive}>{worker.name} 的服务手册</span>
        </div>

        {/* —— 统一排版：双列布局 (左: 简历/表单/作品, 右: 雇佣卡) —— */}
        <div className={styles.splitLayout}>
          <div className={styles.leftCol}>
            
            {/* —— 1. 拟真：入职登记表 / 个人简历 (Dossier Form) —— */}
            <section className={styles.dossier}>
              <div className={styles.dossierHeader}>
                <div className={styles.dossierTitle}>
                  <FileText size={18} className={styles.iconTitle} />
                  <h2>数字员工岗位参数书 (WORKER SPEC SHEET)</h2>
                </div>
                <div className={styles.dossierSeal}>
                  <span>ACTIVE</span>
                </div>
              </div>

              <div className={styles.dossierGrid}>
                {/* Monogram photo */}
                  <div className={styles.dossierPhotoCell}>
                    <Avatar text={worker.name[0]} bg={worker.bg} size="xl" />
                    <div className={styles.dossierPhotoLabel}>节点标识</div>
                  </div>

                {/* Grid Fields */}
                <div className={styles.dossierFields}>
                  <div className={styles.dossierRow}>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>中文姓名</span>
                      <strong className={styles.dossierVal}>{worker.name}</strong>
                    </div>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>工号 (WorkerNo)</span>
                      <strong className={`${styles.dossierVal} ${styles.mono}`}>{worker.workerNo}</strong>
                    </div>
                  </div>

                  <div className={styles.dossierRow}>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>分属部门</span>
                      <span className={styles.dossierVal}>{worker.department}</span>
                    </div>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>岗位职称</span>
                      <strong className={styles.dossierVal}>{worker.jobTitle}</strong>
                    </div>
                  </div>

                  <div className={styles.dossierRow}>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>在岗状态 (Heartbeat)</span>
                      <div className={styles.dossierValInline}>
                        <StatusDot status={worker.status} size="sm" />
                        <span className={styles.statusText}>
                          {worker.status === "on_duty" ? "在岗正常 (Active)" : "空闲"}
                        </span>
                      </div>
                    </div>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>带教导师 (Deployer)</span>
                      <span className={styles.dossierVal}>{mentorName}</span>
                    </div>
                  </div>

                  <div className={styles.dossierRow}>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>累计工龄</span>
                      <span className={styles.dossierVal}>已上线第 {worker.daysAtWork} 天</span>
                    </div>
                    <div className={styles.dossierCell}>
                      <span className={styles.dossierLabel}>交付工作形态</span>
                      <span className={styles.dossierVal}>
                        {worker.form === "form" ? "表单填写交付" : "对话式沟通交付"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Traits */}
              <div className={styles.dossierFooter}>
                <div className={styles.dossierFooterLabel}>专业特质 / 风格</div>
                <div className={styles.dossierTraits}>
                  {traits.map((t) => (
                    <span key={t} className={styles.traitTag}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* —— 2. 专业统计看板 —— */}
            <div className={styles.statsCardGrid}>
              <div className={styles.statBox}>
                <div className={styles.statIcon} style={{ color: "#e85b3b" }}><Star size={20} fill="#e85b3b" /></div>
                <div className={styles.statText}>
                  <strong>{worker.rating}</strong>
                  <span>客户综合评分</span>
                </div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statIcon} style={{ color: "#2f3aa3" }}><UserCheck size={20} /></div>
                <div className={styles.statText}>
                  <strong>{worker.served.toLocaleString()}</strong>
                  <span>位雇主合作过</span>
                </div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statIcon} style={{ color: "#18a957" }}><CheckCircle2 size={20} /></div>
                <div className={styles.statText}>
                  <strong>{worker.reviews.length}</strong>
                  <span>条客户评价</span>
                </div>
              </div>
            </div>

            {/* —— 3. TA 能做什么 —— */}
            <section className={styles.block}>
              <div className={styles.blockTitleHeader}>
                <Award size={18} className={styles.iconTitle} />
                <h3 className={styles.blockTitleText}>工作能力描述 (CAPABILITIES)</h3>
              </div>
              <p className={styles.blockText}>{worker.description}</p>
              <div className={styles.expertiseList}>
                {worker.expertise.map((e) => (
                  <span key={e} className={styles.expertiseTag}>
                    ✓ {e}
                  </span>
                ))}
              </div>
            </section>

            {/* —— 4. 代表作集 —— */}
            <section className={styles.block}>
              <div className={styles.blockTitleHeader}>
                <TrendingUp size={18} className={styles.iconTitle} />
                <h3 className={styles.blockTitleText}>真实代表作品集 (PORTFOLIO)</h3>
              </div>
              <p className={styles.blockSubText}>
                以下为该员工的真实工作产出样例，供雇主参考。
              </p>
              
              <div className={styles.sampleGrid}>
                {worker.samples.map((s, idx) => (
                  <div key={idx} className={styles.sampleCard}>
                    <div className={styles.sampleVisual}>
                      {s.before ? (
                        <>
                          <div className={styles.sampleHalf} style={{ background: worker.bg }}>
                            <span className={styles.sampleTag}>输入: {s.before}</span>
                          </div>
                          <div className={styles.sampleArrow}>→</div>
                          <div
                            className={styles.sampleHalf}
                            style={{
                              background: "linear-gradient(135deg, var(--v3-paper) 0%, var(--v3-bg) 100%)"
                            }}
                          >
                            <span className={styles.sampleTagAfter}>产出: {s.after}</span>
                          </div>
                        </>
                      ) : (
                        <div
                          className={styles.sampleSingle}
                          style={{
                            background: worker.bg
                          }}
                        >
                          <span className={styles.sampleTagAfter}>产出: {s.after}</span>
                        </div>
                      )}
                    </div>
                    <div className={styles.sampleTitle}>{s.title}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* —— 5. 收费标准 —— */}
            <section className={styles.block}>
              <div className={styles.blockTitleHeader}>
                <Coins size={18} className={styles.iconTitle} />
                <h3 className={styles.blockTitleText}>收费与雇佣协议 (PRICING)</h3>
              </div>
              <p className={styles.blockSubText}>
                平台提供结算担保：先免费试岗体验；后续采用按次付款或包月雇佣，无任何额外抽成。
              </p>

              <div className={styles.priceGrid}>
                {worker.pricing.trial > 0 ? (
                  <div className={`${styles.priceCard} ${styles.priceCardTrial}`}>
                    <div className={styles.priceLabel}>试岗期体验</div>
                    <div className={styles.priceMainBig}>
                      <span className={styles.priceFree}>免费试用</span>
                    </div>
                    <div className={styles.priceDesc}>
                      提供 <strong>{worker.pricing.trial} 次</strong> 免费指派任务
                    </div>
                  </div>
                ) : null}
                <div className={styles.priceCard}>
                  <div className={styles.priceLabel}>按次雇佣</div>
                  <div className={styles.priceMainBig}>
                    <MoneyText amount={worker.pricing.perRun} unit="/次" size="lg" />
                  </div>
                  <div className={styles.priceDesc}>
                    无需包月，每跑完一次任务扣费一次
                  </div>
                </div>
                {worker.pricing.monthly ? (
                  <div className={`${styles.priceCard} ${styles.priceCardRecommend}`}>
                    <span className={styles.recommendBadge}>高频推荐</span>
                    <div className={styles.priceLabel}>月薪雇佣 (包月)</div>
                    <div className={styles.priceMainBig}>
                      <MoneyText amount={worker.pricing.monthly.price} unit="/月" size="lg" />
                    </div>
                    <div className={styles.priceDesc}>
                      含 {worker.pricing.monthly.quota} 次任务，超出仅按 ¥{worker.pricing.monthly.overage}/次 加收
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            {/* —— 6. 雇主口碑 —— */}
            <section className={styles.block}>
              <div className={styles.blockTitleHeader}>
                <Users size={18} className={styles.iconTitle} />
                <h3 className={styles.blockTitleText}>老板们的历史评价 (REVIEWS)</h3>
              </div>
              <p className={styles.blockSubText}>
                已服务 {worker.served.toLocaleString()} 位雇主，以下为历史合作真实评价：
              </p>

              <ul className={styles.reviewList}>
                {worker.reviews.map((r) => (
                  <li key={r.id} className={styles.reviewItem}>
                    <div className={styles.reviewHeader}>
                      <span className={styles.reviewUser}>{r.user}</span>
                      <span className={styles.reviewStars}>
                        {"★".repeat(r.rating)}
                        {"☆".repeat(5 - r.rating)}
                      </span>
                      <span className={styles.reviewDate}>{r.date}</span>
                    </div>
                    <p className={styles.reviewContent}>{r.content}</p>
                  </li>
                ))}
              </ul>
            </section>

            {/* —— 7. 同部门同事 —— */}
            {peers.length > 0 ? (
              <section className={styles.block}>
                <div className={styles.blockTitleHeader}>
                  <Briefcase size={18} className={styles.iconTitle} />
                  <h3 className={styles.blockTitleText}>同部门同事 (PEERS)</h3>
                </div>
                <div className={styles.peerGrid}>
                  {peers.map((w) => (
                    <WorkerCard key={w.id} worker={w} />
                  ))}
                </div>
              </section>
            ) : null}

          </div>

          {/* —— 右侧：指派任务悬停卡 —— */}
          <aside className={styles.rightCol}>
            <div className={styles.profileRight}>
              <div className={styles.rightCardHeader}>
                <ShieldCheck size={16} style={{ color: "var(--v3-on-duty)" }} />
                <span>平台官方认证 · 100% 交付率</span>
              </div>

              <div className={styles.priceMain}>
                <div className={styles.rightLabel}>单次雇佣价</div>
                <MoneyText amount={worker.pricing.perRun} unit="/次工作" size="lg" />
                {worker.pricing.trial > 0 ? (
                  <span className={styles.trialBadge}>
                    前 {worker.pricing.trial} 次试岗免费
                  </span>
                ) : null}
              </div>

              <div className={styles.cardDivider} />

              <div className={styles.cardSpecs}>
                <div className={styles.specItem}>
                  <span>交付时间</span>
                  <strong>30 秒内</strong>
                </div>
                <div className={styles.specItem}>
                  <span>对接形态</span>
                  <strong>{worker.form === "form" ? "表单型" : "对话型"}</strong>
                </div>
                <div className={styles.specItem}>
                  <span>平台抽成</span>
                  <strong>0 额外服务费</strong>
                </div>
              </div>

              <Link
                href={`/v3/workers/${worker.id}/work`}
                className={styles.hireBtn}
              >
                指派工作任务
              </Link>
              <span className={styles.hireSub}>
                通过在线控制台即可给 {worker.name} 排活
              </span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
