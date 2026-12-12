# Facebook and Instagram: premium audiences for the new ad account

All four ad sets are built in the new "Storm Wellness Club" account (ending 1221), **paused**. Nothing is turned on, published or given a budget change. You approve before anything runs.

## What your boost audiences show (from your 5 screenshots)

| Boost audience | Cities | Who | Interests |
| --- | --- | --- | --- |
| Classes test 1 | 17 incl. Garden City, Westland, Rochester Hills | Women 20–50 | Pilates, cycling, luxury brands, plus broad "Online shopping", "Physical exercise" |
| New test Dec 2025 | 15 | Women 23–47 | Studio Pilates, aesthetics, luxury brands, interior design |
| Feb 2026 | 19 incl. Ann Arbor, Inkster, Farmington | Women 23–52 | Equinox, Life Time, SoulCycle, Lululemon, luxury resorts, plus broad "Shopping" |
| Spa test massage | 10 | Women 20–55 | Day spa, facial, Aman, Four Seasons, skin care |
| Cafe test | 14 incl. Detroit | Everyone 18–65, Meta's automatic audience ON | Matcha, specialty coffee, luxury brands, "Food and drink" |

## What's working, and what's working against you

- **Good:** strong premium signals: Equinox, Life Time, SoulCycle, Aman, Four Seasons, Hermès, Chanel, Studio Pilates, Day spa. Women-focused classes and spa audiences.
- **The main problem:** Facebook treats every interest in a list as **"or"**, not "and". Adding "Online shopping", "Shopping", "Physical exercise", "Food and drink" or "Health & wellness" lets in almost anyone who has ever shopped online or exercised. One broad interest cancels out all the luxury ones. That's why the audiences reach 100K–270K people.
- **Cities pull in the wrong buyer.** Mixing Bloomfield Hills and Birmingham with Inkster, Garden City and Detroit spreads the money across very different spending levels.
- **Café** has the automatic audience on and reaches everyone 18–65. That's the opposite of premium.
- Facebook no longer lets anyone target by income in the US. Premium reach now comes from three things: the right towns, "must match both" interests, and audiences built from your real members.

## The new setup

### 1. Cities, in two tiers
- **Core (premium, all ad sets):** Birmingham, Bloomfield Hills, Bloomfield Township, West Bloomfield, Franklin, Beverly Hills, Northville, Novi, Plymouth, Farmington Hills, Troy, Commerce, Livonia, Canton, Royal Oak, Rochester Hills.
- **Extended (your list; classes and café only):** Dearborn, Dearborn Heights, Westland.
- Left out unless you say otherwise: Garden City, Inkster, Detroit, Ann Arbor (too far for regular visits).
- Exact city targeting, Facebook's "optimize locations" **off**, so ads don't drift to other towns.

### 2. Interests that must match both
Each ad set needs a person to match **one wellness interest AND one premium-lifestyle interest**:
- **Premium-lifestyle group (shared):** Equinox, Life Time, SoulCycle, Lululemon, Aman Resorts, Four Seasons, Luxury resorts, First class travel, Hermès, Chanel, Louis Vuitton, Christian Dior, Patek Philippe, Interior design.
- **Classes:** Pilates, Studio Pilates, Pilates services, Indoor cycling, Strength training.
- **Spa:** Day spa, Spas, Facial, Stone massage, Skin care, Sauna, Turkish bath.
- **Café:** Specialty coffee, Matcha, Smoothie, Healthy food.
- **General (the club):** Health club, Sauna, Spas, Pilates, Well-being.
- Removed: Online shopping, Shopping, Physical exercise, Physical fitness, Food and drink, Health & wellness, Fitness and wellness, Insanity Workout, Happiness, Self-esteem, Cosmetics, Beauty.

### 3. Who sees them
- Classes, spa, general: women 25–55. Café: women and men 25–60. Meta's automatic audience is **off** on all four.
- **Your existing members are excluded** so you don't pay to reach people who already pay you.

### 4. Your best future audience (recommended next)
Upload your current members' emails and phones (scrambled the way Facebook requires, never readable) as a private audience. Facebook can then find people most like your real members, a "lookalike" audience. For a premium club this is usually the strongest audience, better than any interest list. I'd add it as a separate ad set once you say yes. I'd also exclude anyone who has opted out of marketing.

## Brand protection
- Ad wording and photos follow your saved brand voice and messaging rules: real club photos only, editorial and premium, never "free" or "sale", no discount-store tone.
- I show you every ad before it's submitted.

## Steps
1. Create one paused campaign per area (General, Classes, Spa, Café), each with one ad set using the targeting above. No budget gets spent while paused.
2. Read them back from Facebook and show you each audience size.
3. Ads (wording and photos) come next, for your approval. Nothing turns on without you.

## Not changing
Your boost account, any running boosts, Google Ads, website code, budgets. No "Fix" or "Apply" buttons pressed.

## Technical details
- Meta Marketing API via meta_ads--request on act_1759114545141221; campaigns status PAUSED, objective OUTCOME_SALES (pixel 1655394859325871, Purchase/Schedule) for classes/spa/general, OUTCOME_TRAFFIC for café; special_ad_categories asked/declared per skill rules.
- Targeting: geo_locations.cities with radius 0 / location_types home+recent; targeting_automation.advantage_audience 0; flexible_spec two groups (AND across groups); excluded_custom_audiences = member list once created.
- City keys resolved via /search?type=adgeolocation; interest IDs via /search?type=adinterest; unavailable ones reported.
