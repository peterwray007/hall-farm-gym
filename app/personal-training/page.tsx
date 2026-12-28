import Hub from "../hub";
import { supabase } from "../../lib/supabase";
import { ptPrice, ptSessions } from "../../lib/pt-pricing";
import "./training.css";

export const revalidate = 60;
const money = (p: number) => "£" + (p / 100).toFixed(2).replace(/\.00$/, "");

export default async function Page() {
  const { data } = await supabase()
    .from("shop_products")
    .select("slug,price_pence")
    .eq("active", true)
    .in("slug", [
      "pt-single",
      "pt-4-sessions",
      "pt-8-sessions",
      "pt-12-sessions",
    ]);
  const packs = (data || [])
    .map(({ slug, price_pence }) => ({
      count: ptSessions(slug),
      solo: ptPrice(price_pence, slug),
      joint: ptPrice(price_pence, slug, 2),
    }))
    .sort((a, b) => a.count - b.count);
  return (
    <Hub page="/personal-training">
      <main className="ptGuide">
        <div className="ptBio">
          <div className="ptCoach">
            <img src="/training/peter.webp" alt="Peter Wray at Hall Farm Gym" />
            <div>
              <strong>Peter Wray</strong>
              <span>WrayFitness · Stapleford</span>
            </div>
          </div>
          <h1>Personal training</h1>
          <p>
            Train with me on your own or with a partner. We’ll have Hall Farm
            Gym to ourselves, so you can learn at your own pace.
          </p>
          <a className="ptJump" href="#prices">View prices and enquire ↓</a>
          <ul>
            <li>
              <strong>Fat loss</strong>We’ll build a routine around your week
              and work on everyday habits like portion sizes and daily walks.
            </li>
            <li>
              <strong>Strength and muscle</strong>I’ll show you how to lift,
              help you choose the right weights and track your progress.
            </li>
            <li>
              <strong>Fitness and mobility</strong>We’ll work on stamina,
              balance and movement so you can stay active as you get older.
            </li>
          </ul>
          <p className="ptQual">
            BSc (Hons) Strength &amp; Conditioning
            <br />
            Level 3 Personal Trainer · Level 2 Gym Instructor
          </p>
          <a className="ptText" href="/training/longevity.webp">
            View my training for longevity poster ↗
          </a>
        </div>
        <div className="ptRates" id="prices">
          <h2>Session prices</h2>
          <p>
            Pay for one session or buy a block for a lower rate. Joint prices
            cover both of you.
          </p>
          {packs.length ? (
            <table aria-label="Personal training prices in pounds">
              <thead>
                <tr>
                  <th scope="col">Sessions</th>
                  <th scope="col">One-to-one</th>
                  <th scope="col">Joint PT</th>
                </tr>
              </thead>
              <tbody>
                {packs.map(({ count, solo, joint }) => (
                  <tr key={count}>
                    <th scope="row">{count}</th>
                    <td>
                      {money(solo)}
                      <small>{money(solo / count)} / session</small>
                    </td>
                    <td>
                      {money(joint)}
                      <small>{money(joint / count)} / session</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>
              Prices are unavailable here just now.{" "}
              <a className="ptText" href="/shop?section=wrayfitness">
                Check the shop
              </a>{" "}
              or message me for a quote.
            </p>
          )}
          {packs
            .filter((p) => p.count === 4)
            .map((p) => (
              <p className="ptExample" key={p.count}>
                For example, four joint sessions cost {money(p.joint)} in total.
                Split equally, that’s {money(p.joint / 2)} each for the block.
              </p>
            ))}
          <a className="farmBtn" href="/calendar?session=pt">
            Enquire about PT <span aria-hidden="true">→</span>
          </a>
          <small>
            Tell me what times suit you. Wait for me to confirm your booking
            before you pay in the{" "}
            <a className="ptText" href="/shop?section=wrayfitness">
              PT shop
            </a>
            .
          </small>
        </div>
      </main>
    </Hub>
  );
}
