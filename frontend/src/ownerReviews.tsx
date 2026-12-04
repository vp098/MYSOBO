import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, type Review } from "./services/api";
import { useT } from "./i18n";
import { PageHead, useDate } from "./owner";

type OwnerReview = Review & { business_id: string; business_name: string };
type Summary = { business_id: string; name: string; average: number; count: number; unanswered: number };
type Inbox = { reviews: OwnerReview[]; summary: Summary[] };

const REPLY_MAX = 1000;

function Stars({ rating }: { rating: number }) {
  const { t } = useT();
  return <span className="rvStars" aria-label={t("listing.stars", { n: rating })}>{"★".repeat(rating)}<span aria-hidden="true">{"★".repeat(5 - rating)}</span></span>;
}

/** Reviews residents left on the owner's listings, with a public reply for each. */
export function OwnerReviews() {
  const { t } = useT();
  const { data, isLoading, isError } = useQuery({ queryKey: ["owner-reviews"], queryFn: () => apiGet<Inbox>("/owner/reviews/") });
  const [only, setOnly] = useState<"all" | "open">("all");
  const reviews = (data?.reviews ?? []).filter((review) => only === "all" || !review.reply);
  const open = (data?.reviews ?? []).filter((review) => !review.reply).length;

  return (
    <>
      <PageHead title={t("rv.title")} copy={t("rv.copy")} />
      {data && data.summary.length > 0 && (
        <section className="rvSummary" aria-label={t("rv.summary")}>
          {data.summary.map((row) => (
            <article className="odCard" key={row.business_id}>
              <p className="rvBiz">{row.name}</p>
              <p className="rvAvg"><b>{row.average.toFixed(1)}</b><Stars rating={Math.round(row.average)} /></p>
              <p className="odSmall">{t("rv.count", { n: row.count })}{row.unanswered ? ` · ${t("rv.unanswered", { n: row.unanswered })}` : ""}</p>
            </article>
          ))}
        </section>
      )}
      <section className="odCard">
        <div className="odCardHead">
          <h2>{t("rv.list")}</h2>
          {(data?.reviews.length ?? 0) > 0 && (
            <div className="ofTabs" role="tablist" aria-label={t("rv.show")}>
              <button type="button" role="tab" aria-selected={only === "all"} className={only === "all" ? "on" : ""} onClick={() => setOnly("all")}>{t("rv.all")}</button>
              <button type="button" role="tab" aria-selected={only === "open"} className={only === "open" ? "on" : ""} onClick={() => setOnly("open")}>{t("rv.needsReply")} ({open})</button>
            </div>
          )}
        </div>
        {isLoading ? <p className="mutedText">{t("rv.loading")}</p>
          : isError ? <p className="formError" role="alert">{t("rv.loadFailed")}</p>
          : reviews.length ? <ul className="rvList">{reviews.map((review) => <ReviewRow key={review.id} review={review} />)}</ul>
          : <p className="mutedText">{only === "open" && data?.reviews.length ? t("rv.allAnswered") : t("rv.none")}</p>}
      </section>
    </>
  );
}

function ReviewRow({ review }: { review: OwnerReview }) {
  const { t } = useT();
  const date = useDate();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(!review.reply);
  const [text, setText] = useState(review.reply ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiPost(`/owner/reviews/${review.id}/reply/`, { reply: text });
      await queryClient.invalidateQueries({ queryKey: ["owner-reviews"] });
      setEditing(!text.trim());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("rv.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rvItem">
      <div className="rvHead">
        <span className="lpAvatar">{(review.user_name || "?").charAt(0).toUpperCase()}</span>
        <div>
          <p className="rvWho"><b>{review.user_name}</b> · {review.business_name}</p>
          <p className="odSmall"><Stars rating={review.rating} /> · {date(review.created_at)}</p>
        </div>
      </div>
      {review.body ? <p className="rvBody">{review.body}</p> : <p className="odSmall">{t("rv.noText")}</p>}
      {editing ? (
        <form className="rvReplyForm" onSubmit={save}>
          <label>{t("rv.yourReply")}
            <textarea rows={3} maxLength={REPLY_MAX} value={text} onChange={(event) => setText(event.target.value)} placeholder={t("rv.replyPh")} />
          </label>
          <small className="odSmall">{t("rv.public")}</small>
          {error && <p className="formError" role="alert">{error}</p>}
          <div className="rvActions">
            {review.reply && <button type="button" className="odBtn small outline" onClick={() => { setText(review.reply ?? ""); setEditing(false); }}>{t("rv.cancel")}</button>}
            <button type="submit" className="odBtn small" disabled={busy || !text.trim()}>{busy ? t("rv.saving") : t("rv.send")}</button>
          </div>
        </form>
      ) : (
        <div className="rvReply">
          <p><b>{t("rv.ownerReply")}</b>{review.reply}</p>
          <button type="button" className="odLink" onClick={() => setEditing(true)}>{t("rv.edit")}</button>
        </div>
      )}
    </li>
  );
}
