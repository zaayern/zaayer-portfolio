const USE_CASES = [
  {
    id: 'uc1',
    label: 'UC 1',
    ticket: 'VFX-1',
    release: 'Release 1',
    title: 'USD ↔ CAD Direction & Cash Amount Input',
    userStory:
      'As a user exchanging physical cash, I want to enter the amount I have and toggle between CAD → USD and USD → CAD in plain English so that I don\'t have to decode dealer "We Buy / We Sell" terminology.',
    goal: 'Capture the user\'s exact cash amount and conversion direction',
    actor: 'End User',
    preConditions: 'User is on the VanFX App tab; no search has run automatically.',
    postConditions:
      'Valid cash amount and direction (CAD_TO_USD or USD_TO_CAD) are ready for rate comparison.',
    scenario: [
      'User enters a cash amount in the "I have" input.',
      'User clicks the swap button (⇄) if they want to switch between CAD → USD and USD → CAD.',
      'App updates the plain-English helper label indicating whether dealer Sell or Buy rates will be compared.',
    ],
    acceptanceCriteria: [
      'Supports positive numeric cash amounts and blocks empty, zero, or negative submissions with an inline message.',
      '1-click swap flips I have and I want currencies immediately without losing the entered amount.',
      'Release 1 restricts currency options to USD and CAD only.',
    ],
  },
  {
    id: 'uc2',
    label: 'UC 2',
    ticket: 'VFX-2',
    release: 'Release 1',
    title: 'Location Selection (GPS, Postal Code, or Address)',
    userStory:
      'As a Metro Vancouver resident or visitor, I want to use my current GPS location or type a postal code or address so that I only see exchange branches convenient to me.',
    goal: 'Resolve the user\'s starting coordinates in Metro Vancouver',
    actor: 'End User',
    preConditions: 'User is on the VanFX App search panel.',
    postConditions: 'Starting latitude/longitude coordinates are stored for distance calculation.',
    scenario: [
      'User clicks Use My Location (granting browser GPS permission) OR types a Metro Vancouver postal code/address.',
      'On search submission, the app geocodes the text input (if not using GPS) into coordinates.',
      'App displays the resolved starting location above the results.',
    ],
    acceptanceCriteria: [
      'Browser GPS button captures coordinates and gracefully handles permission denial with a clear fallback prompt.',
      'Accepts Canadian postal codes (with or without space, e.g., V6B 1A1 or V6B1A1) and Metro Vancouver street addresses/neighborhoods.',
      'Displays a clear inline error if an address cannot be resolved.',
    ],
  },
  {
    id: 'uc3',
    label: 'UC 3',
    ticket: 'VFX-3',
    release: 'Release 1',
    title: 'Search Radius Filtering',
    userStory:
      'As a user who doesn\'t want to drive across town for a tiny rate difference, I want to set a kilometer radius around my location so that results are limited to practical nearby branches.',
    goal: 'Filter the 14 Metro Vancouver branches to those within the user\'s distance threshold',
    actor: 'End User',
    preConditions: 'User has provided a valid starting location (or selected All Metro Vancouver).',
    postConditions:
      'Only branches whose straight-line distance from the starting point is <= radiusKm are displayed.',
    scenario: [
      'User selects a radius preset (2 km, 5 km, 10 km, 25 km, or All Metro Vancouver).',
      'App computes Haversine distance (in km) from the user\'s starting point to each branch.',
      'Branches outside the radius are excluded from the ranked list.',
    ],
    acceptanceCriteria: [
      'Distance is displayed cleanly to 1 decimal place (e.g., 2.4 km away).',
      'If 0 branches fall within the chosen radius, the UI shows the nearest branch\'s distance and a 1-click button to widen the radius.',
      'Selecting All Metro Vancouver displays all 14 branches across all 5 chains.',
    ],
  },
  {
    id: 'uc4',
    label: 'UC 4',
    ticket: 'VFX-4',
    release: 'Release 1',
    title: 'Live Rate Aggregation via Cloudflare Pages Function',
    userStory:
      'As a user comparing cash exchange rates, I want the rates to reflect the exact live numbers currently published on each company\'s website so that I can trust the quote before walking in.',
    goal: 'Fetch, parse, and cache live USD Buy/Sell rates from all 5 verified Metro Vancouver chains',
    actor: 'System / Cloudflare Pages Function (/api/rates)',
    preConditions: 'User submits a search on the VanFX App tab.',
    postConditions:
      'Frontend receives normalized live USD Buy and Sell rates, published timestamps, and per-source status for all 5 chains.',
    scenario: [
      'Frontend requests /api/rates.',
      'Cloudflare Pages Function checks its 5-minute edge cache; on miss, fetches all 5 official rate pages in parallel.',
      'Each exchange\'s parser extracts USD Buy, USD Sell, and published timestamp, validating buyRate < sellRate.',
      'Response returns live data plus an unavailable flag for any source that timed out or failed to parse.',
    ],
    acceptanceCriteria: [
      'Live rates match the numbers published on each bureau\'s official website at fetch time.',
      'Failure of any single exchange website does not break the other 4 sources; unavailable sources are explicitly flagged in the UI.',
      'Never falls back to fabricated or hardcoded mock rates.',
    ],
  },
  {
    id: 'uc5',
    label: 'UC 5',
    ticket: 'VFX-5',
    release: 'Release 1',
    title: 'Ranked Branch Comparison & Savings Calculation',
    userStory:
      'As a user, I want matching branches ranked by the exact amount of cash I\'ll receive so that I can immediately spot the best deal and see how much I\'m saving.',
    goal: 'Rank in-radius branches by highest user cash payout and quantify local savings',
    actor: 'End User',
    preConditions: 'Live rates are loaded and at least one branch falls within the user\'s radius.',
    postConditions: 'Branches render in descending order of user cash payout with clear savings metrics.',
    scenario: [
      'For CAD → USD, app calculates payout = amount / sellRate; for USD → CAD, app calculates payout = amount * buyRate.',
      'App sorts in-radius branches from highest payout to lowest (tie-breaker: closest distance).',
      'Top banner displays savings vs. the lowest-paying branch in radius; secondary cards show the dollar difference vs. #1.',
    ],
    acceptanceCriteria: [
      'Top-ranked branch always yields the highest cash payout for the selected direction.',
      'Savings callout accurately reflects the difference between the best and worst live rates in the user\'s radius (with no bank benchmarks).',
      'Changing amount, direction, or radius updates rankings accurately.',
    ],
  },
  {
    id: 'uc6',
    label: 'UC 6',
    ticket: 'VFX-6',
    release: 'Release 1',
    title: 'Branch Details, Rate Verification & Directions',
    userStory:
      'As a user ready to exchange cash, I want to see the branch\'s address, hours, phone number, live source timestamp, and a link to verify the rate or get directions so that I can head over with confidence.',
    goal: 'Provide actionable visit details and source transparency on every branch card',
    actor: 'End User',
    preConditions: 'Ranked branch list is displayed.',
    postConditions:
      'User can verify the live rate on the official bureau site, call the branch, or launch Google Maps directions in one click.',
    scenario: [
      'User reviews the winning branch card.',
      'User checks the branch\'s address, static operating hours, payment note, and source published timestamp.',
      'User clicks Verify on Official Site ↗ or Get Directions ↗.',
    ],
    acceptanceCriteria: [
      'Every branch card displays full address, static hours, clickable phone number, source published timestamp, official rate-page link, and Google Maps directions link.',
      'All external links open safely in a new tab (target="_blank" rel="noopener noreferrer").',
    ],
  },
  {
    id: 'uc7',
    label: 'UC 7',
    ticket: 'VFX-7',
    release: 'Release 2',
    title: 'Multi-Currency Selection (EUR, GBP, JPY, MXN & More)',
    userStory:
      'As a traveler exchanging currencies beyond USD, I want to choose from additional major currencies (EUR, GBP, JPY, MXN, CNY, AUD, INR) in the "I have / I want" selectors so that I can compare walk-in cash payouts for any trip using the same plain-English flow.',
    goal: 'Extend the "I have / I want" currency dropdowns beyond USD ↔ CAD while keeping CAD as the base local cash currency',
    actor: 'End User',
    preConditions: 'Release 2 currency options are enabled in the data-driven currency config.',
    postConditions:
      'Selected CAD ↔ Foreign currency pair and cash amount are ready for live rate lookup and payout calculation.',
    scenario: [
      'User opens the "I have" or "I want" currency selector pill.',
      'User chooses a supported foreign currency (e.g., EUR, GBP, JPY, MXN).',
      'User clicks the swap button (⇄) to flip between buying foreign cash with CAD and selling foreign cash for CAD.',
    ],
    acceptanceCriteria: [
      'Enabling new currencies requires only updating the currency config array with zero UI redesign.',
      'Selecting a foreign currency automatically pairs it with CAD (or swaps cleanly when the same currency is picked on both sides).',
      'Helper caption clearly reflects whether dealer Sell or Buy rates are being compared for the selected currency.',
    ],
  },
  {
    id: 'uc8',
    label: 'UC 8',
    ticket: 'VFX-8',
    release: 'Release 2',
    title: 'Interactive Map View with Branch Pins & Radius Circle',
    userStory:
      'As a user deciding whether a slightly better rate is worth the drive, I want to view matching exchange branches on an interactive map with my chosen radius circle overlaid so that I can visually compare branch proximity alongside live cash payouts.',
    goal: 'Provide a visual spatial view of in-radius branches alongside the ranked list',
    actor: 'End User',
    preConditions: 'User has submitted a search with a valid starting location and live rates are loaded.',
    postConditions:
      'Matching branches render as interactive map pins within the drawn radius circle, synced with the ranked results.',
    scenario: [
      'User toggles from List View to Map View (or views split layout on desktop).',
      'Map centers on the user\'s starting coordinates, draws the selected kilometer radius circle, and plots pins for all matching branches (highlighting #1 Best Rate in emerald).',
      'User clicks a branch pin to inspect its payout, rate, distance, and quick links to verify or get directions.',
    ],
    acceptanceCriteria: [
      'Changing the search radius dynamically updates both the drawn radius circle and visible branch pins.',
      '#1 Best Rate pin is visually distinct from other pins.',
      'Map remains responsive and touch-friendly on mobile without degrading initial page-load performance (lazy-loaded only when Map View is opened).',
    ],
  },
  {
    id: 'uc9',
    label: 'UC 9',
    ticket: 'VFX-9',
    release: 'Release 2',
    title: 'Multi-Currency Live Rate Parsing & Per-Bureau Availability',
    userStory:
      'As a user searching for a foreign currency beyond USD, I want /api/rates to parse live rates for all supported currencies from each exchange and accurately report which bureaus do not quote a given currency so that I only see verified live quotes.',
    goal: 'Extend each bureau parser to return a dictionary of supported currencies and explicitly distinguish unsupported pairs from scraping failures',
    actor: 'System / Cloudflare Pages Function (/api/rates)',
    preConditions: 'User submits a search for a Release 2 currency pair.',
    postConditions:
      '/api/rates returns normalized buy and sell rates for every currency each bureau publishes, omitting or marking unsupported pairs without failing the bureau.',
    scenario: [
      '/api/rates fetches all 5 official rate pages in parallel.',
      'Each isolated parser extracts all configured Release 2 currencies present on that bureau\'s rate board, validating buyRate < sellRate per currency (normalizing unit multipliers such as JPY per 1 vs. per 100 units).',
      'If a bureau does not list a currency, it remains status: "live" for the currencies it does quote and omits the unsupported currency cleanly.',
    ],
    acceptanceCriteria: [
      'Every parsed currency enforces buyRate < sellRate and normalizes rates to CAD per 1 unit of foreign currency.',
      'A bureau not carrying a secondary currency does not trigger a false "site unavailable" error.',
      'Never invents or cross-calculates synthetic rates for unsupported currencies.',
    ],
  },
  {
    id: 'uc10',
    label: 'UC 10',
    ticket: 'VFX-10',
    release: 'Release 2',
    title: 'Partial Currency Coverage & Bureau Availability Notices',
    userStory:
      'As a user comparing a foreign currency that not every local bureau carries, I want results to rank only the nearby branches that actually quote that currency while showing a calm notice about nearby bureaus that don\'t carry it so that I don\'t waste a trip.',
    goal: 'Gracefully rank available bureaus and communicate missing currency coverage clearly in the UI',
    actor: 'End User',
    preConditions:
      'Live multi-currency rates are loaded and at least one nearby bureau does not quote the user\'s selected currency.',
    postConditions:
      'Ranked list displays only branches with live quotes for the selected currency, paired with a non-blocking notice for excluded nearby bureaus.',
    scenario: [
      'User searches for 1000 CAD → MXN within 10 km.',
      'App filters in-radius branches to those with a verified live MXN quote and ranks them by highest cash payout.',
      'Below the summary strip, a calm note lists any in-radius bureaus that do not publish an MXN rate online (recommending calling ahead).',
      'If 0 in-radius bureaus quote that currency, the UI shows the nearest branch that does carry it with a 1-click radius expansion button.',
    ],
    acceptanceCriteria: [
      'Bureaus lacking a live quote for the selected currency never appear with $0, NaN, or estimated payouts.',
      'Savings calculation compares only across in-radius branches that have a live quote for the selected currency.',
      'Zero-coverage state clearly distinguishes "no nearby bureaus quote [Currency]" from "no branches in radius."',
    ],
  },
  {
    id: 'uc11',
    label: 'UC 11',
    ticket: 'VFX-11',
    release: 'Release 2',
    title: 'Address & Postal Code Autocomplete',
    userStory:
      'As a user typing a Metro Vancouver street address, neighborhood, or postal code, I want live autocomplete suggestions to appear as I type so that I can pick my exact starting location quickly without typos or failed lookups.',
    goal: 'Provide fast, keyboard-accessible Metro Vancouver typeahead suggestions backed by /api/geocode?suggest=1',
    actor: 'End User',
    preConditions: 'User is typing in the starting location input on either tab.',
    postConditions:
      'Selecting a suggestion populates the input and immediately stores the resolved lat/lng coordinates for instant distance filtering on submit.',
    scenario: [
      'User types 3+ characters (e.g., 800 W Pender, Metrotown, or V4N 6T8).',
      'App debounces input (220ms) and queries /api/geocode?q=...&suggest=1, combining BC Government\'s official Address Geocoder, Photon, and Canadian postal code FSA fallback.',
      'User clicks or presses Enter on a suggestion to populate coordinates immediately.',
    ],
    acceptanceCriteria: [
      'Suggestions are scoped strictly to Metro Vancouver / Fraser Valley (lat 49.00–49.45, lng -123.35 to -122.15).',
      'Newer Canadian postal codes (e.g., V4N 6T8) resolve reliably via FSA fallback when omitted from OpenStreetMap.',
      'Dropdown supports mouse click, ArrowUp/ArrowDown, Enter, and Escape without stealing input focus.',
    ],
  },
];

const FAQS = [
  {
    q: 'Where do VanFX\'s exchange rates come from?',
    a: 'VanFX fetches live published USD/CAD cash rates directly from the official websites of 5 Metro Vancouver exchange chains (VBCE, Charlie\'s Currency Exchange, Kingmark, Happy Currency Exchange, and Columbia Currency Exchange) via a lightweight Cloudflare Pages Function, cached for 5 minutes.',
  },
  {
    q: 'Why does VanFX use "I have / I want" instead of "We Buy / We Sell"?',
    a: 'Exchange bureaus display "We Buy" and "We Sell" from the dealer\'s point of view, which makes it easy to read the wrong column. VanFX flips the math to your perspective—showing the exact cash you\'ll walk away with—while still linking to the official rate table so you can verify it yourself.',
  },
  {
    q: 'Why are only USD and CAD supported right now?',
    a: 'Release 1 focuses strictly on USD ↔ CAD across 5 verified Metro Vancouver chains so we can nail live-rate accuracy, radius ranking, and reliability first. Multi-currency support (EUR, GBP, JPY, MXN, and more—with graceful handling where bureaus don\'t carry every pair) is scoped for Release 2 on the Story Map.',
  },
  {
    q: 'Why isn\'t there a map view or an "Open Now" filter yet?',
    a: 'To keep Release 1 fast, focused, and mobile-friendly, we shipped a list-first comparison with static branch hours and 1-tap Google Maps directions. Interactive map pins with a radius circle are planned for Release 2, while live "Open now" filtering, sort toggles, and additional North Shore / Tri-Cities bureaus are planned for Release 3.',
  },
  {
    q: 'What happens if one exchange\'s website is temporarily down?',
    a: 'Each exchange is fetched independently. If one website is unreachable or changes its layout, VanFX still displays live rates from the remaining bureaus and clearly flags the unavailable source—it never invents or fakes rates.',
  },
];

const CHEVRON_SVG = `<svg class="faq-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

function renderOverview() {
  return `
    <div class="toc-bar" aria-label="Overview sections">
      <a class="toc-link" href="#spec-background">Background &amp; Pain Points</a>
      <a class="toc-link" href="#spec-objectives">Objectives</a>
      <a class="toc-link" href="#spec-oos">Out of Scope</a>
      <a class="toc-link" href="#spec-impact">Prioritization / Impact</a>
      <a class="toc-link" href="#spec-solution">Solution</a>
      <a class="toc-link" href="#spec-risks">Dependencies &amp; Risks</a>
      <a class="toc-link" href="#spec-decisions">Decisions</a>
      <a class="toc-link" href="#spec-links">Helpful Links</a>
    </div>

    <div class="spec-section" id="spec-background">
      <h3>Background &amp; Pain Points</h3>
      <ul>
        <li>Metro Vancouver residents and travelers exchanging physical cash (CAD ↔ USD) face fragmented, hard-to-compare pricing: each local exchange bureau publishes rates on its own website in different table layouts.</li>
        <li><strong>Dealer-Jargon Confusion:</strong> Most exchange websites label columns "We Buy" and "We Sell" from the <em>broker's</em> perspective, causing everyday users to invert the rate or miscalculate how much cash they will actually receive.</li>
        <li><strong>The Distance vs. Rate Trade-Off:</strong> A rate that is 0.4% better across the bridge rarely justifies a 40-minute drive for a $500 exchange, yet no lightweight tool combines live local bureau cash rates with a user-defined search radius.</li>
      </ul>
    </div>

    <div class="spec-section" id="spec-objectives">
      <h3>Objectives</h3>
      <ol>
        <li>Aggregate live, officially published USD/CAD physical cash rates from 5 major Metro Vancouver exchange chains (14 branches) into a single ranked view.</li>
        <li>Eliminate buy/sell confusion with a plain-English <strong>"I have / I want"</strong> calculator showing exact cash payout and savings within the user's radius.</li>
        <li>Make every result immediately actionable with distance, static branch hours, live source timestamps, official verification links, and 1-tap Google Maps directions.</li>
      </ol>
    </div>

    <div class="spec-section" id="spec-oos">
      <h3>Out of Scope (Release 1)</h3>
      <ol>
        <li>Multi-currency support beyond USD and CAD (EUR, GBP, JPY, MXN, etc., handling bureaus that do not quote every pair — deferred to Release 2).</li>
        <li>Interactive map view with branch pins and radius overlay (deferred to Release 2).</li>
        <li>North Shore, Tri-Cities, and smaller independent bureaus beyond the initial 5 verified chains (deferred to Release 3).</li>
        <li>Live "Open now" filtering, Cash vs. Debit filters, and user sort toggles (Best Rate vs. Closest — deferred to Release 3).</li>
        <li>Big-bank / mid-market benchmark comparisons, online wire/transfer quotes, and user accounts.</li>
      </ol>
    </div>

    <div class="spec-section" id="spec-impact">
      <h3>Prioritization / Impact</h3>
      <div class="spec-table-wrap">
        <table class="spec-table">
          <thead>
            <tr>
              <th style="width: 28%;">Key Question</th>
              <th>Answer</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Primary Driver</strong></td>
              <td>Consumer Savings, Transparency &amp; Speed-to-Decision for Physical Cash Exchange</td>
            </tr>
            <tr>
              <td><strong>Target Audience &amp; Impact</strong></td>
              <td>Metro Vancouver travelers, cross-border shoppers, students, and local residents exchanging physical USD/CAD cash who want the best nearby counter without checking 5+ websites manually.</td>
            </tr>
            <tr>
              <td><strong>Manual Workaround (Acceptable?)</strong></td>
              <td>Opening 5+ exchange websites in separate browser tabs, manually decoding "We Buy vs. We Sell," doing division/multiplication on a calculator, and checking each branch's distance on Google Maps. Slow and error-prone.</td>
            </tr>
            <tr>
              <td><strong>Competition</strong></td>
              <td>Individual bureau websites (siloed), static blog comparison articles (stale rates), and online wire-transfer comparators (not applicable to walk-in physical cash).</td>
            </tr>
            <tr>
              <td><strong>Feature Summary</strong></td>
              <td>A zero-login web app that pulls live published USD/CAD cash rates from 5 Metro Vancouver chains via a Cloudflare Pages Function and ranks nearby branches within the user's chosen radius.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="spec-section" id="spec-solution">
      <h3>Solution &amp; Current Functionality</h3>
      <ul>
        <li><strong>Current Functionality:</strong> None (net-new Release 1 launch).</li>
        <li><strong>Solution:</strong> Static front-end web application paired with a serverless Cloudflare Pages Function (<code>/api/rates</code>) hosted on Cloudflare Pages, fetching and caching live HTML rate tables from the 5 verified Metro Vancouver exchange websites.</li>
      </ul>
    </div>

    <div class="spec-section" id="spec-risks">
      <h3>Dependencies / Technical Risks</h3>
      <ol>
        <li><strong>Upstream HTML Layout Drift:</strong> Exchange websites do not offer public JSON APIs; if a bureau redesigns its rate table, its parser could fail. <em>Mitigation:</em> Isolate each bureau into its own parser module with <code>Promise.allSettled</code> so one broken source never takes down the app, and surface an explicit "temporarily unavailable" status badge.</li>
        <li><strong>Buy/Sell Rate Inversion:</strong> Mixing up dealer "Buy" vs. "Sell" would show inaccurate payouts. <em>Mitigation:</em> Enforce strict unit-verified payout math (CAD → USD divides by sellRate; USD → CAD multiplies by buyRate) and verify buyRate &lt; sellRate on every parsed source.</li>
        <li><strong>Postal Code &amp; Address Geocoding:</strong> Converting user-entered Canadian postal codes/addresses to latitude/longitude requires a reliable free geocoder with Metro Vancouver bounding constraints.</li>
      </ol>
    </div>

    <div class="spec-section" id="spec-decisions">
      <h3>Outstanding Questions / Decisions</h3>
      <ol>
        <li><em>Currency Scope for R1:</em> Start strictly with <strong>USD ↔ CAD</strong> to validate the core workflow and live-scraping reliability before expanding to 10+ currencies in R2. <strong>(Decided)</strong></li>
        <li><em>First-Load Behavior:</em> Do not auto-load results on initial visit; wait for the user to enter their exchange details, location, and radius intentionally. <strong>(Decided)</strong></li>
        <li><em>Savings Framing:</em> Compare savings strictly against the worst-paying exchange within the user's radius—no big-bank or mid-market benchmarks. <strong>(Decided)</strong></li>
      </ol>
    </div>

    <div class="spec-section" id="spec-links">
      <h3>Helpful Links</h3>
      <ul>
        <li>VBCE Travel Rates: <a class="spec-link" href="https://www.vbce.ca/travel-rates" target="_blank" rel="noopener noreferrer">https://www.vbce.ca/travel-rates</a></li>
        <li>Charlie's Currency Exchange Rates: <a class="spec-link" href="https://charliescurrency.com/rates/" target="_blank" rel="noopener noreferrer">https://charliescurrency.com/rates/</a></li>
        <li>Kingmark Exchange Rates: <a class="spec-link" href="https://kingmark.ca/exchange-rates/" target="_blank" rel="noopener noreferrer">https://kingmark.ca/exchange-rates/</a></li>
        <li>Happy Currency Exchange: <a class="spec-link" href="https://happycurrency.com/" target="_blank" rel="noopener noreferrer">https://happycurrency.com/</a></li>
        <li>Columbia Currency Exchange Rates: <a class="spec-link" href="https://columbiacurrencyexchange.ca/exchange-rates/" target="_blank" rel="noopener noreferrer">https://columbiacurrencyexchange.ca/exchange-rates/</a></li>
        <li><button type="button" class="uc-summary-row-btn" data-action="go-live-app">Live VanFX App (switches to Rates tab)</button></li>
      </ul>
    </div>
  `;
}

function renderStoryMap() {
  return `
    <p class="story-map-hint">
      Click any Release 1 or Release 2 card (<strong>VFX-1</strong> through <strong>VFX-11</strong>) to jump directly to its corresponding Use Case inside <strong>Requirements</strong>.
    </p>

    <div class="story-map-grid">
      <div class="story-col">
        <div class="story-activity">1. Set Exchange</div>
        <div class="story-step">Choose direction &amp; cash amount</div>
        <button type="button" class="story-card-btn" data-action="jump-uc" data-uc="uc1">
          <div class="story-card-meta">
            <span class="story-ticket">VFX-1</span>
            <span class="story-uc-pill">UC 1 ↗</span>
          </div>
          <div class="story-card-body">
            Enter cash amount &amp; toggle <em>"I have CAD → I want USD"</em> or <em>"I have USD → I want CAD"</em>
          </div>
        </button>
      </div>

      <div class="story-col">
        <div class="story-activity">2. Set Location &amp; Radius</div>
        <div class="story-step">Pick where you are &amp; how far you'll travel</div>
        <button type="button" class="story-card-btn" data-action="jump-uc" data-uc="uc2">
          <div class="story-card-meta">
            <span class="story-ticket">VFX-2</span>
            <span class="story-uc-pill">UC 2 ↗</span>
          </div>
          <div class="story-card-body">
            Use browser GPS location or search by Metro Vancouver postal code / address
          </div>
        </button>
        <button type="button" class="story-card-btn" data-action="jump-uc" data-uc="uc3">
          <div class="story-card-meta">
            <span class="story-ticket">VFX-3</span>
            <span class="story-uc-pill">UC 3 ↗</span>
          </div>
          <div class="story-card-body">
            Select search radius (2, 5, 10, 25 km, or All Metro Vancouver)
          </div>
        </button>
      </div>

      <div class="story-col">
        <div class="story-activity">3. Fetch Live Rates</div>
        <div class="story-step">Pull live published bureau rates</div>
        <button type="button" class="story-card-btn" data-action="jump-uc" data-uc="uc4">
          <div class="story-card-meta">
            <span class="story-ticket">VFX-4</span>
            <span class="story-uc-pill">UC 4 ↗</span>
          </div>
          <div class="story-card-body">
            Fetch live published USD/CAD buy &amp; sell rates from 5 verified Metro Vancouver chains via /api/rates
          </div>
        </button>
      </div>

      <div class="story-col">
        <div class="story-activity">4. Compare &amp; Visit</div>
        <div class="story-step">Pick the best counter &amp; head over</div>
        <button type="button" class="story-card-btn" data-action="jump-uc" data-uc="uc5">
          <div class="story-card-meta">
            <span class="story-ticket">VFX-5</span>
            <span class="story-uc-pill">UC 5 ↗</span>
          </div>
          <div class="story-card-body">
            View ranked list of branches within radius with exact cash payout, distance &amp; savings
          </div>
        </button>
        <button type="button" class="story-card-btn" data-action="jump-uc" data-uc="uc6">
          <div class="story-card-meta">
            <span class="story-ticket">VFX-6</span>
            <span class="story-uc-pill">UC 6 ↗</span>
          </div>
          <div class="story-card-body">
            Inspect branch hours, phone, live source timestamp, official link &amp; Google Maps directions
          </div>
        </button>
      </div>
    </div>

    <div class="cut-line-divider" role="separator">Release 1 MVP Cut Line</div>

    <div class="story-map-grid">
      <button type="button" class="story-card-r2-btn" data-action="jump-uc" data-uc="uc7">
        <div class="story-card-meta">
          <span class="story-r2-label" style="margin:0;">Release 2 · VFX-7</span>
          <span class="story-uc-pill">UC 7 ↗</span>
        </div>
        <div class="story-card-body">Multi-currency support (EUR, GBP, JPY, MXN, CNY, AUD, INR, etc.) in "I have / I want" selectors</div>
      </button>
      <div class="story-col">
        <button type="button" class="story-card-r2-btn" data-action="jump-uc" data-uc="uc8">
          <div class="story-card-meta">
            <span class="story-r2-label" style="margin:0;">Release 2 · VFX-8</span>
            <span class="story-uc-pill">UC 8 ↗</span>
          </div>
          <div class="story-card-body">Interactive map view with branch pins &amp; radius circle</div>
        </button>
        <button type="button" class="story-card-r2-btn" data-action="jump-uc" data-uc="uc11">
          <div class="story-card-meta">
            <span class="story-r2-label" style="margin:0;">Release 2 · VFX-11</span>
            <span class="story-uc-pill">UC 11 ↗</span>
          </div>
          <div class="story-card-body">Live Metro Vancouver address &amp; postal code autocomplete dropdown</div>
        </button>
      </div>
      <button type="button" class="story-card-r2-btn" data-action="jump-uc" data-uc="uc9">
        <div class="story-card-meta">
          <span class="story-r2-label" style="margin:0;">Release 2 · VFX-9</span>
          <span class="story-uc-pill">UC 9 ↗</span>
        </div>
        <div class="story-card-body">Multi-currency rate parsing &amp; per-bureau currency availability flags</div>
      </button>
      <button type="button" class="story-card-r2-btn" data-action="jump-uc" data-uc="uc10">
        <div class="story-card-meta">
          <span class="story-r2-label" style="margin:0;">Release 2 · VFX-10</span>
          <span class="story-uc-pill">UC 10 ↗</span>
        </div>
        <div class="story-card-body">Graceful handling &amp; availability notices when a nearby bureau doesn't quote the selected currency</div>
      </button>
    </div>

    <div class="cut-line-divider is-r3" role="separator">Release 2 Cut Line</div>

    <div class="story-map-grid">
      <div class="story-card-empty" aria-hidden="true"></div>
      <div class="story-card-empty" aria-hidden="true"></div>
      <div class="story-card-r3">
        <span class="story-r3-label">Release 3</span>
        <div>Expand coverage to North Shore, Tri-Cities &amp; additional independent bureaus</div>
      </div>
      <div class="story-card-r3">
        <span class="story-r3-label">Release 3</span>
        <div>Live "Open now" filter, Cash vs. Debit filter &amp; user sort toggles (Best Rate vs. Closest)</div>
      </div>
    </div>
  `;
}

function renderRequirements(activeUc) {
  const tabs = [
    { id: 'summary', label: 'Summary' },
    ...USE_CASES.map((u) => ({ id: u.id, label: u.label })),
  ];

  let bodyHtml = '';
  if (activeUc === 'summary') {
    bodyHtml = `
      <div class="spec-table-wrap">
        <table class="spec-table">
          <thead>
            <tr>
              <th style="width: 13%;">Use Case #</th>
              <th style="width: 14%;">Ticket ID</th>
              <th style="width: 15%;">Release</th>
              <th>Use Case Description</th>
            </tr>
          </thead>
          <tbody>
            ${USE_CASES.map(
              (u) => `
              <tr>
                <td>
                  <button type="button" class="uc-summary-row-btn" data-action="select-uc" data-uc="${u.id}">
                    ${u.label}
                  </button>
                </td>
                <td><strong>${u.ticket}</strong></td>
                <td><span class="release-pill ${u.release === 'Release 2' ? 'is-r2' : 'is-r1'}">${u.release}</span></td>
                <td>${u.title}</td>
              </tr>
            `
            ).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else {
    const uc = USE_CASES.find((u) => u.id === activeUc) || USE_CASES[0];
    bodyHtml = `
      <div class="uc-card-stack">
        <div class="spec-table-wrap">
          <table class="spec-table">
            <thead>
              <tr>
                <th style="width: 24%;">Ticket ID</th>
                <th>User Story</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>${uc.ticket}</strong> (${uc.label})<br />
                  <span class="release-pill ${uc.release === 'Release 2' ? 'is-r2' : 'is-r1'}" style="margin-top:6px;">${uc.release}</span>
                </td>
                <td>${uc.userStory}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="spec-table-wrap">
          <table class="spec-table">
            <thead>
              <tr>
                <th style="width: 24%;">Specification</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Identification</strong></td>
                <td>
                  <strong>Title:</strong> ${uc.title}<br />
                  <strong>Goal:</strong> ${uc.goal}<br />
                  <strong>Actor:</strong> ${uc.actor}
                </td>
              </tr>
              <tr>
                <td><strong>Pre-conditions</strong></td>
                <td>${uc.preConditions}</td>
              </tr>
              <tr>
                <td><strong>Post-conditions</strong></td>
                <td>${uc.postConditions}</td>
              </tr>
              <tr>
                <td><strong>Scenario Description</strong></td>
                <td>
                  <ol style="margin:0;padding-left:18px;">
                    ${uc.scenario.map((step) => `<li>${step}</li>`).join('')}
                  </ol>
                </td>
              </tr>
              <tr>
                <td><strong>Acceptance Criteria</strong></td>
                <td>
                  <ol style="margin:0;padding-left:18px;">
                    ${uc.acceptanceCriteria.map((ac) => `<li>${ac}</li>`).join('')}
                  </ol>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  return `
    <div class="uc-tabs-bar" role="tablist" aria-label="Requirements Use Cases">
      ${tabs
        .map(
          (t) => `
        <button
          type="button"
          role="tab"
          aria-selected="${activeUc === t.id ? 'true' : 'false'}"
          class="uc-tab-btn ${activeUc === t.id ? 'is-active' : ''}"
          data-action="select-uc"
          data-uc="${t.id}"
        >
          ${t.label}
        </button>
      `
        )
        .join('')}
    </div>
    ${bodyHtml}
  `;
}

function renderFaqs(openFaqIndices) {
  return `
    <div class="faq-list">
      ${FAQS.map((item, idx) => {
        const isOpen = openFaqIndices.has(idx);
        return `
          <div class="faq-item ${isOpen ? 'is-open' : ''}">
            <button
              type="button"
              class="faq-trigger"
              data-action="toggle-faq"
              data-faq-index="${idx}"
              aria-expanded="${isOpen ? 'true' : 'false'}"
            >
              <span>${item.q}</span>
              ${CHEVRON_SVG}
            </button>
            ${isOpen ? `<div class="faq-answer">${item.a}</div>` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function createProductSpec(mountEl, { onSwitchToRates }) {
  let activeSubTab = 'overview';
  let activeUc = 'summary';
  const openFaqs = new Set([0]);

  function render() {
    const subTabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'story-map', label: 'Story Map' },
      { id: 'requirements', label: 'Requirements' },
      { id: 'faqs', label: 'FAQs' },
    ];

    let panelContent = '';
    if (activeSubTab === 'overview') panelContent = renderOverview();
    else if (activeSubTab === 'story-map') panelContent = renderStoryMap();
    else if (activeSubTab === 'requirements') panelContent = renderRequirements(activeUc);
    else if (activeSubTab === 'faqs') panelContent = renderFaqs(openFaqs);

    mountEl.innerHTML = `
      <div class="spec-header-card">
        <div class="spec-header-top">
          <div class="spec-title-group">
            <h1 class="spec-title">VanFX — Product Documentation</h1>
            <span class="official-badge">Official</span>
          </div>
          <div class="release-callout">Target Release: Release 1 · Dec 2026</div>
        </div>

        <div class="spec-subtabs" role="tablist" aria-label="Product documentation sections">
          ${subTabs
            .map(
              (tab) => `
            <button
              type="button"
              role="tab"
              aria-selected="${activeSubTab === tab.id ? 'true' : 'false'}"
              class="spec-subtab ${activeSubTab === tab.id ? 'is-active' : ''}"
              data-action="select-subtab"
              data-subtab="${tab.id}"
            >
              ${tab.label}
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="spec-panel">
        ${panelContent}
      </div>
    `;
  }

  mountEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'select-subtab') {
      activeSubTab = btn.dataset.subtab;
      render();
    } else if (action === 'jump-uc') {
      activeSubTab = 'requirements';
      activeUc = btn.dataset.uc;
      render();
      mountEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (action === 'select-uc') {
      activeUc = btn.dataset.uc;
      render();
    } else if (action === 'toggle-faq') {
      const idx = Number(btn.dataset.faqIndex);
      if (openFaqs.has(idx)) openFaqs.delete(idx);
      else openFaqs.add(idx);
      render();
    } else if (action === 'go-live-app') {
      onSwitchToRates();
    }
  });

  render();
  return { render };
}
