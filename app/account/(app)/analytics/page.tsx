import Link from "next/link";
import {
  Card,
  Empty,
  PageHeader,
  SectionTitle,
  actionPill,
  actionPillBrand,
  focusable,
} from "@/app/_components/ui";
import { requireAdmin } from "@/lib/auth";
import { daysAgoIso } from "@/lib/clock";
import {
  getSiteAnalytics,
  getSpotlightAnalytics,
  sumReactions,
  type Row,
} from "@/lib/dal/analytics";

export const metadata = { title: "Analytics" };

const RANGES = [7, 30, 90] as const;

function formatNumber(value: number) {
  return Math.round(value).toLocaleString("en-GB");
}

function formatDuration(ms: number) {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

function formatPercent(fraction: number) {
  return `${Math.round(fraction * 100)}%`;
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

function countryLabel(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  const flag = String.fromCodePoint(
    ...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
  );
  let name = code;
  try {
    name = regionNames.of(code) ?? code;
  } catch {
    // An unknown code shows as itself.
  }
  return `${flag} ${name}`;
}

function shortDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(
    new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))),
  );
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/account/analytics">) {
  await requireAdmin("/account/analytics");
  const { days: rawDays } = await searchParams;
  const days = RANGES.find((range) => String(range) === rawDays) ?? 30;

  const since = await daysAgoIso(days - 1);
  const [site, articles] = await Promise.all([
    getSiteAnalytics(since),
    getSpotlightAnalytics(since),
  ]);

  // Every day in the window gets a column, quiet ones included.
  const dayList: string[] = [];
  for (let i = days - 1; i >= 0; i--) dayList.push(await daysAgoIso(i));
  const byDay = new Map(site.daily.map((row) => [row.day, row]));
  const busiest = Math.max(1, ...site.daily.map((row) => row.views));

  const { totals } = site;

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="The public site, counted without cookies. Your own visits aren't included."
        action={
          <div className="flex gap-2">
            {RANGES.map((range) => (
              <Link
                key={range}
                href={`/account/analytics?days=${range}`}
                className={range === days ? actionPillBrand : actionPill}
                aria-current={range === days ? "page" : undefined}
              >
                {range} days
              </Link>
            ))}
          </div>
        }
      />

      {totals.views === 0 ? (
        <Empty>No visits in this window yet.</Empty>
      ) : (
        <div className="space-y-10">
          <Card>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label="Visitors" value={formatNumber(totals.visitors)} />
              <Stat label="Visits" value={formatNumber(totals.visits)} />
              <Stat label="Page views" value={formatNumber(totals.views)} />
              <Stat
                label="Views per visit"
                value={(totals.visits ? totals.views / totals.visits : 0).toFixed(1)}
              />
              <Stat label="Bounce rate" value={formatPercent(totals.bounceRate)} />
              <Stat label="Time on page" value={formatDuration(totals.avgEngagedMs)} />
            </dl>

            <div className="-mx-7 -mb-7 mt-8 border-t border-line px-7 pt-7 pb-7 sm:-mx-8 sm:-mb-8 sm:px-8 sm:pb-8">
              <div className="flex items-center gap-4 text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
                  Visitors
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-200" />
                  Page views
                </span>
              </div>
              <div className="mt-4 flex h-32 items-end gap-[3px]">
                {dayList.map((day) => {
                  const row = byDay.get(day);
                  const label = row
                    ? `${shortDay(day)}: ${row.visitors} visitors, ${row.views} views`
                    : `${shortDay(day)}: nothing`;
                  return (
                    <div
                      key={day}
                      title={label}
                      className="group relative flex h-full flex-1 items-end"
                    >
                      {row ? (
                        <>
                          <div
                            className="w-full rounded-t bg-brand-200"
                            style={{ height: `max(5px, ${(row.views / busiest) * 100}%)` }}
                          />
                          <div
                            className="absolute inset-x-0 bottom-0 rounded-t bg-brand-600"
                            style={{ height: `max(3px, ${(row.visitors / busiest) * 100}%)` }}
                          />
                        </>
                      ) : (
                        <div className="h-[3px] w-full rounded-full bg-line group-hover:bg-line-strong" />
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-faint">
                <span>{shortDay(dayList[0])}</span>
                <span>Today</span>
              </div>
            </div>
          </Card>

          {articles.length > 0 && (
            <section>
              <SectionTitle hint="Reads in this window. Reactions are all time.">
                Spotlight articles
              </SectionTitle>
              <Card className="overflow-x-auto p-0! sm:p-0!">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th className="px-6 py-3 font-medium">Article</th>
                      <th className="px-3 py-3 text-right font-medium">Visitors</th>
                      <th className="px-3 py-3 text-right font-medium">Views</th>
                      <th className="px-3 py-3 text-right font-medium">Read time</th>
                      <th className="px-3 py-3 text-right font-medium">Scrolled</th>
                      <th className="px-6 py-3 text-right font-medium">😍 😄 😌</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {articles.map((article) => (
                      <tr key={article.id}>
                        <td className="max-w-72 truncate px-6 py-3">
                          <Link
                            href={`/spotlight/${article.slug}`}
                            className={`rounded hover:text-brand-700 ${focusable}`}
                          >
                            {article.headline}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {formatNumber(article.visitors)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-muted">
                          {formatNumber(article.views)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-muted">
                          {article.avgEngagedMs ? formatDuration(article.avgEngagedMs) : "–"}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-muted">
                          {article.avgScroll ? `${Math.round(article.avgScroll)}%` : "–"}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3 text-right tabular-nums text-muted">
                          {sumReactions(article.reactions) === 0
                            ? "–"
                            : `${article.reactions.love} · ${article.reactions.great} · ${article.reactions.meh}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </section>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <RankList title="Pages" unit="views" rows={site.pages} />
            <RankList title="Sources" unit="visits" rows={site.referrers} />
            <RankList
              title="Countries"
              unit="visitors"
              rows={site.countries.map((row) => ({ ...row, label: countryLabel(row.label) }))}
            />
            <RankList
              title="Devices"
              unit="visitors"
              rows={site.devices.map((row) => ({
                ...row,
                label: row.label.charAt(0).toUpperCase() + row.label.slice(1),
              }))}
            />
            <RankList title="Browsers" unit="visitors" rows={site.browsers} />
            <RankList title="Operating systems" unit="visitors" rows={site.systems} />
            {site.campaigns.length > 0 && (
              <RankList title="Campaigns (utm_source)" unit="visits" rows={site.campaigns} />
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</dd>
    </div>
  );
}

function RankList({ title, unit, rows }: { title: string; unit: string; rows: Row[] }) {
  const top = Math.max(1, ...rows.map((row) => row.value));
  return (
    <Card>
      <div className="mb-4 flex items-baseline justify-between text-xs">
        <h2 className="font-semibold uppercase tracking-[0.1em] text-muted">{title}</h2>
        <span className="text-faint">{unit}</span>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((row) => (
            <li key={row.label} className="relative flex items-center justify-between gap-4 px-3 py-1.5 text-sm">
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 rounded-lg bg-brand-500/10"
                style={{ width: `${(row.value / top) * 100}%` }}
              />
              <span className="relative min-w-0 truncate">{row.label}</span>
              <span className="relative shrink-0 tabular-nums text-muted">
                {formatNumber(row.value)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
