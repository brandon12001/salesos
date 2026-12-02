# Industry Focus

Choose a sector from **Focus Mode → All industries** to start a calling session. Sectors with calls due in the current work queue appear first, with the number of eligible call tasks beside each. Other sectors in the workspace appear in a second group. Select **Cold call mode** for a calls-only session. Turn Industry Focus off to resume working across sectors. The switch remembers the last sector.

Routine recommendations, Previous and Next stay in the selected sector. Due callbacks, meetings and explicit commitments from any sector still take priority. Completing the last available call leaves the sector selected. Change sectors yourself or open its Lead Reserve. A research question under the task heading is available for ordinary cold calls in named sectors. Use the prospect's own research and recorded objectives for the conversation.

## Where the classifications come from

SalesOS groups companies using the recorded research industry and original sector. A specific product or service can narrow a broad label such as wholesale or manufacturing. For example, seafood importing belongs to Food & Drink, and publishing software belongs to Software & IT Services. Healthcare recruiting belongs to Recruitment & Staffing. A vague entry such as “Physical goods” stays Unclassified unless another recorded industry field identifies the business.

The sector catalogue covers recruitment, machinery, manufacturing, travel, food and drink, wholesale, freight, electronics, healthcare, consumer goods, professional services and other lines of business. To see the portfolio, use the industry filter in **Prospects** or **Lead Reserve**. In a prospect's overview, **Industry Focus category** allows a manual correction or a custom category. Select **Automatic** to resume using the recorded sector evidence. An existing custom category with the same name as a new preset shares its list.

The workspace stores preferences in `meta.industryFocus` and manual choices in `lead.industryCategory`. Automatic grouping is calculated for display and calling. It requires no schema migration, lead edits or changes to sales history. The existing ownership, contact, suppression, scheduling and commercial eligibility checks also apply within each sector. Calling-session reserve refill uses the selected sector and the existing activation rules.

## Verification

`npm run test:industry` covers classification, legacy custom choices, due counts in both task engines, commercial queues, exhausted sectors, cross-sector promises and eligible reserve refill. `npm run test:browser` exercises the selector, task navigation, outcome logging, reload, prospect filtering and reserve activation with fictional workspaces.
