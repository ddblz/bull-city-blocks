# Card art style guide ("cute sticker")

One SVG per card at `content/art/<card-id>.svg`, drawn on a **200×150** viewBox. A card with no file keeps the plain icon face.

## Rules

- **Shapes:** soft and round. Rounded corners, round windows and arches, puffy trees and clouds. No sharp detail that disappears at 120 px wide.
- **Outline:** warm brown `#6b4226`, **3 px** at the 200×150 viewBox, round joins and round caps, on every shape except the full-frame sky.
- **Fill:** flat colour only. No gradients, filters, or text.
- **Sky and ground vary** to suit the place: day, dusk, pink dawn, grey overcast, night with a moon. A sun appears in at most a third of the pictures (under a third of all pictures).
- **Size:** under 6 KB, no `<text>` and no business names or logos. Original drawings only (CLAUDE.md rule 9).

## Palette

| Name | Hex | Used for |
|---|---|---|
| Outline | `#6b4226` | every line |
| Brick | `#c0583e` / `#a2442f` | mills, factories, churches |
| Limestone | `#e6dcc3` / `#cdbf9f` | Duke stone, courthouse, trim |
| Slate | `#6a7787` / `#4f5b6a` | roofs, water tanks, stone gates |
| Duke blue | `#2a4ba0` / `#1c3478` | windows, banners, indigo bands |
| Marquee red | `#d6303f` | marquees, roofs, awnings |
| Tobacco gold | `#e3a93c` / `#f4cf75` | lit windows, bulbs, sun, belts |
| Eno green | `#6a9d5f` / `#4d8049` | trees, lawns, hills |
| Cream | `#fbf3df` / `#fffaf0` | clouds, clapboard, signs |
| River | `#7fc3d6` | water |
| Wood | `#b27a47` / `#8c5a30` | beams, barns, bridges |
| Skies | `#bfe3f0` day, `#f6c9a0` dusk, `#f4b9b0` pink, `#cfd8dc` grey, `#a9d9cf` teal, `#f5e6c4` pale, `#35456f` night | backgrounds |

## Feature checklist

Each picture must show the features listed for its card.

### Landmarks

| Card id | Must show |
|---|---|
| `carolina-theatre` | tall vertical blade sign; marquee with a row of bulbs; brick front with arched upper windows |
| `museum-of-life-and-science` | glass dome with ribs; large butterfly inside |
| `durham-central-park` | open pavilion with a gabled roof; string lights; community garden beds |
| `hayti-heritage-center` | brick church with a slate steeple; pointed-arch stained-glass windows |
| `golden-belt` | long brick mill with rows of arched windows; central stair tower; gold belt stripe |
| `sarah-p-duke-gardens` | stone pergola hung with wisteria; pond with lily pads; arched footbridge |
| `durham-farmers-market` | open timber-roofed pavilion; striped awnings; stall with produce |
| `bennett-place` | small white farmhouse with porch; tall stone chimney; split-rail fence |
| `erwin-mill` | central tower with pyramid roof; long brick mill with window rows; blue denim band |
| `duke-homestead` | log tobacco barn; white farmhouse; rows of tobacco plants |
| `stagville` | two-storey clapboard quarters with central brick chimneys; great oak tree |
| `eno-river-state-park` | river with boulders; forested hills; pine trees |
| `duke-lemur-center` | ring-tailed lemur with banded tail; big round eyes and dark eye patches; branch |
| `maplewood-cemetery` | arched stone gate; rounded headstones; cedar trees under a moon |
| `durham-athletic-park` | covered grandstand with red roof; baseball diamond with bases; outfield wall and light tower |
| `pauli-murray-center` | white clapboard house with front porch; red door; stack of books |
| `rock-quarry-park` | layered stone quarry walls; still pool in the pit; pines on the rim |
| `durham-county-courthouse` | row of columns under a pediment; central dome; limestone walls |

### Icons

| Card id | Must show |
|---|---|
| `dpac` | curved glass front; wide canopy; warm lit lobby |
| `dbap` | tall outfield wall; bull sculpture with horns; light tower and infield dirt |
| `duke-chapel` | tall central tower; corner pinnacles; tall pointed-arch window |
| `the-water-tower` | tank on braced legs; conical roof; ladder |
| `major-the-bull` | bull with horns and nose; stone plinth; swishing tail |
| `cameron-indoor-stadium` | steep slate roof; tall pointed-arch windows; blue banner |
| `hill-building` | tall tower with stepped crown; vertical piers; gold entrance |
| `the-smokestack` | tall tapered brick chimney; painted gold bands; puffs of smoke |
| `old-bull-durham-factory` | brick warehouse with arched windows; blank rooftop signboard; tobacco leaves and barrels |
| `eno-river-footbridge` | arched wooden deck with railings; stone abutments; river below |
| `durham-station-clock` | round clock face with tick marks (no numerals); post; platform canopy |
| `hayti-gateway` | paired brick pillars; great golden arch with a medallion; paved street |

### Real-place check (issue #253)

Rows checked against public sources. "Unverified" means no source I could read confirmed the feature, so the row and the art are left as they were.

| Card id | Row feature | Status | Source |
|---|---|---|---|
| `hill-building` | tall tower | verified (17 stories) | [Wikipedia: Hill Building](https://en.wikipedia.org/wiki/Hill_Building) |
| `hill-building` | Art Deco styling | verified (Art Deco ornamentation) | same |
| `hill-building` | stepped crown | unverified | not mentioned in the source above |
| `hill-building` | vertical piers | unverified | not mentioned in the source above |
| `hill-building` | gold entrance | unverified | not mentioned in the source above |
| `hayti-gateway` | paired brick pillars | unverified | no readable source found |
| `hayti-gateway` | golden arch with medallion | unverified | no readable source found |
| `hayti-gateway` | paved street | unverified | no readable source found |

Card text in `content/durham.json` is only the name and value for both cards, so it holds no feature claims to check. Neither card uses a business name or logo.

### Districts

Each district picture also carries its accent colour as a 14 px ground strip along the bottom edge, so no two districts share a look. A sun appears in 2 of the 14.

| Card id | Must show |
|---|---|
| `old-west-durham` | mill-village bungalow with porch and picket step; second house with orange roof; shade tree |
| `walltown` | red brick row house with blue door; mural wall with a round sun and hill; basketball hoop |
| `east-durham` | low ranch house with green roof and chimney; big shade tree; mailbox; sun |
| `hayti` | brick cultural centre with slate steeple and purple arched door; brick street; street lamp |
| `north-durham` | brick-trimmed strip store with teal awnings; big oak; sidewalk; pink dawn sky |
| `the-eno` | river with stones; wooden arched footbridge on stone abutments; pines and forested hills |
| `trinity-park` | Victorian house with crimson roof and round turret; wide porch; oaks |
| `forest-hills` | cottage with green roof; lily pond; tall pines; sun |
| `brightleaf` | brick tobacco warehouse with arched gold windows; tall smokestack with puffs; water tower; dusk sky |
| `american-tobacco` | brick factory buildings with lit windows; canal with arched footbridge; moon; night sky |
| `downtown` | skyline of five buildings including an indigo glass tower and an antenna; lit windows; overcast sky |
| `duke` | limestone chapel-style tower with blue roof and pointed-arch door; side wings; blue banner; lawn |
| `rtp` | glass research building with window grid; satellite dish; pines |
| `transit` | orange-striped bus with wheels; platform canopy; rails with ties |

### Actions

| Card id | Must show |
|---|---|
| `walk-off-win` | baseball bat and ball arcing over a green outfield; diamond with bases; light tower |
| `food-truck-rodeo` | row of three food trucks with awnings in a lot; strung party lights |
| `assessment` | house beside a clipboard of ruled lines; magnifying glass |
| `buyout` | house with a money bag marked with a dollar sign; flag on a pole |
| `swap-meet` | two market stalls with striped awnings; two curved arrows trading between them |
| `hostile-takeover` | tall crane with a swinging wrecking ball; brick building and rubble |
| `appeal` | balance scales on a stone bench; gavel |
| `construction-delay` | crane lifting a block over a downtown street; orange traffic cones |
| `rent-hike` | house with a tall green up arrow; coin with a dollar sign |

### Rent

Every rent card shows a small scene of each of its two districts with a gold starred coin between them.

| Card id | Must show |
|---|---|
| `rent-old-west-durham-walltown` | OWD bungalow + Walltown porch house with oak |
| `rent-east-durham-hayti` | East Durham ranch house + Hayti brick arch |
| `rent-north-durham-the-eno` | North Durham barn + Eno river with trees |
| `rent-trinity-park-forest-hills` | Trinity Park porch house + Forest Hills stone cottage |
| `rent-brightleaf-american-tobacco` | Brightleaf smokestack + American Tobacco warehouse with water tower |
| `rent-downtown-duke` | Downtown towers + Duke chapel spire |
| `rent-rtp-transit` | RTP lab dome + Transit bus |
| `wild-rent` | row of three coloured houses under a big starred coin; sparkles |

### Cash

Every cash picture has a Durham skyline (smokestack, tower, warehouse) behind it, and is told apart by what is drawn, not by the amount; the card face prints the amount.

| Card id | Must show |
|---|---|
| `cash-1` | one big starred coin |
| `cash-2` | two starred coins |
| `cash-3` | three starred coins in a triangle |
| `cash-4` | one banknote with a star |
| `cash-5` | two banknotes, blue behind green |
| `cash-10` | sack overflowing with starred coins, night with a moon |
