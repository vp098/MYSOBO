import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "./services/api";
import { useT } from "./i18n";

/* The business description, with a live word count against the plan's limit.
   Over the limit the field is marked invalid, so the form cannot be sent; the
   server checks the same limit. After a downgrade a longer description stays
   on the listing, but the owner must shorten it before saving again. */

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

type PlanRow = { plan: string; description_words?: number };

/** Words allowed in the description on this plan; 0 = no limit, undefined while loading. */
export function useDescriptionLimit(plan: string | undefined) {
  const { data } = useQuery({
    queryKey: ["public-plans"],
    queryFn: () => apiGet<{ plans: PlanRow[] }>("/plans/"),
    staleTime: 5 * 60_000,
  });
  const row = data?.plans.find((item) => item.plan === (plan || "free"));
  return row?.description_words;
}

export function DescriptionField({ defaultValue = "", plan, rows = 4, label }: {
  defaultValue?: string; plan?: string; rows?: number; label: string;
}) {
  const { t } = useT();
  const limit = useDescriptionLimit(plan);
  const [words, setWords] = useState(() => countWords(defaultValue));
  const field = useRef<HTMLTextAreaElement>(null);
  const over = Boolean(limit) && words > (limit ?? 0);
  useEffect(() => {
    field.current?.setCustomValidity(over ? t("wc.over", { n: limit ?? 0 }) : "");
  }, [over, limit, t]);
  return (
    <label>
      {label}
      <textarea ref={field} name="description" rows={rows} autoComplete="off" defaultValue={defaultValue} aria-invalid={over}
        aria-describedby="description-count" onInput={(event) => setWords(countWords(event.currentTarget.value))} />
      <small id="description-count" className={over ? "formError" : "odSmall"} aria-live="polite">
        {limit === undefined ? t("wc.count", { n: words })
          : limit === 0 ? t("wc.unlimited", { n: words })
            : over ? t("wc.overBy", { n: words - limit, limit })
              : t("wc.left", { n: words, left: limit - words, limit })}
      </small>
    </label>
  );
}
