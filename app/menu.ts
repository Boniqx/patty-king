// Each layer sheet is 1024 × 1536. The cut lines sit between the ingredients.
export type Layer = {
  label: string;
  title: string;
  copy: string;
  cooking?: boolean;
};
export type Burger = {
  id: string;
  title: [string, string];
  price: number;
  color: string;
  ink: string;
  backdrop: string;
  description: string;
  introduction: string;
  finish: string;
  cuts: number[];
  layers: Layer[];
};

const crown: Layer = {
  label: "Brioche",
  title: "Butter-toasted\nbrioche",
  copy: "We brush the cut side with brown butter and toast it face down on the flat-top. The rim crisps up, the sesame turns nutty and the middle stays soft.",
};
const lettuce: Layer = {
  label: "Lettuce",
  title: "Cold, crisp\ngreen leaf",
  copy: "We pick the ruffled outer leaves on our farm, ice them down and spin them dry. Folded under the hot patty, they keep their snap and catch the drippings.",
};

export const burgers: Burger[] = [
  {
    id: "quarter-pound-king",
    title: ["Quarter", "Pound King"],
    price: 10.5,
    color: "#fff1d7",
    ink: "#bf2c1c",
    backdrop: "#ffbd45",
    description:
      "¼ lb of flame-grilled beef, cheddar, lettuce, tomato, pickles and house sauce.",
    introduction:
      "Our quarter pound of flame-grilled beef wears a blanket of sharp cheddar. A cold crunch from our farm and a swipe of house sauce cut through the richness.",
    finish:
      "Press the bun down just a little. The cheddar hugs the beef, the pickles snap and the last of the grill juices soak into the toast.",
    cuts: [0, 453, 742, 1042, 1290, 1536],
    layers: [
      crown,
      {
        label: "Veggies",
        title: "Fresh from\nour farm",
        copy: "We salt thick slices of vine-ripe tomato just before service. Thin rings of red onion and dill pickles brined from our own cucumbers give each bite a bright, sharp finish.",
      },
      {
        label: "Beef",
        title: "Flame-grilled\nbeef",
        copy: "We season a quarter pound of coarse-ground chuck with salt and cracked pepper. A 450°F grill sears the edges. Just before the patty comes off, we melt sharp cheddar over the crust.",
        cooking: true,
      },
      lettuce,
      {
        label: "House sauce",
        title: "House sauce\n& toast",
        copy: "Pickle brine, yellow mustard and smoked paprika go into our mayo. We spread it right to the edge of the toasted heel, so even that last bite gets a little tang.",
      },
    ],
  },
  {
    id: "seafood-king",
    title: ["Seafood", "King"],
    price: 12.5,
    color: "#d9ebe4",
    ink: "#165448",
    backdrop: "#86c9b8",
    description:
      "A crispy shrimp patty, crunchy cabbage slaw and lemon-dill tartar sauce.",
    introduction:
      "Bite through the golden panko and find whole curls of sweet shrimp. We pile on cool cabbage slaw and finish with our lemon-dill tartar.",
    finish:
      "The warm shrimp meets the cool slaw, and the lemon in the tartar brings out the sweetness in every last piece.",
    cuts: [0, 399, 671, 1031, 1262, 1536],
    layers: [
      {
        ...crown,
        copy: "We brush the sesame crown with melted butter and lay it on the flat-top until the cut face turns gold. That thin crust holds up to the tangy slaw.",
      },
      {
        label: "Slaw",
        title: "Shaved\ncabbage slaw",
        copy: "Red and green cabbage from our farm get sliced into fine ribbons. We toss them with cider vinegar and a pinch of sugar to order, while the leaves are still crisp.",
      },
      {
        label: "Shrimp",
        title: "Panko-crusted\nshrimp",
        copy: "We fold whole shrimp into a coarse shrimp mince and press the patty into flaky panko. A shallow fry in sizzling oil turns the crust golden around a sweet, springy center.",
        cooking: true,
      },
      {
        ...lettuce,
        copy: "A quick ice bath perks up green leaf lettuce from our farm. We shake it dry and fold the ruffled edge out to keep the panko crust crisp against the tartar.",
      },
      {
        label: "Tartar",
        title: "Lemon-dill\ntartar",
        copy: "We chop fresh dill and cornichons into thick mayo, then grate in the lemon zest. A squeeze of juice just before serving cuts through the fried crust.",
      },
    ],
  },
  {
    id: "chicken-king",
    title: ["Chicken", "King"],
    price: 11.5,
    color: "#ffe0a0",
    ink: "#96251d",
    backdrop: "#ffa955",
    description:
      "Crispy buttermilk chicken and lettuce, dripping with creamy à la king sauce.",
    introduction:
      "Our take on chicken à la king starts with a craggy buttermilk crust. We ladle hot mushroom cream over the top and let it drip down the sides.",
    finish:
      "Catch that first drip of mushroom cream on the heel. There’s a little pepper, a cool ribbon of lettuce and a big crackle underneath.",
    cuts: [0, 377, 718, 1050, 1277, 1536],
    layers: [
      {
        ...crown,
        copy: "We toast the sesame crown in foaming butter until the cut face smells like hazelnuts. The soft crumb gives under your fingers while the edges stay crisp.",
      },
      {
        label: "Cream sauce",
        title: "À la king\nsauce",
        copy: "We brown mushrooms in butter, stir in sweet red peppers and simmer the pan juices with cream. One hot spoonful settles in the crags of the crust and spills over the sides.",
      },
      {
        label: "Chicken",
        title: "Buttermilk\nchicken",
        copy: "A buttermilk brine seasons the fillet all the way through. We pinch seasoned flour into ridges, fry them to a deep gold and drain on a rack so the underside stays crisp.",
        cooking: true,
      },
      {
        ...lettuce,
        copy: "We chill leaves from our farm and tear them along the ribs. The broad, cool folds stay crunchy under warm chicken and catch the extra mushroom cream.",
      },
      {
        label: "Buttered bun",
        title: "Golden\nbuttered heel",
        copy: "We give the bottom bun a second pass on the flat-top. That little extra toast lets it hold a final spoonful of sauce without going soft.",
      },
    ],
  },
  {
    id: "overloaded-wagyu",
    title: ["Overloaded", "Wagyu"],
    price: 16.5,
    color: "#f5d2c6",
    ink: "#852222",
    backdrop: "#ee9981",
    description:
      "Grilled Wagyu, cheddar, smoked bacon, onions two ways and truffle mayo.",
    introduction:
      "One thick Wagyu patty carries the lot. We stack it with smoked bacon, caramelized onions and a tangle of crisp onion strings under a toasted sesame crown.",
    finish:
      "The onion strings crackle first. Then the smoky bacon, molten cheddar and marbled beef meet a last, earthy swipe of truffle mayo.",
    cuts: [0, 427, 719, 986, 1289, 1536],
    layers: [
      {
        ...crown,
        copy: "We toast the brioche in a thin film of brown butter. The cut face picks up a deep amber crust, sturdy enough to hold those hot onion strings in place.",
      },
      {
        label: "Onions",
        title: "Onions\ntwo ways",
        copy: "We cook sweet onions from our farm low and slow until they turn jammy. Another batch gets shaved thin, dusted with flour and fried into a nest of crisp strings.",
      },
      {
        label: "Bacon",
        title: "Oak-smoked\nbacon",
        copy: "We let thick strips of oak-smoked bacon render slowly on the flat-top. They come off when the edges crackle and the centers still have a little chew.",
      },
      {
        label: "Wagyu",
        title: "Fire-seared\nWagyu",
        copy: "One hand-formed Wagyu patty hits the 450°F grill. The marbling melts into the beef as the edges char. A slice of cheddar goes on for the last few seconds.",
        cooking: true,
      },
      {
        label: "Truffle mayo",
        title: "Truffle\nmayo",
        copy: "We whisk a little black truffle into a lemony mayonnaise. A thin swipe on the toasted heel gives the beef an earthy finish without hiding the smoke.",
      },
    ],
  },
];
export const sodas = [
  ["Classic cola", "Cold cola over plenty of ice in a tall diner glass."],
  [
    "Cherry cola",
    "A splash of tart cherry syrup in our classic fountain cola.",
  ],
  ["Lemon-lime", "A bright citrus soda with a squeeze of fresh lime."],
];
export const dollars = (n: number) => "$" + n.toFixed(2);
