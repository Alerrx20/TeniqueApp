/**
 * What the catalogue dishes look like once served, by recipe id. The image model doesn't know Canarian
 * dishes by name, so this is the part of the prompt that decides whether the photo is faithful.
 *
 * Written in English, which the model follows best, and only with what must be seen: it does not
 * understand "no" or "without", and naming a thing to avoid it tends to draw it.
 */
export const LOOKS: Record<string, string> = {
  papas:
    'Small whole unpeeled potatoes boiled in very salty water until dry: dull brown, deeply wrinkled, shrivelled skins like raisins, coated all over with a thin frosty white crust of fine dried salt. They are piled on a simple plate, next to two small clay bowls: one with smooth brick-red pepper sauce, one with smooth bright green coriander sauce.',
  ropavieja:
    'A dry, rustic sauté filling the plate: plenty of beef and chicken pulled apart by hand into short, uneven, tender shreds and small chunks, mixed evenly with whole chickpeas and many golden fried potato cubes with crisp edges, lightly coated in a reduced orange-red sauce of tomato, onion, red pepper and paprika. The shredded meat is the most visible ingredient.',
  conejo:
    'Braised rabbit stew: a whole rabbit chopped with a cleaver into many small, irregular, lean pieces on the bone, some long and thin from the leg, some flat from the ribs and the loin, with dark, firm, browned meat. They lie close together, half covered by plenty of glossy brick-red sauce of paprika, crushed garlic, white wine and thyme, in a shallow clay casserole dish.',
  tortilla:
    'A Spanish potato omelette turned out onto a plain round plate: one thick, perfectly round disc, about 4 cm high, made only of egg and potato. Its side is soft, rounded and smooth, the same egg as the top. The top is one continuous smooth layer of set egg, evenly golden brown from the frying pan. One wedge is cut and pulled slightly out: the cut face is one dense, solid, moist piece, an irregular mosaic of small thin pieces of soft pale potato and translucent onion lying at different angles, embedded in juicy bright yellow egg.',
  gazpacho:
    'A chilled, completely smooth blended tomato soup, like a thick silky juice, with an even, opaque orange-red colour and a flat, uniform surface, finished with a thin thread of olive oil. It is served in a simple white bowl, with a glass of the same smooth soup beside it.',
  lentejas:
    'A homely Spanish stew of small brown lentils, whole and tender, very abundant and close together, in a thick, glossy, reddish-brown paprika broth that clings to them. Small pieces of soft carrot, celery and onion are mixed through the lentils, with one bay leaf on top. Served in a deep plate.',
  gofio:
    'A thick, dense, smooth paste of toasted wheat flour cooked with fish broth, like a stiff light-brown polenta or very thick porridge, matte, warm toasted beige-brown, with soft spoon marks. It fills a rustic clay bowl to the top. Scattered flat over the centre are many short, wide, curved pieces of raw red onion, white with purple edges, like small scoops, half sunk in the paste.',
  bienmesabe:
    'A thick, sticky almond dessert cream in a bright golden-yellow honey colour, made of finely ground pale blanched almonds, egg yolk and clear syrup. It is glossy and translucent at the edges, with a fine, even, sandy grain, like thick golden honey mixed with ground almonds. It lies soft and level in a small clear glass dessert bowl, and a small spoon rests in it, with the cream flowing slowly off it.',
}
