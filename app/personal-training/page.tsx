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
          <h1>Personal Training</h1>
          <p>
            Bespoke one-to-one and joint personal training in a completely
            private gym, tailored to your goals, experience and lifestyle.
          </p>
          <a className="ptJump" href="#prices">
            View prices and enquire ↓
          </a>
          <h2>Areas of expertise</h2>
          <ul>
            <li>Fat loss and body composition</li>
            <li>Strength and muscle development</li>
            <li>Sports performance and conditioning</li>
            <li>Mobility and functional fitness</li>
            <li>Longevity and healthy ageing</li>
            <li>Building confidence in the gym</li>
          </ul>
          <h2>Qualifications</h2>
          <ul>
            <li>BSc (Hons) Strength &amp; Conditioning</li>
            <li>Level 3 Personal Trainer</li>
            <li>Level 2 Gym Instructor</li>
          </ul>
          <a className="ptText" href="/training/longevity.webp">
            Training for longevity · View poster ↗
          </a>
        </div>
        <div className="ptRates" id="prices">
          <h2>Session prices</h2>
          <p>
            Every session includes technique coaching and progress tracking.
            A personalised training programme is only included with PT packages
            of 4, 8 or 12 sessions.
          </p>
          <p>
            Pay upfront for a package to get a lower rate per session.
          </p>
          {packs.length ? (
            <table aria-label="Personal training prices in pounds">
              <thead>
                <tr>
                  <th scope="col">Sessions</th>
                  <th scope="col">One-to-one</th>
                  <th scope="col">Joint (for two)</th>
                </tr>
              </thead>
              <tbody>
                {packs.map(({ count, solo, joint }) => (
                  <tr key={count}>
                    <th scope="row">{count}</th>
                    <td>
                      {money(solo)}
                      {count > 1 && (
                        <small>{money(solo / count)} per session</small>
                      )}
                    </td>
                    <td>
                      {money(joint)}
                      {count > 1 && (
                        <small>{money(joint / count)} per session</small>
                      )}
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
              or message Peter for a quote.
            </p>
          )}
          {packs
            .filter((p) => p.count === 4)
            .map((p) => (
              <p className="ptExample" key={p.count}>
                A block of four joint sessions costs {money(p.joint / 2)} per
                person. That works out at {money(p.joint / 8)} each per session.
              </p>
            ))}
          <a className="farmBtn" href="/calendar?session=pt">
            Ask about availability <span aria-hidden="true">→</span>
          </a>
          <small>
            Please wait for Peter to confirm your session before paying in the{" "}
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
