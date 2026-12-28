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
            At Hall Farm, we have the whole gym to ourselves. I coach you
            one-to-one or with a friend. If you train together, you can have
            completely different goals and still share a session.
          </p>
          <a className="ptJump" href="#prices">
            View prices and enquire ↓
          </a>
          <ul>
            <li>
              <strong>Fat loss</strong>
              I’ll help you lose body fat while keeping your strength. We’ll
              look at how you eat and train across a typical week and pick
              changes you can stick to.
            </li>
            <li>
              <strong>Strength and muscle growth</strong>
              I’ll coach your technique and record your lifts. You’ll know when
              to add weight, when to aim for another rep and how much stronger
              you’re getting.
            </li>
            <li>
              <strong>Training for longevity</strong>
              What do you want to keep doing in ten years’ time? Whether it’s
              playing sport or walking in the hills, we’ll build the strength,
              fitness and mobility you need for it.
            </li>
          </ul>
          <p className="ptQual">
            BSc (Hons) Strength &amp; Conditioning
            <br />
            Level 3 Personal Trainer · Level 2 Gym Instructor
          </p>
          <a className="ptText" href="/training/longevity.webp">
            Training for longevity · View poster ↗
          </a>
        </div>
        <div className="ptRates" id="prices">
          <h2>Session prices</h2>
          <p>
            Start with a single session or pay upfront for 4, 8 or 12. The
            larger the block, the less you pay per session.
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
              or message me for a quote.
            </p>
          )}
          {packs
            .filter((p) => p.count === 4)
            .map((p) => (
              <p className="ptExample" key={p.count}>
                Training together? Four sessions work out at{" "}
                {money(p.joint / 8)}
                each per session, or {money(p.joint / 2)} each for all four.
              </p>
            ))}
          <a className="farmBtn" href="/calendar?session=pt">
            Ask about availability <span aria-hidden="true">→</span>
          </a>
          <small>
            Send me your preferred days and times. Once I’ve confirmed your
            booking, you can pay in the{" "}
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
