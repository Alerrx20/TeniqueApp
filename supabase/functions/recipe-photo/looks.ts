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
    'A dry, rustic sauté filling the plate: plenty of finely shredded beef and chicken in long loose strands, mixed evenly with whole chickpeas and many golden fried potato cubes with crisp edges, lightly coated in a reduced orange-red sauce of tomato, onion, red pepper and paprika. The shredded meat is the most visible ingredient.',
  conejo:
    'Pieces of rabbit on the bone, clearly recognisable slim legs, thighs and loin pieces, fried golden brown and then braised, in a shallow clay casserole dish. A thin, glossy reddish-orange marinade sauce of paprika, crushed garlic, white wine and thyme covers the bottom of the dish and coats the meat.',
  tortilla:
    'A classic Spanish potato omelette: one thick, perfectly round disc about 4 cm high, like a small cake, with smooth rounded edges and a smooth, even surface of set egg, pale golden yellow with light brown patches from the pan. One wedge is cut and pulled slightly out, showing a moist yellow inside of egg with thin layers of soft potato and onion.',
  gazpacho:
    'A chilled, completely smooth blended tomato soup, like a thick silky juice, with an even, opaque orange-red colour and a flat, uniform surface, finished with a thin thread of olive oil. It is served in a simple white bowl, with a glass of the same smooth soup beside it.',
  lentejas:
    'A homely Spanish stew of small brown lentils, whole and tender, very abundant and close together, in a thick, glossy, reddish-brown paprika broth that clings to them. Small pieces of soft carrot, celery and onion are mixed through the lentils, with one bay leaf on top. Served in a deep plate.',
  gofio:
    'A thick, dense, smooth paste of toasted wheat flour cooked with fish broth, like a stiff light-brown polenta or very thick porridge, matte, toasted beige-brown, holding soft peaks and spoon marks. It fills a rustic clay bowl to the top, and a few curved raw red onion petals are stuck upright into it like spoons.',
  bienmesabe:
    'A thick, sticky, spoonable dessert cream of coarsely ground almonds, egg yolk and syrup, deep golden caramel colour, glossy, with a visibly grainy almond texture, like wet almond marmalade. It is served loose and level in a small glass dessert bowl, with a spoon lifting some of it.',
}
