"use client";
import { useState, useEffect, useCallback, FormEvent } from "react";
import "./register.css";
const labels = { group: "Group", solo: "Solo PT", joint: "Joint PT" };
type Kind = keyof typeof labels;
const kinds = Object.keys(labels) as Kind[];
type Client = { id: string; name: string; email: string | null; phone: string };
type Enquiry = Client & { kind: Kind; preference: string };
type Data = {
  clients: Client[];
  requests: Enquiry[];
  bookings: {
    id: string;
    client: string;
    day: string;
    start_time: string;
    kind: Kind;
    attended: boolean;
  }[];
  credits: {
    client: string;
    id: string;
    amount: number;
    kind: Kind;
    reason: string;
    created_at: string;
  }[];
};
const london = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
const offset = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
const title = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
function typeSelect() {
  return (
    <label>
      Training
      <select name="kind">
        {kinds.map((k) => (
          <option key={k} value={k}>
            {labels[k]}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Register({ token }: { token: string }) {
  const [data, setData] = useState<Data>(),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [tab, setTab] = useState("Register"),
    [day, setDay] = useState(london),
    [query, setQuery] = useState("");
  const run = useCallback(
    async (payload?: object, success = "Saved") => {
      setBusy(true);
      setMsg("");
      try {
        const res = await fetch("/api/training/admin", {
          method: payload ? "POST" : "GET",
          cache: "no-store",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: payload ? JSON.stringify(payload) : undefined,
        });
        const result = await res.json();
        if (!res.ok) {
          setMsg(result.error || "Please refresh.");
          return false;
        }
        setData(result);
        setMsg(payload ? success : "");
        return true;
      } catch {
        setMsg("Connection interrupted. Refresh to check before retrying.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [token],
  );
  useEffect(() => {
    void run();
  }, [run]);
  if (!data)
    return (
      <div className="wf">
        {msg || "Loading register…"}{" "}
        {msg && <button onClick={() => run()}>Retry</button>}
      </div>
    );
  const { clients, bookings, credits, requests } = data;
  function balance(id: string, k: Kind) {
    const total = credits
      .filter((c) => c.client === id && c.kind === k)
      .reduce((s, c) => s + c.amount, 0);
    const list = bookings.filter((b) => b.client === id && b.kind === k);
    const used = list.filter((b) => b.attended).length;
    return { total, used, left: total - used, booked: list.length - used };
  }
  const options = (exclude?: string) =>
    clients
      .filter((c) => c.id !== exclude)
      .map((c) => (
        <option value={c.id} key={c.id}>
          {c.name}
          {c.email && c.name !== c.email ? " · " + c.email : ""}
        </option>
      ));
  function booking(q?: Enquiry) {
    const match =
      q?.kind === "group" &&
      q.preference.match(/(Monday|Wednesday|Friday).*?(7am|8am|4pm)/);
    const start = match
      ? offset(
          london(),
          ({ Monday: 8, Wednesday: 10, Friday: 12 }[match[1]]! -
            new Date(london()).getUTCDay()) %
            7,
        )
      : q
        ? london()
        : day;
    return (
      <form
        key={start}
        onSubmit={async (e) => {
          const f = fields(e);
          if (
            await run(
              {
                ...f,
                client: f.client || undefined,
                action: "book",
                request: q?.id,
              },
              "Added to register. Confirm directly with your client.",
            )
          ) {
            setDay(String(f.day));
            setTab("Register");
            e.target instanceof HTMLFormElement &&
              e.target.closest("details")?.removeAttribute("open");
          }
        }}
      >
        <label>
          Client
          <select name="client" required={!q}>
            <option value="">
              {q ? "Match or create by email" : "Choose client"}
            </option>
            {options()}
          </select>
        </label>
        {!q && typeSelect()}
        <label>
          First date
          <input name="day" type="date" required defaultValue={start} />
        </label>
        <label>
          Time
          <input
            name="time"
            type="time"
            required
            defaultValue={
              match
                ? match[2] === "4pm"
                  ? "16:00"
                  : match[2] === "7am"
                    ? "07:00"
                    : "08:00"
                : ""
            }
          />
        </label>
        <label>
          Weeks including first session
          <input
            type="number"
            min="1"
            max="52"
            name="weeks"
            required
            defaultValue="1"
          />
        </label>
        <small>
          Check GymPod first. This only adds names to your register. Message the
          client separately.
        </small>
        <button>Add to register</button>
      </form>
    );
  }
  function clientForm(c?: Client) {
    return (
      <form
        onSubmit={async (e) => {
          const el = e.currentTarget;
          if (await run({ ...fields(e), action: "client", client: c?.id })) {
            if (!c) {
              el.reset();
              setQuery("");
            }
            el.closest("details")?.removeAttribute("open");
          }
        }}
      >
        <label>
          Name
          <input name="name" maxLength={120} required defaultValue={c?.name} />
        </label>
        <label>
          Payment email
          <input
            type="email"
            name="email"
            maxLength={254}
            defaultValue={c?.email || ""}
          />
        </label>
        <label>
          Phone
          <input type="tel" name="phone" defaultValue={c?.phone} />
        </label>
        <button>Save client</button>
      </form>
    );
  }
  const list = bookings.filter((b) => b.day === day);
  const times = Array.from(
    new Set([
      ...list.map((b) => b.start_time.slice(0, 5)),
      ...([1, 3, 5].includes(new Date(day).getUTCDay())
        ? ["07:00", "08:00", "16:00"]
        : []),
    ]),
  ).sort();
  const dates = Array.from(new Set(bookings.map((b) => b.day)));
  return (
    <div className="wf">
      <div className="wr">
        <h2>Training</h2>
        <button disabled={busy} onClick={() => run()}>
          Refresh
        </button>
      </div>
      <fieldset disabled={busy}>
        <div className="wr">
          {["Register", "Clients", "Enquiries"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setMsg("");
              }}
            >
              {t}
              {t === "Enquiries" ? " (" + requests.length + ")" : ""}
            </button>
          ))}
        </div>
        <div role="status">{busy ? "Updating…" : msg}</div>
        {tab === "Register" ? (
          <>
            <div className="wr">
              <button
                aria-label="Previous day"
                onClick={() => setDay(offset(day, -1))}
              >
                ←
              </button>
              <input
                aria-label="Register date"
                type="date"
                value={day}
                onChange={(e) => {
                  if (e.target.value) setDay(e.target.value);
                }}
              />
              <button
                aria-label="Next day"
                onClick={() => setDay(offset(day, 1))}
              >
                →
              </button>
            </div>
            {dates.length > 0 && (
              <select
                aria-label="Booked dates"
                value=""
                onChange={(e) => {
                  if (e.target.value) setDay(e.target.value);
                }}
              >
                <option value="">Jump to a booked date</option>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {title(d)} {d.slice(0, 4)}
                  </option>
                ))}
              </select>
            )}
            <details>
              <summary>+ Add booking</summary>
              {clients.length ? (
                booking()
              ) : (
                <button onClick={() => setTab("Clients")}>
                  Add your first client
                </button>
              )}
            </details>
            <div className="wr">
              <strong>{title(day)}</strong>
              <button onClick={() => setDay(london())}>Today</button>
            </div>
            <small>
              Tick attendance to use one credit. Untick to restore it.
            </small>
            {!times.length && <p>No bookings today.</p>}
            {times.map((time) => {
              const rows = list.filter(
                (b) => b.start_time.slice(0, 5) === time,
              );
              const k = rows[0]?.kind || "group";
              return (
                <div className="wc" key={time}>
                  <div className="wr">
                    <strong>
                      {time} · {labels[k]}
                    </strong>
                    {k === "group" &&
                      (rows.length === 6
                        ? "Full"
                        : 6 - rows.length + " places left")}
                  </div>
                  {rows.map((b) => {
                    const left = balance(b.client, k).left;
                    return (
                      <div className="wr" key={b.id}>
                        <label className="tick">
                          <input
                            type="checkbox"
                            checked={b.attended}
                            disabled={!b.attended && (!left || day > london())}
                            onChange={(e) =>
                              run({
                                action: "mark",
                                id: b.id,
                                attended: e.target.checked,
                              })
                            }
                          />
                          <span>
                            {clients.find((c) => c.id === b.client)?.name}
                            <small className={left <= 2 ? "low" : ""}>
                              {b.attended ? "Attended · " : ""}
                              {!left && !b.attended
                                ? "Needs credit"
                                : left + " left"}
                            </small>
                          </span>
                        </label>
                        {!b.attended && (
                          <button
                            onClick={() =>
                              confirm("Remove this booking only?") &&
                              run({ action: "cancel", id: b.id })
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </>
        ) : tab === "Clients" ? (
          <>
            <details>
              <summary>+ New client</summary>
              {clientForm()}
            </details>
            <input
              type="search"
              aria-label="Find client"
              placeholder="Find a client"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <small>
              New shop purchases match by email. Joint PT uses one shared credit
              per pair.
            </small>
            {clients
              .filter((c) =>
                [c.name, c.email, c.phone]
                  .join(" ")
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((c) => (
                <div key={c.id} className="wc">
                  <strong>{c.name}</strong>
                  {c.email !== c.name && <small>{c.email}</small>}
                  {kinds.map((k) => {
                    const { total, left, used, booked } = balance(c.id, k);
                    return total || booked ? (
                      <div className="wr" key={k}>
                        <div>
                          {labels[k]}
                          <small>
                            {total} credited · {used} used · {booked} unmarked
                          </small>
                        </div>
                        <b className={left <= 2 || booked > left ? "low" : ""}>
                          {left} left
                        </b>
                      </div>
                    ) : null;
                  })}
                  <details>
                    <summary>Adjust or transfer credits</summary>
                    <form
                      onSubmit={async (e) => {
                        const el = e.currentTarget,
                          f = fields(e);
                        if (
                          confirm("Apply this change to " + c.name + "?") &&
                          (await run({
                            ...f,
                            action: "adjust",
                            client: c.id,
                            key: crypto.randomUUID(),
                          }))
                        ) {
                          el.reset();
                          el.closest("details")?.removeAttribute("open");
                        }
                      }}
                    >
                      {typeSelect()}
                      <label>
                        Credits (+ to add, − to deduct)
                        <input
                          type="number"
                          min="-500"
                          max="500"
                          required
                          name="amount"
                        />
                      </label>
                      <label>
                        Transfer to (enter a positive number)
                        <select name="dest">
                          <option value="">No transfer</option>
                          {options(c.id)}
                        </select>
                      </label>
                      <label>
                        Reason
                        <input
                          required
                          name="reason"
                          maxLength={220}
                          placeholder="Cash, refund or transfer"
                        />
                      </label>
                      <button>Apply change</button>
                    </form>
                  </details>
                  <details>
                    <summary>History &amp; contact details</summary>
                    {credits
                      .filter((a) => a.client === c.id)
                      .map((a) => (
                        <small key={a.id}>
                          {title(a.created_at)} · {labels[a.kind]}{" "}
                          {a.amount > 0 ? "+" : ""}
                          {a.amount} · {a.reason}
                        </small>
                      ))}
                    {bookings
                      .filter((b) => b.client === c.id)
                      .map((b) => (
                        <small key={b.id}>
                          {title(b.day)} {b.start_time.slice(0, 5)} ·{" "}
                          {labels[b.kind]} ·{" "}
                          {b.attended ? "Attended" : "Unmarked"}
                        </small>
                      ))}
                    {clientForm(c)}
                  </details>
                </div>
              ))}
          </>
        ) : (
          <>
            {!requests.length && <p>No pending enquiries.</p>}
            {requests.map((q) => (
              <div className="wc" key={q.id}>
                <strong>
                  {q.name} · {labels[q.kind]}
                </strong>
                <p>{q.preference}</p>
                <a href={"tel:" + q.phone}>{q.phone}</a>
                <br />
                <a href={"mailto:" + q.email}>{q.email}</a>
                <details>
                  <summary>Confirm booking</summary>
                  {booking(q)}
                </details>
                <button
                  onClick={() =>
                    confirm("Dismiss this enquiry?") &&
                    run({ action: "dismiss", request: q.id })
                  }
                >
                  Dismiss
                </button>
              </div>
            ))}
          </>
        )}
      </fieldset>
    </div>
  );
}
